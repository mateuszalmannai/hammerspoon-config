// Fixes for the paired comparison tool. The spoon adds this file after its
// script (files.toolPage), before the tool starts.
(() => {
  // Adding an option calls this method, which the script doesn't define: it
  // failed before the option was shown and saved
  PairedComparison.prototype.updateCharCounter ??= function () { this.charCounterUtil.update(); };

  // After a choice the pair stays on screen for a moment, but the tool has
  // already moved on: a second click answered the next pair, unseen. Ignore
  // choices until that pair is shown.
  const { chooseOption, skipComparison, showCurrentPair, handleExportCSV } = PairedComparison.prototype;
  PairedComparison.prototype.chooseOption = function (side) {
    if (this.waitingForNextPair) return;
    this.waitingForNextPair = true;
    chooseOption.call(this, side);
  };
  PairedComparison.prototype.skipComparison = function () {
    if (!this.waitingForNextPair) skipComparison.call(this);
  };
  PairedComparison.prototype.showCurrentPair = function () {
    this.waitingForNextPair = false;
    // Restarted in the meantime: there is no pair to show
    if (this.isComparing) showCurrentPair.call(this);
  };

  // The win rate is wins / comparisons, but a CSV has no number of comparisons:
  // imported results all showed 0.0%. Count them from the wins and losses.
  const { calculateRankings } = PairedComparison.prototype;
  PairedComparison.prototype.calculateRankings = function () {
    const options = this.options.map(o => ({ ...o, comparisons: o.wins + o.losses }));
    return calculateRankings.call({ options });
  };

  // The CSV numbers the options in the order they were added; give it the ranking.
  // Its win rate is wins / comparisons, "NaN%" without any; for options that are
  // missing from the results it writes 0, so leave those out there.
  PairedComparison.prototype.handleExportCSV = function () {
    const { options } = this;
    const ranking = this.calculateRankings();
    this.options = ranking;
    this.calculateRankings = () => ranking.filter(({ wins, losses }) => wins + losses > 0);
    try {
      return handleExportCSV.call(this);
    } finally {
      this.options = options;
      delete this.calculateRankings;   // back to the one above
    }
  };
})();
