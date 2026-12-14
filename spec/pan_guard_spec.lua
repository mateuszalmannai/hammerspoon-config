local panGuard = require("modules.panGuard")

-- a number with its Luhn check digit appended, so no real-looking PAN is
-- written down here
local function withCheck(body)
  for d = 0, 9 do
    if panGuard.luhn(body .. d) then return body .. d end
  end
end

local pan = withCheck("455673758689985")        -- 16 digits, Visa-like
local amex = withCheck("37144963539843")         -- 15 digits

describe("panGuard.luhn", function()
  it("accepts valid and rejects changed numbers", function()
    assert.is_true(panGuard.luhn("4111111111111111"))
    assert.is_true(panGuard.luhn(pan))
    assert.is_false(panGuard.luhn("4111111111111112"))
  end)

  it("holds for every built-in test PAN", function()
    for testPAN in pairs(panGuard.testPANs) do
      assert.is_true(panGuard.luhn(testPAN), testPAN)
    end
  end)
end)

describe("panGuard.find", function()
  local function grouped(p, sep)
    return p:sub(1, 4) .. sep .. p:sub(5, 8) .. sep .. p:sub(9, 12) .. sep .. p:sub(13)
  end

  it("finds a PAN written together, in groups of four, or with dashes", function()
    assert.are.same({ pan }, panGuard.find(pan))
    assert.are.same({ pan }, panGuard.find(grouped(pan, " ")))
    assert.are.same({ pan }, panGuard.find(grouped(pan, "-")))
  end)

  it("finds it inside other text, next to an expiry date, and finds several", function()
    assert.are.same({ pan }, panGuard.find("card: " .. grouped(pan, " ") .. " 12 27, cvv 123"))
    assert.are.same({ pan, amex }, panGuard.find("a=" .. pan .. "\nb=" .. amex))
  end)

  it("ignores digits run into letters or more digits", function()
    assert.are.same({}, panGuard.find("id" .. pan))
    assert.are.same({}, panGuard.find(pan .. "abc"))
    assert.are.same({}, panGuard.find("9" .. pan))
  end)

  it("ignores numbers that aren't card-shaped", function()
    assert.are.same({}, panGuard.find("4111111111111112"))           -- fails Luhn
    assert.are.same({}, panGuard.find(withCheck("911111111111111"))) -- no card network starts with 9
    assert.are.same({}, panGuard.find(withCheck("41111111111")))     -- 12 digits
    assert.are.same({}, panGuard.find("2026-12-14 10:43:01"))
    assert.are.same({}, panGuard.find(pan:sub(1, 8) .. "  " .. pan:sub(9)))  -- split by two spaces
  end)

  it("handles nil and empty text", function()
    assert.are.same({}, panGuard.find(nil))
    assert.are.same({}, panGuard.find(""))
  end)
end)

describe("panGuard.realPANs", function()
  it("leaves out the documented test PANs", function()
    assert.are.same({}, panGuard.realPANs("4111 1111 1111 1111"))
    assert.are.same({}, panGuard.realPANs("5555-5555-5555-4444 and 378282246310005"))
    assert.are.same({ pan }, panGuard.realPANs("4111111111111111 " .. pan))
  end)

  it("leaves out added test PANs, spaces and dashes allowed", function()
    local own = withCheck("400000000000001")
    assert.are.same({ own }, panGuard.realPANs(own))
    panGuard.addTestPANs({ own:sub(1, 4) .. " " .. own:sub(5, 8) .. "-" .. own:sub(9) })
    assert.are.same({}, panGuard.realPANs(own))
  end)
end)
