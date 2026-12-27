const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, file, plain } = require('./page.js');

const option = (id, wins = 0, losses = 0) => ({ id, name: id.toUpperCase(), wins, losses, comparisons: wins + losses });

function open(fields) {
  const page = openPage('paired-comparison');
  const timers = [];
  page.get('window').setTimeout = callback => timers.push(callback);
  const text = () => ({ textContent: '', style: {} });
  const tool = page.tool('PairedComparison', {
    options: [option('a'), option('b'), option('c')], comparisons: [], currentPairIndex: 0, isComparing: true,
    allPairs: [{ optionA: 'a', optionB: 'b' }, { optionA: 'a', optionB: 'c' }, { optionA: 'b', optionB: 'c' }],
    optionLeftName: text(), optionRightName: text(), progressFill: text(), progressText: text(),
    saveState() {}, showResultsSection() { this.resultsShown = true; }, ...fields,
  });
  return { page, tool, nextPair: () => timers.splice(0).forEach(callback => callback()) };
}

test('a double-click answers only the pair that is shown', () => {
  const { tool, nextPair } = open();
  tool.chooseOption('left');
  tool.chooseOption('left');
  tool.skipComparison();
  assert.equal(tool.comparisons.length, 1);
  assert.equal(tool.currentPairIndex, 1);
  nextPair();
  assert.equal(tool.optionRightName.textContent, 'C');
  tool.chooseOption('right');
  assert.equal(tool.comparisons.length, 2);
  nextPair();
  tool.skipComparison();
  assert.equal(tool.currentPairIndex, 3);
  assert.ok(tool.resultsShown);
});

test('the exported CSV is in order of rank', async () => {
  const options = [option('a', 0, 2), option('b', 2, 0), option('c', 1, 1)];
  const { page, tool } = open({ options });
  tool.handleExportCSV();
  const rows = (await page.downloads[0].blob.text()).replace('\ufeff', '').trim().split('\n').slice(1);
  assert.deepEqual(rows.map(row => row.replaceAll('"', '').split(',').slice(0, 2).join(' ')), ['1 B', '2 C', '3 A']);
  assert.equal(tool.options, options);
});

test('an option can be added', () => {
  const { page, tool } = open({ options: [], optionInput: { value: 'A' } });
  let counted = 0, saved = 0;
  Object.assign(tool, { charCounterUtil: { update() { counted++; } }, saveState() { saved++; } });
  tool.handleAddOption();
  assert.equal(tool.options[0].name, 'A');
  assert.deepEqual([counted, saved], [1, 1]);
  assert.equal(page.messages[0].message, 'Option added');
});

test('an option without comparisons has a win rate of 0 in the CSV', async () => {
  const { page, tool } = open({ options: [option('a'), option('b', 1, 1)] });
  tool.handleExportCSV();
  const rows = (await page.downloads[0].blob.text()).replace('\ufeff', '').trim().split('\n').slice(1);
  assert.deepEqual(rows.map(row => row.replaceAll('"', '').trim()), ['1,B,1,1,50.0%', '2,A,0,0,0%']);
  assert.equal(tool.calculateRankings().length, 2);
});

test('results imported from a CSV, which has no number of comparisons, keep their win rates', async () => {
  const { page, tool } = open({ options: [option('c', 0, 2), option('a', 2, 1), option('d', 2, 0), option('b', 1, 2)] });
  tool.handleExportCSV();
  const csv = await page.downloads[0].blob.text();

  page.answer = 'Replace All';
  Object.assign(tool, { importFile: {}, showInputSection() {}, winnerName: {}, winnerStats: {}, rankingsBody: {} });
  tool.importExportManager.validateItem = i => tool.validateItem(i);
  await tool.handleImport(file('x.csv', csv));
  const rankings = Array.from(tool.calculateRankings(), o => `${o.name} ${o.winRate.toFixed(1)}`);
  assert.deepEqual(rankings, ['D 100.0', 'A 66.7', 'B 33.3', 'C 0.0']);
  tool.renderResults();
  assert.equal(tool.winnerStats.textContent, '2 wins, 100.0% win rate');
});

test('"Use as criteria" opens the decision matrix with a weight from 1 to 10 by win rate', () => {
  const { page, tool } = open({ options: [option('weight', 0, 3), option('price', 3, 0), option('screen', 1, 2), option('battery', 2, 1)] });
  tool.useAsCriteria();
  assert.deepEqual(JSON.parse(page.storage['criteria_decision-matrix']), {
    criteria: [{ name: 'PRICE', weight: 10 }, { name: 'BATTERY', weight: 7 }, { name: 'SCREEN', weight: 4 }, { name: 'WEIGHT', weight: 1 }],
    notCompared: [],
  });
  assert.equal(page.get('location').href, 'decision-matrix-tool.html');
});

