---@diagnostic disable: undefined-global
-- Hyper+S: search the Markdown notes in a folder (~/markdown by default) in
-- the cheatsheet's dark panel. Each row is a note's file name, without .md,
-- with its folder below and the date it was last changed on the right;
-- typing fuzzy-filters on name and folder. With the box empty the notes are
-- listed newest first.
--
-- Starting the query with / searches inside the notes instead, with ripgrep:
-- "/some phrase" lists the notes containing that text (smart case: any
-- capital makes it case-sensitive), newest first, each with its first
-- matching line below the name. ⌘Enter then opens Neovim at that line.
--
-- Enter (or a click) opens the note in Marked (its `mk` command-line tool);
-- ⌘Enter (or ⌘-click) opens it in Neovim, in a new WezTerm tab started in the
-- note's folder (or a new WezTerm window when WezTerm isn't running).
--
-- The folder is walked on every opening (a few thousand notes take well under
-- a second), so new notes show up straight away. Hidden folders and those in
-- notes.skipDirs are left out.

local searchPanel = require('modules.searchPanel')
local wezterm = require('modules.wezterm')

local notes = {}

notes.root = (os.getenv("HOME") or "") .. "/markdown"
notes.skipDirs = { ["graphify-out"] = true, ["node_modules"] = true }
notes.marked = "/opt/homebrew/bin/mk"
notes.editor = "/opt/homebrew/bin/nvim"
notes.rg = "/opt/homebrew/bin/rg"
notes.fullTextPrefix = "/"
notes.fullTextMinLength = 2   -- characters after the prefix before rg runs
notes.fullTextDelay = 0.15    -- seconds of no typing before rg runs

--- notes.skipDir(name) -> boolean
--- Whether a folder (by its name) is left out of the search.
function notes.skipDir(name)
  return name:sub(1, 1) == "." or notes.skipDirs[name] == true
end

--- notes.isNote(name) -> boolean
function notes.isNote(name)
  return name:sub(1, 1) ~= "." and name:lower():match("%.md$") ~= nil
end

