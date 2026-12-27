const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage } = require('./page.js');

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
