-- The module only touches hs when the panel is shown
_G.hs = _G.hs or {}
local braveHistory = require("modules.braveHistory")
local searchPanel = require("modules.searchPanel")

-- sqlite3 -ascii output: fields split by 0x1F, rows by 0x1E
local function rows(list)
  local out = {}
  for _, r in ipairs(list) do out[#out + 1] = table.concat(r, "\31") .. "\30" end
  return table.concat(out)
end

local function at(y, mo, d, h, mi)
  return os.time({ year = y, month = mo, day = d, hour = h, min = mi or 0, sec = 0 })
end

describe("braveHistory.shortURL", function()
  it("drops the scheme, www. and a lone trailing slash", function()
    assert.are.equal("example.org", braveHistory.shortURL("https://www.example.org/"))
    assert.are.equal("example.org/a/b/", braveHistory.shortURL("http://example.org/a/b/"))
  end)

  it("keeps other schemes", function()
    assert.are.equal("file:///Users/x/a.html", braveHistory.shortURL("file:///Users/x/a.html"))
  end)

  it("cuts long addresses at a character boundary", function()
    local url = "https://example.org/" .. string.rep("ä", 300)
    local s = braveHistory.shortURL(url)
    assert.is_truthy(utf8.len(s))
    assert.are.equal(160, utf8.len(s))
    assert.are.equal("…", s:sub(-3))
  end)

  it("replaces invalid UTF-8", function()
    assert.are.equal("example.org/a?b", braveHistory.shortURL("https://example.org/a\255b"))
  end)
end)

describe("braveHistory.age", function()
  local now = at(2026, 12, 11, 15, 30)

  it("is 'now' within a minute and minutes within the hour", function()
    assert.are.equal("now", braveHistory.age(now - 20, now))
    assert.are.equal("12m", braveHistory.age(now - 12 * 60, now))
  end)

  it("is the time today", function()
    assert.are.equal("09:05", braveHistory.age(at(2026, 12, 11, 9, 5), now))
  end)

  it("is 'yesterday', then the weekday within a week", function()
    assert.are.equal("yesterday", braveHistory.age(at(2026, 12, 10, 23, 59), now))
    assert.are.equal(os.date("%a", at(2026, 12, 6, 10)), braveHistory.age(at(2026, 12, 6, 10), now))
  end)

  it("is the date after a week, with the year when it's another one", function()
    assert.are.equal("3 " .. os.date("%b", at(2026, 11, 3, 10)), braveHistory.age(at(2026, 11, 3, 10), now))
    assert.are.equal("3 " .. os.date("%b", at(2025, 11, 3, 10)) .. " 2025",
      braveHistory.age(at(2025, 11, 3, 10), now))
  end)

  it("counts days across a daylight-saving change", function()
    local after = at(2026, 3, 30, 10)
    assert.are.equal("yesterday", braveHistory.age(at(2026, 3, 29, 1), after))
  end)
end)

describe("braveHistory.parse", function()
  local now = at(2026, 12, 11, 15, 30)

  it("makes a panel item per row, in order", function()
    local items = braveHistory.parse(rows({
      { "https://example.org/a", "Page A", "3", tostring(now - 300) },
      { "https://www.example.com/", "Page B", "1", tostring(at(2026, 12, 11, 9)) },
    }), now)
    assert.are.same({
      { text = "Page A", detail = "example.org/a", combo = "5m", url = "https://example.org/a",
        visited = now - 300, key = "example.org/a" },
      { text = "Page B", detail = "example.com", combo = "09:00", url = "https://www.example.com/",
        visited = at(2026, 12, 11, 9), key = "example.com" },
    }, items)
  end)

  it("searches the address without its query and fragment", function()
    local items = braveHistory.parse(rows({ { "https://e.org/p?utm=x#top", "T", "1", tostring(now) } }), now)
    assert.are.equal("e.org/p?utm=x#top", items[1].detail)
    assert.are.equal("e.org/p", items[1].key)
  end)

  it("uses the address when a page has no title", function()
    local items = braveHistory.parse(rows({ { "https://example.org/x", "", "1", tostring(now) } }), now)
    assert.are.equal("example.org/x", items[1].text)
  end)

  it("tidies whitespace in titles", function()
    local items = braveHistory.parse(rows({ { "https://e.org", "  A \n  B ", "1", tostring(now) } }), now)
    assert.are.equal("A B", items[1].text)
  end)

  it("keeps tabs and other separators that aren't the field ones", function()
    local items = braveHistory.parse(rows({ { "https://e.org", "A\tB | C", "1", tostring(now) } }), now)
    assert.are.equal("A B | C", items[1].text)
  end)

  it("skips malformed rows and returns nothing for no output", function()
    assert.are.same({}, braveHistory.parse("", now))
    assert.are.same({}, braveHistory.parse(nil, now))
    local items = braveHistory.parse("garbage\30" .. rows({ { "", "x", "1", "5" }, { "https://e.org", "ok", "1", "x" } }), now)
    assert.are.same({}, items)
  end)
end)

describe("searchPanel payload options", function()
  local items = {
    { text = "Lua manual", detail = "lua.org/manual", combo = "dec" },
    { text = "Hammerspoon docs", detail = "hammerspoon.org/docs", combo = "nov" },
    { text = "Busted", detail = "lunarmodules.github.io/busted", combo = "oct" },
  }

  local function payload(opts, query)
    local p = searchPanel.new(opts)
    p:setItemsQuietly(items)
    p.query = query
    return p:payload().items
  end

  it("searches the detail line by default and passes it on", function()
    local shown = payload({}, "lunarmod")
    assert.are.equal(1, #shown)
    assert.are.equal("Busted", shown[1].text)
    assert.are.equal("lunarmodules.github.io/busted", shown[1].detail)
  end)

  it("searches only the given fields", function()
    assert.are.equal(1, #payload({}, "dec"))
    assert.are.equal(0, #payload({ fields = function(it) return { it.text, it.detail } end }, "dec"))
  end)

  it("draws at most maxRows rows", function()
    assert.are.equal(3, #payload({}, ""))
    assert.are.equal(2, #payload({ maxRows = 2 }, ""))
  end)
end)

describe("braveHistory.tabItems", function()
  -- AppleScript's { window ids, titles, URLs, tab ids }, a list per window
  local data = {
    { "11", "22" },
    { { "Front page", "" }, { "Docs  -\n  Example" } },
    { { "https://www.example.org/", "https://example.org/blank?x=1" }, { "https://docs.example.org/a#b" } },
    { { "101", "102" }, { "201" } },
  }

  it("lists every tab, the front window first", function()
    local items = braveHistory.tabItems(data)
    assert.are.equal(3, #items)
    assert.are.same({
      text = "Front page",
      detail = "example.org",
      combo = "tab",
      group = "Open tabs",
      url = "https://www.example.org/",
      key = "example.org",
      windowID = "11",
      tabID = "101",
      tab = true,
    }, items[1])
    assert.are.same({ "22", "201" }, { items[3].windowID, items[3].tabID })
  end)

  it("puts the title on one line, or shows the address without one", function()
    local items = braveHistory.tabItems(data)
    assert.are.equal("example.org/blank?x=1", items[2].text)
    assert.are.equal("example.org/blank", items[2].key)
    assert.are.equal("Docs - Example", items[3].text)
  end)

  it("copes with no windows or a failed read", function()
    assert.are.same({}, braveHistory.tabItems({ {}, {}, {}, {} }))
    assert.are.same({}, braveHistory.tabItems(nil))
  end)
end)

describe("braveHistory.merge", function()
  local function tab(url) return { url = url, tab = true, group = "Open tabs" } end
  local function page(url) return { url = url } end

  it("lists the tabs first and leaves out history pages open in a tab", function()
    local merged = braveHistory.merge({ tab("https://a.example.org/") },
      { page("https://b.example.org/"), page("https://a.example.org/") })
    assert.are.same({ "https://a.example.org/", "https://b.example.org/" }, { merged[1].url, merged[2].url })
    assert.are.equal(2, #merged)
    assert.are.equal("History", merged[2].group)
  end)

  it("has no headings without open tabs", function()
    local history = { page("https://b.example.org/") }
    history[1].group = "History"   -- left from an opening with tabs
    assert.is_nil(braveHistory.merge({}, history)[1].group)
  end)

  it("shows the tabs while the history is loading, and nothing to show as loading", function()
    local tabs = { tab("https://a.example.org/") }
    assert.are.equal(tabs, braveHistory.merge(tabs, nil))
    assert.is_nil(braveHistory.merge({}, nil))
  end)
end)
