// The Pareto script calls this.showToast, which it doesn't define: its messages
// never appear, and the call throws. The spoon adds this file to the page after
// that script (files.toolPage), before the tool starts on DOMContentLoaded.
//
// White text is too faint on the light grey of some messages, so those get the
// dark text that the script itself gives a few of them.
if (!ParetoAnalyzer.prototype.showToast) {
  ParetoAnalyzer.prototype.showToast = function (message, type, backgroundColor, textColor) {
    if (backgroundColor === '#9ca3af') textColor ??= '#1f2937';
    const options = { backgroundColor, textColor };
    return type === 'error' ? this.toasts.error(message, options)
      : this.toasts.show(message, { ...options, type });
  };
}
