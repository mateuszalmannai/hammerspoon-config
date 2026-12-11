---@diagnostic disable: undefined-global
-- Run a command in a new WezTerm tab, or a new WezTerm window when WezTerm
-- isn't running, and bring WezTerm to the front. Used by the notes (Neovim)
-- and SSH hosts searches.
--
-- The command runs through your login shell, interactive (`zsh -lic 'exec
-- "$@"' …`), so it gets what your shell startup sets up, as in a tab you
-- open yourself: started directly, ssh wouldn't see an SSH_AUTH_SOCK set in
-- .zshrc for a key agent, and would ask for a password.
--
--   wezterm.spawn({ "/usr/bin/ssh", "pi" })
--   wezterm.spawn({ "/opt/homebrew/bin/nvim", path }, { cwd = folder })

local wezterm = {}

wezterm.path = "/opt/homebrew/bin/wezterm"
wezterm.shell = os.getenv("SHELL") or "/bin/zsh"

--- wezterm.args(subcommand, command, opts, shell) -> list
--- The arguments for `wezterm cli spawn` or `wezterm start`, running command
--- through shell (a login, interactive one) when it's given.
function wezterm.args(subcommand, command, opts, shell)
  local args = subcommand == "spawn" and { "cli", "spawn" } or { "start" }
  if opts and opts.cwd then
    args[#args + 1] = "--cwd"
    args[#args + 1] = opts.cwd
  end
  args[#args + 1] = "--"
  if shell then
    -- the shell's name is $0, the command and its arguments are "$@"
    for _, a in ipairs({ shell, "-lic", 'exec "$@"', (shell:match("[^/]+$")) }) do args[#args + 1] = a end
  end
  for _, a in ipairs(command) do args[#args + 1] = a end
  return args
end

function wezterm.spawn(command, opts)
  -- `cli spawn` fails when no WezTerm is running; then start one
  hs.task.new(wezterm.path, function(code)
    if code ~= 0 then
      hs.task.new(wezterm.path, nil, wezterm.args("start", command, opts, wezterm.shell)):start()
    end
    hs.application.launchOrFocus("WezTerm")
  end, wezterm.args("spawn", command, opts, wezterm.shell)):start()
end

return wezterm
