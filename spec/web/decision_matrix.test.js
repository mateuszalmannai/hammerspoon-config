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
