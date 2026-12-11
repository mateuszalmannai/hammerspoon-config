---@diagnostic disable: undefined-global
-- Hyper+S: search the Markdown notes in a folder (~/markdown by default) in
-- the cheatsheet's dark panel. Each row is a note's file name, without .md,
-- with its folder below and the date it was last changed on the right;
-- typing fuzzy-filters on name and folder. With the box empty the notes are
-- listed newest first.
--
-- Enter (or a click) opens the note in Marked (its `mk` command-line tool);
-- ⌘Enter (or ⌘-click) opens it in Neovim, in a new WezTerm tab started in the
-- note's folder (or a new WezTerm window when WezTerm isn't running).
--
-- The folder is walked on every opening (a few thousand notes take well under
-- a second), so new notes show up straight away. Hidden folders and those in
-- notes.skipDirs are left out.

local searchPanel = require('modules.searchPanel')

local notes = {}

notes.root = (os.getenv("HOME") or "") .. "/markdown"
notes.skipDirs = { ["graphify-out"] = true, ["node_modules"] = true }
notes.marked = "/opt/homebrew/bin/mk"
notes.wezterm = "/opt/homebrew/bin/wezterm"
notes.editor = "/opt/homebrew/bin/nvim"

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
    items[#items + 1] = {
      text = name:gsub("%.[mM][dD]$", ""),
      detail = dir,
      combo = f.modified and os.date("%Y-%m-%d", f.modified) or nil,
      key = rel,
      path = f.path,
      modified = f.modified or 0,
    }
  end
  table.sort(items, function(a, b)
    if a.modified ~= b.modified then return a.modified > b.modified end
    return a.key < b.key
  end)
  return items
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
  -- a new tab in the running WezTerm; if there is none, a new window
  hs.task.new(notes.wezterm, function(code)
    if code ~= 0 then
      hs.task.new(notes.wezterm, nil,
        { "start", "--cwd", dir, "--", notes.editor, item.path }):start()
    end
    hs.application.launchOrFocus("WezTerm")
  end, { "cli", "spawn", "--cwd", dir, "--", notes.editor, item.path }):start()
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

local panel = searchPanel.new({
  width = 760,
  height = 520,
  placeholder = "Search notes (↩ Marked, ⌘↩ Neovim)",
  emptyText = "No matching notes",
  fields = function(it) return { it.text, it.key } end,
  maxRows = 200,
  onRun = open,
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
