-- Plain-Lua helpers for DecisionTools (no hs.*), so they can be tested outside
-- Hammerspoon; see spec/decision_tools_files_spec.lua.

local files = {}

-- Corrected help texts per tool, from the file next to this one
local TEXTS = dofile(debug.getinfo(1, "S").source:match("^@(.*/)") .. "texts.lua")

-- The file under web/ that a request path refers to, or nil if it isn't one
-- the panel may serve: anything that would leave web/ (..), hidden files
-- (.git) and odd characters are refused. "/" is the panel itself.
function files.resolve(urlPath)
    local path = (urlPath or ""):gsub("[?#].*$", "")
    path = path:gsub("%%(%x%x)", function(hex) return string.char(tonumber(hex, 16)) end)
    if path == "" or path == "/" then return "panel.html" end
    if path:find("[%z\\]") then return nil end
    path = path:gsub("^/", "")
    for segment in (path .. "/"):gmatch("(.-)/") do
        if segment == "" or segment:sub(1, 1) == "." then return nil end
    end
    return path
end

local types = {
    html = "text/html; charset=utf-8",
    css = "text/css; charset=utf-8",
    js = "text/javascript; charset=utf-8",
    json = "application/json; charset=utf-8",
    svg = "image/svg+xml",
    png = "image/png",
    ico = "image/x-icon",
}

function files.mimeType(path)
    local ext = path:match("%.([^./]+)$")
    return types[ext and ext:lower()] or "application/octet-stream"
end

local THEME = '<link rel="stylesheet" href="../panel-theme.css">\n'
local APP_CONFIG = '<script src="../utils/app-config.js"></script>\n'

-- Our scripts that each tool page needs, in this order
local IMPORT_EXPORT, RESTORE, DIALOGS = "import-export-fixes.js", "restore-fixes.js", "tool-dialogs.js"
local KEYBOARD, SAMPLES, COPY = "keyboard-fixes.js", "sample-fixes.js", "copy-markdown.js"
local SCRIPTS = {
    ["pmi"] = { IMPORT_EXPORT, RESTORE, SAMPLES, KEYBOARD, "pmi-fixes.js", COPY, "pmi-markdown.js" },
    ["eisenhower-matrix"] = { IMPORT_EXPORT, RESTORE, SAMPLES, KEYBOARD, COPY, "eisenhower-matrix-markdown.js" },
    ["paired-comparison"] = { IMPORT_EXPORT, RESTORE, SAMPLES, KEYBOARD, "paired-comparison-fixes.js",
        COPY, "paired-comparison-markdown.js" },
    ["decision-matrix"] = { IMPORT_EXPORT, RESTORE, SAMPLES, KEYBOARD, "decision-matrix-fixes.js", DIALOGS,
        COPY, "decision-matrix-markdown.js" },
    ["pareto"] = { IMPORT_EXPORT, SAMPLES, "pareto-toasts.js", "pareto-chart.js", "pareto-fixes.js", DIALOGS,
        COPY, "pareto-markdown.js" },
    ["risk-analysis"] = { IMPORT_EXPORT, RESTORE, SAMPLES, COPY, "risk-analysis-markdown.js" },
    ["cost-benefit"] = { IMPORT_EXPORT, RESTORE, COPY, "cost-benefit-markdown.js" },
    ["history"] = { "history-fixes.js" },
}

-- `body` with `text` inserted before the first `marker`, or unchanged without one
local function insertBefore(body, marker, text)
    local at = body:find(marker, 1, true)
    return at and body:sub(1, at - 1) .. text .. body:sub(at) or body
end

-- `body` with every `old` replaced by `new`, both taken literally
local function replaceAll(body, old, new)
    local parts, from = {}, 1
    while true do
        local first, last = body:find(old, from, true)
        if not first then break end
        parts[#parts + 1] = body:sub(from, first - 1) .. new
        from = last + 1
    end
    return table.concat(parts) .. body:sub(from)
end

-- A tool page (tools/*.html) adapted to the panel as it is served, so the copied
-- files stay unchanged; anything else comes back as it is.
--   - panel-theme.css is linked at the end of <head>, after the page's own styles
--   - the risk analysis page doesn't load utils/app-config.js, which its script
--     can't start without: add it before the page's scripts, unless it's there
--   - the Pareto script calls a function it doesn't define: pareto-toasts.js adds it
--   - the Pareto chart cuts off and overlaps its labels: pareto-chart.js draws it
--   - Pareto and the decision matrix ask with system dialogs: tool-dialogs.js
--     makes them use the tools' own
--   - the *-fixes.js files correct bugs; each says which
--   - copy-markdown.js adds a "Copy as Markdown" button; the *-markdown.js files
--     say what each tool copies
--   - wrong help texts are replaced: texts.lua lists them
function files.toolPage(path, body)
    if not path:find("^tools/[^/]+%.html$") then return body end
    body = insertBefore(body, "</head>", THEME)
    if path == "tools/risk-analysis-tool.html" and not body:find("utils/app-config.js", 1, true) then
        body = insertBefore(body, "<script src=", APP_CONFIG)
    end
    local name = path:match("^tools/(.+)%-tool%.html$")
    for _, text in ipairs(TEXTS[name] or {}) do
        body = replaceAll(body, text[1], text[2])
    end
    for _, script in ipairs(SCRIPTS[name] or {}) do
        body = insertBefore(body, "</body>", ('<script src="../%s"></script>\n'):format(script))
    end
    return body
end

-- A download's suggested name, reduced to a plain file name that is safe to
-- create in the downloads folder.
function files.safeName(name)
    name = tostring(name or ""):match("[^/\\]*$"):gsub("[^%w%.%-_ ()]", "_")
    if name == "" then return "export" end
    if name:sub(1, 1) == "." then name = "_" .. name:sub(2) end
    return name
end

-- dir/name, or "name (1).ext", "name (2).ext", ... if that is taken, as
-- browsers do. `exists(path)` says whether a path is taken.
function files.uniquePath(dir, name, exists)
    local candidate = dir .. "/" .. name
    if not exists(candidate) then return candidate end
    local stem, ext = name:match("^(.+)(%.[^.]+)$")
    if not stem then stem, ext = name, "" end
    for n = 1, 9999 do
        candidate = ("%s/%s (%d)%s"):format(dir, stem, n, ext)
        if not exists(candidate) then return candidate end
    end
    return candidate
end

return files
