---@diagnostic disable: undefined-global
-- Notifications from Claude Code sessions, with a click that jumps back to the
-- session's pane.
--
-- bin/claude-notify runs as Claude Code's Stop and Notification hook. It turns
-- the hook's JSON and the pane it runs in (WEZTERM_PANE, TMUX_PANE, TMUX) into
-- a hammerspoon://claude?… URL, which this module handles:
--   - Stop: "Claude finished" with the start of its last message;
--   - Notification: "Claude needs permission" or "Claude has a question";
--     the idle reminder Claude sends a minute after it stops is skipped, as
--     the Stop notification already said so.
-- Nothing is shown while you're looking at that pane (WezTerm in front, its
-- focused pane the session's, and in tmux the session's pane active).
--
-- Clicking the notification, or Hyper+J later, selects the tmux pane, focuses
-- the WezTerm pane and brings WezTerm to the front.
--
-- The functions without `hs` (describe, isWatching, focusCommands) are tested
-- in spec/claude_notify_spec.lua.

local claudeNotify = {}

claudeNotify.weztermPath = "/opt/homebrew/bin/wezterm"
claudeNotify.tmuxPath = "/opt/homebrew/bin/tmux"
claudeNotify.terminalBundleID = "com.github.wez.wezterm"
claudeNotify.terminalApp = "WezTerm"
-- sound for the notifications that wait for you (permission, question); nil for none
claudeNotify.attentionSound = "Ping"
-- how long the text after the title may get
claudeNotify.maxText = 140

-- the most recent notification per session, so a new one replaces the old one
local shown = {}
-- the params of the last notification, for Hyper+J
local last = nil

local function project(cwd)
  if not cwd or cwd == "" then return nil end
  return cwd:gsub("/+$", ""):match("[^/]+$")
end

local function shorten(text, max)
  text = (text or ""):gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")
  -- strip the Markdown that reads badly in a notification
  text = text:gsub("%*%*", ""):gsub("`", ""):gsub("^#+ ", "")
  if utf8.len(text) and utf8.len(text) > max then
    text = text:sub(1, utf8.offset(text, max) - 1) .. "…"
  end
  return text
end

--- claudeNotify.describe(params, maxText) -> table or nil
--- What to show for the hook's params: { title, subtitle, text, attention },
--- or nil when it isn't worth a notification.
function claudeNotify.describe(params, maxText)
  maxText = maxText or claudeNotify.maxText
  local event, kind = params.event, params.kind or ""
  local message = params.message or ""
  local d
  if event == "Stop" then
    d = { title = "Claude finished", text = message ~= "" and message or "Waiting for your next prompt" }
  elseif event == "Notification" then
    if kind == "idle_prompt" or kind == "auth_success" then return nil end
    if kind == "permission_prompt" then
      d = { title = "Claude needs permission", attention = true }
    elseif kind == "elicitation_dialog" then
      d = { title = "Claude has a question", attention = true }
    else
      d = { title = "Claude", attention = true }
    end
    d.text = message
  else
    return nil
  end
  d.subtitle = project(params.cwd)
  d.text = shorten(d.text, maxText)
  return d
end

--- claudeNotify.isWatching(params, frontBundleID, clientsJson, tmuxFlags) -> bool
--- Whether you're looking at the session's pane: WezTerm in front, a WezTerm
--- client's focused pane is the session's, and, when the session runs in
--- tmux, tmuxFlags ("#{pane_active}#{window_active}#{session_attached}") is
--- "111". clientsJson is `wezterm cli list-clients --format json`, decoded.
function claudeNotify.isWatching(params, frontBundleID, clients, tmuxFlags)
  if frontBundleID ~= claudeNotify.terminalBundleID then return false end
  local pane = tonumber(params.weztermPane)
  if not pane then return false end
  local focused = false
  for _, c in ipairs(clients or {}) do
    if c.focused_pane_id == pane then focused = true end
  end
  if not focused then return false end
  if params.tmuxPane and params.tmuxPane ~= "" then
    return (tmuxFlags or ""):match("^111") ~= nil
  end
  return true
end

local function tmuxArgs(params, ...)
  local args = {}
  if params.tmuxSocket and params.tmuxSocket ~= "" then
    args = { "-S", params.tmuxSocket }
  end
  for _, a in ipairs({ ... }) do args[#args + 1] = a end
  return args
end

--- claudeNotify.focusCommands(params) -> list of { path, args }
--- The commands that bring the session's pane to the front, in order: the
--- tmux window and pane, then the WezTerm pane.
function claudeNotify.focusCommands(params)
  local cmds = {}
  local tp = params.tmuxPane
  if tp and tp ~= "" then
    cmds[#cmds + 1] = { claudeNotify.tmuxPath, tmuxArgs(params, "select-window", "-t", tp) }
    cmds[#cmds + 1] = { claudeNotify.tmuxPath, tmuxArgs(params, "select-pane", "-t", tp) }
  end
  if tonumber(params.weztermPane) then
    cmds[#cmds + 1] = { claudeNotify.weztermPath, { "cli", "activate-pane", "--pane-id", params.weztermPane } }
  end
  return cmds
end

-- run the commands one after the other (a failing one doesn't stop the rest),
-- then call done
local function runAll(cmds, done)
  local i = 0
  local function nextCmd()
    i = i + 1
    if not cmds[i] then return done() end
    local task = hs.task.new(cmds[i][1], function() nextCmd() end, cmds[i][2])
    if not (task and task:start()) then nextCmd() end
  end
  nextCmd()
end

function claudeNotify.focus(params)
  params = params or last
  if not params then
    hs.alert.show("No Claude session has notified yet")
    return
  end
  runAll(claudeNotify.focusCommands(params), function()
    hs.application.launchOrFocusByBundleID(claudeNotify.terminalBundleID)
  end)
end

local function notify(params, d)
  local session = params.session or ""
  if shown[session] then shown[session]:withdraw() end
  local n = hs.notify.new(function() claudeNotify.focus(params) end, {
    title = d.title,
    subTitle = d.subtitle,
    informativeText = d.text,
    soundName = d.attention and claudeNotify.attentionSound or nil,
    withdrawAfter = 0,
  })
  n:send()
  shown[session] = n
  last = params
end

-- ask WezTerm and tmux whether you're looking at the pane, then notify if not
local function handle(params)
  local d = claudeNotify.describe(params)
  if not d then return end
  local front = hs.application.frontmostApplication()
  local frontID = front and front:bundleID()
  if frontID ~= claudeNotify.terminalBundleID then return notify(params, d) end

  hs.task.new(claudeNotify.weztermPath, function(_, out)
    local clients = hs.json.decode(out or "") or {}
    local function decide(tmuxFlags)
      if not claudeNotify.isWatching(params, frontID, clients, tmuxFlags) then notify(params, d) end
    end
    if params.tmuxPane and params.tmuxPane ~= "" then
      hs.task.new(claudeNotify.tmuxPath, function(_, flags) decide(flags) end,
        tmuxArgs(params, "display", "-p", "-t", params.tmuxPane,
          "#{pane_active}#{window_active}#{session_attached}")):start()
    else
      decide(nil)
    end
  end, { "cli", "list-clients", "--format", "json" }):start()
end

function claudeNotify.start()
  hs.urlevent.bind("claude", function(_, params) handle(params) end)
end

return claudeNotify
