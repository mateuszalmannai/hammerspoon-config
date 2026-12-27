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

  // While all scores are 0, every group's cumulative share is 0% and so within
  // the 80%: all were marked "★ Priority"
  const identifyPriorityGroups = ParetoAnalyzer.prototype.identifyPriorityGroups;
  ParetoAnalyzer.prototype.identifyPriorityGroups = function () {
    identifyPriorityGroups.call(this);
    if (this.groups.some(group => group.score > 0)) return;
    for (const group of this.groups) group.isPriority = false;
    this.analysis.priorityGroupIds = [];
    this.analysis.priorityGroupCount = 0;
  };

  // The impact buttons only appeared when "Impact" was chosen, not when a saved
  // or restored analysis already used it
  const loadState = ParetoAnalyzer.prototype.loadState;
  ParetoAnalyzer.prototype.loadState = function () {
    loadState.call(this);
    this.impactSelector.style.display = this.scoringMethod === 'impact' ? 'flex' : 'none';
  };

  // With custom scores, a group card's screen reader label says "Press Cmd+1-9,0
  // to set score". The panel takes Cmd+number to switch tools, and the script
  // listens for Option+number, which types other characters on a Mac. Enter on
  // the card opens "Set Custom Score" instead.
  const createGroupCard = ParetoAnalyzer.prototype.createGroupCard;
  ParetoAnalyzer.prototype.createGroupCard = function (group) {
    const card = createGroupCard.call(this, group);
    if (this.scoringMethod !== 'custom') return card;
    card.setAttribute('aria-label', card.getAttribute('aria-label').replace(/Press Cmd\+1-9,0 to set score$/, 'Press Enter to set score'));
    card.addEventListener('keydown', async event => {
      // Not on the name or a button inside the card: Enter has its own use there
      if (event.key !== 'Enter' || event.target !== card || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      await this.setCustomScore(group.id);
      // A new score redraws the cards, and the dialog took the focus
      [...this.groupsContainer.children].find(c => c.dataset.groupId === group.id)?.focus();
    });
    return card;
  };
})();