test('"Use as criteria" gives options that were never compared the weight 5', () => {
  const { page, tool } = open({ options: [option('a', 0, 1), option('b'), option('c', 1, 0)] });
  tool.useAsCriteria();
  const { criteria, notCompared } = JSON.parse(page.storage['criteria_decision-matrix']);
  assert.deepEqual(criteria.map(c => `${c.name} ${c.weight}`), ['C 10', 'A 1', 'B 5']);
  assert.deepEqual(notCompared, ['B']);
});

// The tasks that "Compare in pairs" in the Eisenhower matrix leaves
const KEY = 'options_paired-comparison';
async function takeOver(names, { answer, ...fields } = {}) {
  const page = openPage('paired-comparison', { answer, storage: { [KEY]: JSON.stringify({ options: names }) } });
  const tool = page.tool('PairedComparison', {
    options: [], comparisons: [], allPairs: [], currentPairIndex: 0, isComparing: false,
    showInputSection() { this.inputShown = true; }, ...fields,
  });
  await tool.takeOverOptions();
  return { page, tool, list: plain(tool.options.map(o => `${o.name} ${o.wins}-${o.losses}`)) };
}
// A finished comparison of A and B
const finished = () => ({
  options: [option('a', 1, 0), option('b', 0, 1)], allPairs: [{ optionA: 'a', optionB: 'b' }], comparisons: [{ winner: 'a' }], currentPairIndex: 1,
});

test('an empty comparison takes over the tasks without asking, once', async () => {
  const { page, tool, list } = await takeOver(['Taxes', 'Billing']);
  assert.deepEqual(list, ['Taxes 0-0', 'Billing 0-0']);
  assert.equal(new Set(tool.options.map(o => o.id)).size, 2);
  assert.deepEqual(page.dialogs, []);
  assert.equal(page.saved.options.length, 2);
  assert.deepEqual(page.messages.map(m => m.message), ['2 tasks taken over from the Eisenhower matrix']);
  await tool.takeOverOptions();
  assert.equal(tool.options.length, 2);
});

test('added tasks clear the results, which lack their pairs', async () => {
  const { page, tool, list } = await takeOver(['a', 'Taxes'], { answer: 'Add to Existing', ...finished() });
  assert.deepEqual(page.dialogs[0].buttons.sort(), ['Add to Existing', 'Cancel', 'Replace All']);
  assert.match(page.dialogs[0].message, /The comparisons made so far are cleared/);
  assert.deepEqual(list, ['A 0-0', 'B 0-0', 'Taxes 0-0']);
  assert.deepEqual(page.saved, { options: plain(tool.options), comparisons: [], allPairs: [], currentPairIndex: 0, isComparing: false });
  assert.ok(tool.inputShown);
  assert.equal(page.messages[0].message, '1 task taken over from the Eisenhower matrix. Already there: 1');
});

test('the question only mentions comparisons when there are some', async () => {
  const { page } = await takeOver(['Taxes'], { answer: 'Add to Existing', options: [option('a')] });
  assert.doesNotMatch(page.dialogs[0].message, /cleared/);
});

test('when every task is already there, the results stay', async () => {
  const { page, tool, list } = await takeOver(['a', 'b'], { answer: 'Add to Existing', ...finished() });
  assert.deepEqual(list, ['A 1-0', 'B 0-1']);
  assert.equal(tool.comparisons.length, 1);
  assert.equal(page.saved, undefined);
  assert.equal(page.messages[0].message, 'No new tasks from the Eisenhower matrix. Already there: 2');
});

test('the tasks can replace the options', async () => {
  const { tool, list } = await takeOver(['a', 'Taxes'], { answer: 'Replace All', ...finished() });
  assert.deepEqual(list, ['a 0-0', 'Taxes 0-0']);
  assert.equal(tool.comparisons.length, 0);
});

test('more than 10 options change nothing', async () => {
  const options = Array.from({ length: 9 }, (_, i) => option(`o${i}`));
  const { page, tool } = await takeOver(['Taxes', 'Billing'], { answer: 'Add to Existing', options });
  assert.equal(tool.options.length, 9);
  assert.equal(page.saved, undefined);
  assert.deepEqual(page.messages, [{ message: 'That would make 11 options, but the maximum is 10. Nothing was changed.', type: 'error' }]);
});

for (const answer of ['Cancel', 'Esc']) {
  test(`"${answer}" leaves the comparison as it was`, async () => {
    const { page, tool, list } = await takeOver(['Taxes'], { answer, ...finished() });
    assert.deepEqual(list, ['A 1-0', 'B 0-1']);
    assert.equal(tool.comparisons.length, 1);
    assert.equal(page.saved, undefined);
    assert.equal(page.storage[KEY], undefined);
  });
}
