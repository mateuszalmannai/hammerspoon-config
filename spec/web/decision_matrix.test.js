const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, file, plain } = require('./page.js');

function open(state, answer = 'Add to Existing') {
  const page = openPage('decision-matrix', { answer });
  const tool = page.tool('DecisionMatrix', { ...plain(state), importFile: {} },
    t => ({ toastManager: t.toasts, validateItem: i => t.validateImportItem(i), customCsvRowParser: c => t.parseDecisionMatrixCSV(c) }));
  tool.loadState();   // as the constructor does, after making the manager
  return { page, tool };
}

const mine = {
  criteria: [{ id: 'c1', name: 'Cost', weight: 8 }, { id: 'c2', name: 'Speed', weight: 5 }],
  options: [{ id: 'o1', name: 'A' }],
  scores: { o1: { c1: 6 } },
};

// scores by name, e.g. { A: { Cost: 6 } }
function table(tool) {
  const rows = tool.options.map(o => [o.name, Object.fromEntries(tool.criteria
    .filter(c => tool.scores[o.id]?.[c.id]).map(c => [c.name, tool.scores[o.id][c.id]]))]);
  return plain(Object.fromEntries(rows));
}

test('"Add to Existing" keeps scores of names that have another ID', async () => {
  const { tool } = open(mine);
  await tool.handleImport(file('x.csv', 'Option,cost (Weight: 8),Speed (Weight: 5),Support (Weight: 3)\na,1,9,7\nB,9,5,6'));
  assert.deepEqual(table(tool), { A: { Cost: 6, Speed: 9, Support: 7 }, B: { Cost: 9, Speed: 5, Support: 6 } });
});

test('"Add to Existing" gives a new ID to another entry with the same ID', async () => {
  const { tool } = open(mine);
  const other = { criteria: [{ id: 'c1', name: 'Support', weight: 3 }], options: [{ id: 'o1', name: 'B' }], scores: { o1: { c1: 4 } } };
  await tool.handleImport(file('x.json', JSON.stringify({ data: [other] })));
  assert.deepEqual(table(tool), { A: { Cost: 6 }, B: { Support: 4 } });
});

test('"Replace All" takes the file as it is', async () => {
  const { tool } = open(mine, 'Replace All');
  const other = { criteria: [{ id: 'x', name: 'Cost', weight: 3 }], options: [{ id: 'y', name: 'A' }], scores: { y: { x: 4 } } };
  await tool.handleImport(file('x.json', JSON.stringify({ data: [other] })));
  assert.deepEqual(plain(tool.scores), { y: { x: 4 } });
});

test('the winner is the "Top Choice", by weighted score', () => {
  const { tool } = open({
    criteria: [{ id: 'c1', name: 'Cost', weight: 10 }, { id: 'c2', name: 'Speed', weight: 1 }],
    options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }],
    scores: { o1: { c1: 1, c2: 10 }, o2: { c1: 8, c2: 1 } },
  });
  tool.calculateScores();
  assert.equal(tool.getRankings()[0].name, 'B');
  assert.equal(tool.getWinner().name, 'B');
  assert.equal(open({ criteria: [], options: [], scores: {} }).tool.getWinner(), null);
});

test('a sample added to existing data keeps scores of names that have another ID', async () => {
  const { tool: sample } = open({ criteria: [], options: [], scores: {} });
  sample.showSampleTypeModal = async () => 'technical';
  await sample.handleLoadSample();
  const { criteria, options } = plain({ criteria: sample.criteria, options: sample.options });
  assert.ok(criteria.length && options.length);

  const { tool } = open({
    criteria: criteria.map((c, i) => ({ ...c, id: `mine-c${i}` })), options: options.map((o, i) => ({ ...o, id: `mine-o${i}` })), scores: {},
  });
  tool.showSampleTypeModal = async () => 'technical';
  await tool.handleLoadSample();
  assert.equal(tool.options.length, options.length);
  assert.deepEqual(table(tool), table(sample));
});

// The criteria that "Use as criteria" in paired comparison leaves for the matrix
async function takeOver(state, handover, answer) {
  const { page, tool } = open(state, answer);
  page.storage['criteria_decision-matrix'] = JSON.stringify({ notCompared: [], ...handover });
  await tool.takeOverCriteria();
  return { page, tool, weights: plain(tool.criteria.map(c => `${c.name} ${c.weight}`)) };
}
const ranked = { criteria: [{ name: 'cost', weight: 10 }, { name: 'Support', weight: 1 }] };
const empty = { criteria: [], options: [], scores: {} };

