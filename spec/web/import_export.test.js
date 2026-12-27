const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, file, plain } = require('./page.js');

// The options the two tools' constructors pass
const cost = {
  name: 'cost-benefit', className: 'CostBenefitAnalyzer', list: 'items',
  options: tool => ({
    appName: 'cost-benefit', toastManager: tool.toasts, validateItem: item => tool.validateItem(item),
    columnMappings: {
      text: ['description', 'name', 'item', 'text'], type: ['type', 'category_type', 'cost_benefit'],
      category: ['category', 'timing', 'recurrence'], amount: ['amount', 'value', 'cost', 'benefit', 'price'],
      frequency: ['frequency', 'freq', 'period'],
    },
  }),
  entries: [
    { id: 'a', description: 'Licence, "Pro"', type: 'cost', category: 'one-time', amount: 3000, frequency: 'yearly', createdAt: '2026-01-01' },
    { id: 'b', description: 'Saved hours', type: 'benefit', category: 'recurring', amount: 750.5, frequency: 'monthly', createdAt: '2026-01-02' },
  ],
  fields: ['description', 'type', 'category', 'amount', 'frequency'],
};
const risk = {
  name: 'risk-analysis', className: 'RiskAnalyzer', list: 'risks',
  options: tool => ({
    appName: 'risk-analysis', toastManager: tool.toasts, validateItem: item => tool.validateRisk(item),
    columnMappings: {
      text: ['text', 'risk', 'description', 'name'], probability: ['probability', 'likelihood', 'chance'],
      impact: ['impact', 'severity', 'consequence'], riskScore: ['riskscore', 'score', 'risk_score'],
      quadrant: ['quadrant', 'category', 'priority'],
    },
  }),
  entries: [
    { id: 'a', text: 'Rain, heavy', probability: 4, impact: 4, quadrant: 'critical', riskScore: 16, createdAt: '2026-01-01', movedAt: '2026-01-01' },
    { id: 'b', text: 'Power cut', probability: 2, impact: 5, quadrant: 'monitor', riskScore: 10, createdAt: '2026-01-02', movedAt: '2026-01-02' },
  ],
  fields: ['text', 'probability', 'impact', 'quadrant', 'riskScore'],
};

const pick = (entries, fields) => plain(entries).map(e => Object.fromEntries(fields.map(f => [f, e[f]])));

function open(kind, entries, answer) {
  const page = openPage(kind.name, { answer });
  const tool = page.tool(kind.className, { [kind.list]: plain(entries) }, kind.options);
  tool.importFile = async (name, text) => tool.handleImportFile({ target: { files: [file(name, text)], value: name } });
  return { page, tool };
}

for (const kind of [cost, risk]) {
  test(`${kind.name}: a JSON export can be imported again`, async () => {
    const { page, tool } = open(kind, kind.entries, 'Replace All');
    tool.handleExportJSON();
    const text = await page.downloads[0].blob.text();
    const exported = JSON.parse(text);
    assert.deepEqual(exported.data, kind.entries);
    assert.equal(exported.itemCount, 2);
    assert.equal(exported['0'], undefined);
    tool[kind.list] = [];
    await tool.importFile('x.json', text);
    assert.deepEqual(plain(tool[kind.list]), kind.entries);
  });

  test(`${kind.name}: entries added a second time get their own ID`, async () => {
    const { tool } = open(kind, kind.entries, 'Add to Existing');
    await tool.importFile('x.json', JSON.stringify({ data: kind.entries }));
    assert.equal(tool[kind.list].length, 4);
    assert.equal(new Set(tool[kind.list].map(e => e.id)).size, 4);
  });

  test(`${kind.name}: a JSON export made before the fix can be imported`, async () => {
    const { tool } = open(kind, [], 'Replace All');
    await tool.importFile('x.json', JSON.stringify({ version: 1, data: { version: 1, data: kind.entries } }));
    assert.deepEqual(plain(tool[kind.list]), kind.entries);
  });

  test(`${kind.name}: a CSV export can be imported again`, async () => {
    const { page, tool } = open(kind, kind.entries, 'Replace All');
    tool.handleExportCSV();
    const text = await page.downloads[0].blob.text();
    tool[kind.list] = [];
    await tool.importFile('x.csv', text);
    assert.deepEqual(pick(tool[kind.list], kind.fields), pick(kind.entries, kind.fields));
  });

  test(`${kind.name}: exporting nothing as CSV says so`, () => {
    const { page, tool } = open(kind, []);
    tool.handleExportCSV();
    assert.equal(page.downloads.length, 0);
    assert.deepEqual(page.messages, [{ message: 'No data to export', type: 'info' }]);
  });

  test(`${kind.name}: a failed import shows why`, async () => {
    const { page, tool } = open(kind, []);
    await tool.importFile('x.json', '{"data": []}');
    assert.deepEqual(page.messages, [{ message: 'Invalid import file format', type: 'error' }]);
  });
}

test('eisenhower-matrix: tasks added a second time get their own ID', async () => {
  const tasks = [{ id: 'a', text: 'Taxes', quadrant: 'schedule' }, { id: 'b', text: 'Call', quadrant: 'delegate' }];
  const page = openPage('eisenhower-matrix', { answer: 'Add to Existing' });
  const tool = page.tool('EisenhowerMatrix', { tasks: plain(tasks) },
    t => ({ appName: 'eisenhower-matrix', toastManager: t.toasts, validateItem: item => t.validateTask(item) }));
  await tool.handleImportFile({ target: { files: [file('x.json', JSON.stringify({ data: tasks }))], value: 'x.json' } });
  assert.equal(tool.tasks.length, 4);
  assert.equal(new Set(tool.tasks.map(t => t.id)).size, 4);
});

test('import offers Cancel, and Esc is Cancel', async () => {
  const text = JSON.stringify({ data: [risk.entries[1]] });
  for (const [answer, expected] of [['Esc', ['Rain, heavy']], ['Cancel', ['Rain, heavy']],
    ['Replace All', ['Power cut']], ['Add to Existing', ['Rain, heavy', 'Power cut']]]) {
    const { page, tool } = open(risk, [risk.entries[0]], answer);
    await tool.importFile('x.json', text);
    assert.deepEqual(plain(tool.risks).map(r => r.text), expected, answer);
    assert.deepEqual(page.dialogs[0].buttons.toSorted(), ['Add to Existing', 'Cancel', 'Replace All']);
    assert.doesNotMatch(page.dialogs[0].message, /Click/);
  }
});

test('loading a sample over existing data offers Cancel too', async () => {
  for (const answer of ['Esc', 'Replace All', 'Add to Existing']) {
    const { tool } = open(risk, [risk.entries[0]], answer);
    tool.showSampleTypeModal = async () => 'technical';
    const samples = tool.sampleDataManager.getSampleData('risk-analysis', 'technical').data.length;
    await tool.handleLoadSample();
    assert.equal(tool.risks.length, answer === 'Esc' ? 1 : samples + (answer === 'Replace All' ? 0 : 1), answer);
  }
});

test('other questions keep their two buttons', async () => {
  const { page } = open(risk, [], 'Delete');
  assert.equal(await page.get('ModalManager').confirm('Delete?', { confirmText: 'Delete', cancelText: 'Cancel' }), true);
  assert.deepEqual(page.dialogs[0].buttons, ['Cancel', 'Delete']);
});
