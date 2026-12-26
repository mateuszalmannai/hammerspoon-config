-- The look shared by the dark, translucent webview popups: searchPanel,
-- promptPanel and the QuickNote spoon. Each puts `popupTheme.css` at the start
-- of its own <style> and adds only its layout, for the elements #panel (the
-- whole popup) and #q (its text box).
--
-- DecisionTools has its own version of these colours, for a whole web app and
-- less see-through: `:root` in its web/panel.html, and web/panel-theme.css.

local popupTheme = {}

popupTheme.css = [==[
  :root {
    --bg: rgba(24, 24, 27, 0.86);          /* how see-through the popups are */
    --line: rgba(255, 255, 255, 0.12);
    --text: #eee;
    --text-strong: #fff;
    --text-faint: rgba(255, 255, 255, 0.4);
    --placeholder: rgba(255, 255, 255, 0.35);
    --field: rgba(255, 255, 255, 0.07);
    --accent: rgba(10, 132, 255, 0.55);    /* the selected row */
    --error: #FF7878;
  }
  html, body { margin: 0; height: 100%; background: transparent; overflow: hidden;
    font: 14px -apple-system, BlinkMacSystemFont, sans-serif; color: var(--text);
    -webkit-user-select: none; cursor: default; }
  #panel { box-sizing: border-box; height: 100%; display: flex; overflow: hidden;
    background: var(--bg); border: 1px solid var(--line); border-radius: 14px; }
  #q { padding: 10px 12px; font: inherit; font-size: 17px; color: var(--text-strong);
    background: var(--field); border: none; border-radius: 8px; outline: none; }
  #q::placeholder { color: var(--placeholder); }
]==]

return popupTheme
