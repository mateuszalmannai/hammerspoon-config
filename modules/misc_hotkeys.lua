---@diagnostic disable: undefined-global
local hotkeyCheatsheet = require('modules.hotkeyCheatsheet')
local M = {}

local hyper = { "ctrl", "alt", "cmd" }

-- Actions shared by the hotkeys below and the leader menu (modules/leader.lua)
M.actions = {
  killDock = function()
    local _, status = hs.execute("killall Dock")
    local message = "Killed Dock: " .. tostring(status)
    hs.alert.show(message)
  end,
  showTime = function()
    hs.alert.show(os.date("%X"))
  end,
  copyEpochHex = function()
    hs.pasteboard.setContents(string.format("%x", os.time()):upper())
  end,
  copyDate = function()
    hs.pasteboard.setContents(os.date("%Y-%m-%d-"))
  end,
  typeClipboard = function()
    hs.eventtap.keyStrokes(hs.pasteboard.getContents())
  end,
  lockScreen = function()
    hs.caffeinate.lockScreen()
  end,
  sleep = function()
    hs.caffeinate.systemSleep()
  end,
}

function M.bindMiscHotkeys()
  hotkeyCheatsheet.group("Hammerspoon")
  -- Hyper+/ is help: the panel listing every hotkey. Reload, console and the other system
  -- and clipboard actions are in the leader menu (modules/leader.lua).
  hotkeyCheatsheet.bindToggle(hyper, "/", "Show or hide the searchable list of every hotkey (cheatsheet)")
  hotkeyCheatsheet.group("Tools")
  hotkeyCheatsheet.bindHotkey(hyper, "l", M.actions.lockScreen, "Lock screen")
end

return M
