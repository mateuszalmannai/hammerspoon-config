// Fixes for the Pareto tool. The spoon adds this file after its script
// (files.toolPage), before the tool starts.
(() => {
  // "Load Sample" takes every entry that names its group for a group of its own,
  // so each group came twice, and fails on groups that have a `name`. Give it
  // each group once, and entries that refer to it by ID.
  const getSampleData = SampleDataManager.prototype.getSampleData;
  SampleDataManager.prototype.getSampleData = function (tool, type) {
    const sample = getSampleData.call(this, tool, type);
    if (tool !== 'pareto' || !sample) return sample;
    const groups = new Map();
    const groupId = name => {
      if (!groups.has(name)) groups.set(name, { id: `group_${groups.size + 1}`, type: 'group', text: name });
      return groups.get(name).id;
    };
    const items = [];
    for (const { group, ...entry } of sample.data) {
      if (entry.type === 'group') groupId(group ?? entry.name ?? entry.text);
      else items.push(group === undefined ? entry : { ...entry, groupId: groupId(group) });
    }
    return { ...sample, data: [...groups.values(), ...items] };
  };

  // Imported groups have no custom score, on which "Set Custom Score" fails
  const updateGroupScores = ParetoAnalyzer.prototype.updateGroupScores;
  ParetoAnalyzer.prototype.updateGroupScores = function () {
    for (const group of this.groups) group.customScore ??= 0;
    return updateGroupScores.call(this);
  };
})();
