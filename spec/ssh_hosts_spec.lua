-- The module only touches hs when the panel is shown
_G.hs = _G.hs or {}
local sshHosts = require("modules.sshHosts")
local wezterm = require("modules.wezterm")

local function names(list)
  local out = {}
  for i, h in ipairs(list) do out[i] = h.name end
  return out
end

describe("sshHosts.parse", function()
  it("reads each host's own settings", function()
    local hosts = sshHosts.parse([[
# a comment
Host pi
    HostName 192.0.2.10
    User pi
    Port 2222

Host db
  hostname=db.example.org
  user = admin
  LocalForward 5432 localhost:5432
  LocalForward 8080 localhost:80
]])
    assert.are.same({
      { name = "pi", hostname = "192.0.2.10", user = "pi", port = "2222", forwards = 0 },
      { name = "db", hostname = "db.example.org", user = "admin", forwards = 2 },
    }, hosts)
  end)

  it("gives each name on a Host line a row, and leaves out patterns", function()
    local hosts = sshHosts.parse("Host web1 web2 *.example.org !bad ?x\n  User deploy\nHost *\n  User root\n")
    assert.are.same({ "web1", "web2" }, names(hosts))
    assert.are.equal("deploy", hosts[2].user)
  end)

  it("keeps the first value of a setting, as ssh does", function()
    local h = sshHosts.parse("Host a\n  HostName first.example.org\n  HostName second.example.org\n")[1]
    assert.are.equal("first.example.org", h.hostname)
  end)

  it("doesn't give a Match block's settings to the host before it", function()
    local h = sshHosts.parse("Host a\n  User me\nMatch host a\n  User other\n  HostName x.example.org\n")[1]
    assert.are.equal("me", h.user)
    assert.is_nil(h.hostname)
  end)

  it("reads quoted names and Windows line ends", function()
    local hosts = sshHosts.parse('Host "two words" plain\r\n  User me\r\n')
    assert.are.same({ "two words", "plain" }, names(hosts))
    assert.are.equal("me", hosts[2].user)
  end)

  it("brings in included files where the Include stands", function()
    local asked = {}
    local hosts = sshHosts.parse("Host first\nInclude other/*.conf extra\nHost last\n", function(pattern)
      asked[#asked + 1] = pattern
      if pattern == "other/*.conf" then return { "Host colima\n  Port 50022\n", "Host vm\n" } end
      return {}
    end)
    assert.are.same({ "other/*.conf", "extra" }, asked)
    assert.are.same({ "first", "colima", "vm", "last" }, names(hosts))
    assert.are.equal("50022", hosts[2].port)
  end)

  it("stops following Includes that include themselves", function()
    local calls = 0
    local hosts = sshHosts.parse("Include self\n", function()
      calls = calls + 1
      return { "Host loop\nInclude self\n" }
    end)
    assert.is_true(calls < 20)
    assert.is_true(#hosts > 0)
  end)
end)

describe("sshHosts.items", function()
  it("shows user@hostname:port and the tunnels", function()
    local items = sshHosts.items({
      { name = "pi", hostname = "192.0.2.10", user = "pi", port = "2222", forwards = 0 },
      { name = "db", hostname = "db.example.org", port = "22", forwards = 1 },
      { name = "bare", forwards = 3 },
    })
    assert.are.same({ text = "pi", detail = "pi@192.0.2.10:2222", name = "pi" }, items[1])
    assert.are.equal("db.example.org", items[2].detail)
    assert.are.equal("1 tunnel", items[2].combo)
    assert.are.equal("bare", items[3].detail)
    assert.are.equal("3 tunnels", items[3].combo)
  end)

  it("lists a repeated name once, the first time", function()
    local items = sshHosts.items({
      { name = "a", hostname = "one.example.org", forwards = 0 },
      { name = "a", hostname = "two.example.org", forwards = 0 },
    })
    assert.are.equal(1, #items)
    assert.are.equal("one.example.org", items[1].detail)
  end)
end)

describe("sshHosts.includePaths", function()
  it("reads relative paths from ~/.ssh and expands ~", function()
    assert.are.same({ "/Users/me/.ssh/conf.d", "^.*%.conf$" }, { sshHosts.includePaths("conf.d/*.conf", "/Users/me") })
    assert.are.same({ "/Users/me/.colima", "^ssh_config$" }, { sshHosts.includePaths("~/.colima/ssh_config", "/Users/me") })
    assert.are.same({ "/etc/ssh", "^a%-b.$" }, { sshHosts.includePaths("/etc/ssh/a-b?", "/Users/me") })
  end)
end)

describe("wezterm.args", function()
  it("builds the spawn and start arguments", function()
    assert.are.same({ "cli", "spawn", "--", "/usr/bin/ssh", "pi" }, wezterm.args("spawn", { "/usr/bin/ssh", "pi" }))
    assert.are.same({ "start", "--cwd", "/tmp/x", "--", "nvim", "a.md" },
      wezterm.args("start", { "nvim", "a.md" }, { cwd = "/tmp/x" }))
  end)

  it("runs the command through a login, interactive shell", function()
    assert.are.same({ "cli", "spawn", "--", "/bin/zsh", "-lic", 'exec "$@"', "zsh", "/usr/bin/ssh", "pi" },
      wezterm.args("spawn", { "/usr/bin/ssh", "pi" }, nil, "/bin/zsh"))
  end)
end)
