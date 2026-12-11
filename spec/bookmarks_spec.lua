-- The module only touches hs when the panel is shown
_G.hs = _G.hs or {}
local bookmarks = require("modules.bookmarks")

local HOME = "/Users/me"

describe("bookmarks.parseLine", function()
  local function line(s) return bookmarks.parseLine(s, HOME) end

  it("reads name, address and tags", function()
    assert.are.same({ name = "ci", target = "https://ci.example.org", tags = { "work", "build" }, url = true },
      line("ci   https://ci.example.org #work build"))
  end)

  it("keeps a # inside the address", function()
    local b = line("logs https://logs.example.org/app#/discover?_g=(a:!t) #oncall")
    assert.are.equal("https://logs.example.org/app#/discover?_g=(a:!t)", b.target)
    assert.are.same({ "oncall" }, b.tags)
  end)

  it("drops the # of every tag", function()
    assert.are.same({ "FRITZ", "PI" }, line("g http://192.168.1.2:3000/d #FRITZ #PI").tags)
  end)

  it("allows spaces in the name", function()
    local b = line("Two Words https://example.org/x #ai")
    assert.are.equal("Two Words", b.name)
    assert.are.equal("https://example.org/x", b.target)
  end)

  it("reads bookmarks without tags", function()
    assert.are.same({ name = "roadmap", target = "https://example.org/r", tags = {}, url = true },
      line("roadmap https://example.org/r"))
  end)

  it("reads paths, plain and quoted, with or without escaped spaces", function()
    assert.are.same({ name = "docs", target = "/Users/me/Documents", tags = { "FILES" }, url = false },
      line("docs  /Users/me/Documents #FILES"))
    assert.are.equal("/Users/me/A B/C D", line([[x "/Users/me/A\ B/C\ D" #FILES]]).target)
    assert.are.equal("/Users/me/A B (2)/C", line([[x "/Users/me/A B (2)/C" #FILES]]).target)
    assert.are.same({ "FILES", "AI" }, line([[x "/Users/me/A B" #FILES #AI]]).tags)
  end)

  it("expands ~/", function()
    assert.are.equal("/Users/me/Downloads", line("dl ~/Downloads").target)
  end)

  it("reads headings, with or without a space after the #", function()
    assert.are.same({ heading = "PCI" }, line("# PCI"))
    assert.are.same({ heading = "JIRA Boards" }, line("#JIRA Boards"))
  end)

  it("skips blank lines and lines without an address", function()
    assert.is_nil(line(""))
    assert.is_nil(line("   "))
    assert.is_nil(line("#"))
    assert.is_nil(line("just some words"))
    assert.is_nil(line([[x "/unclosed]]))
  end)
end)

describe("bookmarks.parse", function()
  local text = table.concat({
    "ci https://ci.example.org/ #work ci",
    "",
    "#Boards",
    "board https://example.org/board?x=1#top #work Jira",
    "# Files",
    [[docs "/Users/me/My Docs" #FILES]],
    "other /opt/data #FILES",
  }, "\n")

  local items = bookmarks.parse(text, HOME)

  it("lists the bookmarks in file order under their headings", function()
    local got = {}
    for i, it in ipairs(items) do got[i] = { it.text, it.group } end
    assert.are.same({ { "ci" }, { "board", "Boards" }, { "docs", "Files" }, { "other", "Files" } }, got)
  end)

  it("shows a short address, with ~ for home", function()
    assert.are.equal("ci.example.org", items[1].detail)
    assert.are.equal("~/My Docs", items[3].detail)
    assert.are.equal("/opt/data", items[4].detail)
  end)

  it("searches the address without its query and fragment", function()
    assert.are.equal("example.org/board?x=1#top", items[2].detail)
    assert.are.equal("example.org/board", items[2].key)
  end)

  it("shows the tags, shortened when long, and searches all of them", function()
    assert.are.equal("work ci", items[1].combo)
    local long = bookmarks.parse("x https://e.org #change password via VPN oncall work", HOME)[1]
    assert.are.equal("change password via VPN oncall work", long.tags)
    assert.are.equal(32, utf8.len(long.combo))
    assert.are.equal("…", long.combo:sub(-3))
  end)

  it("has no tag column for untagged bookmarks", function()
    assert.is_nil(bookmarks.parse("x https://e.org", HOME)[1].combo)
  end)

  it("tells web addresses from paths", function()
    assert.is_true(items[1].url)
    assert.is_false(items[3].url)
    assert.are.equal("/Users/me/My Docs", items[3].target)
  end)
end)
