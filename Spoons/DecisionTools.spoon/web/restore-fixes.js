// "Restore" in the History tab: the tools show the restored session but don't
// save it, so it was gone after switching tools without a change. This saves it
// at once. The spoon adds this file after the tool's script (files.toolPage),
// before the tool starts. Pareto isn't listed because it does save.
(() => {
  function saveRestored(tool, name, load, save) {
    const original = tool.prototype[load];
    tool.prototype[load] = function () {
      let restoring = false;
      try { restoring = !!JSON.parse(localStorage.getItem(`restore_${name}`))?.data; } catch { /* the tool reports it */ }
      const items = original.call(this);
      if (restoring) {
        if (items) this.items = items;   // PMI returns them instead
        this[save]();
      }
      return items;
    };
  }

  if (typeof ProsConsManager !== 'undefined') saveRestored(ProsConsManager, 'pmi', 'loadItems', 'saveItems');
  if (typeof EisenhowerMatrix !== 'undefined') saveRestored(EisenhowerMatrix, 'eisenhower-matrix', 'loadTasks', 'saveState');
  if (typeof PairedComparison !== 'undefined') saveRestored(PairedComparison, 'paired-comparison', 'loadState', 'saveState');
  if (typeof DecisionMatrix !== 'undefined') saveRestored(DecisionMatrix, 'decision-matrix', 'loadState', 'saveState');
  if (typeof RiskAnalyzer !== 'undefined') saveRestored(RiskAnalyzer, 'risk-analysis', 'loadState', 'saveState');
  if (typeof CostBenefitAnalyzer !== 'undefined') saveRestored(CostBenefitAnalyzer, 'cost-benefit', 'loadState', 'saveState');
})();