test('an empty matrix takes over the ranked criteria without asking, once', async () => {
  const { page, tool, weights } = await takeOver(empty, ranked);
  assert.deepEqual(weights, ['cost 10', 'Support 1']);
  assert.equal(new Set(tool.criteria.map(c => c.id)).size, 2);
  assert.deepEqual(page.dialogs, []);
  assert.deepEqual(page.saved.criteria.map(c => c.name), ['cost', 'Support']);
  assert.deepEqual(page.messages.map(m => m.message), ['2 criteria taken over from the paired comparison']);
  await tool.takeOverCriteria();
  assert.equal(tool.criteria.length, 2);
  assert.equal(page.messages.length, 1);
});

test('a message names the criteria that were never compared', async () => {
  const { page } = await takeOver(empty, { ...ranked, notCompared: ['Support'] });
  assert.equal(page.messages[0].message, '2 criteria taken over from the paired comparison. Never compared, so weight 5: Support');
});

test('ranked criteria added to a matrix with data set the weight and keep the scores', async () => {
  const { page, tool, weights } = await takeOver(mine, ranked, 'Add to Existing');
  assert.deepEqual(page.dialogs[0].buttons.sort(), ['Add to Existing', 'Cancel', 'Replace All']);
  assert.deepEqual(weights, ['Cost 10', 'Speed 5', 'Support 1']);
  assert.deepEqual(table(tool), { A: { Cost: 6 } });
  assert.equal(tool.options[0].weightedScore, 60);
});

test('ranked criteria can replace a matrix with data', async () => {
  const { page, tool, weights } = await takeOver(mine, ranked, 'Replace All');
  assert.deepEqual(weights, ['cost 10', 'Support 1']);
  assert.deepEqual(plain([tool.options, tool.scores]), [[], {}]);
  assert.deepEqual(page.saved.options, []);
});

for (const answer of ['Cancel', 'Esc']) {
  test(`"${answer}" leaves the matrix as it was`, async () => {
    const { page, tool, weights } = await takeOver(mine, ranked, answer);
    assert.deepEqual(weights, ['Cost 8', 'Speed 5']);
    assert.deepEqual(table(tool), { A: { Cost: 6 } });
    assert.equal(page.saved, undefined);
    assert.equal(page.storage['criteria_decision-matrix'], undefined);
  });
}

test('ranked criteria that would exceed the maximum of 10 change nothing', async () => {
  const criteria = Array.from({ length: 9 }, (_, i) => ({ name: `New ${i}`, weight: 5 }));
  const { page, weights } = await takeOver(mine, { criteria }, 'Add to Existing');
  assert.deepEqual(weights, ['Cost 8', 'Speed 5']);
  assert.equal(page.saved, undefined);
  assert.deepEqual(page.messages, [{ message: 'That would make 11 criteria, but the maximum is 10. Nothing was changed.', type: 'error' }]);
});

// "Check for risks" for option B: criteria with weights and B's scores, A's scores
// by criterion, and what arrives
function checkForRisks(criteria, others = {}) {
  const { page, tool } = open({
    criteria: criteria.map(([name, weight], i) => ({ id: `c${i}`, name, weight })),
    options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }],
    scores: { o1: others, o2: Object.fromEntries(criteria.map(([, , score], i) => [`c${i}`, score]).filter(([, score]) => score)) },
  });
  tool.calculateScores();
  tool.checkForRisks('o2');
  return { page, handover: JSON.parse(page.storage['risks_risk-analysis'] ?? 'null') };
}

test('"Check for risks" drafts a risk for each criterion the option scores 5 or less on', () => {
  const { page, handover } = checkForRisks([['Cost', 10, 9], ['Speed', 7, 5], ['Support', 3, 3], ['Size', 10, 1], ['Look', 1, 6]]);
  assert.deepEqual(handover, {
    option: 'B',
    risks: [
      { text: 'B: weak on Speed (5/10)', probability: 3, impact: 4 },
      { text: 'B: weak on Support (3/10)', probability: 4, impact: 2 },
      { text: 'B: weak on Size (1/10)', probability: 5, impact: 5 },
    ],
    notScored: [],
  });
  assert.equal(page.get('location').href, 'risk-analysis-tool.html');
});

test('"Check for risks" makes no risk of a criterion without a score, but names it', () => {
  const { handover } = checkForRisks([['Cost', 10, 2], ['Speed', 7]]);
  assert.deepEqual(handover.risks.map(r => r.text), ['B: weak on Cost (2/10)']);
  assert.deepEqual(handover.notScored, ['Speed']);
});

