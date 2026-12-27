# How the web app is adapted and changed

This is for changing the decision tools. How to use them is in the [guide](README.md).

## How it fits together

```mermaid
flowchart LR
    C["From the original web app:<br>tools, scripts, utils, styles"] --> S["files.toolPage in files.lua<br>adapts each page as it is served"]
    O["Written for Hammerspoon:<br>panel-theme.css<br>copy-markdown.js<br>*-markdown.js"] --> S
    S --> P["panel.html<br>shows the tools in the popup"]
    P <-->|import, export, copy and review dates| L["Lua: files, dialogs and clipboard"]
```

`tools/`, `scripts/`, `utils/` and `styles/` come from the Decision-Making Tools Framework (commit 33b594c), a client-side web app. Its `scripts/` and `utils/` have been corrected since. The other files were written for Hammerspoon, and so was the decision journal (`tools/decision-journal-tool.html` and `scripts/decision-journal-script.js`). `panel.html` shows the tools in an iframe, adds the bar to switch between them, and bridges import and export to Lua. A plain webview can't download files or open file pickers on its own.

`panel-theme.css` gives the tools the look of the other popups: always dark, translucent, blue instead of purple. How see-through the panel is is set by `--bg` in `panel.html`.

## What is adapted

The spoon adapts each `tools/*.html` as it serves it (`files.toolPage` in `files.lua`), for the popup, and to correct what isn't corrected in the pages yet:

- It corrects help texts and hints that describe missing features or shortcuts the panel takes. `texts.lua` lists them; a spec fails when an updated page no longer has one, so that it can be checked and removed.
- It links `panel-theme.css` after the page's own styles.
- It adds `utils/app-config.js` to the risk analysis page, which doesn't load it although its script can't start without it. If a newer version of the page does, nothing is added and the workaround can go.
- It adds `copy-markdown.js` to the seven analysis tools and the decision journal, and after it the tool's own `*-markdown.js`, such as `pmi-markdown.js`. The first adds the "Copy as Markdown" button and sends the text to Lua, the second says what is copied.

## Reminders for the decision journal

Lua can't read the panel's local storage. So `panel.html` sends the decisions that await a review, with their dates, when it opens and whenever the journal saves (a `storage` event). `init.lua` keeps them in `hs.settings` and checks them once a day, after a start and after waking up. `reviews.lua` decides what is due and what the notification says.

## This copy is the source

Since 2026-12-27 this copy is the basis for any further work on the web app: nothing is copied over from the original any more, so `tools/`, `scripts/`, `utils/` and `styles/` may be edited. Fix new bugs there. Ask with `ModalManager`, not `prompt()` or `confirm()`: Hammerspoon shows those as white system dialogs. What only the popup needs, such as `panel-theme.css` and the shortcuts in `texts.lua`, stays separate, so that the tools also work in a browser.

When a tool is added or renamed, change these too:

- `TOOLS` in `panel.html`, for the bar.
- `SCRIPTS` in `files.lua`, for "Copy as Markdown".
- The names and URLs in `utils/history-manager.js`, which the history and the handovers use.
- The storage keys in `getToolUsage()` in `utils/storage-manager.js`.
- `TOOLS` in `spec/webkit/tools.test.js`, so that `make test-web` covers it.

For new or renamed classes, check the tools for leftover purple or white and extend `panel-theme.css`. Then run `make test` and `make test-web`.
