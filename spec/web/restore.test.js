const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, plain } = require('./page.js');

const tools = [
  ['pmi', 'ProsConsManager', 'loadItems', { items: [{ id: 'a', text: 'x', type: 'pro', weight: 3 }] }],
  ['eisenhower-matrix', 'EisenhowerMatrix', 'loadTasks', { tasks: [{ id: 'a', text: 'x', quadrant: 'schedule' }] }],
  ['paired-comparison', 'PairedComparison', 'loadState', { options: [{ id: 'a', name: 'x' }] }],
  ['decision-matrix', 'DecisionMatrix', 'loadState', { options: [{ id: 'a', name: 'x' }], criteria: [], scores: {} }],
  ['pareto', 'ParetoAnalyzer', 'loadState', { groups: [], items: [{ id: 'a', text: 'x' }] }],
  ['risk-analysis', 'RiskAnalyzer', 'loadState', { risks: [{ id: 'a', text: 'x' }] }],
  ['cost-benefit', 'CostBenefitAnalyzer', 'loadState', { items: [{ id: 'a', description: 'x' }] }],
];

for (const [name, className, load, data] of tools) {
  const list = Object.keys(data).find(key => data[key].length);

  test(`${name}: a restored session is saved at once`, () => {
    const page = openPage(name, { storage: { [`restore_${name}`]: JSON.stringify({ data }) } });
    const tool = page.tool(className, { scoringMethodSelect: {}, impactSelector: { style: {} } });
    tool[load]();
    assert.equal(page.saved?.[list][0].id, 'a');
    assert.equal(page.storage[`restore_${name}`], undefined);
  });

  test(`${name}: nothing is saved without a session to restore`, () => {
    for (const storage of [{}, { [`restore_${name}`]: 'broken' }]) {
      const page = openPage(name, { storage });
      const result = page.tool(className, { scoringMethodSelect: {}, impactSelector: { style: {} } })[load]();
      if (name === 'pmi') assert.deepEqual(plain(result), []);
      assert.equal(page.saved, undefined);
    }
  });
}
