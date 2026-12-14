---@diagnostic disable: undefined-global
-- Open what the selected text names: a ticket key opens the ticket, a
-- transaction id a log search, a link the page, and so on.
--
-- The rules say what to look for and where it leads. Links are built in; the
-- rest name your own servers, so they live in the git-ignored
-- local/selection_actions.lua (format: local/selection_actions.example.lua):
--
--   { name = "Jira ticket", pattern = "%f[%w](%u[%u%d]+%-%d+)%f[^%w]",
--     url = "https://jira.example.com/browse/{1}" }
--
--   - pattern is a Lua pattern, found anywhere in the text (start it with ^
--     and end it with $ to match the whole selection only); every match is a
--     choice, so a paragraph naming three tickets offers all three;
--   - url is a template: {1}…{9} are the captures and {0} the whole match,
--     URL-encoded; {1|rison} quotes the capture as a Rison string first, for
--     Kibana's query in its URL. Or url is a function(captures) returning the
--     URL, with captures[0] the whole match;
--   - bundleID (optional) opens the URL in that app instead of Brave;
--   - fallback = true makes it a catch-all, offered only when no other rule
--     matches (a log search for any short text, say). A url function may
--     return nil to skip a match.
--
-- Hyper+E takes the selected text in the frontmost app. Apps that don't
-- expose it (web pages in Brave, say) get a ⌘C once the hotkey is released,
-- and the clipboard is put back afterwards; with nothing selected it uses the
-- clipboard, unless a password manager marked it concealed. One match opens
-- at once, several are listed in the search panel to pick from.
--
-- The functions without `hs` (expand, matches, rison) are tested in
-- spec/selection_actions_spec.lua.

local selectionActions = {}

selectionActions.bundleID = "com.brave.Browser"
-- more text than this isn't a selection to act on (a whole document, say)
selectionActions.maxText = 5000
-- the rules every config has, after the local ones
selectionActions.builtins = {
  { name = "Open link", pattern = "https?://[^%s<>\"'`]+",
    url = function(c) return selectionActions.trimLink(c[0]) end },
}
selectionActions.rules = {}

function selectionActions.encode(s)
  return (s:gsub("[^%w%-%._~]", function(c) return string.format("%%%02X", c:byte()) end))
end

--- selectionActions.trimLink(url) -> string
--- A link found in prose without the punctuation after it, and without a
--- closing bracket that has no opening one in the link ("(see https://…)").
function selectionActions.trimLink(url)
  while true do
    local last = url:sub(-1)
    local _, opens = url:gsub("%(", "")
    local _, closes = url:gsub("%)", "")
    if last:match("[.,;:!?]") or (last == ")" and closes > opens) or (last == "]" and not url:find("%[")) then
      url = url:sub(1, -2)
    else
      return url
    end
  end
end

