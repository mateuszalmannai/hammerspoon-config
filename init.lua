---@diagnostic disable: undefined-global

-- Enable the `hs` command-line tool
require("hs.ipc")

local hotkeyCheatsheet = require('modules.hotkeyCheatsheet')
local appLauncher = require('modules.app_launcher')
local windowMgmt = require('modules.window_management')
local miscHotkeys = require('modules.misc_hotkeys')
local leader = require('modules.leader')

-- VARIABLES
local hyper = { "ctrl", "alt", "cmd" }

-- Bind all hotkeys from modules:
appLauncher.bindAppHotkeys()
windowMgmt.bindWindowHotkeys()
miscHotkeys.bindMiscHotkeys()
leader.bindLeader()


-- #################################################################### Spoons

hs.loadSpoon("SpoonInstall")
Install=spoon.SpoonInstall

-- Reload automatically when a .lua file in ~/.hammerspoon changes.
-- (Not the ReloadConfiguration spoon: it reloads on any change, e.g. Cherry writing cherry.db.)
configWatcher = hs.pathwatcher.new(hs.configdir, function(paths)
  for _, path in ipairs(paths) do
    if path:sub(-4) == ".lua" then return hs.reload() end
  end
end):start()

-- Miro Windows Manager
hs.loadSpoon("MiroWindowsManager")

hs.window.animationDuration = 0
spoon.MiroWindowsManager:bindHotkeys({
  up = {hyper, "up"},
  right = {hyper, "right"},
  down = {hyper, "down"},
  left = {hyper, "left"},
  fullscreen = {hyper, "return"}
})
hotkeyCheatsheet.group("Windows")
hotkeyCheatsheet.describe(hyper, "up", "Snap window to top (repeat: 1/2, 1/3, 2/3)")
hotkeyCheatsheet.describe(hyper, "right", "Snap window to right (repeat: 1/2, 1/3, 2/3)")
hotkeyCheatsheet.describe(hyper, "down", "Snap window to bottom (repeat: 1/2, 1/3, 2/3)")
hotkeyCheatsheet.describe(hyper, "left", "Snap window to left (repeat: 1/2, 1/3, 2/3)")
hotkeyCheatsheet.describe(hyper, "return", "Full screen (repeat: full, 3/4, 1/2)")

-- Menu shortcuts of the frontmost app, in the cheatsheet's searchable panel
local appShortcuts = require('modules.appShortcuts')
hotkeyCheatsheet.group("Tools")
hotkeyCheatsheet.bindHotkey(hyper, "m", appShortcuts.toggle, "Search menu shortcuts of frontmost app")

hotkeyCheatsheet.group("Tools")

-- Brave's open tabs and browsing history in the same searchable panel; Enter
-- switches to the tab or opens the page
local braveHistory = require('modules.braveHistory')
hotkeyCheatsheet.bindHotkey(hyper, "h", braveHistory.toggle, "Search Brave tabs and history")

-- The surfraw bookmarks file (~/.config/surfraw/bookmarks) in the same panel
local bookmarks = require('modules.bookmarks')
hotkeyCheatsheet.bindHotkey(hyper, "b", bookmarks.toggle, "Search bookmarks")

-- The Markdown notes in ~/markdown: Enter opens Marked, ⌘Enter Neovim in WezTerm
local notes = require('modules.notes')
hotkeyCheatsheet.bindHotkey(hyper, "s", notes.toggle, "Search notes")

-- The hosts in ~/.ssh/config: Enter runs ssh in a new WezTerm tab
local sshHosts = require('modules.sshHosts')
hotkeyCheatsheet.bindHotkey(hyper, "x", sshHosts.toggle, "Search SSH hosts")

-- An address (the selected text or the clipboard to start with) on Google
-- Maps in a new Brave tab
local mapsLookup = require('modules.mapsLookup')
hotkeyCheatsheet.bindHotkey(hyper, "a", mapsLookup.toggle, "Show an address on Google Maps in Brave")

-- Open what the selected text (or the clipboard) names: links built in, the
-- rules for tickets, pull requests and log searches in the git-ignored
-- local/selection_actions.lua (format: local/selection_actions.example.lua)
local selectionActions = require('modules.selectionActions')
local selectionRules = hs.configdir .. "/local/selection_actions.lua"
if hs.fs.attributes(selectionRules) then
  selectionActions.rules = dofile(selectionRules)
