const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, file, plain } = require('./page.js');

const reviewed = (id, confidence, result) => ({
  id, decision: `D${id}`, alternatives: '', reasons: '', expected: 'x', confidence, reviewOn: '2026-01-01',
  createdAt: '2025-10-01T08:00:00.000Z',
  review: { outcome: 'y', result, quality: 'good', reviewedAt: '2026-01-02T08:00:00.000Z' },
});
const open = (id, reviewOn) => ({ ...reviewed(id, 80, 'yes'), reviewOn, review: null });
const FIELDS = ['decision', 'alternatives', 'reasons', 'expected', 'confidence', 'reviewOn'];

// Like a real field, it turns every value into text
class Field {
  #value = '';
  get value() { return this.#value; }
  set value(value) { this.#value = String(value); }
  focus() {}
}

function journal(entries = [], options) {
  const page = openPage('decision-journal', options);
  const label = () => ({});
  const tool = page.tool('DecisionJournal', {
    entries: plain(entries), editingId: null, reviewingId: null,
    fields: Object.fromEntries(FIELDS.map(name => [name, new Field()])),
    formTitle: label(), submitBtn: label(), cancelEditBtn: label(), form: { scrollIntoView() {} },
  }, t => ({
    appName: 'decision-journal', toastManager: page.toasts, validateItem: item => t.validateEntry(item),
    columnMappings: {
      text: ['decision'], alternatives: ['alternatives'], reasons: ['reasons'], expected: ['expected'],
      confidence: ['confidence'], reviewOn: ['review on'], recordedAt: ['recorded'], outcome: ['outcome'],
      result: ['came true'], quality: ['decision quality'], reviewedAt: ['reviewed'],
    },
  }));
  tool.fillForm();
  tool.importText = (name, text) => tool.handleImportFile({ target: { files: [file(name, text)] } });
  return { page, tool };
}
const withoutIds = entries => plain(entries).map(({ id, ...entry }) => entry);

test('a new entry needs a decision, an expectation and a real date', () => {
  const { page, tool } = journal();
  tool.fillForm({ decision: 'Move', expected: 'Quieter', reviewOn: '2027-02-30' });
  tool.handleSubmit();
  assert.equal(tool.entries.length, 0);
  tool.fields.reviewOn.value = '2027-02-28';
  tool.handleSubmit();
  assert.equal(page.saved.entries[0].decision, 'Move');
  assert.equal(page.saved.entries[0].confidence, 70);
  assert.equal(page.saved.entries[0].review, null);
  assert.equal(tool.fields.decision.value, '');
});

test('the review date a few months ahead stays within the month', () => {
  const { tool } = journal();
  assert.equal(tool.dayInMonths(3, new Date(2026, 10, 30)), '2027-02-28');
  assert.equal(tool.dayInMonths(3, new Date(2026, 11, 27)), '2027-03-27');
  assert.equal(tool.dayInMonths(12, new Date(2028, 1, 29)), '2029-02-28');
});

test('the review date is shown and typed as DD.MM.YYYY', () => {
  const { page, tool } = journal();
  tool.fillForm({ decision: 'Move', expected: 'Quieter', reviewOn: '2027-03-04' });
  assert.equal(tool.fields.reviewOn.value, '04.03.2027');
  for (const typed of ['04.03.2027', '4.3.2027', '4.3.27', '04/03/2027']) assert.equal(tool.parseDay(typed), '2027-03-04');
  tool.fields.reviewOn.value = '31.02.2027';
  tool.handleSubmit();
  assert.equal(tool.entries.length, 0);
  tool.fields.reviewOn.value = '4.3.2027';
  tool.handleSubmit();
  assert.equal(page.saved.entries[0].reviewOn, '2027-03-04');
});

test('due reviews come first, then open and reviewed ones', () => {
  const { tool } = journal([reviewed('r', 80, 'yes'), open('later', '2999-01-01'), open('b', '2020-02-01'), open('a', '2020-01-01'), open('today', '')]);
  tool.entries.at(-1).reviewOn = tool.today();
  assert.deepEqual(plain(tool.getSections()).map(s => [s.title, s.entries.map(e => e.id)]),
    [['Due for review', ['a', 'b', 'today']], ['Open', ['later']], ['Reviewed', ['r']]]);
});

test('a reviewed entry is locked', async () => {
  const { page, tool } = journal([open('a', '2020-01-01')]);
  tool.saveReview('a', { outcome: ' ', result: 'yes', quality: 'good' });
  assert.equal(tool.entries[0].review, null);
  await tool.editEntry('a');
  assert.equal(tool.editingId, 'a');
  tool.saveReview('a', { outcome: 'Fine', result: 'partly', quality: 'good' });
  assert.equal(page.saved.entries[0].review.result, 'partly');
  assert.equal(tool.editingId, null);
  await tool.editEntry('a');
  assert.equal(tool.editingId, null);
  tool.saveReview('a', { outcome: 'Changed', result: 'no', quality: 'poor' });
  assert.equal(tool.entries[0].review.outcome, 'Fine');
});

test('an unsaved review is kept per entry until it is saved, emptied or its entry is gone', () => {
  const { page, tool } = journal([open('a', '2020-01-01'), open('b', '2020-01-01'), open('c', '2020-01-01')]);
  const drafts = () => Object.keys(JSON.parse(page.storage.decision_journal_review_drafts ?? '{}'));
  tool.saveReviewDraft('a', { outcome: 'Half', result: '', quality: '' });
  tool.saveReviewDraft('b', { outcome: '', result: 'no', quality: '' });
  tool.saveReviewDraft('c', { outcome: 'Third', result: '', quality: '' });
  tool.saveReviewDraft('a', { outcome: 'Half typed', result: '', quality: '' });
  assert.equal(tool.readReviewDrafts().a.outcome, 'Half typed');

  tool.loadReviewDraft();
  assert.equal(tool.reviewingId, 'a', 'the review typed in last opens again');

  tool.saveReview('a', { outcome: 'Half typed', result: 'yes', quality: 'good' });
  assert.deepEqual(drafts(), ['b', 'c']);
  tool.saveReviewDraft('b', { outcome: ' ', result: '', quality: '' });
  assert.deepEqual(drafts(), ['c']);
  tool.replaceEntries([]);
  assert.deepEqual(drafts(), []);
});

test('calibration needs three reviews and counts per confidence', () => {
  const list = [reviewed('1', 80, 'yes'), reviewed('2', 80, 'no'), reviewed('3', 80, 'partly'), reviewed('4', 95, 'yes')];
  assert.equal(journal(list.slice(0, 2)).tool.getCalibration().length, 0);
  const { tool } = journal([...list, open('o', '2999-01-01')]);
  assert.deepEqual(plain(tool.getCalibration().map(level => tool.describeCalibration(level))),
    ['95% sure: came true 1 of 1 time', '80% sure: came true 1 of 3 times, partly 1']);
});

for (const format of ['json', 'csv']) {
  test(`a ${format} export can be imported again`, async () => {
    const entries = [reviewed('1', 80, 'partly'), { ...open('2', '2027-05-01'), decision: '-5 % "price", now', reasons: 'a' }];
    const { page, tool } = journal(entries, { answer: 'Replace All' });
    if (format === 'json') tool.handleExportJSON(); else tool.handleExportCSV();
    const text = await page.downloads[0].blob.text();
    tool.entries = [];
    await tool.importText(`x.${format}`, text);
    assert.deepEqual(withoutIds(tool.entries), withoutIds(entries));
  });
}

test('a text with line breaks stays one CSV entry', async () => {
  const { page, tool } = journal([{ ...open('1', '2027-05-01'), reasons: 'one\ntwo' }], { answer: 'Replace All' });
  tool.handleExportCSV();
  await tool.importText('x.csv', await page.downloads[0].blob.text());
  assert.deepEqual(plain(tool.entries.map(e => e.reasons)), ['one two']);
});

test('adding an import skips entries that are there', async () => {
  const { tool } = journal([reviewed('1', 80, 'yes')], { answer: 'Add to Existing' });
  await tool.importText('x.json', JSON.stringify({ data: [reviewed('1', 80, 'yes'), reviewed('2', 60, 'no')] }));
  assert.deepEqual(plain(tool.entries.map(e => e.decision)), ['D1', 'D2']);
});

const handover = { decision: 'B', alternatives: 'A (5.0)', reasons: 'Decision matrix: rank 1 of 2' };
test('the matrix\'s option fills the form, once, and is kept as a draft', async () => {
  const { page, tool } = journal([], { storage: { 'decision_decision-journal': JSON.stringify(handover) } });
  await tool.takeOverDecision();
  assert.equal(tool.fields.decision.value, 'B');
  assert.equal(tool.entries.length, 0);
  assert.equal(page.storage['decision_decision-journal'], undefined);
  assert.equal(JSON.parse(page.storage.decision_journal_draft).alternatives, 'A (5.0)');
});

for (const [answer, expected] of [['Keep', 'Mine'], ['Esc', 'Mine'], ['Discard', 'B']]) {
  test(`with an unsaved entry in the form, "${answer}" leaves "${expected}"`, async () => {
    const { tool } = journal([], { answer, storage: { 'decision_decision-journal': JSON.stringify(handover) } });
    tool.fillForm({ decision: 'Mine' });
    await tool.takeOverDecision();
    assert.equal(tool.fields.decision.value, expected);
  });
}

test('the matrix hands over an option with its rank, ties and strongest criteria', () => {
  const page = openPage('decision-matrix');
  const tool = page.tool('DecisionMatrix', {
    criteria: [{ id: 'c1', name: 'Cost', weight: 8 }, { id: 'c2', name: 'Look', weight: 2 }],
    options: [{ id: 'a', name: 'A', weightedScore: 7 }, { id: 'b', name: 'B', weightedScore: 7 }, { id: 'c', name: 'C', weightedScore: 0 }],
    scores: { a: { c1: 8, c2: 3 }, b: { c1: 7, c2: 7 } },
  });
  tool.recordDecision('c');
  assert.equal(page.storage['decision_decision-journal'], undefined);
  assert.equal(page.messages[0].message, 'Score C first');
  tool.recordDecision('b');
  assert.deepEqual(JSON.parse(page.storage['decision_decision-journal']), {
    decision: 'B', alternatives: 'A (7.0), C (0.0)',
    reasons: 'Decision matrix: rank 1 of 3 with 7.0 points, tied with A\nStrongest on: Cost (7/10, weight 8), Look (7/10, weight 2)',
  });
});
