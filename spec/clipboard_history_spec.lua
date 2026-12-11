-- The module only touches hs when recording or showing the panel
_G.hs = _G.hs or {}
local clipboardHistory = require("modules.clipboardHistory")

local NOW = os.time({ year = 2026, month = 12, day = 11, hour = 12 })

describe("clipboardHistory.isConcealed", function()
  it("skips what password managers mark as concealed or transient", function()
    assert.is_true(clipboardHistory.isConcealed({ "public.utf8-plain-text", "org.nspasteboard.ConcealedType" }))
    assert.is_true(clipboardHistory.isConcealed({ "org.nspasteboard.TransientType" }))
    assert.is_true(clipboardHistory.isConcealed({ "com.agilebits.onepassword", "public.utf8-plain-text" }))
  end)

  it("keeps plain text", function()
    assert.is_false(clipboardHistory.isConcealed({ "public.utf8-plain-text", "NSStringPboardType" }))
    assert.is_false(clipboardHistory.isConcealed(nil))
  end)
end)

describe("clipboardHistory.push", function()
  local function texts(list)
    local out = {}
    for i, e in ipairs(list) do out[i] = e.text end
    return out
  end

  it("adds the newest first", function()
    local list = {}
    clipboardHistory.push(list, "one", NOW - 10)
    clipboardHistory.push(list, "two", NOW)
    assert.are.same({ "two", "one" }, texts(list))
    assert.are.equal(NOW, list[1].copied)
  end)

  it("moves text copied again to the top", function()
    local list = {}
    for _, t in ipairs({ "a", "b", "a" }) do clipboardHistory.push(list, t, NOW) end
    assert.are.same({ "a", "b" }, texts(list))
  end)

  it("keeps at most max entries", function()
    local list = {}
    for _, t in ipairs({ "a", "b", "c", "d" }) do clipboardHistory.push(list, t, NOW, 3) end
    assert.are.same({ "d", "c", "b" }, texts(list))
  end)

  it("leaves out blank, missing and oversized text", function()
    local list = {}
    clipboardHistory.push(list, "  \n\t", NOW)
    clipboardHistory.push(list, nil, NOW)
    clipboardHistory.push(list, string.rep("x", clipboardHistory.maxBytes + 1), NOW)
    assert.are.same({}, list)
  end)
end)

describe("clipboardHistory.items", function()
  it("shows one-line text with no detail", function()
    local item = clipboardHistory.items({ { text = "https://example.org/a", copied = NOW - 120 } }, NOW)[1]
    assert.are.equal("https://example.org/a", item.text)
    assert.is_nil(item.detail)
    assert.are.equal("2m", item.combo)
  end)

  it("puts several lines on one and counts them", function()
    local item = clipboardHistory.items({ { text = "  first line\n\tsecond  line\n", copied = NOW } }, NOW)[1]
    assert.are.equal("first line second line", item.text)
    assert.are.equal("first line second line", item.search)
    assert.are.equal("2 lines · 27 characters", item.detail)
  end)

  it("counts characters, not bytes, with thousands separators", function()
    local text = string.rep("ä", 1500) .. "\nx"
    assert.are.equal("2 lines · 1,502 characters",
      clipboardHistory.items({ { text = text, copied = NOW } }, NOW)[1].detail)
  end)

  it("cuts long text for the row", function()
    local item = clipboardHistory.items({ { text = string.rep("ü", 500), copied = NOW } }, NOW)[1]
    assert.are.equal(300, utf8.len(item.text))
  end)
end)
