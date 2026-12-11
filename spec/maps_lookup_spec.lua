-- The module only touches hs when the prompt is shown
_G.hs = _G.hs or {}
local mapsLookup = require("modules.mapsLookup")

describe("mapsLookup.oneLine", function()
  it("joins an address over several lines with commas", function()
    assert.are.equal("Example Corp, 1 Example Street, 12345 Exampletown",
      mapsLookup.oneLine("Example Corp\n  1 Example Street\r\n\n12345 Exampletown\n"))
  end)

  it("squeezes spaces and drops doubled commas", function()
    assert.are.equal("1 Example Street, Exampletown",
      mapsLookup.oneLine("  1  Example\tStreet,\n, Exampletown ,"))
  end)

  it("gives nil for blank or missing text", function()
    assert.is_nil(mapsLookup.oneLine(" \n\t\n"))
    assert.is_nil(mapsLookup.oneLine(""))
    assert.is_nil(mapsLookup.oneLine(nil))
  end)
end)

describe("mapsLookup.prefill", function()
  it("takes the selection before the clipboard", function()
    assert.are.equal("Exampletown", mapsLookup.prefill("Exampletown", "Othertown"))
  end)

  it("falls back to the clipboard without a selection", function()
    assert.are.equal("Othertown", mapsLookup.prefill(nil, "Othertown"))
    assert.are.equal("Othertown", mapsLookup.prefill("  ", "Othertown"))
  end)

  it("skips text too long for an address", function()
    assert.are.equal("Othertown", mapsLookup.prefill(string.rep("word ", 60), "Othertown"))
    assert.are.equal("", mapsLookup.prefill(nil, string.rep("x", 201)))
  end)

  it("counts characters, not bytes", function()
    local umlauts = string.rep("ä", 200)
    assert.are.equal(umlauts, mapsLookup.prefill(umlauts))
  end)

  it("is empty with nothing to offer", function()
    assert.are.equal("", mapsLookup.prefill(nil, nil))
    assert.are.equal("", mapsLookup.prefill())
  end)
end)

describe("mapsLookup.url", function()
  it("encodes the address as the query of a Maps search", function()
    assert.are.equal(
      "https://www.google.com/maps/search/?api=1&query=1%20Example%20Street%2C%20Exampletown",
      mapsLookup.url("1 Example Street\nExampletown"))
  end)

  it("encodes UTF-8 and reserved characters", function()
    assert.are.equal("https://www.google.com/maps/search/?api=1&query=Stra%C3%9Fe%201%2F2%20%26%20%23",
      mapsLookup.url("Straße 1/2 & #"))
  end)

  it("gives nil for blank text", function()
    assert.is_nil(mapsLookup.url("   "))
  end)
end)
