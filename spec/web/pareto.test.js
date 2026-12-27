const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, file, plain } = require('./page.js');

function open(answer) {
  const page = openPage('pareto', { answer });
  const tool = page.tool('ParetoAnalyzer', {
    groups: [], items: [], scoringMethod: 'frequency', paretoThreshold: 80,
    analysis: { totalScore: 0, priorityGroupCount: 0, priorityGroupIds: [] },
    updateAnalysis() { this.updateGroupScores(); },
  }, t => ({ toastManager: t.toasts, validateItem: i => t.validateItem(i) }));
  return { page, tool };
}

for (const [type, groups, items, ungrouped] of [['technical', 6, 12, 0], ['everyday', 6, 12, 0], ['edge-cases', 2, 6, 2]]) {
  test(`the ${type} sample has each group once, with its items`, async () => {
    const { tool } = open();
    tool.showSampleTypeModal = async () => type;
    await tool.handleLoadSample();
    assert.equal(tool.groups.length, groups);
    assert.equal(new Set(tool.groups.map(g => g.name)).size, groups);
    assert.ok(tool.groups.every(g => g.name && g.itemCount === 2));
    assert.equal(tool.items.length, items);
    assert.ok(tool.items.every(i => i.text));
    assert.equal(tool.items.filter(i => !i.groupId).length, ungrouped);
  });
}

test('an imported group can get a custom score', async () => {
  for (const answer of ['Replace All', 'Add to Existing']) {
    const { page, tool } = open(answer);
    await tool.handleImport(file('x.json', JSON.stringify({ data: [{ id: 'g', type: 'group', text: 'Billing' }] })));
    assert.equal(plain(tool.groups)[0].customScore, 0, answer);
    let asked;
    page.get('window').prompt = (_, value) => { asked = value; return '7'; };
    page.get('ModalManager').prompt = async (_, value) => { asked = value; return '7'; };
    await tool.setCustomScore(tool.groups[0].id);
    assert.equal(asked, '0');
    assert.equal(tool.groups[0].customScore, 7);
  }
});

test('no group is a priority while all scores are 0', () => {
  const { tool } = open();
  const analyze = scores => {
    tool.groups = scores.map((score, i) => ({ id: `g${i}`, score, createdAt: `${i}` }));
    tool.calculatePercentages();
    tool.identifyPriorityGroups();
    return tool.groups.filter(g => g.isPriority).length;
  };
  assert.equal(analyze([0, 0, 0]), 0);
  assert.equal(tool.analysis.priorityGroupCount, 0);
  assert.equal(plain(tool.analysis.priorityGroupIds).length, 0);
  assert.equal(analyze([9, 6, 3, 2]), 2);
  assert.equal(analyze([9, 1]), 1);
});

test('the impact selector is shown when a saved analysis uses it', () => {
  for (const [scoringMethod, display] of [['impact', 'flex'], ['frequency', 'none']]) {
    const { tool } = open();
    tool.impactSelector = { style: { display: 'none' } };
    tool.scoringMethodSelect = {};
    tool.storage.load = () => ({ scoringMethod });
    tool.loadState();
    assert.equal(tool.impactSelector.style.display, display);
  }
});

test("a group card's label doesn't promise a shortcut that can't work", () => {
  const { tool } = open();
  const group = { id: 'g', name: 'Billing', score: 7, customScore: 7, rank: 1, percentage: 100, cumulativePercentage: 100 };
  tool.scoringMethod = 'custom';
  assert.equal(tool.createGroupCard(group).getAttribute('aria-label'), 'Billing - Score: 7. Press Enter to set score');
  tool.scoringMethod = 'frequency';
  assert.equal(tool.createGroupCard(group).getAttribute('aria-label'), null);
});

function customCard() {
  const { tool } = open();
  const group = { id: 'g', name: 'Billing', score: 7, customScore: 7, rank: 1, percentage: 100, cumulativePercentage: 100 };
  const asked = [];
  Object.assign(tool, { scoringMethod: 'custom', setCustomScore: async id => { asked.push(id); }, groupsContainer: { children: [] } });
  const card = tool.createGroupCard(group);
  const press = async event => {
    let prevented = false;
    for (const listener of card.listeners) await listener({ key: 'Enter', target: card, preventDefault() { prevented = true; }, ...event });
    return prevented;
  };
  return { tool, card, asked, press };
}

test('Enter on a group card asks for its custom score, then focuses the redrawn card', async () => {
  const { tool, asked, press } = customCard();
  const focused = [];
  tool.groupsContainer.children = ['other', 'g'].map(groupId => ({ dataset: { groupId }, focus() { focused.push(groupId); } }));
  assert.equal(await press(), true);
  assert.deepEqual(asked, ['g']);
  assert.deepEqual(focused, ['g']);
});

test('Enter on something inside the card, or with a modifier, does not ask', async () => {
  const { asked, press } = customCard();
  await press({ target: {} });
  await press({ metaKey: true });
  await press({ key: 'a' });
  assert.deepEqual(asked, []);
});

test('"Plan as tasks" hands the priority groups to the Eisenhower matrix, best first', () => {
  const { page, tool } = open();
  tool.groups = [
    { name: 'Rare', rank: 3, isPriority: false }, { name: 'Second', rank: 2, isPriority: true }, { name: 'First', rank: 1, isPriority: true },
  ];
  tool.planAsTasks();
  assert.deepEqual(JSON.parse(page.storage['tasks_eisenhower-matrix']), { source: 'Pareto', quadrant: 'schedule', tasks: ['First', 'Second'] });
  assert.equal(page.get('window.location.href'), page.get("HistoryManager.getToolUrl('eisenhower-matrix')"));
});

test('messages on light grey have dark text', () => {
  const { tool } = open();
  const shown = [];
  tool.toasts = { show: (message, options) => shown.push(options), error: (message, options) => shown.push({ ...options, type: 'error' }) };
  tool.showToast('Moved to Ungrouped', 'info', '#9ca3af');
  tool.showToast('Moved to Billing', 'info', '#ef4444');
  tool.showToast('Score must be between 0 and 10,000', 'error');
  assert.deepEqual(plain(shown).map(o => [o.type, o.textColor]), [['info', '#1f2937'], ['info', undefined], ['error', undefined]]);
});

test("the chart's text is readable in both themes", () => {
  for (const [dark, color] of [[true, '#e5e7eb'], [false, '#1f2937']]) {
    const { page, tool } = open();
    page.get('document.body').classList = { contains: name => dark && name === 'dark-mode' };
    page.get('window').getComputedStyle = () => ({ paddingLeft: '0', paddingRight: '0' });
    const texts = {};
    const ctx = new Proxy({ measureText: text => ({ width: text.length * 7 }), fillText(text) { texts[text] = this.fillStyle; } },
      { get: (target, key) => target[key] ?? (() => {}) });
    tool.paretoChart = { getContext: () => ctx, parentElement: { clientWidth: 600 }, style: {} };
    tool.groups = [{ name: 'Billing', score: 3, cumulativePercentage: 100, isPriority: true, color: '#ef4444' }];
    tool.drawParetoChart();
    assert.equal(texts.Billing, color);
    assert.equal(texts['Pareto Chart'], color);
  }
});