--- selectionActions.rison(s) -> string
--- s as a Rison string ('…' with ! and ' escaped by !).
function selectionActions.rison(s)
  return "'" .. s:gsub("!", "!!"):gsub("'", "!'") .. "'"
end

--- selectionActions.expand(url, captures) -> string
--- The rule's URL for one match: the template filled in, or the function's result.
function selectionActions.expand(url, captures)
  if type(url) == "function" then return url(captures) end
  return (url:gsub("{(%d)(|?%a*)}", function(i, filter)
    local value = captures[tonumber(i)] or ""
    if filter == "|rison" then value = selectionActions.rison(value) end
    return selectionActions.encode(value)
  end))
end

--- selectionActions.matches(text, rules) -> list of { name, match, url, bundleID }
--- Every match of every rule in the text, in rule order and then text order,
--- each URL once; the fallback rules only when the others found nothing.
function selectionActions.matches(text, rules)
  local found, seen = {}, {}
  if type(text) ~= "string" then return found end
  text = text:gsub("^%s+", ""):gsub("%s+$", "")
  if text == "" or #text > selectionActions.maxText then return found end
  local function apply(rule)
    local anchored = rule.pattern:sub(1, 1) == "^"
    local start = 1
    while start <= #text do
      local res = { text:find(rule.pattern, start) }
      local s, e = res[1], res[2]
      if not s then break end
      local captures = { [0] = text:sub(s, e) }
      for i = 3, #res do captures[i - 2] = res[i] end
      if #res == 2 then captures[1] = captures[0] end
      local url = selectionActions.expand(rule.url, captures)
      if url and url ~= "" and not seen[url] then
        seen[url] = true
        found[#found + 1] = { name = rule.name, match = captures[0], url = url, bundleID = rule.bundleID }
      end
      if anchored then break end
      start = math.max(e + 1, s + 1)
    end
  end
  for _, rule in ipairs(rules) do
    if not rule.fallback then apply(rule) end
  end
  if #found == 0 then
    for _, rule in ipairs(rules) do
      if rule.fallback then apply(rule) end
    end
  end
  return found
end

-- The selected text in the frontmost app, via accessibility (apps that don't
-- expose it give nil).
local function axSelection()
  local ok, text = pcall(function()
    local focused = hs.axuielement.systemWideElement():attributeValue("AXFocusedUIElement")
    return focused and focused:attributeValue("AXSelectedText")
  end)
  if ok and type(text) == "string" and text:match("%S") then return text end
  return nil
end

-- the clipboard, unless a password manager marked it concealed or transient
local function safeClipboard()
  local clipboardHistory = require("modules.clipboardHistory")
  if clipboardHistory.isConcealed(hs.pasteboard.pasteboardTypes()) then return nil end
  return hs.pasteboard.getContents()
end

-- Copy the selection with ⌘C (for apps that don't expose it, like web pages in
-- Brave), once the hotkey's modifiers are released so they don't mix with ⌘C,
-- then put the clipboard back as it was. Calls done(text), with nil when
-- nothing got copied.
local function copySelection(done)
  local waited = 0
  local function whenReleased()
    local mods = hs.eventtap.checkKeyboardModifiers()
    if (mods.cmd or mods.alt or mods.ctrl or mods.shift) and waited < 1 then
      waited = waited + 0.02
      return hs.timer.doAfter(0.02, whenReleased)
    end
    local saved = hs.pasteboard.readAllData()
    local before = hs.pasteboard.changeCount()
    hs.eventtap.keyStroke({ "cmd" }, "c", 0)
    local polls = 0
    local function check()
      polls = polls + 1
      if hs.pasteboard.changeCount() == before then
        if polls < 25 then return hs.timer.doAfter(0.02, check) end
        return done(nil)
      end
      local text = hs.pasteboard.getContents()
      if saved and next(saved) then hs.pasteboard.writeAllData(saved) end
      done(text)
    end
    hs.timer.doAfter(0.02, check)
  end
  whenReleased()
end

-- the text to act on: the selection, else the clipboard (never a concealed one)
local function withText(fn)
  local text = axSelection()
  if text then return fn(text) end
  copySelection(function(copied)
    if copied and copied:match("%S") then return fn(copied) end
    fn(safeClipboard())
  end)
end

local function open(item)
  hs.urlevent.openURLWithBundle(item.url, item.bundleID or selectionActions.bundleID)
end

local panel

local function allRules()
  local rules = {}
  for _, r in ipairs(selectionActions.rules) do rules[#rules + 1] = r end
  for _, r in ipairs(selectionActions.builtins) do rules[#rules + 1] = r end
  return rules
end

function selectionActions.run()
  if panel and panel:isVisible() then return panel:hide() end
  withText(function(text) selectionActions.act(text) end)
end

function selectionActions.act(text)
  local found = selectionActions.matches(text, allRules())
  if #found == 0 then
    hs.alert.show((text or ""):match("%S") and "Nothing to open for the selected text" or "Nothing selected")
  elseif #found == 1 then
    open(found[1])
  else
    local searchPanel = require("modules.searchPanel")
    panel = panel or searchPanel.new({
      placeholder = "Open…",
      emptyText = "No matching action",
      onRun = function(item) open(item) end,
    })
    local items = {}
    for _, f in ipairs(found) do
      items[#items + 1] = { text = f.name .. ": " .. f.match, detail = f.url,
        url = f.url, bundleID = f.bundleID }
    end
    panel:show(items)
  end
end

return selectionActions
