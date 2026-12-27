# Hammerspoon config

My [Hammerspoon](https://www.hammerspoon.org/) setup: app launching, window
management, a leader-key menu, clipboard helpers, and a few menu bar / desktop
widgets.

**Hyper** below means `⌃⌥⌘` (Ctrl+Option+Cmd).

## Setup on a new Mac

1. Install Hammerspoon:
   ```sh
   brew install --cask hammerspoon
   ```
2. Clone this repo into `~/.hammerspoon` (move any existing one aside first):
   ```sh
   git clone https://github.com/mateuszalmannai/hammerspoon-config.git ~/.hammerspoon
   ```
3. Launch Hammerspoon and grant it **Accessibility** permission
   (System Settings → Privacy & Security → Accessibility). Hotkeys and window
   management do not work without it.
4. Optional: install the `hs` command-line tool by running this once in the
   Hammerspoon console (Hyper+Space → h → c):
   ```lua
   hs.ipc.cliInstall("/opt/homebrew")
   ```
5. Optional, on a Mac with a notch: reduce the gap between menu bar icons, so the Hammerspoon items (SpeedMenu, MicMute) aren't hidden behind the notch. Log out and back in for it to take effect:
   ```sh
   defaults -currentHost write -globalDomain NSStatusItemSpacing -int 6
   defaults -currentHost write -globalDomain NSStatusItemSelectionPadding -int 6
   ```
   To go back to the macOS default spacing, run the same commands with `delete` instead of `write` (and without `-int 6`).
6. Optional, for the Brave history search (Hyper+H): grant Hammerspoon **Full Disk Access** (System Settings → Privacy & Security → Full Disk Access) and restart it. macOS protects other apps' data, so Hammerspoon can't read Brave's history file without it. Bear in mind that this lets any Lua in `~/.hammerspoon` read everything on the Mac.
7. Optional, for the Claude Code notifications (Hyper+J): install `jq` (`brew install jq`), register the hooks in `~/.claude/settings.json` and allow notifications for Hammerspoon (System Settings → Notifications → Hammerspoon). New Claude Code sessions pick the hooks up:
   ```sh
   ~/.hammerspoon/bin/claude-notify install
   ```

On load you get a "Hammerspoon config loaded" alert and a sound.

The app hotkeys assume Brave, Microsoft Teams, WhatsApp, Fantastical, WezTerm, Strongbox and
Yubico Authenticator are installed. Edit `modules/app_launcher.lua` and
`modules/leader.lua` to change them.

## Key system

Every hotkey starts with Hyper (⌘⌃⌥), and what you press with it says what kind of thing happens. No app uses ⌘⌃⌥ for its own shortcuts, so none of these hide an app's shortcut; the only key outside the system is ⌃/ for mic mute, which needs to be easy to hold for push-to-talk.

```mermaid
flowchart LR
  H(("Hyper<br>⌘⌃⌥"))
  H -->|"+ letter"| T["<b>Tools</b><br>the letter names the tool"]
  H -->|"+ ⇧ + letter"| A["<b>Apps</b><br>the letter is the app's initial"]
  H -->|"+ ← → ↑ ↓ · Return · 1 2 3"| W["<b>Windows</b><br>snap · full screen · send to display"]
  H -->|"+ /"| Q["<b>Help</b><br>a panel listing every hotkey,<br>type to search, Enter runs one"]
  H -->|"+ Space"| L["<b>Leader menu</b><br>group key, then action key<br>for what's rarely used"]
```

The rules:

- **Hyper + letter opens a tool**, and the letter names it: S **s**earch notes, T **t**asks, C **c**alendar, N **n**ote, X e**x**ternal hosts (SSH).
- **Hyper + ⇧ + letter switches to an app**, by its initial: ⇧B Brave, ⇧I IntelliJ. WezTerm has W, so WhatsApp is ⇧A.
- **Hyper + a key that isn't a letter moves the focused window**: arrows snap it to a side (press again for 1/2, 1/3, 2/3), Return makes it full screen (again for 3/4, 1/2), 1 2 3 send it to that display.
- **Hyper + / is help**: the searchable list of every hotkey (see [Finding your hotkeys](#finding-your-hotkeys)).
- **Hyper + Space is the leader menu** for what's used too rarely to deserve a key: a group key, then an action key, with a bar at the bottom of the screen showing what comes next.

Some letters are on both layers, and then the two belong together where they can: C is the calendar popup and ⇧C Fantastical, B bookmarks and ⇧B Brave.

### Tools by kind

The tools fall into four kinds. The popups take keys of their own once open, shown after the dot.

```mermaid
mindmap
  root((Hyper + letter))
    Search a list
      S notes, /text inside them
      B bookmarks
      H Brave tabs and history
      V clipboard history
      X SSH hosts
      M menu shortcuts of the app
      G HSearch
    Popup with its own keys
      T tasks · n b h s
      C calendar · d 1 2 m
      O VPN · 1 2 3 4 o
      D decision tools · ⌘1–⌘9
    Capture and time
      N quick note
      P pomodoro
      K countdowns
    One shot
      A address on Maps
      E open what's selected
      J jump to Claude session
      L lock screen
```

### Apps by kind

```mermaid
mindmap
  root((Hyper + ⇧ + letter))
    Talk
      A WhatsApp
      T Teams
      M MailMate
      O Outlook
    Work
      B Brave
      I IntelliJ
      W WezTerm
      R Rex
      C Fantastical
    Secrets
      S Strongbox
      Y Yubico
```

### Leader menu groups

```mermaid
mindmap
  root((Hyper + Space))
    c clipboard
      d copy date
      e copy epoch hex
      v type the clipboard
    s system
      z sleep
      k kill Dock
      t show time
      c big clock
      p network check
      m mounted volumes
    t Timebutler
      o overview
      s start · p pause · r resume
      x stop, asks first
      b vacation balance
      e recent entries
      w toggle widget
    h Hammerspoon
      r reload
      c console
    n notes
      o open inbox in Marked
    p pomodoro
      s stats
```

### Learning them

- Start with Hyper+/ whenever you're unsure: type a word and Enter runs the hotkey, and the row shows its keys to remember for next time.
- Learn a layer at a time, most used first:
    - the apps you switch to all day (Hyper+⇧B, ⇧W, ⇧I);
    - the search panels (Hyper+S, H, V, B);
    - window snapping (Hyper+arrows, Return);
    - the popups (Hyper+T, C, O).
- Leave the leader menu unlearnt: its bar shows the keys, so reading it is fine.

## Finding your hotkeys

- **Hyper+/**: searchable list of every active Hammerspoon hotkey with a
  description. Type to fuzzy-search descriptions and shortcuts (e.g. `rcal`
  finds "Remind calendar", `⌘⌃⌥` lists the Hyper bindings). Enter runs the
  selected hotkey; Esc closes. It's built from the live hotkey list, so it's
  always current.
- The Hyper+/ list also has a row for every leader-menu action, e.g. "System › Lock screen" with `⌘⌃⌥SPACE S L`, so searching "lock" finds it even if you've forgotten the key sequence. Enter runs the action directly. The rows are built from the leader's own keymap in `modules/leader.lua`, so they stay in sync.
- It also has a row for each key inside the Remind, Taskwarrior and HSearch popups, e.g. "Remind calendar › Two weeks" with `⌘⌃⌥W 2` (open the popup, then press 2). Enter opens the popup straight on that view or source. The Remind and Taskwarrior rows come from each spoon's `views` list, so they stay in sync; the HSearch sources are listed in `init.lua`.
- With the search box empty, the list is split into sections (Tools, Apps, Windows, Leader menu, Other), one per layer of the [key system](#key-system) for browsing; typing switches to one list ranked by match. A hotkey's section is set by calling `hotkeyCheatsheet.group("Name")` before binding it, and the section order is `hotkeyCheatsheet.groupOrder` in `modules/hotkeyCheatsheet.lua`.
- **Hyper+M**: the same kind of searchable list, for the menu shortcuts of the frontmost app. Each row shows the menu path (e.g. "Edit › Find › Find Next") and its shortcut, so you can search by either; Enter picks that menu item.

## Layout

```
init.lua                      entry point: loads modules and spoons
modules/
  hotkeyCheatsheet.lua        Hyper+/ searchable cheatsheet + bindHotkey/describe helpers
  appShortcuts.lua            Hyper+M searchable menu shortcuts of the frontmost app
  braveHistory.lua            Hyper+H searchable Brave tabs and history
  bookmarks.lua               Hyper+B searchable surfraw bookmarks
  notes.lua                   Hyper+S searchable Markdown notes
  clipboardHistory.lua        Hyper+V searchable clipboard history
  panGuard.lua                card numbers the clipboard history leaves out
  sshHosts.lua                Hyper+X searchable SSH hosts
  mapsLookup.lua              Hyper+A an address on Google Maps in Brave
  selectionActions.lua        Hyper+E opens what the selected text names (ticket, log search, link)
  claudeNotify.lua            Claude Code notifications; Hyper+J jumps to the session
  wezterm.lua                 runs a command in a new WezTerm tab (notes, SSH hosts)
  searchPanel.lua             the dark searchable panel they all use
  promptPanel.lua             the dark one-line prompt (Hyper+A, Countdown)
  popupTheme.lua              the look those two and QuickNote share
  hotkeyReadme.lua            `make readme`: writes the README's hotkey tables from the cheatsheet
  fuzzy.lua                   fuzzy matching for the cheatsheet search
  popupLayout.lua             font fitting for the Remind and Taskwarrior popups
  app_launcher.lua            Hyper+⇧ launch-or-focus app hotkeys
  window_management.lua       Hyper+1/2/3 move window to display N
  network.lua                 ping check (leader s p)
  misc_hotkeys.lua            Hyper+/ and Hyper+L, and the actions the leader menu shares
  leader.lua                  Hyper+Space leader menu (RecursiveBinder)
bin/
  claude-notify               Claude Code hook behind claudeNotify.lua (`claude-notify install`)
local/                        personal settings, git-ignored; copy each *.example.lua to start
  vpn_tunnels.lua             VPNStatus tunnels
  weather.lua                 DWDWeather place
  selection_actions.lua       Hyper+E rules for your own servers
  test_pans.lua               test card numbers the clipboard history may keep
  countdowns.json             Countdown entries (written by Hyper+K)
Spoons/                       vendored spoons (see below)
spec/                         busted unit tests (see Tests)
Makefile                      `make test`, `make test-web`, `make readme`
```

### Adding a hotkey

Pick the layer by the [key system](#key-system) (a tool on Hyper+letter, an app on Hyper+⇧, a rare action in the leader menu), then bind through the cheatsheet helper so the hotkey shows up in Hyper+/:

```lua
hotkeyCheatsheet.group("Tools")  -- the Hyper+/ section for the hotkeys bound after this
hotkeyCheatsheet.bindHotkey(hyper, "q", function() ... end, "What it does")
```

For hotkeys a spoon binds itself, add a description afterwards:

```lua
hotkeyCheatsheet.describe(hyper, "p", "Pomodoro timer: start, or pause/resume (Cherry)")
```

To add a leader-menu entry, add it to the `keymap` table in `modules/leader.lua`.

Then run `make readme` to update the hotkey tables below.
Shared actions live in `M.actions` in `modules/misc_hotkeys.lua`, so a hotkey
and its leader entry call the same function.

## Hotkeys

Hyper is ⌘⌃⌥. An arrow means "then": Hyper+Space → s → l is Hyper+Space, then `s`, then `l`. For the leader menu (Hyper+Space), a helper bar at the bottom of the screen shows the next keys; Escape cancels.

The tables below are generated from the Hyper+/ cheatsheet with `make readme`, so don't edit them by hand: change the description in the code and rerun it.

<!-- hotkeys:start -->

### Tools

| Hotkey | Action |
|---|---|
| Hyper+A | Show an address on Google Maps in Brave |
| Hyper+B | Search bookmarks |
| Hyper+C | Remind calendar popup: show or hide (d/1/2/m: day, week, two weeks, month; Esc or click closes) |
| Hyper+C → 1 | Remind calendar › Week |
| Hyper+C → 2 | Remind calendar › Two weeks |
| Hyper+C → d | Remind calendar › Day |
| Hyper+C → m | Remind calendar › Month |
| Hyper+D | Decision tools popup: show or hide (⌘1–⌘9 switch tools; Esc or click elsewhere closes) |
| Hyper+E | Open what the selected text names: ticket, pull request, log search, link (several: pick one) |
| Hyper+G | HSearch (d/n/s/t + Tab: dates, notes, thesaurus, Brave tabs) |
| Hyper+G → d | HSearch › Dates |
| Hyper+G → n | HSearch › Notes |
| Hyper+G → s | HSearch › Thesaurus |
| Hyper+G → t | HSearch › Brave tabs |
| Hyper+H | Search Brave tabs and history |
| Hyper+J | Jump to the Claude Code session that last notified (its tmux and WezTerm pane) |
| Hyper+K | Countdowns: add, edit or remove one (topic and date) |
| Hyper+L | Lock screen |
| Hyper+M | Search menu shortcuts of frontmost app |
| Hyper+N | Quick note to inbx.md (Uncategorised): Enter saves, Esc cancels |
| Hyper+O | VPN menu with tunnel overview: connect or disconnect a vpn-switch tunnel (Esc closes the menu and the overview) |
| Hyper+O → 1 | Dev on/off |
| Hyper+O → 2 | Office on/off |
| Hyper+O → 3 | Prod on/off |
| Hyper+O → 4 | Replica on/off |
| Hyper+O → o | Open VPN Switch |
| Hyper+P | Pomodoro timer: start, or pause/resume (Cherry) |
| Hyper+S | Search notes |
| Hyper+T | Taskwarrior popup: show or hide (n/b/h/s: next, burndown, history, summary; Esc or click closes) |
| Hyper+T → b | Taskwarrior › Burndown |
| Hyper+T → h | Taskwarrior › History |
| Hyper+T → n | Taskwarrior › Next |
| Hyper+T → s | Taskwarrior › Summary |
| Hyper+V | Search clipboard history |
| Hyper+X | Search SSH hosts |

### Apps

| Hotkey | Action |
|---|---|
| Hyper+⇧A | Launch or focus WhatsApp |
| Hyper+⇧B | Launch or focus Brave Browser |
| Hyper+⇧C | Launch or focus Fantastical |
| Hyper+⇧I | Launch or focus IntelliJ IDEA |
| Hyper+⇧M | Launch or focus MailMate |
| Hyper+⇧O | Launch or focus Microsoft Outlook |
| Hyper+⇧R | Launch or focus Rex |
| Hyper+⇧S | Launch or focus Strongbox |
| Hyper+⇧T | Launch or focus Microsoft Teams |
| Hyper+⇧W | Launch or focus WezTerm |
| Hyper+⇧Y | Launch or focus Yubico Authenticator |

### Windows

| Hotkey | Action |
|---|---|
| Hyper+1 | Move window to display 1 |
| Hyper+2 | Move window to display 2 |
| Hyper+3 | Move window to display 3 |
| Hyper+↓ | Snap window to bottom (repeat: 1/2, 1/3, 2/3) |
| Hyper+← | Snap window to left (repeat: 1/2, 1/3, 2/3) |
| Hyper+RETURN | Full screen (repeat: full, 3/4, 1/2) |
| Hyper+→ | Snap window to right (repeat: 1/2, 1/3, 2/3) |
| Hyper+↑ | Snap window to top (repeat: 1/2, 1/3, 2/3) |

### Hammerspoon

| Hotkey | Action |
|---|---|
| Hyper+/ | Show or hide the searchable list of every hotkey (cheatsheet) |
| Hyper+Space → h → c | Hammerspoon › Console |
| Hyper+Space → h → r | Hammerspoon › Reload |

### Leader menu

| Hotkey | Action |
|---|---|
| Hyper+Space | Leader menu (clipboard, system, timebutler, hammerspoon, notes, pomodoro) |
| Hyper+Space → c → d | Clipboard › Copy date |
| Hyper+Space → c → e | Clipboard › Copy epoch hex |
| Hyper+Space → c → v | Clipboard › Type clipboard |
| Hyper+Space → n → o | Notes › Open inbox in Marked |
| Hyper+Space → p → s | Pomodoro › Stats |
| Hyper+Space → s → c | System › Big clock |
| Hyper+Space → s → k | System › Kill Dock |
| Hyper+Space → s → m | System › Mounted volumes |
| Hyper+Space → s → p | System › Network check |
| Hyper+Space → s → t | System › Show time |
| Hyper+Space → s → z | System › Sleep |
| Hyper+Space → t → b | Timebutler › Vacation balance |
| Hyper+Space → t → e | Timebutler › Recent entries |
| Hyper+Space → t → o | Timebutler › Overview |
| Hyper+Space → t → p | Timebutler › Pause clock |
| Hyper+Space → t → r | Timebutler › Resume clock |
| Hyper+Space → t → s | Timebutler › Start clock |
| Hyper+Space → t → w | Timebutler › Toggle widget |
| Hyper+Space → t → x | Timebutler › Stop clock (asks) |

### Other

| Hotkey | Action |
|---|---|
| ⌃/ | Toggle mic mute (hold for push-to-talk) |

<!-- hotkeys:end -->

### More about some hotkeys

- **Copy date** copies today's date as `YYYY-MM-DD-`.
- **Copy unix epoch hex** copies the current Unix time as uppercase hex.
- **Type clipboard contents** types the clipboard as keystrokes, for fields that block paste.
- **Kill Dock** restarts the Dock.
- **Check network speed** pings 8.8.8.8 and reports the network quality.
- **Taskwarrior popup** shows the active context, in taskwarrior's colours. It's read-only and never syncs.
- **Quick note**:
  - Enter adds `- <timestamp> text` to the Uncategorised section of `~/markdown/running_notes/inbx.md`; set `file` and `section` in `init.lua`.
  - Clicking away keeps the text for next time.
- **Pomodoro timer** (Cherry) is shown in the menu bar while running.
- **Search Brave tabs and history** (Hyper+H) opens Brave's open tabs and browsing history in the same dark panel as the cheatsheet:
    - Each row is a page title with its address below and, on the right, "tab" for an open tab or the time of the last visit ("12m", "14:05", "yesterday", "Mon", "3 Dec"). Typing fuzzy-filters on title and address; the address is searched without its query string and fragment, as long tracking parameters would match almost anything.
    - The open tabs come first, under "Open tabs" while the search box is empty, and a page open in a tab isn't listed again from the history. Enter or a click on a tab switches to it in its window; on a history page it opens the page in Brave.
    - The tabs are read with AppleScript on every opening (about 65 ms for 170 tabs), and only while Brave is running. The first time, macOS asks whether Hammerspoon may control Brave.
    - Brave locks its history (a SQLite file), so it's copied to `~/Library/Caches/org.hammerspoon.Hammerspoon/` and the copy read with `sqlite3` in the background, then deleted. The pages are kept between openings and read again only when the history has changed; the 10,000 most recent are loaded and the best 100 matches drawn.
    - It needs Full Disk Access for Hammerspoon (Setup, step 6).
- **Open what the selected text names** (Hyper+E) takes the selected text in the frontmost app and opens what it names in Brave:
    - Apps that don't expose their selection (web pages in Brave, say) get a ⌘C once the hotkey is released, and the clipboard is put back afterwards. With nothing selected it uses the clipboard, unless a password manager marked it as concealed.
    - Links (`http…`) are built in; the rules for anything else (ticket keys, `repo#123` pull requests, a transaction id or any short text as a log search) name your own servers, so they live in `local/selection_actions.lua`, which is git-ignored: copy `local/selection_actions.example.lua` to start one. Without it only links are opened.
    - A rule is a Lua pattern found anywhere in the text (anchored with `^…$` for the whole selection only) and a URL template (`{1}` for a capture, `{1|rison}` quoted for a Kibana query) or a function. A rule marked `fallback` is a catch-all, used only when no other rule matches.
    - One match opens at once; several (a paragraph naming three tickets, or a bare number that could be a page id or a transaction id) are listed in the search panel to pick from.
- **Search bookmarks** (Hyper+B) opens the surfraw bookmarks file `~/.config/surfraw/bookmarks` in the same panel:
    - Each line is a name (spaces allowed), an address (`scheme://…`, `/…`, `~/…`, or a quoted path where `\ ` is a space) and tags (`#work oncall`: the words after the address, with their `#` dropped). A line starting with `#` is a heading, and with the search box empty the bookmarks are listed under their headings in file order.
    - Each row shows the name, the address below and the tags on the right; typing fuzzy-filters on all three. Enter or a click opens a web address in Brave and a file or folder with `open`.
    - The file is read on every opening, so edits show up straight away. Set `require("modules.bookmarks").path` in `init.lua` for another file.
- **Search notes** (Hyper+S) lists the Markdown notes in `~/markdown` in the same panel:
    - Each row is a note's file name without `.md`, with its folder below and the date it last changed on the right. Typing fuzzy-filters on name and folder; with the search box empty the notes are listed newest first, and the best 200 matches are drawn.
    - Starting the query with `/` searches inside the notes with ripgrep (`rg`): `/some phrase` lists the notes containing that exact text, newest first, each with its first matching line after the folder. It's case-insensitive unless the text has a capital letter, needs at least 2 characters, and runs once typing pauses (a search over 3,500 notes takes about 0.5 s). Like the name search it skips hidden folders and `skipDirs`, and ignores `.gitignore`. ⌘Enter opens Neovim at the matching line.
    - Enter or a click opens the note in Marked (its `mk` tool); ⌘Enter or ⌘-click opens it in Neovim in a new WezTerm tab, started in the note's folder (a new WezTerm window if WezTerm isn't running).
    - The folder is walked on every opening (about 0.1 s for 3,500 notes), so new notes show up straight away. Hidden folders, `graphify-out` and `node_modules` are skipped. Set `require("modules.notes").root` in `init.lua` for another folder, and `skipDirs` for other folders to skip.
- **Search clipboard history** (Hyper+V) lists the text copied since Hammerspoon started, newest first, in the same panel:
    - Each row is the copied text on one line, with its number of lines and characters below when it has more than one line, and when it was copied on the right. Typing fuzzy-filters on the text; Enter or a click puts the entry back on the clipboard, ready for ⌘V. Copying something again moves it to the top.
    - The history is kept in memory only, so it starts empty after every reload, and holds text only (up to 200 entries of up to 1 MB each). Nothing that password managers and similar apps mark as concealed or transient (the [nspasteboard.org](http://nspasteboard.org) types) is recorded.
    - Text with a card number (PAN) in it isn't recorded either: it stays on the clipboard to paste as usual, and an alert says it wasn't kept. A PAN is 13 to 19 digits, together or in groups split by single spaces or dashes, starting with 2 to 6 and passing the Luhn check, anywhere in the text (`modules/panGuard.lua`). A long numeric id can pass by chance, which is what the alert is for.
    - The card networks' documented test numbers (`4111 1111 1111 1111`, `5555 5555 5555 4444`, `3782 822463 10005` and so on) are recorded as usual. Test numbers of your own test systems go in `local/test_pans.lua`, which is git-ignored: copy `local/test_pans.example.lua` to start one.
- **Search SSH hosts** (Hyper+X) lists the hosts in `~/.ssh/config` in the same panel:
    - Each row is a host's name, with `user@hostname:port` below and the number of its `LocalForward` tunnels on the right. Typing fuzzy-filters on name and address; Enter or a click runs `ssh <name>` in a new WezTerm tab (a new WezTerm window if WezTerm isn't running). It runs through your login shell (`zsh -lic`), so a key agent set up in your shell startup (`SSH_AUTH_SOCK` in `.zshrc`, say) is used as in any other tab.
    - The config is read on every opening, following its `Include` lines (relative to `~/.ssh`, with `~` and `*`). Patterns with `*`, `?` or `!` aren't listed, a `Host` line with several names gives a row for each, and only the settings in a host's own block are shown, not those from `Host *` or `Match` blocks.
- **Show an address on Google Maps** (Hyper+A) asks for an address in the dark prompt and opens the Google Maps search for it in a new Brave tab:
    - The box starts with the text selected in the frontmost app or, if the app has no selection (or doesn't expose it), the clipboard, all selected so typing replaces it. An address over several lines, as copied from an email, is joined into one with commas; text longer than 200 characters isn't used.
    - Enter opens `https://www.google.com/maps/search/?api=1&query=<address>` in Brave; Esc or clicking elsewhere cancels.
- **Decision tools** (`Spoons/DecisionTools.spoon`): PMI, Eisenhower matrix,
  paired comparison, decision matrix, Pareto, risk analysis, cost-benefit,
  history and a decision journal, in one panel. They're a plain HTML/JS web app in the spoon's `web/`
  folder, served by Hammerspoon on `http://localhost:47823` (only this Mac can
  reach it).
  - What you enter is kept in the panel's local storage, which belongs to that
    port: change `spoon.DecisionTools.port` and the tools start empty.
  - Export saves to `~/Downloads` (set `spoon.DecisionTools.downloadDir`).
  - Import opens a file dialog.
  - A notification reminds you once a day, from 9:00 on, while a decision in the journal is due for review (set `spoon.DecisionTools.reviewTime` before `start()`). Clicking it opens the journal.
  - Which tool answers which question, and how to use each: [web/README.md](Spoons/DecisionTools.spoon/web/README.md).
  - How the tools are adapted to the popup, and how to change them: [web/DEVELOPMENT.md](Spoons/DecisionTools.spoon/web/DEVELOPMENT.md).

## Automatic behaviour

- **Auto-reload**: saving any `.lua` file in `~/.hammerspoon` reloads the
  config, so the leader menu's reload (h r) is rarely needed. Other changes (e.g. Cherry writing
  `cherry.db`) don't trigger a reload.
- **Cherry**: finished and abandoned pomodoros are logged to `cherry.db`
  (SQLite, git-ignored) for the stats overlay.
- **SpeedMenu**: upload and download speed in the menu bar. It rescans when the
  network changes (Wi-Fi, Ethernet, VPN) and when switching between light and
  dark mode.
- **MicMute**: microphone status in the menu bar.
- **MountedVolumes**: disks with free-space pie charts in the top-left corner of the desktop.
- **RemindAgenda**: today's and tomorrow's reminders from remind at the bottom left of the desktop, just above the HCalendar strip; it grows upwards as the number of events changes, and CircleClock above it moves up with it. Past events are dimmed, the current one is marked "(now)" and the next one shows a countdown. It re-runs remind every 10 minutes, when a file in `~/markdown/synched_reminders` changes and after wake; clicking it opens the Hyper+C calendar popup.
- **TaskwarriorSummary**: below MountedVolumes (it moves down when more disks are mounted), taskwarrior's state for the active context: how many tasks are overdue and due today, and the top 5 tasks of the `next` report with project and due date ("6d late", "today", "in 3d"). Overdue counts and tasks are red. It re-reads the tasks every 2 minutes and after wake, without changing or syncing anything; clicking it opens the Hyper+T popup.
- **VPNStatus**: the vpn-switch tunnels below TaskwarriorSummary on the left edge of the desktop, each with a coloured dot: green when the tunnel is up and the service behind it answers (a TCP connect to a host and port you give per tunnel), amber when the tunnel is up but the service doesn't answer, red when the tunnel is down. A tunnel marked `onDemand` (connected only when needed) shows a grey "off" when down instead of red; one marked `optional` only appears while connected. It checks every 30 seconds, when a tunnel starts or stops, when the network changes and after wake; clicking it opens VPN Switch and checks again. The tunnel list names internal hosts, so it lives in `local/vpn_tunnels.lua`, which is git-ignored: copy `local/vpn_tunnels.example.lua` to start one. Without it the widget isn't loaded.

  Hyper+O opens the VPN menu together with an overview pane in the middle of the screen, for a look from any window:
    - it shows the widget's rows, larger, on a dark background, and works with the widget hidden;
    - it shows the last check at once, checks again and redraws as the results come in;
    - it stays open after you pick a tunnel in the menu, so you can watch it connect or disconnect;
    - Esc closes it (and the menu, if still open); pressing Hyper+O again while it's open just checks again.
- **TimebutlerStatus**: the Timebutler clock below VPNStatus on the left edge of the desktop (straight below TaskwarriorSummary when the VPN widget isn't loaded), read through `util tb ... --json`:
    - a coloured dot with the clock's state: green "running since 08:48", amber "paused since 12:10", grey "stopped";
    - while paused, how long the pause has lasted ("paused since 12:10 · 0h 12m");
    - today's break so far (saved entries, earlier pauses and the current one) against the break the law asks for, 30 minutes or 45 past 9 hours of work, shown in every state with a progress bar in TimeFlow's style (its colour gradient, bright over the part done);
    - today's worked time against the daily target, with a bar in the same style; the running session is added to the saved entries and keeps counting between reads;
    - the vacation days used this year (approved and pending) out of the year's total, with the percentage and a bar in the same style.

  It reads the clock every 2 minutes and the balance every hour, both again after wake. Clicking it starts, pauses or resumes the clock, whichever fits its state; Leader menu → t has the other actions. `util` reads its API token through `secret` in `~/.local/bin`, so the spoon passes its own PATH (`spoon.TimebutlerStatus.path`).
- **DWDWeather**: the weather from the Deutscher Wetterdienst at the top of the desktop, in a second column right of the top-left widgets (it moves along when they get wider; the top right is left free for notifications), read from the DWD app API ([dwd.api.bund.dev](https://dwd.api.bund.dev/)), which needs no key:
    - the station name, the weather now (DWD's condition icon as an emoji, temperature and condition) and today's min/max and rain;
    - the air quality from the Umweltbundesamt's air data API (v4, [luftdaten.umweltbundesamt.de](https://luftdaten.umweltbundesamt.de/api/air-data/v4/doc)): UBA's index from "very good" to "very poor" with a dot in its colour, the measuring station and the end of the hour measured (red when it's over 3 hours old), and below it each pollutant measured there (PM2.5, PM10, NO2, O3, SO2, CO) coloured by its own index level, so you can see which one sets the overall level;
    - the next 12 hours as a temperature line over blue rain bars, labelled every 3 hours;
    - the next 4 days with condition, min/max and rain;
    - active DWD warnings for the station in DWD's level colours (yellow, orange, red, violet) with when they apply; the section is left out when there are none.

  The place is personal, so it lives in `local/weather.lua`, which is git-ignored: copy `local/weather.example.lua` to start one. Without it the widget isn't loaded. Its `location` is a DWD station ID (e.g. `10865`) or a town name, which is looked up in DWD's MOSMIX station catalogue (case and umlauts don't matter; with several matches it takes the first and lists the others in the console). Its `airStation` is a UBA station code (e.g. `DESN059`); left out, the widget takes the urban or suburban background station nearest to the weather station, as stations by a road, a factory or in the countryside say less about the air in general; `false` turns the air quality off. The catalogue is cached in `~/Library/Caches/org.hammerspoon.Hammerspoon/` for 30 days. It reads the forecast every 15 minutes and after wake; clicking it reads it again and shows the active warnings in full.
- **Countdown**: countdowns to dates you pick, in the style of TimeFlow, stacked upwards from the bottom-right corner of the desktop. Each shows its topic and date, the years, months and days left (zero units left out), and hours, minutes, seconds and the total number of days below; updated every second. A date can be one-off (DD.MM.YYYY) or every year (DD.MM., e.g. 24.12. for Christmas, which moves on to next year once the day is over). On the day it says "Today!", and a one-off date that has passed says how many days ago. Hyper+K opens a list, in the style of the hotkey cheatsheet, to add one (asks for the topic, then the date, in the same style), edit one (the same two steps, filled in with its current topic and date) or remove one. They're personal, so they're saved in `local/countdowns.json`, which is git-ignored; add `"startDate": "YYYY-MM-DD"` to an entry there to get a TimeFlow-style bar showing how much of the way since then is done.
- **Desktop widgets**: CircleClock, TimeFlow, HCalendar and BingDaily (daily
  Bing wallpaper). All desktop widgets sit in one column on the left edge: MountedVolumes, TaskwarriorSummary, VPNStatus and TimebutlerStatus at the top; CircleClock, RemindAgenda, HCalendar (month) and TimeFlow (year) at the bottom. The exceptions are DWDWeather, at the top in a second column next to them, and Countdown, whose widgets stack up from the bottom-right corner.
- **Claude Code notifications** (`modules/claudeNotify.lua`): a notification when a Claude Code session finishes or waits for you, and a click on it (or Hyper+J later) jumps back to that session's tmux and WezTerm pane.
    - `bin/claude-notify` is the Stop and Notification hook: it passes the hook's JSON and the pane it runs in (`WEZTERM_PANE`, `TMUX_PANE`, `TMUX`) to Hammerspoon as a `hammerspoon://claude?…` URL. `bin/claude-notify install` registers it in `~/.claude/settings.json`; it needs `jq`.
    - Stop says "Claude finished" with the start of the last message; permission prompts and questions say so with a sound. The idle reminder Claude sends a minute after it stops is skipped.
    - Nothing is shown while you're looking at the session: WezTerm in front with its pane focused and, in tmux, its pane active. A new notification from a session replaces the old one.
- **FadeLogo**: the Hammerspoon logo fades in on load.

## Spoons

Spoons are committed in `Spoons/` so the config works offline and on a fresh
machine. Spoons loaded with `Install:andUse(...)` in `init.lua` are fetched by
SpoonInstall if they're missing. Spoons loaded with `hs.loadSpoon(...)` must
already be in `Spoons/`.

Installed but not currently used: MouseCircle, ReloadConfiguration,
TimeMachineProgress.

## Tests

Logic that doesn't need `hs.*` lives in plain Lua files inside the spoon
or module (`Spoons/Cherry.spoon/days.lua`,
`Spoons/TaskwarriorViews.spoon/ansi.lua`, `Spoons/QuickNote.spoon/insert.lua`,
`Spoons/DecisionTools.spoon/files.lua`,
`Spoons/DecisionTools.spoon/reviews.lua`,
`Spoons/RemindAgenda.spoon/agenda.lua`,
`Spoons/VPNStatus.spoon/status.lua`,
`Spoons/TaskwarriorSummary.spoon/summary.lua`,
`Spoons/TimebutlerStatus.spoon/status.lua`,
`Spoons/DWDWeather.spoon/forecast.lua`,
`Spoons/DWDWeather.spoon/airquality.lua`,
`modules/popupLayout.lua`,
`modules/fuzzy.lua`, `modules/braveHistory.lua`, `modules/bookmarks.lua`, `modules/notes.lua`,
`modules/clipboardHistory.lua`, `modules/sshHosts.lua`, `modules/wezterm.lua`,
`modules/mapsLookup.lua`, `modules/claudeNotify.lua`, `modules/selectionActions.lua`, `modules/panGuard.lua`) and is tested
with
[busted](https://lunarmodules.github.io/busted/); specs are in `spec/`.
Hammerspoon runs Lua 5.4, so install busted for 5.4 rather than Homebrew's
default `lua`:

```sh
brew install lua@5.4 luarocks node
luarocks --lua-version 5.4 --lua-dir "$(brew --prefix lua@5.4)" install busted
make test
```

The decision tools' scripts are tested with Node's own test runner (`spec/web/`), which runs them with a few faked parts of the browser.

`make test-web` clicks through the decision tools' real pages in an invisible WebKit window (`spec/webkit/`). For each analysis tool and the decision journal it starts empty, adds entries, exports them, loads each sample (the journal has none), imports the export again and reopens the panel, and it fails on any JavaScript error. It isn't part of `make test`, because it takes about 10 seconds and needs Swift (Xcode or its command line tools). Run it after changing or updating the web app.

`make test` pins `TZ=Europe/Berlin` so the daylight-saving cases are
deterministic.

Modules that use `hs.*` only when they run, not when they load, can be required in a spec after setting an empty `hs` table first (`_G.hs = _G.hs or {}`, as in `spec/clipboard_history_spec.lua`), so their plain functions are tested without Hammerspoon. Code that does call `hs.*` can be tested the same way by putting fake versions of just the functions it uses into that table.

## License

MIT, see [LICENSE](LICENSE). The bundled spoons in `Spoons/` belong to their
respective authors and are MIT-licensed as noted in each spoon's `init.lua`.
