// The Pareto script calls this.showToast, which it doesn't define: its messages
// never appear, and the call throws. The spoon adds this file to the page after
// that script (files.toolPage), before the tool starts on DOMContentLoaded.
if (!ParetoAnalyzer.prototype.showToast) {
  ParetoAnalyzer.prototype.showToast = function (message, type, backgroundColor, textColor) {
    const options = { backgroundColor, textColor };
    return type === 'error' ? this.toasts.error(message, options)
      : this.toasts.show(message, { ...options, type });
  };
}