test('"Check for risks" stays in the matrix when there is nothing to draft', () => {
  for (const [criteria, message] of [
    [[['Cost', 10]], 'Score B first'],
    [[['Cost', 10, 8]], 'B has no score of 5 or less, so there are no risks to draft'],
    [[['Cost', 10, 8], ['Speed', 5]], 'B has no score of 5 or less, so there are no risks to draft. Not scored yet: Speed'],
    [[['Cost', 10, 8]], 'B has no score of 5 or less, so there are no risks to draft. Other options with low scores: A', { c0: 3 }],
  ].map(([criteria, message, others]) => [[criteria, others], message])) {
    const { page, handover } = checkForRisks(...criteria);
    assert.equal(handover, null);
    assert.equal(page.get('location').href, undefined);
    assert.deepEqual(page.messages, [{ message, type: 'info' }]);
  }
});

test('"Check for risks" works for an option that is not the top choice', () => {
  const { page, handover } = checkForRisks([['Cost', 10, 3]], { c0: 9 });
  assert.equal(handover.option, 'B');
  assert.deepEqual(handover.risks.map(r => r.text), ['B: weak on Cost (3/10)']);
  assert.equal(page.get('location').href, 'risk-analysis-tool.html');
});

// The example in the guide: B 115, A 114, C 86
const close = {
  criteria: [{ id: 'c1', name: 'Cost', weight: 8 }, { id: 'c2', name: 'Speed', weight: 5 }, { id: 'c3', name: 'Support', weight: 3 }],
  options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }, { id: 'o3', name: 'C' }],
  scores: { o1: { c1: 6, c2: 9, c3: 7 }, o2: { c1: 9, c2: 5, c3: 6 }, o3: { c1: 7, c2: 6 } },
};
function weightCheck(state) {
  const { tool } = open(state);
  tool.calculateScores();
  tool.weightCheck = { innerHTML: '' };
  tool.renderWeightCheck();
  const check = tool.checkWeights();
  return { html: tool.weightCheck.innerHTML, tool, changes: check && plain(check.criteria.map(c => [c.name, c.lower, c.higher])) };
}

test('the weight check finds the nearest weight at which another option wins', () => {
  const { changes, html, tool } = weightCheck(close);
  assert.deepEqual(changes, [
    ['Cost', { weight: 7, winners: ['A'] }, null],
    ['Speed', null, { weight: 6, winners: ['A'] }],
    ['Support', null, { weight: 5, winners: ['A'] }],   // at 4 they are only tied
  ]);
  assert.match(html, /A change of 1 in the weight of Cost or Speed is enough/);
  assert.match(html, /1 score is missing/);
  assert.match(html, /If you changed only this weight, at which value would another option win\?/);
  assert.deepEqual(plain(tool.criteria.map(c => c.weight)), [8, 5, 3]);
});

test('the weight check looks in both directions, and names all that share the win', () => {
  const { changes } = weightCheck({
    criteria: [{ id: 'c1', name: 'Cost', weight: 5 }, { id: 'c2', name: 'Speed', weight: 5 }],
    options: ['A', 'B', 'C', 'D'].map(name => ({ id: name, name })),
    scores: { A: { c1: 6, c2: 6 }, B: { c1: 10, c2: 1 }, C: { c1: 1, c2: 10 }, D: { c1: 1, c2: 10 } },
  });
  assert.deepEqual(changes[0], ['Cost', { weight: 3, winners: ['C', 'D'] }, { weight: 7, winners: ['B'] }]);
});

test('the weight check says so when no single weight changes the winner', () => {
  const { html } = weightCheck({ ...close, scores: { o1: { c1: 9, c2: 9, c3: 9 }, o2: { c1: 5, c2: 5, c3: 5 }, o3: { c1: 1, c2: 1, c3: 1 } } });
  assert.match(html, /A wins at every weight from 1 to 10/);
  assert.doesNotMatch(html, /missing/);
});

test('the weight check names a tie, and shows nothing without a result to check', () => {
  const tie = weightCheck({ ...close, scores: { o1: { c1: 5 }, o2: { c1: 5 }, o3: { c1: 1 } } });
  assert.equal(tie.changes, null);
  assert.match(tie.html, /A and B share first place/);
  assert.equal(weightCheck({ ...close, scores: {} }).html, '');
  assert.equal(weightCheck({ ...close, options: close.options.slice(0, 1) }).html, '');
  assert.equal(weightCheck({ criteria: [], options: [], scores: {} }).html, '');
});

test('the weight check escapes names', () => {
  const { html } = weightCheck({ ...close, criteria: close.criteria.map(c => ({ ...c, name: `<b>${c.name}` })), options: close.options.map(o => ({ ...o, name: `<i>${o.name}` })) });
  assert.doesNotMatch(html, /<b>|<i>/);
});
