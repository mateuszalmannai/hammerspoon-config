// "Load Sample" offers "Technical", "Everyday" and "Edge Cases", but the message
// afterwards took everything that isn't technical for the everyday sample. The
// spoon adds this file after the tool's script (files.toolPage), before the tool
// starts.
(() => {
  // How the tools' messages name the everyday sample
  const EVERYDAY = /^(Everyday|Vacation Destinations|Household Time Wasters)(?= sample )/;

  const Tool = [
    () => ProsConsManager, () => EisenhowerMatrix, () => DecisionMatrix,
    () => RiskAnalyzer, () => PairedComparison, () => ParetoAnalyzer,
  ].map(get => { try { return get(); } catch { return null; } }).find(Boolean);   // each page has one
  if (!Tool) return;

  let loadedType = null;
  const getSampleData = SampleDataManager.prototype.getSampleData;
  SampleDataManager.prototype.getSampleData = function (tool, type) {
    loadedType = type;
    return getSampleData.call(this, tool, type);
  };

  const handleLoadSample = Tool.prototype.handleLoadSample;
  Tool.prototype.handleLoadSample = async function () {
    const { toasts } = this;
    loadedType = null;
    this.toasts = Object.create(toasts, {
      show: {
        value: (message, ...rest) => toasts.show(
          loadedType === 'edge-cases' ? message.replace(EVERYDAY, 'Edge Cases') : message, ...rest),
      },
    });
    try {
      return await handleLoadSample.call(this);
    } finally {
      this.toasts = toasts;
    }
  };
})();
