const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, plain } = require('./page.js');

// The draft risks that "Check for risks" in the decision matrix leaves
const drafts = {
  option: 'B', notScored: [],
  risks: [{ text: 'B: weak on Size (1/10)', probability: 5, impact: 5 }, { text: 'B: weak on Speed (5/10)', probability: 3, impact: 4 }],
};
const mine = [{ id: 'r1', text: 'b: weak on size (1/10)', probability: 1, impact: 2, quadrant: 'accept', riskScore: 2 }];

async function takeOver(risks, handover = drafts, answer) {
  const page = openPage('risk-analysis', { answer, storage: { 'risks_risk-analysis': JSON.stringify(handover) } });
  const tool = page.tool('RiskAnalyzer', { risks: plain(risks) });
  await tool.takeOverRisks();
  return { page, tool, list: plain(tool.risks.map(r => `${r.text} P${r.probability} I${r.impact} ${r.quadrant} ${r.riskScore}`)) };
}

test('an empty risk analysis takes over the draft risks without asking, once', async () => {
  const { page, tool, list } = await takeOver([]);
  assert.deepEqual(list, ['B: weak on Size (1/10) P5 I5 critical 25', 'B: weak on Speed (5/10) P3 I4 monitor 12']);
  assert.equal(new Set(tool.risks.map(r => r.id)).size, 2);
  assert.deepEqual(page.dialogs, []);
  assert.equal(page.saved.risks.length, 2);
  assert.deepEqual(page.messages.map(m => m.message), ['2 draft risks for B taken over. Adjust their ratings']);
  await tool.takeOverRisks();
  assert.equal(tool.risks.length, 2);
});

test('a message names the criteria without a score', async () => {
  const { page } = await takeOver([], { ...drafts, risks: drafts.risks.slice(1), notScored: ['Cost', 'Look'] });
  assert.equal(page.messages[0].message, '1 draft risk for B taken over. Adjust its ratings. Not scored in the matrix: Cost, Look');
});

test('draft risks added to existing ones leave a risk with the same text as it is', async () => {
  const { page, list } = await takeOver(mine, drafts, 'Add to Existing');
  assert.deepEqual(page.dialogs[0].buttons.sort(), ['Add to Existing', 'Cancel', 'Replace All']);
  assert.deepEqual(list, ['b: weak on size (1/10) P1 I2 accept 2', 'B: weak on Speed (5/10) P3 I4 monitor 12']);
  assert.equal(page.messages[0].message, '1 draft risk for B taken over. Adjust its ratings. Already there: 1');
});

test('draft risks can replace the existing ones', async () => {
  const { page, list } = await takeOver(mine, drafts, 'Replace All');
  assert.equal(list.length, 2);
  assert.equal(list[0], 'B: weak on Size (1/10) P5 I5 critical 25');
  assert.equal(page.saved.risks.length, 2);
});

for (const answer of ['Cancel', 'Esc']) {
  test(`"${answer}" leaves the risks as they were`, async () => {
    const { page, tool } = await takeOver(mine, drafts, answer);
    assert.deepEqual(plain(tool.risks), mine);
    assert.equal(page.saved, undefined);
    assert.equal(page.storage['risks_risk-analysis'], undefined);
  });
}

test('"Plan as tasks" hands the critical risks to the Eisenhower matrix, highest score first', () => {
  const page = openPage('risk-analysis');
  const tool = page.tool('RiskAnalyzer', { risks: [
    { text: 'Rain', quadrant: 'critical', riskScore: 16 }, { text: 'Power cut', quadrant: 'monitor', riskScore: 15 },
    { text: 'Storm', quadrant: 'critical', riskScore: 25 },
  ] });
  tool.planAsTasks();
  assert.deepEqual(JSON.parse(page.storage['tasks_eisenhower-matrix']),
    { source: 'the risk analysis', quadrant: 'do-first', tasks: ['Reduce risk: Storm', 'Reduce risk: Rain'] });
  assert.equal(page.get('window.location.href'), page.get("HistoryManager.getToolUrl('eisenhower-matrix')"));
});

test('"Plan as tasks" only shows while there are critical risks', () => {
  const tool = openPage('risk-analysis').tool('RiskAnalyzer', { risks: [], planAsTasksBtn: { style: {} } });
  tool.updateCounts();
  assert.equal(tool.planAsTasksBtn.style.display, 'none');
  tool.risks = [{ quadrant: 'critical' }];
  tool.updateCounts();
  assert.equal(tool.planAsTasksBtn.style.display, '');
});