else
  print("selectionActions: no " .. selectionRules .. ", links only")
end
hotkeyCheatsheet.bindHotkey(hyper, "e", selectionActions.run, "Open what the selected text names: ticket, pull request, log search, link (several: pick one)")

-- Text copied since Hammerspoon started (in memory only, never what password
-- managers mark as concealed); Enter puts an entry back on the clipboard
-- (nor text with a card number; the test card numbers of your own test
-- systems, kept like the networks' documented ones, are in the git-ignored
-- local/test_pans.lua, format: local/test_pans.example.lua)
local testPANs = hs.configdir .. "/local/test_pans.lua"
if hs.fs.attributes(testPANs) then
  require('modules.panGuard').addTestPANs(dofile(testPANs))
end
local clipboardHistory = require('modules.clipboardHistory')
clipboardHistory.start()
hotkeyCheatsheet.bindHotkey(hyper, "v", clipboardHistory.toggle, "Search clipboard history")

-- AClock: big clock in the middle of the screen for a few seconds (leader s c)
hs.loadSpoon("AClock")

-- MountedVolumes: disks with free-space pie charts on the desktop
hs.loadSpoon("MountedVolumes")
-- styled to match the other desktop widgets: faint dark panel, translucent white text
spoon.MountedVolumes.backgroundColor  = { hex = "#000000", alpha = 0.25 }
spoon.MountedVolumes.backgroundBorder = { hex = "#FFFFFF", alpha = 0.1 }
spoon.MountedVolumes.textStyle = {
  font = { name = "Menlo", size = 10 },
  color = { hex = "#FFFFFF", alpha = 0.6 },
  paragraphStyle = { alignment = "center" },
}
-- shown or hidden from the leader menu (s m)
spoon.MountedVolumes:show()

-- MicMute: menu bar mic status; tap to toggle, hold for push-to-talk
hotkeyCheatsheet.group("Other")
hs.loadSpoon("MicMute")
spoon.MicMute:bindHotkeys({ toggle = { {"ctrl"}, "/" } }, 0.75)
hotkeyCheatsheet.describe({"ctrl"}, "/", "Toggle mic mute (hold for push-to-talk)")

-- SpeedMenu: upload/download speed in the menu bar
hs.loadSpoon("SpeedMenu")
spoon.SpeedMenu:start()
-- redraw in the right text color when switching light/dark mode
themeWatcher = hs.distributednotifications.new(function()
  spoon.SpeedMenu:rescan()
end, "AppleInterfaceThemeChangedNotification"):start()
-- rescan when the primary network changes (Wi-Fi, Ethernet, VPN); delayed
-- so a burst of changes while switching triggers a single rescan
speedMenuRescan = hs.timer.delayed.new(2, function()
  spoon.SpeedMenu:rescan()
end)
networkWatcher = hs.network.configuration.open()
networkWatcher:setCallback(function() speedMenuRescan:start() end)
networkWatcher:monitorKeys("State:/Network/Global/IPv4")
networkWatcher:start()

-- FadeLogo
Install:andUse("FadeLogo",
  {
    config = {
      default_run = 1.0,
    },
    start = true
  }
)

Install:andUse("CircleClock")
-- recolour the clock face (numbers and ticks are baked into watchbg.png) to the
-- translucent light grey used by the other desktop widgets
do
  local face = spoon.CircleClock.canvas[1].image
  local size = face:size()
  local tint = hs.canvas.new({ x = 0, y = 0, w = size.w, h = size.h })
  tint[1] = { type = "image", image = face, imageScaling = "scaleToFit" }
  tint[2] = { type = "rectangle", action = "fill", compositeRule = "sourceIn",
              fillColor = { hex = "#FFFFFF", alpha = 0.6 } }
  spoon.CircleClock.canvas[1].image = tint:imageFromCanvas()
  tint:delete()
end
Install:andUse("TimeFlow")
-- Countdown: TimeFlow-style countdowns (topic and date) stacked in the
-- bottom-right corner (placed in layoutDesktopWidgets); Hyper+K adds,
-- edits or removes one. They're personal, so they're saved in the git-ignored
-- local/countdowns.json.
hs.loadSpoon("Countdown")
spoon.Countdown:start()
Install:andUse("HCalendar")
Install:andUse("BingDaily")