--- notes.items(files, root) -> list
--- Panel items for files ({ path = absolute path, modified = epoch seconds }
--- under root), newest first: { text = name without .md, detail = folder
--- relative to root (nil at the top), combo = date changed (YYYY-MM-DD),
--- key = path relative to root, path }.
function notes.items(files, root)
  local prefix = root:gsub("/+$", "") .. "/"
  local items = {}
  for _, f in ipairs(files) do
    local rel = f.path:sub(1, #prefix) == prefix and f.path:sub(#prefix + 1) or f.path
    local dir, name = rel:match("^(.*)/([^/]+)$")
    name = name or rel
    local detail = dir
    if f.snippet then detail = dir and (dir .. " · " .. f.snippet) or f.snippet end
    items[#items + 1] = {
      text = name:gsub("%.[mM][dD]$", ""),
      detail = detail,
      combo = f.modified and os.date("%Y-%m-%d", f.modified) or nil,
      key = rel,
      path = f.path,
      modified = f.modified or 0,
      line = f.line,
    }
  end
  table.sort(items, function(a, b)
    if a.modified ~= b.modified then return a.modified > b.modified end
    return a.key < b.key
  end)
  return items
end

--- notes.fullTextTerm(query) -> string or nil
--- The text to search inside notes for, when query starts with the prefix
--- (trimmed, possibly ""); nil for a name search.
function notes.fullTextTerm(query)
  local prefix = notes.fullTextPrefix
  if query:sub(1, #prefix) ~= prefix then return nil end
  return (query:sub(#prefix + 1):gsub("^%s+", ""):gsub("%s+$", ""))
end

--- notes.rgArgs(term, root) -> list
--- ripgrep arguments: the first line containing term (as plain text) in each
--- note under root, as "path\0line:text". Like notes.scan it skips hidden and
--- notes.skipDirs folders, and ignores .gitignore so both list the same notes.
function notes.rgArgs(term, root)
  local args = { "--no-ignore", "--smart-case", "--fixed-strings", "--max-count", "1",
    "--line-number", "--no-heading", "--null", "--color", "never", "--iglob", "*.md" }
  local skip = {}
  for name in pairs(notes.skipDirs) do skip[#skip + 1] = name end
  table.sort(skip)
  for _, name in ipairs(skip) do
    args[#args + 1] = "--glob"
    args[#args + 1] = "!" .. name .. "/"
  end
  args[#args + 1] = "--regexp"
  args[#args + 1] = term
  args[#args + 1] = root
  return args
end

-- A matching line as shown under the note: trimmed, at most 200 characters,
-- nil when it isn't valid UTF-8 (the panel couldn't encode it)
local function snippet(text)
  text = text:gsub("^%s+", ""):gsub("%s+$", ""):gsub("%s+", " ")
  if not utf8.len(text) then return nil end
  if utf8.len(text) > 200 then text = text:sub(1, utf8.offset(text, 201) - 1) .. "…" end
  return text
end

--- notes.parseMatches(output) -> list of { path, line, snippet }
--- The notes in the output of rg with notes.rgArgs, in its order.
function notes.parseMatches(output)
  local matches = {}
  for record in output:gmatch("[^\n]+") do
    local path, line, text = record:match("^(.-)\0(%d+):(.*)$")
    if path then
      matches[#matches + 1] = { path = path, line = tonumber(line), snippet = snippet(text) }
    end
  end
  return matches
end

--- notes.scan(root) -> list of { path, modified }
--- Every note under root, skipping hidden and notes.skipDirs folders.
function notes.scan(root)
  local files = {}
  local function walk(dir)
    local ok, iter, state = pcall(hs.fs.dir, dir)
    if not ok or not iter then return end
    for name in iter, state do
      if name ~= "." and name ~= ".." then
        local path = dir .. "/" .. name
        local attrs = hs.fs.attributes(path)
        if attrs and attrs.mode == "directory" then
          if not notes.skipDir(name) then walk(path) end
        elseif attrs and attrs.mode == "file" and notes.isNote(name) then
          files[#files + 1] = { path = path, modified = attrs.modification }
        end
      end
    end
  end
  walk(root)
  return files
end

local function openInEditor(item)
  local dir = item.path:match("^(.*)/[^/]+$") or notes.root
  local cmd = { notes.editor, item.path }
  if item.line then cmd = { notes.editor, "+" .. item.line, item.path } end
  wezterm.spawn(cmd, { cwd = dir })
end

local function open(item, mods)
  if not hs.fs.attributes(item.path) then
    hs.alert.show("Not found: " .. item.key)
  elseif mods and mods.cmd then
    openInEditor(item)
  else
    hs.task.new(notes.marked, nil, { item.path }):start()
  end
end

local panel

-- The running full-text search: a newer query stops it and its result is
-- dropped, so only the latest query's notes are shown
local search = { generation = 0, task = nil, timer = nil }

local function stopSearch()
  search.generation = search.generation + 1
  if search.timer then search.timer:stop() search.timer = nil end
  if search.task and search.task:isRunning() then search.task:terminate() end
  search.task = nil
end

local function runSearch(term, generation)
  search.task = hs.task.new(notes.rg, function(code, stdout, stderr)
    if generation ~= search.generation then return end
    search.task = nil
    -- 1 is "nothing found"; anything else, besides 0, is an error
    if code ~= 0 and code ~= 1 then
      panel:setResults({}, "rg failed: " .. ((stderr or ""):match("[^\n]+") or ("exit " .. code)))
      return
    end
    local matches = notes.parseMatches(stdout or "")
    for _, m in ipairs(matches) do
      local attrs = hs.fs.attributes(m.path)
      m.modified = attrs and attrs.modification
    end
    panel:setResults(notes.items(matches, notes.root), "No notes contain “" .. term .. "”")
  end, notes.rgArgs(term, notes.root))
  if not search.task:start() then
    search.task = nil
    panel:setResults({}, "Couldn't start " .. notes.rg)
  end
end

-- Takes over queries starting with the prefix (see the top)
local function onQuery(query)
  stopSearch()
  local term = notes.fullTextTerm(query)
  if not term then return false end
  if utf8.len(term) == nil or utf8.len(term) < notes.fullTextMinLength then
    panel:setResults({}, "Type at least " .. notes.fullTextMinLength .. " characters to search inside notes")
    return true
  end
  local generation = search.generation
  search.timer = hs.timer.doAfter(notes.fullTextDelay, function()
    search.timer = nil
    if generation == search.generation then runSearch(term, generation) end
  end)
  return true
end

panel = searchPanel.new({
  width = 760,
  height = 520,
  placeholder = "Search notes, " .. notes.fullTextPrefix .. "text inside them (↩ Marked, ⌘↩ Neovim)",
  emptyText = "No matching notes",
  fields = function(it) return { it.text, it.key } end,
  maxRows = 200,
  onRun = open,
  onQuery = onQuery,
})

function notes.isVisible()
  return panel:isVisible()
end

function notes.show()
  if not hs.fs.attributes(notes.root) then
    hs.alert.show("No notes folder at " .. notes.root)
    return
  end
  panel:show(notes.items(notes.scan(notes.root), notes.root))
end

function notes.hide()
  stopSearch()
  panel:hide()
end

function notes.toggle()
  if notes.isVisible() then
    notes.hide()
  else
    notes.show()
  end
end

return notes
