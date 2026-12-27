// Fixes for the History page, which misses the cost-benefit tool and a place for
// its messages. The spoon adds this file after its script (files.toolPage),
// before the page starts.
(() => {
  const TOOL = 'cost-benefit', NAME = 'Cost-Benefit Analysis';

  const { getToolDisplayName, getToolUrl } = HistoryManager;
  HistoryManager.getToolDisplayName = tool => {
    const name = getToolDisplayName(tool);
    return tool === TOOL && name === TOOL ? NAME : name;
  };
  HistoryManager.getToolUrl = tool => {
    const url = getToolUrl(tool);
    return tool === TOOL && url === '#' ? 'cost-benefit-tool.html' : url;
  };

  const filter = document.getElementById('filter-tool');
  if (![...filter.options].some(o => o.value === TOOL)) {
    const option = document.createElement('option');
    option.value = TOOL;
    option.textContent = NAME;
    filter.append(option);
  }

  // Without it, every message throws
  if (!document.getElementById('toast-container')) {
    const container = document.createElement('div');
    container.id = container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.append(container);
  }
})();
