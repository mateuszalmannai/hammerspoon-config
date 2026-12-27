local files = dofile("Spoons/DecisionTools.spoon/files.lua")

describe("files.resolve", function()
  it("maps a URL path to a path relative to the web folder", function()
    assert.are.equal("tools/pmi-tool.html", files.resolve("/tools/pmi-tool.html"))
    assert.are.equal("styles/styles.css", files.resolve("/styles/styles.css"))
  end)

  it("serves the panel for the root", function()
    assert.are.equal("panel.html", files.resolve("/"))
    assert.are.equal("panel.html", files.resolve(""))
  end)

  it("ignores the query string and fragment", function()
    assert.are.equal("tools/pmi-tool.html", files.resolve("/tools/pmi-tool.html?x=1#top"))
  end)

  it("decodes percent escapes", function()
    assert.are.equal("tools/a b.html", files.resolve("/tools/a%20b.html"))
  end)

  it("refuses paths that leave the web folder", function()
    assert.is_nil(files.resolve("/../init.lua"))
    assert.is_nil(files.resolve("/tools/../../init.lua"))
    assert.is_nil(files.resolve("/tools/%2e%2e/%2e%2e/init.lua"))
    assert.is_nil(files.resolve("/tools/..\\init.lua"))
  end)

  it("refuses hidden files and empty segments", function()
    assert.is_nil(files.resolve("/.git/config"))
    assert.is_nil(files.resolve("//etc/passwd"))
    assert.is_nil(files.resolve("/tools/\0.html"))
  end)
end)

describe("files.mimeType", function()
  it("knows the types the tools use", function()
    assert.are.equal("text/html; charset=utf-8", files.mimeType("tools/pmi-tool.html"))
    assert.are.equal("text/css; charset=utf-8", files.mimeType("styles/styles.css"))
    assert.are.equal("text/javascript; charset=utf-8", files.mimeType("utils/logger.js"))
    assert.are.equal("image/svg+xml", files.mimeType("x/Y.SVG"))
  end)

  it("falls back to binary", function()
    assert.are.equal("application/octet-stream", files.mimeType("README"))
  end)
end)

