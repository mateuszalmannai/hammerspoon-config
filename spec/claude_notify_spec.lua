local claudeNotify = require("modules.claudeNotify")

describe("claudeNotify.describe", function()
  local d = claudeNotify.describe

  it("says Claude finished on Stop, with the project and its last message", function()
    assert.are.same({ title = "Claude finished", subtitle = "notes", text = "Done: tests pass." },
      d({ event = "Stop", cwd = "/Users/me/notes/", message = "**Done:** tests `pass`." }))
  end)

  it("says it waits for a prompt when Stop has no message", function()
    assert.are.equal("Waiting for your next prompt", d({ event = "Stop" }).text)
  end)

  it("asks for attention on permission prompts and questions", function()
    local p = d({ event = "Notification", kind = "permission_prompt", message = "Claude needs your permission to use Bash" })
    assert.are.equal("Claude needs permission", p.title)
    assert.is_true(p.attention)
    assert.are.equal("Claude has a question", d({ event = "Notification", kind = "elicitation_dialog" }).title)
  end)

  it("skips the idle reminder and auth notices", function()
    assert.is_nil(d({ event = "Notification", kind = "idle_prompt", message = "Claude is waiting for your input" }))
    assert.is_nil(d({ event = "Notification", kind = "auth_success" }))
    assert.is_nil(d({ event = "SubagentStop" }))
  end)

  it("puts long messages on one line and cuts them with an ellipsis", function()
    local text = d({ event = "Stop", message = "äöü\n\nline two " .. string.rep("x", 50) }, 12).text
    assert.are.equal("äöü line tw…", text)
  end)
end)

describe("claudeNotify.isWatching", function()
  local w = claudeNotify.isWatching
  local wez = "com.github.wez.wezterm"
  local clients = { { focused_pane_id = 3 } }

  it("is true when WezTerm is in front with the session's pane focused", function()
    assert.is_true(w({ weztermPane = "3" }, wez, clients))
  end)

  it("is false for another app, another pane or no pane", function()
    assert.is_false(w({ weztermPane = "3" }, "com.brave.Browser", clients))
    assert.is_false(w({ weztermPane = "4" }, wez, clients))
    assert.is_false(w({ weztermPane = "" }, wez, clients))
  end)

  it("in tmux also needs the pane, window and session active", function()
    local p = { weztermPane = "3", tmuxPane = "%5" }
    assert.is_true(w(p, wez, clients, "111\n"))
    assert.is_false(w(p, wez, clients, "011\n"))
    assert.is_false(w(p, wez, clients, nil))
  end)
end)

describe("claudeNotify.focusCommands", function()
  it("selects the tmux window and pane on its socket, then the WezTerm pane", function()
    local cmds = claudeNotify.focusCommands({ weztermPane = "0", tmuxPane = "%2", tmuxSocket = "/tmp/tmux-501/default" })
    assert.are.same({
      { claudeNotify.tmuxPath, { "-S", "/tmp/tmux-501/default", "select-window", "-t", "%2" } },
      { claudeNotify.tmuxPath, { "-S", "/tmp/tmux-501/default", "select-pane", "-t", "%2" } },
      { claudeNotify.weztermPath, { "cli", "activate-pane", "--pane-id", "0" } },
    }, cmds)
  end)

  it("only focuses WezTerm outside tmux, and nothing without a pane", function()
    assert.are.equal(1, #claudeNotify.focusCommands({ weztermPane = "7" }))
    assert.are.same({}, claudeNotify.focusCommands({}))
  end)
end)
