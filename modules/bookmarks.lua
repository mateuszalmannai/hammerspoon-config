---@diagnostic disable: undefined-global
-- Hyper+B: search a surfraw-style bookmarks file in the cheatsheet's dark
-- panel. Each row is the bookmark's name with its address below and its tags
-- on the right; typing fuzzy-filters on name, tags and address. Enter or a
-- click opens a web address in Brave and a file or folder with `open`.
--
-- The file is surfraw's (~/.config/surfraw/bookmarks), one bookmark a line:
--
--   name https://example.org/page #tag more tags
--   Two Words "/Users/me/Some Folder" #files
--   # Heading
--
-- The name may have spaces; the address is the first word that looks like
-- one (scheme://…, /…, ~/…, or a quoted path, where `\ ` is a space). Words
-- after it are tags, with their leading # dropped (a # inside the address
-- belongs to it). A line starting with # is a heading: while the search box
-- is empty the bookmarks are listed under their headings, in file order. The
-- file is read on every opening, so edits show up straight away.

local searchPanel = require('modules.searchPanel')
local braveHistory = require('modules.braveHistory')

local bookmarks = {}

bookmarks.path = (os.getenv("HOME") or "") .. "/.config/surfraw/bookmarks"
bookmarks.bundleID = "com.brave.Browser"

local MAX_TAGS = 32

local function trim(s) return (s:gsub("^%s+", ""):gsub("%s+$", "")) end

local function isURL(s) return s:match("^%a[%w+.-]*://") ~= nil end

local function looksLikeTarget(tok)
  return isURL(tok) or tok:match("^/") or tok:match("^~/") or tok:match('^"')
end

--- bookmarks.parseLine(line, home) -> table or nil
--- { heading = "PCI" } for a heading, { name, target, tags = {...}, url =
--- true/false } for a bookmark (target with a quoted path unquoted and `~/`
--- expanded with home), nil for a blank or unreadable line.
function bookmarks.parseLine(line, home)
  line = trim(line or "")
  if line == "" then return nil end
  if line:match("^#") then
    local heading = trim((line:gsub("^#+", "")))
    return heading ~= "" and { heading = heading } or nil
  end
  -- the address: the first word after the name that looks like one (or the
  -- first word, when that is the only candidate)
  local tokens = {}
  for pos, tok in line:gmatch("()(%S+)") do tokens[#tokens + 1] = { pos = pos, tok = tok } end
  local found
  for i = 2, #tokens do
    if looksLikeTarget(tokens[i].tok) then found = tokens[i] break end
  end
  if not found and looksLikeTarget(tokens[1].tok) then found = tokens[1] end
  if not found then return nil end

  local target, rest
  if found.tok:match('^"') then
    local close = line:find('"', found.pos + 1, true)
    if not close then return nil end
    target = line:sub(found.pos + 1, close - 1):gsub("\\(.)", "%1")
    rest = line:sub(close + 1)
  else
    target = found.tok
    rest = line:sub(found.pos + #found.tok)
  end
  if target == "" then return nil end
  if target:match("^~/") then target = (home or "") .. target:sub(2) end

  local tags = {}
  for word in rest:gmatch("%S+") do
    word = word:gsub("^#+", "")
    if word ~= "" then tags[#tags + 1] = word end
  end
  local name = trim(line:sub(1, found.pos - 1))
  return { name = name ~= "" and name or target, target = target, tags = tags, url = isURL(target) }
end

--- bookmarks.parse(text, home) -> list
--- Panel items for the whole file, in file order: { text = name, detail =
--- short address (~ for home), combo = tags (shortened), tags = all tags,
--- key = the address without its query and fragment, group = heading,
--- target, url = whether it's a web address }.
function bookmarks.parse(text, home)
  local items, group = {}, nil
  for line in ((text or "") .. "\n"):gmatch("([^\n]*)\n") do
    local b = bookmarks.parseLine(line, home)
    if b and b.heading then
      group = b.heading
    elseif b then
      local detail
      if b.url then
        detail = braveHistory.shortURL(b.target)
      elseif home and home ~= "" and b.target:sub(1, #home + 1) == home .. "/" then
        detail = "~" .. b.target:sub(#home + 1)
      else
        detail = b.target
      end
      local tags = table.concat(b.tags, " ")
      local combo = tags
      if utf8.len(combo) and utf8.len(combo) > MAX_TAGS then
        combo = combo:sub(1, utf8.offset(combo, MAX_TAGS) - 1) .. "…"
      end
      items[#items + 1] = {
        text = b.name,
        detail = detail,
        combo = combo ~= "" and combo or nil,
        tags = tags,
        key = b.url and detail:match("^[^?#]*") or detail,
        group = group,
        target = b.target,
        url = b.url,
      }
    end
  end
  return items
end

local function open(item)
  if item.url then
    hs.urlevent.openURLWithBundle(item.target, bookmarks.bundleID)
  elseif hs.fs.attributes(item.target) then
    hs.task.new("/usr/bin/open", nil, { item.target }):start()
  else
    hs.alert.show("Not found: " .. item.target)
  end
end

local panel = searchPanel.new({
  width = 760,
  height = 520,
  placeholder = "Search bookmarks",
  emptyText = "No matching bookmarks",
  fields = function(it) return { it.text, it.tags, it.key } end,
  onRun = open,
})

function bookmarks.isVisible()
  return panel:isVisible()
end

function bookmarks.show()
  local f = io.open(bookmarks.path, "r")
  if not f then
    hs.alert.show("No bookmarks file at " .. bookmarks.path)
    return
  end
  local text = f:read("a")
  f:close()
  panel:show(bookmarks.parse(text, os.getenv("HOME")))
end

function bookmarks.hide()
  panel:hide()
end

function bookmarks.toggle()
  if bookmarks.isVisible() then
    bookmarks.hide()
  else
    bookmarks.show()
  end
end

return bookmarks
