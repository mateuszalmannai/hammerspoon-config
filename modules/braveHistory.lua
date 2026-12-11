---@diagnostic disable: undefined-global
-- Hyper+H: search Brave's browsing history in the cheatsheet's dark panel.
-- Each row is the page title with its address below and when it was last
-- visited on the right; typing fuzzy-filters on title and address, and Enter
-- or a click opens the page in Brave.
--
-- Brave keeps its history in a SQLite file (Chromium's format) and locks it
-- while it runs, so it's copied and the copy queried with sqlite3, in the
-- background. Reading it needs Full Disk Access for Hammerspoon. The pages
-- are kept between openings and read again only when the file has changed,
-- so the panel opens on the last list straight away.

local searchPanel = require('modules.searchPanel')

local braveHistory = {}

braveHistory.bundleID = "com.brave.Browser"
braveHistory.historyPath = (os.getenv("HOME") or "")
  .. "/Library/Application Support/BraveSoftware/Brave-Browser/Default/History"
braveHistory.copyPath = (os.getenv("HOME") or "")
  .. "/Library/Caches/org.hammerspoon.Hammerspoon/brave_history.db"
-- the most recently visited pages to load
braveHistory.limit = 10000
-- rows drawn at once (the best matches); more would only slow typing down
braveHistory.maxRows = 100
-- seconds to wait for the read before giving up
braveHistory.timeout = 20

-- Chromium's times are microseconds since 1601-01-01 UTC
local EPOCH_OFFSET = 11644473600

-- one row per page: address, title, visit count, last visit (Unix seconds).
-- hidden pages are redirects and subframes.
braveHistory.query = string.format([[
SELECT url, coalesce(title, ''), visit_count, last_visit_time / 1000000 - %d
FROM urls WHERE hidden = 0 AND last_visit_time > 0
ORDER BY last_visit_time DESC LIMIT %d;]], EPOCH_OFFSET, braveHistory.limit)

local MAX_DETAIL = 160

-- s as valid UTF-8 (invalid bytes become "?"), so the fuzzy matcher, which
-- walks texts with utf8.codes, never fails on it
local function validUTF8(s)
  if utf8.len(s) then return s end
  local out, i = {}, 1
  while i <= #s do
    local ok, code = pcall(utf8.codepoint, s, i)
    if ok then
      local c = utf8.char(code)
      out[#out + 1] = c
      i = i + #c
    else
      out[#out + 1] = "?"
      i = i + 1
    end
  end
  return table.concat(out)
end

-- s cut to at most n characters, with "…" when cut
local function truncate(s, n)
  if utf8.len(s) <= n then return s end
  return s:sub(1, utf8.offset(s, n) - 1) .. "…"
end

--- braveHistory.shortURL(url) -> string
--- The address as shown under the title: without the scheme, "www." and a
--- trailing slash, and cut to a readable length.
function braveHistory.shortURL(url)
  local s = validUTF8(url or "")
  s = s:gsub("^https?://", ""):gsub("^www%.", "")
  if s:find("^[^/?#]+/$") then s = s:sub(1, -2) end
  return truncate(s, MAX_DETAIL)
end

--- braveHistory.age(visited, now) -> string
--- When a page was last visited, as short as fits the combo column: "now",
--- "12m" within the hour, "14:05" today, "yesterday", the weekday within a
--- week, "3 Dec" this year, "3 Dec 2025" before.
function braveHistory.age(visited, now)
  local secs = now - visited
  if secs < 60 then return "now" end
  if secs < 3600 then return math.floor(secs / 60) .. "m" end
  local t, today = os.date("*t", visited), os.date("*t", now)
  local function dayStart(d) return os.time({ year = d.year, month = d.month, day = d.day, hour = 12 }) end
  local days = math.floor((dayStart(today) - dayStart(t)) / 86400 + 0.5)
  if days == 0 then return os.date("%H:%M", visited) end
  if days == 1 then return "yesterday" end
  if days < 7 then return os.date("%a", visited) end
  local date = tostring(t.day) .. " " .. os.date("%b", visited)
  if t.year ~= today.year then date = date .. " " .. t.year end
  return date
end

--- braveHistory.parse(output, now) -> list
--- Panel items from sqlite3's -ascii output (fields split by 0x1F, rows by
--- 0x1E), in the query's order (most recent first): { text = title (or the
--- address when there's none), detail = short address, combo = age, url,
--- visited, key = the short address without its query and fragment, which is
--- what's searched: long tracking parameters would match almost any query }.
function braveHistory.parse(output, now)
  local items = {}
  for row in (output or ""):gmatch("([^\30]+)") do
    local url, title, _, visited = row:match("^([^\31]*)\31([^\31]*)\31([^\31]*)\31([^\31]*)$")
    visited = tonumber(visited)
    if url and url ~= "" and visited then
      local detail = braveHistory.shortURL(url)
      title = validUTF8(title):gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")
      items[#items + 1] = {
        text = title ~= "" and truncate(title, 300) or detail,
        detail = detail,
        combo = braveHistory.age(visited, now),
        url = url,
        visited = visited,
        key = detail:match("^[^?#]*"),
      }
    end
  end
  return items
end

local panel = searchPanel.new({
  width = 760,
  height = 520,
  placeholder = "Search Brave history",
  emptyText = "No matching pages",
  -- the age column isn't searched: "dec" should find pages, not December
  fields = function(it) return { it.text, it.key } end,
  maxRows = braveHistory.maxRows,
  onRun = function(item)
    hs.urlevent.openURLWithBundle(item.url, braveHistory.bundleID)
  end,
})

local cached = nil       -- items from the last read
local cachedMtime = nil  -- the history file's modification time then
local task = nil         -- the read in progress
local limit = nil        -- its time limit (kept, so it isn't garbage-collected)

-- Read the history in the background and hand the items to the panel
local function refresh()
  local attrs = hs.fs.attributes(braveHistory.historyPath)
  if not attrs then
    if not cached then panel:setItems({}) end
    hs.alert.show("Brave history not found (or no Full Disk Access for Hammerspoon)")
    return
  end
  if cached and attrs.modification == cachedMtime then return end
  if task and task:isRunning() then return end
  local mtime = attrs.modification
  -- sqlite3 writes to a file, not to the task's pipe: hs.task doesn't empty
  -- the pipe while the process runs, so the 2 MB or so of rows would fill it
  -- and sqlite3 would wait forever
  local outPath = braveHistory.copyPath .. ".txt"
  local script = 'cp "$1" "$2" && /usr/bin/sqlite3 -readonly -ascii "$2" "$3" > "$4" </dev/null;'
    .. ' rc=$?; rm -f "$2"; exit $rc'
  local function fail(why)
    print("braveHistory: reading the history failed: " .. tostring(why))
    os.remove(outPath)
    if not cached then panel:setItems({}) end
    hs.alert.show("Couldn't read the Brave history (see the console)")
  end
  local mine
  mine = hs.task.new("/bin/sh", function(code, _, err)
    if task ~= mine then return end   -- stopped by the time limit
    task = nil
    if code ~= 0 then return fail(err) end
    local f = io.open(outPath, "r")
    if not f then return fail("no output file") end
    local out = f:read("a")
    f:close()
    os.remove(outPath)
    cached, cachedMtime = braveHistory.parse(out, os.time()), mtime
    panel:setItems(cached)
  end, { "-c", script, "sh", braveHistory.historyPath, braveHistory.copyPath, braveHistory.query, outPath })
  task = mine
  mine:start()
  -- never leave the panel on "Loading…": give up after a while
  limit = hs.timer.doAfter(braveHistory.timeout, function()
    if task == mine and mine:isRunning() then
      task = nil
      mine:terminate()
      fail("took longer than " .. braveHistory.timeout .. " seconds")
    end
  end)
end

function braveHistory.isVisible()
  return panel:isVisible()
end

function braveHistory.show()
  -- the ages are relative to now, so bring the cached ones up to date
  if cached then
    local now = os.time()
    for _, it in ipairs(cached) do it.combo = braveHistory.age(it.visited, now) end
  end
  panel:show(cached)
  refresh()
end

function braveHistory.hide()
  panel:hide()
end

function braveHistory.toggle()
  if braveHistory.isVisible() then
    braveHistory.hide()
  else
    braveHistory.show()
  end
end

return braveHistory
