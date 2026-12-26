# Decision tools web app

`tools/`, `scripts/`, `utils/` and `styles/` are copied unchanged from the
Decision-Making Tools Framework (commit 33b594c), a client-side web app. Five
files were written for Hammerspoon. `panel.html` shows the tools in an iframe, adds
the bar to switch between them, and bridges import and export to Lua. A plain
webview can't download files or open file pickers on its own.

`panel-theme.css` gives the tools the look of the other popups: always dark, translucent, blue instead of purple. How see-through the panel is is set by `--bg` in `panel.html`.

The spoon adapts each `tools/*.html` as it serves it (`files.toolPage` in `files.lua`), so the copied files don't need editing:
- It links `panel-theme.css` after the page's own styles.
- It adds `utils/app-config.js` to the risk analysis page, which doesn't load it although its script can't start without it. If a newer version of the page does, nothing is added and the workaround can go.
- It adds `pareto-toasts.js` to the Pareto page, whose script calls a `showToast` function it doesn't define. The file does nothing if a newer version of the script defines it.
- It adds `pareto-chart.js` to the Pareto page, which replaces the script's `drawParetoChart`: the original cuts off long group names and draws labels over each other. If a newer version changes the chart, compare the two.
- It adds `tool-dialogs.js` to the Pareto and decision matrix pages, so that they ask with the tools' own dialog instead of a white system one. It lists the actions that ask; add to it if a new version has more (search the scripts for `prompt(` and `confirm(`).

To update the tools, copy those four folders over again; the panel needs no
changes unless a tool is added or renamed (see `TOOLS` in `panel.html`). If the new version has new or renamed classes, check the tools for leftover purple or white and extend `panel-theme.css`.
