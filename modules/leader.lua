---@diagnostic disable: undefined-global
-- Leader-key menu (RecursiveBinder): press Hyper+Space, then follow the
-- on-screen helper. Escape aborts. It holds the actions used too rarely for
-- a Hyper key of their own.
local hotkeyCheatsheet = require('modules.hotkeyCheatsheet')
local network = require('modules.network')
local misc = require('modules.misc_hotkeys')
local M = {}

local hyper = { "ctrl", "alt", "cmd" }

function M.bindLeader()
  hs.loadSpoon("RecursiveBinder")
  local rb = spoon.RecursiveBinder
  rb.escapeKey = { {}, "escape" }
  local key = rb.singleKey

  -- Spoons are loaded after this, so they're looked up when a key is pressed
  local keymap = {
    [key("c", "clipboard+")] = {
      [key("d", "copy date")] = misc.actions.copyDate,
      [key("e", "copy epoch hex")] = misc.actions.copyEpochHex,
      [key("v", "type clipboard")] = misc.actions.typeClipboard,
    },
    [key("s", "system+")] = {
      [key("z", "sleep")] = misc.actions.sleep,
      [key("k", "kill Dock")] = misc.actions.killDock,
      [key("t", "show time")] = misc.actions.showTime,
      [key("c", "big clock")] = function() spoon.AClock:toggleShow() end,
      [key("p", "network check")] = network.checkSpeed,
      [key("m", "mounted volumes")] = function()
        local mv = spoon.MountedVolumes
        if mv._watcher then mv.hide() else mv.show() end
      end,
    },
    [key("t", "timebutler+")] = {
      [key("o", "overview")] = function() spoon.TimebutlerStatus:showOverview() end,
      [key("s", "start clock")] = function() spoon.TimebutlerStatus:startClock() end,
      [key("p", "pause clock")] = function() spoon.TimebutlerStatus:pauseClock() end,
      [key("r", "resume clock")] = function() spoon.TimebutlerStatus:resumeClock() end,
      [key("x", "stop clock (asks)")] = function() spoon.TimebutlerStatus:stopClock() end,
      [key("b", "vacation balance")] = function() spoon.TimebutlerStatus:showBalance() end,
      [key("e", "recent entries")] = function() spoon.TimebutlerStatus:showEntries() end,
      [key("w", "toggle widget")] = function() spoon.TimebutlerStatus:toggle() end,
    },
    [key("h", "hammerspoon+")] = {
      [key("r", "reload")] = hs.reload,
      [key("c", "console")] = hs.toggleConsole,
    },
    [key("n", "notes+")] = {
      [key("o", "open inbox in Marked")] = function()
        hs.task.new("/opt/homebrew/bin/mk", nil, { hs.fs.pathToAbsolute(spoon.QuickNote.file) }):start()
      end,
    },
    [key("p", "pomodoro+")] = {
      [key("s", "stats")] = function() spoon.Cherry:stats() end,
    },
  }

  hotkeyCheatsheet.group("Leader menu")
  hotkeyCheatsheet.bindHotkey(hyper, "space", rb.recursiveBind(keymap),
    "Leader menu (clipboard, system, timebutler, hammerspoon, notes, pomodoro)")
  -- each leader action also gets its own row in the cheatsheet; the
  -- Hammerspoon ones (reload, console) go in its Hammerspoon section, next to
  -- Hyper+/, and the rest under Leader menu
  local own, rest = {}, {}
  for k, v in pairs(keymap) do
    if k[2] == "h" then own[k] = v else rest[k] = v end
  end
  hotkeyCheatsheet.describeKeymap(hyper, "space", rest)
  hotkeyCheatsheet.group("Hammerspoon")
  hotkeyCheatsheet.describeKeymap(hyper, "space", own)
end

return M