hotkeyCheatsheet.group("Tools")

-- Countdown widgets (loaded above): add, edit or remove a countdown
hotkeyCheatsheet.bindHotkey(hyper, "k", function()
  spoon.Countdown:toggleChooser()
end, "Countdowns: add, edit or remove one (topic and date)")

-- RemindCalendar: next two weeks from remind (same files as wyrd/rcal) in a popup
hs.loadSpoon("RemindCalendar")
hotkeyCheatsheet.bindHotkey(hyper, "c", function()
  spoon.RemindCalendar:toggle()
end, "Remind calendar popup: show or hide (d/1/2/m: day, week, two weeks, month; Esc or click closes)")
hotkeyCheatsheet.describeViews(hyper, "c", "Remind calendar", spoon.RemindCalendar)

-- RemindAgenda: today's and tomorrow's reminders on the desktop, bottom left
-- above the calendar strip (placed in layoutDesktopWidgets); click opens the popup
hs.loadSpoon("RemindAgenda")
spoon.RemindAgenda.onClick = function() spoon.RemindCalendar:toggle() end
spoon.RemindAgenda:start()

-- VPNStatus: vpn-switch tunnels on the desktop (left edge, placed in
-- layoutDesktopWidgets), each with a check that the service behind it answers;
-- click opens VPN Switch. The tunnel list names internal hosts, so it lives in
-- the git-ignored local/vpn_tunnels.lua (format: local/vpn_tunnels.example.lua);
-- without it the widget isn't loaded.
local vpnTunnels = hs.configdir .. "/local/vpn_tunnels.lua"
if hs.fs.attributes(vpnTunnels) then
  hs.loadSpoon("VPNStatus")
  spoon.VPNStatus.tunnels = dofile(vpnTunnels)
  spoon.VPNStatus.onClick = function() hs.application.launchOrFocus("VPN Switch") end
  spoon.VPNStatus:start()

  -- Hyper+O: a menu with one key per tunnel (its `key` field, or its position
  -- in the list) that connects it if down, disconnects it if up; o opens VPN
  -- Switch. The menu shows the tunnels' status in an overview pane.
  local vpnStatus = dofile(hs.configdir .. "/Spoons/VPNStatus.spoon/status.lua")
  local vpnKey = spoon.RecursiveBinder.singleKey
  local vpnKeymap = {
    [vpnKey("o", "open VPN Switch")] = spoon.VPNStatus.onClick,
  }
  for i, t in ipairs(spoon.VPNStatus.tunnels) do
    vpnKeymap[vpnKey(vpnStatus.menuKey(t, i), t.label .. " on/off")] = function()
      spoon.VPNStatus:toggleTunnel(t.id)
    end
  end
  -- the menu opens with an overview of the tunnels in the middle of the
  -- screen (what the desktop widget shows, larger), which stays open after
  -- the menu, to watch a tunnel come up, until Esc
  local vpnMenu = spoon.RecursiveBinder.recursiveBind(vpnKeymap)
  hotkeyCheatsheet.group("Tools")
  hotkeyCheatsheet.bindHotkey(hyper, "o", function()
    spoon.VPNStatus:showOverview()
    vpnMenu()
  end, "VPN menu with tunnel overview: connect or disconnect a vpn-switch tunnel (Esc closes the menu and the overview)")
  hotkeyCheatsheet.describeKeymap(hyper, "o", vpnKeymap)
else
  print("VPNStatus: no " .. vpnTunnels .. ", widget not shown")
end

-- TimebutlerStatus: the Timebutler clock (via `util tb`) on the desktop, below
-- VPNStatus (placed in layoutDesktopWidgets): running/paused/stopped, today's
-- time against the target and vacation days left; click starts, pauses or
-- resumes the clock. Leader menu t has the other Timebutler actions.
hs.loadSpoon("TimebutlerStatus")
spoon.TimebutlerStatus:start()

