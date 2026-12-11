---@diagnostic disable: undefined-global
-- Look up an address on Google Maps in Brave: a promptPanel prompt, filled
-- with the selected text in the frontmost app or else the clipboard (an
-- address copied from an email, say, over several lines), all selected so
-- typing replaces it. Enter opens the Google Maps search for it in a new
-- Brave tab.
local mapsLookup = {}

mapsLookup.bundleID = "com.brave.Browser"
-- longer text (a whole email, say) isn't an address: start with an empty box
mapsLookup.maxPrefill = 200

-- An address as one line: its lines joined with ", ", spaces squeezed and
-- doubled commas dropped. nil when nothing is left.
function mapsLookup.oneLine(text)
  if type(text) ~= "string" then return nil end
  local parts = {}
  for line in (text .. "\n"):gmatch("([^\r\n]*)\r?\n") do
    line = line:gsub("%s+", " "):gsub("^[%s,]+", ""):gsub("[%s,]+$", "")
    if line ~= "" then parts[#parts + 1] = line end
  end
  if #parts == 0 then return nil end
  return table.concat(parts, ", ")
end

-- The text to start the prompt with: the first of the candidates that is an
-- address-sized one-liner once joined, or "".
function mapsLookup.prefill(...)
  for i = 1, select("#", ...) do
    local line = mapsLookup.oneLine((select(i, ...)))
    if line and utf8.len(line) and utf8.len(line) <= mapsLookup.maxPrefill then return line end
  end
  return ""
end

local function encode(s)
  return (s:gsub("[^%w%-%._~]", function(c) return string.format("%%%02X", c:byte()) end))
end

-- The Google Maps search for an address (Maps URLs, api=1), or nil if empty.
function mapsLookup.url(address)
  local line = mapsLookup.oneLine(address)
  if not line then return nil end
  return "https://www.google.com/maps/search/?api=1&query=" .. encode(line)
end

-- The selected text in the frontmost app, via accessibility (apps that don't
-- expose it give nil; the clipboard is left alone).
local function selectedText()
  local ok, text = pcall(function()
    local focused = hs.axuielement.systemWideElement():attributeValue("AXFocusedUIElement")
    return focused and focused:attributeValue("AXSelectedText")
  end)
  if ok and type(text) == "string" then return text end
  return nil
end

local prompt

function mapsLookup.toggle()
  local promptPanel = require("modules.promptPanel")
  prompt = prompt or promptPanel.new()
  if prompt:isVisible() then return prompt:hide() end
  prompt:ask({
    title = "Google Maps",
    placeholder = "Address or place",
    hint = "Enter opens it on Google Maps in Brave · Esc cancels",
    value = mapsLookup.prefill(selectedText(), hs.pasteboard.getContents()),
    onSubmit = function(text)
      local url = mapsLookup.url(text)
      if not url then return "Type an address or place" end
      hs.urlevent.openURLWithBundle(url, mapsLookup.bundleID)
    end,
  })
end

return mapsLookup
