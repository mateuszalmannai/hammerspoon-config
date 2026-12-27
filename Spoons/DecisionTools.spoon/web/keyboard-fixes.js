// Fixes for keys in PMI, Eisenhower, paired comparison and the decision matrix.
// The spoon adds this file after the tool's script (files.toolPage). It listens
// on the window in the capture phase, so before the tool does.
window.addEventListener('keydown', event => {
  // "?" opened the help even while typing, so it couldn't be typed
  if (event.key === '?' && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) event.stopPropagation();

  // Eisenhower's Ctrl+Shift+1-4 waits for the keys "1" to "4", but with Shift
  // they are "!", "@" and so on: name the key by its position instead
  const digit = /^Digit([1-4])$/.exec(event.code)?.[1];
  if (typeof EisenhowerMatrix !== 'undefined' && digit && event.ctrlKey && event.shiftKey) {
    Object.defineProperty(event, 'key', { value: digit });
  }
}, true);