-- DWDWeather: the weather from the Deutscher Wetterdienst on the desktop, at
-- the top in a second column right of the left one (placed in
-- layoutDesktopWidgets; the top right is where notifications appear): now, today, the next 12 hours, the
-- next days and active DWD warnings. Click reads it again and shows the
-- warnings in full. The place (a DWD station ID or a town name) is personal,
-- so it lives in the git-ignored local/weather.lua (format:
-- local/weather.example.lua); without it the widget isn't loaded.
local weatherSettings = hs.configdir .. "/local/weather.lua"
if hs.fs.attributes(weatherSettings) then
  hs.loadSpoon("DWDWeather")
  for k, v in pairs(dofile(weatherSettings)) do spoon.DWDWeather[k] = v end
  spoon.DWDWeather:start()
else
  print("DWDWeather: no " .. weatherSettings .. ", widget not shown")
end

-- TaskwarriorViews: taskwarrior reports for the active context in a popup
hs.loadSpoon("TaskwarriorViews")
hotkeyCheatsheet.bindHotkey(hyper, "t", function()
  spoon.TaskwarriorViews:toggle()
end, "Taskwarrior popup: show or hide (n/b/h/s: next, burndown, history, summary; Esc or click closes)")
hotkeyCheatsheet.describeViews(hyper, "t", "Taskwarrior", spoon.TaskwarriorViews)

-- TaskwarriorSummary: overdue / due-today counts and the top tasks of the
-- active context on the desktop, top left; click opens the popup
hs.loadSpoon("TaskwarriorSummary")
spoon.TaskwarriorSummary.onClick = function() spoon.TaskwarriorViews:toggle() end
spoon.TaskwarriorSummary:start()

-- QuickNote: one-line box that adds a timestamped note to a file, at the end
-- of the section whose heading contains `section`
hs.loadSpoon("QuickNote")
spoon.QuickNote.file = "~/markdown/running_notes/inbx.md"
spoon.QuickNote.section = "Uncategorised"
hotkeyCheatsheet.bindHotkey(hyper, "n", function()
  spoon.QuickNote:toggle()
end, "Quick note to " .. spoon.QuickNote.file:match("[^/]+$") .. " (" .. spoon.QuickNote.section .. "): Enter saves, Esc cancels")
-- the leader menu (n o) opens the same file in Marked

-- DecisionTools: decision-making tools (PMI, Eisenhower, Pareto, …) in a popup
hs.loadSpoon("DecisionTools")
spoon.DecisionTools:start()   -- reminders for the decision journal
hotkeyCheatsheet.bindHotkey(hyper, "d", function()
  spoon.DecisionTools:toggle()
end, "Decision tools popup: show or hide (⌘1–⌘9 switch tools; Esc or click elsewhere closes)")

-- Claude Code notifications: bin/claude-notify (the Stop and Notification
-- hook) sends hammerspoon://claude URLs; a click on the notification or
-- Hyper+J jumps to the session's tmux and WezTerm pane
local claudeNotify = require('modules.claudeNotify')
claudeNotify.start()
hotkeyCheatsheet.bindHotkey(hyper, "j", function()
  claudeNotify.focus()
end, "Jump to the Claude Code session that last notified (its tmux and WezTerm pane)")

-- Bring the console to the current desktop when opened (e.g. for Cherry stats),
-- rather than switching to whichever desktop it was last on
hs.console.behaviorAsLabels({ "fullScreenPrimary", "moveToActiveSpace" })

-- Cherry: 25-minute Pomodoro timer, shown in the menu bar while running
hs.loadSpoon("Cherry")
spoon.Cherry.sound = hs.sound.getByName("Glass")
-- the stats overlay is in the leader menu (p s)
spoon.Cherry:bindHotkeys({ start = { hyper, "p" } })
hotkeyCheatsheet.describe(hyper, "p", "Pomodoro timer: start, or pause/resume (Cherry)")

-- HSearch: search box with sources picked by keyword + Tab
-- (d dates, n notes, s thesaurus, t Brave tabs)
hs.loadSpoon("HSearch")
hotkeyCheatsheet.bindHotkey(hyper, "g", function()
  spoon.HSearch:toggleShow()
end, "HSearch (d/n/s/t + Tab: dates, notes, thesaurus, Brave tabs)")
-- a cheatsheet row per source, which opens HSearch on it (as typing the
-- keyword and Tab would)
local hsearchSteps = {}
for _, source in ipairs({ { "d", "Dates" }, { "n", "Notes" }, { "s", "Thesaurus" }, { "t", "Brave tabs" } }) do
  hsearchSteps[#hsearchSteps + 1] = { key = source[1], text = "HSearch › " .. source[2], fn = function()
    if not spoon.HSearch.chooser:isVisible() then spoon.HSearch:toggleShow() end
    spoon.HSearch.chooser:query(source[1])
    spoon.HSearch:switchSource()
  end }
