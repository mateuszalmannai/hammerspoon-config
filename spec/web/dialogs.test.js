const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, plain } = require('./page.js');

const pareto = () => ({
  groups: [{ id: 'g', name: 'Old', color: '#111111', customScore: 3 }],
  items: [{ id: 'i', text: 'x', groupId: 'g' }],
  getNextColor: () => '#222222', updateAnalysis() {}, saveState() {}, showToast() {},
});
const matrix = () => ({
  criteria: [{ id: 'c', name: 'Cost', weight: 5 }], options: [{ id: 'o', name: 'A' }], scores: { o: { c: 6 } },
  calculateScores() {}, saveState() {},
});

// page, class, its state, method, argument, what is suggested, the answer, and what it changes
const actions = [
  ['pareto', 'ParetoAnalyzer', pareto, 'createGroup', '', '', 'New', t => assert.equal(t.groups[1].name, 'New')],
  ['pareto', 'ParetoAnalyzer', pareto, 'renameGroup', 'g', 'Old', 'New', t => assert.equal(t.groups[0].name, 'New')],
  ['pareto', 'ParetoAnalyzer', pareto, 'changeGroupColor', 'g', '#111111', '#333333', t => assert.equal(t.groups[0].color, '#333333')],
  ['pareto', 'ParetoAnalyzer', pareto, 'setCustomScore', 'g', '3', '7', t => assert.equal(t.groups[0].customScore, 7)],
  ['pareto', 'ParetoAnalyzer', pareto, 'deleteGroup', 'g', undefined, true, t => {
    assert.equal(t.groups.length, 0);
    assert.equal(t.items[0].groupId, null);
  }],
  ['decision-matrix', 'DecisionMatrix', matrix, 'deleteCriteria', 'c', undefined, true, t => {
    assert.equal(t.criteria.length, 0);
    assert.deepEqual(plain(t.scores), { o: {} });
  }],
  ['decision-matrix', 'DecisionMatrix', matrix, 'deleteOption', 'o', undefined, true, t => {
    assert.equal(t.options.length, 0);
    assert.deepEqual(plain(t.scores), {});
  }],
];

for (const [name, className, state, method, argument, suggested, answer, check] of actions) {
  // Runs the action with this answer; the tool, and what it asked
  async function run(given) {
    const page = openPage(name);
    const asked = [];
    const modal = page.get('ModalManager');
    modal.prompt = async (_, value) => { asked.push(value); return given; };
    modal.confirm = async () => { asked.push(undefined); return given; };
    const tool = page.tool(className, state());
    await tool[method](argument);
    return { tool, asked, messages: page.messages };
  }

  test(`${name}: ${method} asks once with the tool's own dialog`, async () => {
    const { tool, asked, messages } = await run(answer);
    assert.deepEqual(asked, [suggested]);
    assert.equal(messages.length, 1);
    check(tool);
  });

  test(`${name}: ${method} changes nothing when cancelled`, async () => {
    const { tool, messages } = await run(typeof answer === 'string' ? null : false);
    const data = t => plain({ groups: t.groups, items: t.items, criteria: t.criteria, options: t.options, scores: t.scores });
    assert.deepEqual(data(tool), data(state()));
    assert.equal(messages.length, 0);
  });
}

test('pareto: a group with a given name, or an empty one, is handled without asking', async () => {
  const page = openPage('pareto');
  const ask = () => assert.fail('asked');
  Object.assign(page.get('ModalManager'), { prompt: ask, confirm: ask });
  const tool = page.tool('ParetoAnalyzer', { ...pareto(), items: [] });
  await tool.createGroup('Named');
  assert.equal(tool.groups[1].name, 'Named');
  await tool.deleteGroup('g');
  assert.deepEqual(plain(tool.groups.map(g => g.name)), ['Named']);
});
