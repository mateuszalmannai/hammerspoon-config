-- The module only touches hs when the panel is shown
_G.hs = _G.hs or {}
local notes = require("modules.notes")

local ROOT = "/Users/me/notes"

describe("notes.skipDir", function()
  it("skips hidden and listed folders", function()
    assert.is_true(notes.skipDir(".git"))
    assert.is_true(notes.skipDir(".obsidian"))
    assert.is_true(notes.skipDir("graphify-out"))
    assert.is_true(notes.skipDir("node_modules"))
  end)

  it("keeps other folders", function()
    assert.is_false(notes.skipDir("periodic"))
    assert.is_false(notes.skipDir("Two Words"))
  end)
end)

describe("notes.isNote", function()
  it("takes Markdown files", function()
    assert.is_true(notes.isNote("Recipes.md"))
    assert.is_true(notes.isNote("README.MD"))
  end)

  it("leaves out other and hidden files", function()
    assert.is_false(notes.isNote("image.png"))
    assert.is_false(notes.isNote("notes.md.bak"))
    assert.is_false(notes.isNote(".draft.md"))
  end)
end)

describe("notes.items", function()
  local t1 = os.time({ year = 2026, month = 9, day = 10, hour = 12 })
  local t2 = os.time({ year = 2026, month = 12, day = 1, hour = 12 })

  it("shows the name without .md, the folder and the date", function()
    local items = notes.items({ { path = ROOT .. "/Spaces/Cooking/Chai.md", modified = t1 } }, ROOT)
    assert.are.same({
      text = "Chai",
      detail = "Spaces/Cooking",
      combo = "2026-09-10",
      key = "Spaces/Cooking/Chai.md",
      path = ROOT .. "/Spaces/Cooking/Chai.md",
      modified = t1,
    }, items[1])
  end)

  it("has no folder for a note at the top", function()
    local items = notes.items({ { path = ROOT .. "/README.md", modified = t1 } }, ROOT .. "/")
    assert.are.equal("README", items[1].text)
    assert.is_nil(items[1].detail)
    assert.are.equal("README.md", items[1].key)
  end)

  it("lists the newest first, then by path", function()
    local items = notes.items({
      { path = ROOT .. "/b.md", modified = t1 },
      { path = ROOT .. "/a.md", modified = t1 },
      { path = ROOT .. "/c.md", modified = t2 },
    }, ROOT)
    assert.are.same({ "c", "a", "b" }, { items[1].text, items[2].text, items[3].text })
  end)

  it("keeps a dot in the name", function()
    assert.are.equal("v1.2 notes", notes.items({ { path = ROOT .. "/v1.2 notes.md" } }, ROOT)[1].text)
  end)
end)
