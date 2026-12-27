# How the web app is adapted and changed

This is for changing the decision tools. How to use them is in the [guide](README.md).

## How it fits together

```mermaid
flowchart LR
    C["From the original web app:<br>tools, scripts, utils, styles"] --> S["files.toolPage in files.lua<br>adapts each page as it is served"]
    O["Written for Hammerspoon:<br>panel-theme.css<br>pareto-toasts.js<br>pareto-chart.js<br>tool-dialogs.js<br>import-export-fixes.js<br>restore-fixes.js<br>sample-fixes.js<br>keyboard-fixes.js<br>pmi-fixes.js<br>paired-comparison-fixes.js<br>decision-matrix-fixes.js<br>pareto-fixes.js<br>history-fixes.js<br>copy-markdown.js<br>*-markdown.js"] --> S
    S --> P["panel.html<br>shows the tools in the popup"]
    P <-->|import, export and copy| L["Lua: files, dialogs and clipboard"]
```

`tools/`, `scripts/`, `utils/` and `styles/` come from the Decision-Making Tools Framework (commit 33b594c), a client-side web app. So far they are unchanged. The other files were written for Hammerspoon. `panel.html` shows the tools in an iframe, adds the bar to switch between them, and bridges import and export to Lua. A plain webview can't download files or open file pickers on its own.

`panel-theme.css` gives the tools the look of the other popups: always dark, translucent, blue instead of purple. How see-through the panel is is set by `--bg` in `panel.html`.

## What is adapted

The spoon adapts each `tools/*.html` as it serves it (`files.toolPage` in `files.lua`), so far without editing the original files:

- It corrects help texts and hints that describe missing features or shortcuts the panel takes. `texts.lua` lists them; a spec fails when an updated page no longer has one, so that it can be checked and removed.
- It links `panel-theme.css` after the page's own styles.
- It adds `utils/app-config.js` to the risk analysis page, which doesn't load it although its script can't start without it. If a newer version of the page does, nothing is added and the workaround can go.
- It adds `pareto-toasts.js` to the Pareto page, whose script calls a `showToast` function it doesn't define. The file does nothing if a newer version of the script defines it.
- It adds `pareto-chart.js` to the Pareto page, which replaces the script's `drawParetoChart`: the original cuts off long group names and draws labels over each other. If a newer version changes the chart, compare the two.
- It adds `import-export-fixes.js` to the seven analysis tools. It gives the import dialog a "Cancel", makes the JSON and CSV files of risk analysis and cost-benefit work in both directions, shows their import errors, and gives added entries their own ID.
- It adds `restore-fixes.js` to all analysis tools but Pareto. They showed a session restored from the history without saving it.
- It adds `sample-fixes.js` to the six tools whose "Load Sample" offers "Edge Cases" (all analysis tools but cost-benefit). The message afterwards named the everyday sample instead.
- It adds `keyboard-fixes.js` to PMI, Eisenhower, paired comparison and the decision matrix, where a question mark couldn't be typed. It also makes Eisenhower's Ctrl+Shift+1-4 work.
- It adds `pmi-fixes.js` to the PMI page. The × in a category's header deleted all its items without asking.
- It adds `paired-comparison-fixes.js` to the paired comparison page. Adding an option failed on a missing method, a double-click also answered the next pair, the CSV's ranks were the order of entry, its win rate was "NaN%" for options without comparisons, and results imported from a CSV all showed a win rate of 0.0%.
- It adds `decision-matrix-fixes.js` to the decision matrix page. "Add to Existing" lost scores, and the winner in a History entry ignored the weights.
- It adds `pareto-fixes.js` to the Pareto page. "Load Sample" added each group twice or failed, "Set Custom Score" failed on imported groups, all groups were a priority while their scores were 0, the impact buttons were missing after reopening the tool, and the group cards' screen reader label named a shortcut that doesn't work. Enter on a focused group card now opens "Set Custom Score".
- It adds `history-fixes.js` to the History page, which didn't know the cost-benefit tool and had no place for its messages.
- It adds `copy-markdown.js` to the seven analysis tools, and after it the tool's own `*-markdown.js`, such as `pmi-markdown.js`. The first adds the "Copy as Markdown" button and sends the text to Lua, the second says what is copied.
- It adds `tool-dialogs.js` to the Pareto and decision matrix pages, so that they ask with the tools' own dialog instead of a white system one. It lists the actions that ask; add to it if a new version has more (search the scripts for `prompt(` and `confirm(`).

## This copy is the source

Since 2026-12-27 this copy is the basis for any further work on the web app: nothing is copied over from the original any more, so `tools/`, `scripts/`, `utils/` and `styles/` may be edited. Fix new bugs there. The fixes listed above are still in files of their own and can be moved into the scripts they correct. What only the popup needs, such as `panel-theme.css` and the shortcuts in `texts.lua`, stays separate, so that the tools also work in a browser.

When a tool is added or renamed, change `TOOLS` in `panel.html` too. For new or renamed classes, check the tools for leftover purple or white and extend `panel-theme.css`. Then run `make test` and `make test-web`.