end
hotkeyCheatsheet.describeSequence(hyper, "g", hsearchSteps)

-- Desktop widget layout: keep widgets inside the usable screen area (below the
-- menu bar, clear of the Dock) with a consistent margin. Re-applied whenever
-- the screen configuration changes.
local function layoutDesktopWidgets()
  -- the primary screen (the one with the menu bar), not mainScreen(), which is
  -- whichever screen has the focused window when this runs
  local f = hs.screen.primaryScreen():frame()
  local margin = 20

  local left = f.x + margin

  -- Everything sits in one column on the left edge, in two stacks. Widgets
  -- whose height varies pass their frame on (onLayout), so the ones next to
  -- them move along instead of overlapping.

  -- top stack, growing downwards: mounted volumes, task summary, VPN status,
  -- Timebutler (straight below the tasks when the VPN widget isn't loaded)
  local mv = spoon.MountedVolumes
  mv.growsDownwards = true
  mv.growsLeftwards = false
  mv.location = { x = left, y = f.y + margin }
  mv.onLayout = function(volumes)
    spoon.TaskwarriorSummary:setTopLeft({ x = left, y = volumes.y + volumes.h + margin })
  end
  local function belowTasks(frame)
    spoon.TimebutlerStatus:setTopLeft({ x = left, y = frame.y + frame.h + margin })
  end
  spoon.TaskwarriorSummary.onLayout = function(tasks)
    if spoon.VPNStatus then
      spoon.VPNStatus:setTopLeft({ x = left, y = tasks.y + tasks.h + margin })
    else
      belowTasks(tasks)
    end
  end
  if spoon.VPNStatus then spoon.VPNStatus.onLayout = belowTasks end

  -- the weather at the top of a second column, right of the widest widget in
  -- the top stack. Any change in that stack ends in redrawing Timebutler, the
  -- last one, so that's when it moves along.
  local function placeWeather()
    local weather = spoon.DWDWeather
    if not weather then return end
    local right = left
    for _, w in ipairs({ mv, spoon.TaskwarriorSummary, spoon.VPNStatus or false, spoon.TimebutlerStatus }) do
      if w and w.canvas and w.canvas:isShowing() then
        local fr = w.canvas:frame()
        right = math.max(right, fr.x + fr.w)
      end
    end
    local point = { x = right + margin, y = f.y + margin }
    local old = weather._topLeft
    if not old or old.x ~= point.x or old.y ~= point.y then weather:setTopLeft(point) end
  end
  spoon.TimebutlerStatus.onLayout = placeWeather
  if mv.canvas and mv.canvas:isShowing() then
    mv:show()
  else
    mv.onLayout({ y = f.y, h = 0 })
  end
  placeWeather()

  -- bottom stack, growing upwards: TimeFlow (year) at the bottom, the month
  -- strip above it, the agenda above that and CircleClock on top, moving up
  -- as the agenda grows
  local tf = spoon.TimeFlow.canvas
  tf:topLeft({ x = left, y = f.y + f.h - tf:size().h - margin })

  local hc = spoon.HCalendar.canvas
  hc:topLeft({ x = left, y = tf:topLeft().y - hc:size().h - margin })

  local cc = spoon.CircleClock.canvas
  spoon.RemindAgenda.onLayout = function(agenda)
    cc:topLeft({ x = left, y = agenda.y - cc:size().h - margin })
  end
  spoon.RemindAgenda:setBottomLeft({ x = left, y = hc:topLeft().y - margin })

  -- the countdowns, stacked upwards from the bottom-right corner
  spoon.Countdown:setBottomRight({ x = f.x + f.w - margin, y = f.y + f.h - margin })
end
layoutDesktopWidgets()
widgetScreenWatcher = hs.screen.watcher.new(layoutDesktopWidgets):start()


print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> init.lua loaded - " .. os.date("%Y-%m-%d-%X"))
hs.alert.show("Hammerspoon config loaded")
local announcement = hs.sound.getByName("Blow")
if announcement then announcement:play() end