describe("files.toolPage", function()
  local link = '<link rel="stylesheet" href="../panel-theme.css">'
  local config = '<script src="../utils/app-config.js"></script>'
  local risk = "tools/risk-analysis-tool.html"

  local function count(text, part)
    local n, at = 0, 1
    while true do
      local from, to = text:find(part, at, true)
      if not from then return n end
      n, at = n + 1, to + 1
    end
  end

  it("links the panel's theme after a tool page's own styles", function()
    assert.are.equal("<head><style>a{}</style>" .. link .. "\n</head><body></body>",
      files.toolPage("tools/new-tool.html", "<head><style>a{}</style></head><body></body>"))
  end)

  it("leaves a page without a head as it is", function()
    assert.are.equal("<p>x</p>", files.toolPage("tools/x.html", "<p>x</p>"))
  end)

  it("leaves the panel and other files alone", function()
    local page = '<head></head><script src="a.js"></script>'
    assert.are.equal(page, files.toolPage("panel.html", page))
    assert.are.equal(page, files.toolPage("scripts/pmi-script.js", page))
    assert.are.equal(page, files.toolPage("tools/old/x.html", page))
  end)

  it("adds the missing app-config.js before the risk analysis page's scripts", function()
    assert.are.equal(config .. '\n<script src="a.js"></script><script src="b.js"></script>',
      files.toolPage(risk, '<script src="a.js"></script><script src="b.js"></script>'))
  end)

  it("doesn't add app-config.js when the risk analysis page loads it itself", function()
    local page = config .. '<script src="a.js"></script>'
    assert.are.equal(page, files.toolPage(risk, page))
  end)

  it("doesn't add app-config.js to other tools", function()
    local page = '<script src="a.js"></script>'
    assert.are.equal(page, files.toolPage("tools/pmi-tool.html", page))
  end)

  it("adds the scripts each tool needs after its own, in order", function()
    local function added(name)
      local body = files.toolPage("tools/" .. name .. "-tool.html", '<body><script src="a.js"></script></body>')
      local scripts = {}
      for src in body:match('<script src="a.js"></script>(.*)</body>$'):gmatch('<script src="%.%./([^"]+)"></script>') do
        scripts[#scripts + 1] = src
      end
      return table.concat(scripts, " ")
    end
    assert.are.equal("import-export-fixes.js restore-fixes.js sample-fixes.js keyboard-fixes.js pmi-fixes.js copy-markdown.js pmi-markdown.js",
      added("pmi"))
    assert.are.equal("import-export-fixes.js restore-fixes.js sample-fixes.js keyboard-fixes.js copy-markdown.js eisenhower-matrix-markdown.js", added("eisenhower-matrix"))
    assert.are.equal("import-export-fixes.js restore-fixes.js sample-fixes.js copy-markdown.js risk-analysis-markdown.js", added("risk-analysis"))
    assert.are.equal("import-export-fixes.js restore-fixes.js copy-markdown.js cost-benefit-markdown.js", added("cost-benefit"))
    assert.are.equal("import-export-fixes.js restore-fixes.js sample-fixes.js keyboard-fixes.js paired-comparison-fixes.js copy-markdown.js paired-comparison-markdown.js",
      added("paired-comparison"))
    assert.are.equal("import-export-fixes.js restore-fixes.js sample-fixes.js keyboard-fixes.js decision-matrix-fixes.js tool-dialogs.js copy-markdown.js decision-matrix-markdown.js",
      added("decision-matrix"))
    assert.are.equal("import-export-fixes.js sample-fixes.js pareto-toasts.js pareto-chart.js pareto-fixes.js tool-dialogs.js copy-markdown.js pareto-markdown.js",
      added("pareto"))
    assert.are.equal("history-fixes.js", added("history"))
    assert.are.equal("", added("new"))
  end)

  it("corrects the help texts of every copied tool page", function()
    local texts = dofile("Spoons/DecisionTools.spoon/texts.lua")
    local tools = 0
    for name, corrections in pairs(texts) do
      tools = tools + 1
      local rel = "tools/" .. name .. "-tool.html"
      local f = assert(io.open("Spoons/DecisionTools.spoon/web/" .. rel, "rb"))
      local page = f:read("a")
      f:close()
      local served = files.toolPage(rel, page)
      for _, correction in ipairs(corrections) do
        local old, new = correction[1], correction[2]
        assert.is_truthy(page:find(old, 1, true), name .. ": " .. old)
        assert.is_nil(served:find(old, 1, true), name .. ": " .. old)
        assert.is_truthy(served:find(new, 1, true), name .. ": " .. new)
      end
    end
    assert.are.equal(8, tools)
  end)

  it("works on every copied tool page", function()
    local names = { "cost-benefit", "decision-matrix", "eisenhower-matrix", "history",
      "paired-comparison", "pareto", "pmi", "risk-analysis" }
    for _, name in ipairs(names) do
      local rel = "tools/" .. name .. "-tool.html"
      local f = assert(io.open("Spoons/DecisionTools.spoon/web/" .. rel, "rb"))
      local body = files.toolPage(rel, f:read("a"))
      f:close()
      local at = body:find(link, 1, true)
      assert.is_truthy(at, name)
      assert.is_nil(body:find("<style", at, true), name)
      assert.is_nil(body:find("styles/styles.css", at, true), name)
      -- the history tool has no use for it
      assert.are.equal(name == "history" and 0 or 1, count(body, config), name)
    end
  end)
end)

describe("files.safeName", function()
  it("keeps ordinary export names", function()
    assert.are.equal("pmi-analysis-2026-10-31.json", files.safeName("pmi-analysis-2026-10-31.json"))
  end)

  it("drops folders and unsafe characters", function()
    assert.are.equal("passwd", files.safeName("../../etc/passwd"))
    assert.are.equal("a_b_.csv", files.safeName("a:b?.csv"))
  end)

  it("never returns an empty or hidden name", function()
    assert.are.equal("export", files.safeName(""))
    assert.are.equal("export", files.safeName(nil))
    assert.are.equal("_hidden", files.safeName(".hidden"))
  end)
end)

describe("files.uniquePath", function()
  it("returns the plain name when it is free", function()
    assert.are.equal("/d/x.json", files.uniquePath("/d", "x.json", function() return false end))
  end)

  it("numbers the name like a browser download", function()
    local taken = { ["/d/x.json"] = true, ["/d/x (1).json"] = true }
    assert.are.equal("/d/x (2).json", files.uniquePath("/d", "x.json", function(p) return taken[p] end))
  end)

  it("handles names without an extension", function()
    local taken = { ["/d/x"] = true }
    assert.are.equal("/d/x (1)", files.uniquePath("/d", "x", function(p) return taken[p] end))
  end)
end)
