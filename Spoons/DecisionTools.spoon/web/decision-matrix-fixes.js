// Fixes for the decision matrix. The spoon adds this file after its script
// (files.toolPage), before the tool starts.
(() => {
  // "Add to Existing" matches criteria and options by name but scores by ID, so
  // scores were lost when a name had another ID. Give the imported entries the
  // IDs of the existing ones with the same name. Existing scores are kept; only
  // cells without one are filled from the file.
  function useExistingIds(tool, imported) {
    const translate = (entries = [], existing) => entries.map(entry => {
      const sameName = existing.find(e => e.name.toLowerCase() === entry.name.toLowerCase());
      const taken = existing.some(e => e.id === entry.id);
      return { oldId: entry.id, entry: { ...entry, id: sameName?.id ?? (taken ? tool.generateId('import') : entry.id) } };
    });
    const criteria = translate(imported.criteria, tool.criteria);
    const options = translate(imported.options, tool.options);
    const scores = {};
    for (const option of options) {
      const row = scores[option.entry.id] ??= {};
      for (const criterion of criteria) {
        const score = tool.scores[option.entry.id]?.[criterion.entry.id]
          || imported.scores?.[option.oldId]?.[criterion.oldId];
        if (score) row[criterion.entry.id] = score;
      }
    }
    return { ...imported, criteria: criteria.map(c => c.entry), options: options.map(o => o.entry), scores };
  }

  // The constructor calls loadState once, after making the manager
  const loadState = DecisionMatrix.prototype.loadState;
  DecisionMatrix.prototype.loadState = function () {
    const manager = this.importExportManager;
    for (const method of ['importFromFile', 'importFromData']) {
      const original = manager[method];
      manager[method] = async (...args) => {
        const result = await original.apply(manager, args);
        if (result?.merge) result.items = [useExistingIds(this, result.items[0])];
        return result;
      };
    }
    return loadState.call(this);
  };

  // The winner named in a History entry ignored the weights
  DecisionMatrix.prototype.getWinner = function () { return this.getRankings()[0] ?? null; };
})();
