const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage } = require('./page.js');

function open(answer) {
  const page = openPage('pmi', { answer });
  const types = page.get('ITEM_TYPES');
  const tool = page.tool('ProsConsManager', {
    items: [
      { id: 1, text: 'Lower bill', type: types.PRO, weight: 5 },
      { id: 2, text: 'No contract', type: types.PRO, weight: 3 },
      { id: 3, text: 'Weaker coverage', type: types.CON, weight: 4 },
    ],
    announceToScreenReader() {},
  });
  return { page, tool, types };
}

const texts = tool => Array.from(tool.items, i => i.text);

test('the × of a category asks, then deletes only its items', async () => {
  const { page, tool, types } = open('Delete');
  await tool.clearSection(types.PRO);
  assert.equal(page.dialogs.length, 1);
  assert.match(page.dialogs[0].message, /all 2 items in "Plus"/);
  assert.deepEqual(page.dialogs[0].buttons, ['Cancel', 'Delete']);
  assert.deepEqual(texts(tool), ['Weaker coverage']);
  assert.ok(page.saved);
});

test('the × of a category deletes nothing when cancelled', async () => {
  const { page, tool, types } = open('Esc');
  await tool.clearSection(types.PRO);
  assert.equal(page.dialogs.length, 1);
  assert.equal(tool.items.length, 3);
  assert.equal(page.saved, undefined);
});

test('the question fits a single item', async () => {
  const { page, tool, types } = open('Esc');
  await tool.clearSection(types.CON);
  assert.match(page.dialogs[0].message, /the only item in "Minus"/);
});

test('the × of an empty category does not ask', async () => {
  const { page, tool, types } = open('Delete');
  await tool.clearSection(types.INTERESTING);
  assert.equal(page.dialogs.length, 0);
  assert.equal(tool.items.length, 3);
});
