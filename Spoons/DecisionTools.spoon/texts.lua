-- Corrections to the help and hints of the copied tool pages, which describe
-- features that don't exist or shortcuts that the panel takes (⌘1-⌘9).
-- files.toolPage replaces each first text with the second as it serves the
-- page; a text that a newer version of the page no longer has is skipped.

local HELP_HINT = { " • ? for help</span>", "</span>" }   -- not while typing, so not next to the input
local HELP_KEY = { "Toggle this help dialog</dd>", "Toggle this help dialog (when not typing)</dd>" }
local HELP_KEY_2 = { "Show/hide this help</dd>", "Show/hide this help (when not typing)</dd>" }

return {
    ["pmi"] = {
        { "Ctrl+P (Plus) • Ctrl+M (Minus) • Ctrl+I (Interesting) • Ctrl+1-5 (Weight)",
          "⌘P (Plus) • ⌘M (Minus) • ⌘I (Interesting) • ⌃⌘1-5 (Importance)" },
        { "Right-click items to move here", 'Use an item\'s "Move to..." menu' },
        { "Drag items to Plus (positive), Minus (negative), or Interesting sections",
          'Use an item\'s "Move to..." menu to put it in Plus (positive), Minus (negative), or Interesting' },
        { "<dt><kbd>⌘</kbd> + <kbd>1-5</kbd></dt>", "<dt><kbd>⌃</kbd> + <kbd>⌘</kbd> + <kbd>1-5</kbd></dt>" },
        { "Toggle this help</dd>", "Toggle this help (when not typing)</dd>" },
    },
    ["eisenhower-matrix"] = { HELP_HINT, HELP_KEY },
    ["paired-comparison"] = {
        { "(counts as a tie)", "(the pair is left out of the result)" },
        { "more than 10 becomes tedious", "10 is the maximum" },
        HELP_HINT, HELP_KEY_2,
    },
    ["decision-matrix"] = {
        { "⌘+1-0 for weights", "Ctrl+1-0 for weights" },
        { "<dt><kbd>⌘</kbd> + <kbd>1-9</kbd></dt>", "<dt><kbd>Ctrl</kbd> + <kbd>1-9</kbd></dt>" },
        { "<dt><kbd>⌘</kbd> + <kbd>0</kbd></dt>", "<dt><kbd>Ctrl</kbd> + <kbd>0</kbd></dt>" },
        HELP_HINT, HELP_KEY_2,
    },
    ["pareto"] = {
        { "Drag items into groups or add directly to a selected group", 'Use an item\'s "Move to group..." menu' },
        { "Groups reaching 80% cumulative are marked as Priority",
          "Groups up to 80% cumulative are marked as Priority (always at least the top one)" },
        { "<dt><kbd>⌘</kbd> + <kbd>1-9</kbd>, <kbd>0</kbd></dt>", "<dt><kbd>Ctrl</kbd> + <kbd>1-9</kbd>, <kbd>0</kbd></dt>" },
        { "(right-click → Set Custom Score)", "(right-click → Set Custom Score, or Enter on a focused group)" },
        { "(1-9, or 0 for 10)</dd>", "(1-9, or 0 for 10) while typing an item, with Impact scoring</dd>" },
        HELP_HINT, HELP_KEY_2,
    },
    ["risk-analysis"] = {
        { " • Alt+1-5 (Impact)", "" },
        { "Drag risks, use the dropdown, or focus a risk and use arrow keys to move it",
          "Use a risk's P and I sliders, or focus it and use the arrow keys" },
        { "<dt><kbd>Alt</kbd> + <kbd>1-5</kbd></dt>", "" },
        { "<dd>Set impact level (when adding)</dd>", "" },
        HELP_HINT, HELP_KEY,
    },
    ["cost-benefit"] = {
        { "Enter to add | Tab to switch type | ? for help", "Enter to add" },
        { "clear year-over-year comparison", "clear one-year comparison" },
        { "<dt><kbd>Tab</kbd></dt>", "" },
        { "<dd>Toggle between Cost and Benefit</dd>", "" },
        HELP_KEY,
    },
    ["history"] = {
        { '"Save to History" button', '"History" button' },
        HELP_KEY,
    },
}
