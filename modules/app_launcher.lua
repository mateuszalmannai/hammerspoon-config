---@diagnostic disable: undefined-global
-- Apps: Hyper+⇧+letter launches or focuses an app, the letter being its
-- initial. Every app is on this one layer, and no app uses ⌘⌃⌥⇧ for its own
-- shortcuts, so these never shadow one (⌘⌥ and ⌘⇧ did: IntelliJ's ⌘⌥O,
-- Brave's ⌘⇧T). WezTerm has W, so WhatsApp gets A.
local hotkeyCheatsheet = require('modules.hotkeyCheatsheet')
local M = {}

local hyperShift = { "ctrl", "alt", "cmd", "shift" }

M.apps = {
  a = 'WhatsApp',
  b = 'Brave Browser',
  c = 'Fantastical',
  i = 'IntelliJ IDEA',
  m = 'MailMate',
  o = 'Microsoft Outlook',
  r = 'Rex',
  s = 'Strongbox',
  t = 'Microsoft Teams',
  w = 'WezTerm',
  y = 'Yubico Authenticator',
}

function M.bindAppHotkeys()
  -- load hs.application now: loading it in the first key press prints a
  -- "Loading extension" line, which fails the press if a killed `hs` command
  -- line session is still registered
  local application = hs.application
  hotkeyCheatsheet.group("Apps")
  for key, app in pairs(M.apps) do
    hotkeyCheatsheet.bindHotkey(hyperShift, key, function()
      application.launchOrFocus(app)
    end, "Launch or focus " .. app)
  end
end

return M
