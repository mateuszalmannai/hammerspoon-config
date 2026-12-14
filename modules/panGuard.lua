-- Card numbers (PANs) in text, so the clipboard history can leave them out.
--
-- A PAN here is 13 to 19 digits, written together or in groups split by
-- single spaces or dashes ("4111 1111 1111 1111", "4111-1111-…"), that starts
-- with a card network's digit (2 to 6) and passes the Luhn check. It's found
-- anywhere in the text, so a log line or an email with a card number in it
-- counts too. Digits run into letters or other digits don't count, so most
-- ids and hashes don't; a long numeric id can still pass by chance (about one
-- in ten that start with 2 to 6), which is why the history says when it
-- leaves something out.
--
-- Well-known public test PANs (the processors' and gateways' documented test
-- cards) aren't counted, so they can be kept and pasted again; add your own
-- with panGuard.addTestPANs (init.lua reads the git-ignored
-- local/test_pans.lua, format: local/test_pans.example.lua).
--
-- Plain Lua without hs, tested in spec/pan_guard_spec.lua.

local panGuard = {}

-- documented test card numbers of the card networks and common gateways
panGuard.testPANs = {}
for _, pan in ipairs({
  -- Visa
  "4111111111111111", "4012888888881881", "4222222222222", "4242424242424242",
  "4000056655665556", "4917610000000000", "4988438843884305", "4000000000000002",
  -- Mastercard
  "5555555555554444", "5105105105105100", "5454545454545454", "2223000048400011",
  "5200828282828210", "2222400070000005",
  -- American Express
  "378282246310005", "371449635398431", "378734493671000", "370000000000002",
  -- Discover
  "6011111111111117", "6011000990139424",
  -- Diners Club
  "30569309025904", "38520000023237", "36006666333344",
  -- JCB
  "3530111333300000", "3566002020360505", "3566111111111113",
}) do
  panGuard.testPANs[pan] = true
end

--- panGuard.addTestPANs(list)
--- Treats the PANs in list (spaces and dashes allowed) as test PANs too.
function panGuard.addTestPANs(list)
  for _, pan in ipairs(list or {}) do
    panGuard.testPANs[(tostring(pan):gsub("[%s%-]", ""))] = true
  end
end

--- panGuard.luhn(digits) -> bool
function panGuard.luhn(digits)
  local sum, double = 0, false
  for i = #digits, 1, -1 do
    local d = digits:byte(i) - 48
    if double then
      d = d * 2
      if d > 9 then d = d - 9 end
    end
    sum = sum + d
    double = not double
  end
  return sum % 10 == 0
end

local function isPAN(digits)
  return #digits >= 13 and #digits <= 19 and digits:match("^[2-6]") ~= nil and panGuard.luhn(digits)
end

--- panGuard.find(text) -> list of digit strings
--- The PANs in text, test PANs included, each once, in text order.
function panGuard.find(text)
  local found, seen = {}, {}
  if type(text) ~= "string" then return found end
  local function add(digits)
    if isPAN(digits) and not seen[digits] then
      seen[digits] = true
      found[#found + 1] = digits
    end
  end
  -- runs of digits, spaces and dashes not touching letters or other digits;
  -- two or more separators in a row end a piece, a single one splits groups
  for run in text:gmatch("%f[%w]%d[%d %-]*%f[^%w]") do
    for piece in (run .. "  "):gmatch("(.-)[ %-][ %-]+") do
      local groups = {}
      for g in piece:gmatch("%d+") do groups[#groups + 1] = g end
      -- every stretch of whole groups that's PAN-sized, e.g. a card number
      -- followed by the expiry date
      for i = 1, #groups do
        local digits = ""
        for j = i, #groups do
          digits = digits .. groups[j]
          if #digits > 19 then break end
          add(digits)
        end
      end
    end
  end
  return found
end

--- panGuard.realPANs(text) -> list
--- The PANs in text that aren't test PANs.
function panGuard.realPANs(text)
  local real = {}
  for _, pan in ipairs(panGuard.find(text)) do
    if not panGuard.testPANs[pan] then real[#real + 1] = pan end
  end
  return real
end

return panGuard
