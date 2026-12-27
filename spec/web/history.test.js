const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, FakeElement } = require('./page.js');

test('cost-benefit has a name, a page and a filter entry', () => {
  const filter = new FakeElement();
  const page = openPage('history', { elements: { 'filter-tool': filter } });
  const History = page.get('HistoryManager');
  assert.equal(History.getToolDisplayName('cost-benefit'), 'Cost-Benefit Analysis');
  assert.equal(History.getToolUrl('cost-benefit'), 'cost-benefit-tool.html');
  assert.equal(History.getToolDisplayName('pmi'), 'PMI Tool');
  assert.equal(History.getToolUrl('pmi'), 'pmi-tool.html');
  assert.deepEqual(filter.options.map(o => [o.value, o.textContent]), [['cost-benefit', 'Cost-Benefit Analysis']]);
});

test('messages have a place to appear', () => {
  const page = openPage('history', { elements: { 'filter-tool': new FakeElement() } });
  assert.ok(new (page.get('ToastManager'))().container);
});

test('a newer page that has all this stays as it is', () => {
  const option = Object.assign(new FakeElement(), { value: 'cost-benefit' });
  const filter = new FakeElement(); filter.append(option);
  const container = new FakeElement();
  const page = openPage('history', { elements: { 'filter-tool': filter, 'toast-container': container } });
  assert.equal(filter.options.length, 1);
  assert.equal(new (page.get('ToastManager'))().container, container);
});
