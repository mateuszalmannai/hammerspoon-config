---@diagnostic disable: undefined-global
-- Hyper+⇧S: search the hosts in ~/.ssh/config in the cheatsheet's dark panel.
-- Each row is a host's name, with user@hostname:port below and the number of
-- its LocalForward tunnels on the right; typing fuzzy-filters on name and
-- address. Enter (or a click) runs `ssh <name>` in a new WezTerm tab (a new
-- WezTerm window when WezTerm isn't running).
--
-- The config is read on every opening, following its Include lines (paths
-- relative to ~/.ssh, ~ and * allowed). Host patterns with wildcards or a !
-- aren't hosts you can connect to, so they're left out; a Host line with
-- several names gives a row for each. Only the settings in a host's own block
-- are shown, not those from `Host *` or Match blocks.

local searchPanel = require('modules.searchPanel')
local wezterm = require('modules.wezterm')

local sshHosts = {}

sshHosts.home = os.getenv("HOME") or ""
sshHosts.path = sshHosts.home .. "/.ssh/config"
sshHosts.ssh = "/usr/bin/ssh"

local MAX_DEPTH = 8   -- Include nesting, against loops

-- "Key value", "Key=value" or "Key = value"; nil for blank and comment lines
local function keyValue(line)
  line = line:gsub("^%s+", ""):gsub("%s+$", "")
  if line == "" or line:sub(1, 1) == "#" then return nil end
  local key, rest = line:match("^([%w]+)%s*=%s*(.*)$")
  if not key then key, rest = line:match("^([%w]+)%s+(.*)$") end
  if not key then return nil end
  return key:lower(), rest
end

-- The words of a value, with "double quotes" holding spaces
local function words(value)
  local out, i = {}, 1
  while i <= #value do
    local s = value:find("%S", i)
    if not s then break end
    if value:sub(s, s) == '"' then
      local e = value:find('"', s + 1, true) or (#value + 1)
      out[#out + 1] = value:sub(s + 1, e - 1)
      i = e + 1
    else
      local e = value:find("%s", s) or (#value + 1)
      out[#out + 1] = value:sub(s, e - 1)
      i = e
    end
  end
  return out
end

--- sshHosts.parse(text, readInclude) -> list
--- The hosts in a config's text, in file order: { name, hostname, user,
--- port, forwards = number of LocalForward lines }. readInclude(pattern)
--- returns the texts of the files an Include names (or {}); it's called
--- where the Include stands, so its hosts come in at that place.
function sshHosts.parse(text, readInclude, depth)
  depth = depth or 0
  local hosts, current = {}, {}
  for line in ((text or "") .. "\n"):gmatch("([^\n]*)\n") do
    local key, value = keyValue(line:gsub("\r$", ""))
    if key == "host" then
      current = {}
      for _, name in ipairs(words(value)) do
        if not name:find("[*?!]") then
          local h = { name = name, forwards = 0 }
          hosts[#hosts + 1] = h
          current[#current + 1] = h
        end
      end
    elseif key == "match" then
      current = {}
    elseif key == "include" then
      if readInclude and depth < MAX_DEPTH then
        for _, pattern in ipairs(words(value)) do
          for _, included in ipairs(readInclude(pattern)) do
            for _, h in ipairs(sshHosts.parse(included, readInclude, depth + 1)) do
              hosts[#hosts + 1] = h
            end
          end
        end
      end
    elseif key then
      local first = words(value)[1]
      for _, h in ipairs(current) do
        -- ssh uses the first value it finds for a setting
        if key == "hostname" and not h.hostname then h.hostname = first
        elseif key == "user" and not h.user then h.user = first
        elseif key == "port" and not h.port then h.port = first
        elseif key == "localforward" then h.forwards = h.forwards + 1
        end
      end
    end
  end
  return hosts
end

--- sshHosts.items(hosts) -> list
--- Panel items, one per host name (the first of each, when a name is
--- repeated): { text = name, detail = [user@]hostname[:port], combo =
--- "3 tunnels" when it has LocalForwards, name }.
function sshHosts.items(hosts)
  local items, seen = {}, {}
  for _, h in ipairs(hosts) do
    if not seen[h.name] then
      seen[h.name] = true
      local detail = (h.user and (h.user .. "@") or "") .. (h.hostname or h.name)
        .. ((h.port and h.port ~= "22") and (":" .. h.port) or "")
      local combo
      if h.forwards > 0 then
        combo = h.forwards .. (h.forwards == 1 and " tunnel" or " tunnels")
      end
      items[#items + 1] = { text = h.name, detail = detail, combo = combo, name = h.name }
    end
  end
  return items
end

--- sshHosts.includePaths(pattern, home) -> directory, file pattern (a Lua
--- pattern for the file name, from its * and ?)
--- Where an Include points: ~ is the home folder and a relative path is
--- under ~/.ssh.
function sshHosts.includePaths(pattern, home)
  if pattern:sub(1, 2) == "~/" then
    pattern = home .. pattern:sub(2)
  elseif pattern:sub(1, 1) ~= "/" then
    pattern = home .. "/.ssh/" .. pattern
  end
  local dir, file = pattern:match("^(.*)/([^/]*)$")
  local lua = "^" .. file:gsub("[%^%$%(%)%%%.%[%]%+%-]", "%%%0"):gsub("%*", ".*"):gsub("%?", ".") .. "$"
  return dir, lua
end

local function readFile(path)
  local f = io.open(path, "r")
  if not f then return nil end
  local text = f:read("a")
  f:close()
  return text
end

local function readInclude(pattern)
  local dir, filePattern = sshHosts.includePaths(pattern, sshHosts.home)
  local names = {}
  local ok, iter, state = pcall(hs.fs.dir, dir)
  if ok and iter then
    for name in iter, state do
      if name:sub(1, 1) ~= "." and name:match(filePattern) then names[#names + 1] = name end
    end
  end
  table.sort(names)
  local texts = {}
  for _, name in ipairs(names) do
    local text = readFile(dir .. "/" .. name)
    if text then texts[#texts + 1] = text end
  end
  return texts
end

local panel = searchPanel.new({
  width = 640,
  height = 460,
  placeholder = "Search SSH hosts",
  emptyText = "No matching hosts",
  fields = function(it) return { it.text, it.detail } end,
  onRun = function(item)
    wezterm.spawn({ sshHosts.ssh, item.name })
  end,
})

function sshHosts.isVisible()
  return panel:isVisible()
end

function sshHosts.show()
  local text = readFile(sshHosts.path)
  if not text then
    hs.alert.show("No SSH config at " .. sshHosts.path)
    return
  end
  panel:show(sshHosts.items(sshHosts.parse(text, readInclude)))
end

function sshHosts.hide()
  panel:hide()
end

function sshHosts.toggle()
  if sshHosts.isVisible() then
    sshHosts.hide()
  else
    sshHosts.show()
  end
end

return sshHosts
