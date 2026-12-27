const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage } = require('./page.js');

// A key pressed in an element of this kind
function key(tagName, fields) {
  return {
    ...fields, prevented: false,
    target: { tagName, matches: selector => selector.split(', ').includes(tagName.toLowerCase()) },
    preventDefault() { this.prevented = true; }, stopPropagation() {},
  };
}

const TOOLS = {
  'pmi': 'ProsConsManager', 'eisenhower-matrix': 'EisenhowerMatrix',
  'paired-comparison': 'PairedComparison', 'decision-matrix': 'DecisionMatrix',
};
for (const [name, className] of Object.entries(TOOLS)) {
  test(`${name}: a question mark can be typed, and opens the help elsewhere`, () => {
    let opened = 0;
    const tool = openPage(name).tool(className, { helpModalManager: { toggle() { opened++; } } });
    for (const field of ['INPUT', 'TEXTAREA']) {
      const typed = key(field, { key: '?', shiftKey: true });
      tool.handleKeyboard(typed);
      assert.equal(opened, 0);
      assert.ok(!typed.prevented);
    }
    tool.handleKeyboard(key('BODY', { key: '?', shiftKey: true }));
    assert.equal(opened, 1);
  });
}

test('eisenhower-matrix: Ctrl+Shift+number selects a quadrant', () => {
  const page = openPage('eisenhower-matrix');
  const chosen = [];
  const tool = page.tool('EisenhowerMatrix', { setActiveQuadrant: quadrant => chosen.push(quadrant) });
  const { DO_FIRST, SCHEDULE, DELEGATE, ELIMINATE } = page.get('QUADRANTS');
  ['!', '@', '#', '$'].forEach((typed, i) =>
    tool.handleKeyboard(key('TEXTAREA', { key: typed, code: `Digit${i + 1}`, ctrlKey: true, shiftKey: true })));
  assert.deepEqual(chosen, [DO_FIRST, SCHEDULE, DELEGATE, ELIMINATE]);
  tool.handleKeyboard(key('TEXTAREA', { key: '@', code: 'Digit2', shiftKey: true }));
  assert.equal(chosen.length, 4);
});
