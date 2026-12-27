# Unit tests for the plain-Lua parts of the spoons. Uses busted installed for
# Lua 5.4 (the version Hammerspoon runs), and Node for the decision tools' web
# pages; see "Tests" in the README.
BUSTED ?= $(HOME)/.luarocks/bin/busted

.PHONY: test test-web readme
test:
	TZ=Europe/Berlin $(BUSTED)
	node --test spec/web/*.test.js

# Click through the decision tools in an invisible WebKit window, as the popup
# shows them. Needs macOS with Swift (Xcode or its command line tools).
test-web:
	node --test spec/webkit/*.test.js

# Rewrite the hotkey tables in README.md from the live ⌘⌥H cheatsheet
# (needs Hammerspoon running with this config and its `hs` command-line tool).
# `hs` occasionally hangs, e.g. just after a config reload: Ctrl-C and rerun.
readme:
	hs -c 'return require("modules.hotkeyReadme").write()'
