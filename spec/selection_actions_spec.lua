local sa = require("modules.selectionActions")

local ticket = { name = "Ticket", pattern = "%f[%w](PROJ%-%d+)%f[^%w]", url = "https://jira.example.com/browse/{1}" }
local pr = { name = "PR", pattern = "%f[%w]([%w_.%-]+)#(%d+)%f[^%w]", url = "https://git.example.com/repos/{1}/pull-requests/{2}" }
local page = { name = "Page", pattern = "^(%d+)$", url = "https://wiki.example.com/?pageId={1}" }
local txid = { name = "txid", pattern = "^(%d+)$", url = "https://logs.example.com/q={1|rison}" }
local search = { name = "Search", pattern = "^([^\n]+)$", fallback = true,
  url = function(c) if #c[1] <= 20 then return "https://logs.example.com/s=" .. sa.encode(c[1]) end end }

local function urls(found)
  local list = {}
  for _, f in ipairs(found) do list[#list + 1] = f.url end
  return list
end

describe("selectionActions.matches", function()
  local rules = { ticket, pr, page, txid, search, sa.builtins[1] }

  it("opens a ticket key, trimmed, with its rule's name and match", function()
    assert.are.same({ { name = "Ticket", match = "PROJ-12", url = "https://jira.example.com/browse/PROJ-12" } },
      sa.matches("  PROJ-12\n", rules))
  end)

  it("finds every ticket in a sentence, each once, but not lookalikes", function()
    assert.are.same({ "https://jira.example.com/browse/PROJ-1", "https://jira.example.com/browse/PROJ-22" },
      urls(sa.matches("PROJ-1 and PROJ-22 (again PROJ-1), not XPROJ-3 or PROJ-4a", { ticket })))
  end)

  it("fills in several captures", function()
    assert.are.same({ "https://git.example.com/repos/my-repo/pull-requests/42" },
      urls(sa.matches("see my-repo#42", { pr })))
  end)

  it("offers every rule a bare number matches, and anchored rules only for the whole text", function()
    assert.are.same({ "https://wiki.example.com/?pageId=123456", "https://logs.example.com/q=%27123456%27" },
      urls(sa.matches("123456", { page, txid })))
    assert.are.same({}, sa.matches("order 123456", { page, txid }))
  end)

  it("uses the fallback only when nothing else matched, and skips a nil url", function()
    assert.are.same({ "https://logs.example.com/s=order%20abc" }, urls(sa.matches("order abc", rules)))
    assert.are.equal("Ticket", sa.matches("PROJ-7", rules)[1].name)
    assert.are.equal(1, #sa.matches("PROJ-7", rules))
    assert.are.same({}, sa.matches("a much longer text than twenty", { search }))
  end)

  it("opens links as they are, without trailing punctuation", function()
    assert.are.same({ "https://example.com/a?b=1&c=(2)" },
      urls(sa.matches("Look at https://example.com/a?b=1&c=(2).", { sa.builtins[1] })))
  end)

  it("finds nothing in empty, missing or huge text", function()
    assert.are.same({}, sa.matches("   ", rules))
    assert.are.same({}, sa.matches(nil, rules))
    assert.are.same({}, sa.matches(string.rep("PROJ-1 ", 1000), rules))
  end)
end)

describe("selectionActions.expand", function()
  it("URL-encodes captures and quotes them for Rison on request", function()
    assert.are.equal("q=a%20b%2Fc", sa.expand("q={1}", { [0] = "x", "a b/c" }))
    assert.are.equal("q=%27it%21%27s%21%21%27", sa.expand("q={1|rison}", { "it's!" }))
    assert.are.equal("m=whole", sa.expand("m={0}", { [0] = "whole" }))
  end)
end)

describe("selectionActions.trimLink", function()
  it("drops trailing punctuation and unmatched closing brackets", function()
    assert.are.equal("https://e.com/x", sa.trimLink("https://e.com/x)."))
    assert.are.equal("https://e.com/wiki/A_(b)", sa.trimLink("https://e.com/wiki/A_(b)"))
    assert.are.equal("https://e.com/x", sa.trimLink("https://e.com/x],"))
  end)
end)
