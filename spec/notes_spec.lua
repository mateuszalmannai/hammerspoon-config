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

describe("notes.fullTextTerm", function()
  it("is nil for a name search", function()
    assert.is_nil(notes.fullTextTerm("chai"))
    assert.is_nil(notes.fullTextTerm(""))
    assert.is_nil(notes.fullTextTerm(" /chai"))
  end)

  it("is the trimmed text after the prefix", function()
    assert.are.equal("masala chai", notes.fullTextTerm("/ masala chai "))
    assert.are.equal("", notes.fullTextTerm("/"))
  end)
end)

describe("notes.rgArgs", function()
  it("searches the text as plain text in the notes, skipping the skipped folders", function()
    local args = notes.rgArgs("a.b", ROOT)
    assert.are.same({ "--regexp", "a.b", ROOT }, { args[#args - 2], args[#args - 1], args[#args] })
    local joined = table.concat(args, " ")
    assert.truthy(joined:find("--fixed-strings", 1, true))
    assert.truthy(joined:find("--iglob *.md", 1, true))
    assert.truthy(joined:find("--glob !graphify-out/", 1, true))
    assert.truthy(joined:find("--glob !node_modules/", 1, true))
  end)

  it("passes a term starting with a dash as the pattern", function()
    local args = notes.rgArgs("-v", ROOT)
    assert.are.same({ "--regexp", "-v" }, { args[#args - 2], args[#args - 1] })
  end)
end)

describe("notes.parseMatches", function()
  it("reads path, line and the trimmed matching line", function()
    local out = ROOT .. "/Cooking/Chai.md\0" .. "12:  Use   masala chai\n"
      .. ROOT .. "/a:b.md\0" .. "3:x: y\n"
    assert.are.same({
      { path = ROOT .. "/Cooking/Chai.md", line = 12, snippet = "Use masala chai" },
      { path = ROOT .. "/a:b.md", line = 3, snippet = "x: y" },
    }, notes.parseMatches(out))
  end)

  it("shortens a long line and drops one that isn't UTF-8", function()
    local long = string.rep("ä", 250)
    local m = notes.parseMatches(ROOT .. "/a.md\0" .. "1:" .. long .. "\n" .. ROOT .. "/b.md\0" .. "2:\255\n")
    assert.are.equal(string.rep("ä", 200) .. "…", m[1].snippet)
    assert.is_nil(m[2].snippet)
  end)

  it("reads nothing from empty output", function()
    assert.are.same({}, notes.parseMatches(""))
  end)
end)

describe("notes.items for full-text matches", function()
  it("puts the matching line after the folder and keeps the line number", function()
    local items = notes.items({ { path = ROOT .. "/Cooking/Chai.md", line = 12, snippet = "masala chai" } }, ROOT)
    assert.are.equal("Cooking · masala chai", items[1].detail)
    assert.are.equal(12, items[1].line)
  end)

  it("shows only the line for a note at the top", function()
    local items = notes.items({ { path = ROOT .. "/Chai.md", line = 1, snippet = "masala chai" } }, ROOT)
    assert.are.equal("masala chai", items[1].detail)
  end)
end)
