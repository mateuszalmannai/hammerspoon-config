const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage } = require('./page.js');

// Whether a key pressed on a page still reaches the tool, and as which key
function press(name, tagName, keys) {
  const page = openPage(name);
  const event = Object.assign(Object.create({ key: keys.key }), {
    ...keys, target: { tagName }, stopped: false,
    stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; },
  });
  delete event.key;   // like the real one, inherited from its prototype
  page.keyListeners.forEach(listener => listener(event));
  return event;
}

for (const name of ['pmi', 'eisenhower-matrix', 'paired-comparison', 'decision-matrix']) {
  test(`${name}: a question mark can be typed, and opens the help elsewhere`, () => {
    for (const field of ['INPUT', 'TEXTAREA']) {
      const typed = press(name, field, { key: '?' });
      assert.ok(typed.stopped);
      assert.ok(!typed.prevented);
    }
    assert.ok(!press(name, 'BODY', { key: '?' }).stopped);
    assert.ok(!press(name, 'INPUT', { key: 'a' }).stopped);
  });
}

test('eisenhower-matrix: Ctrl+Shift+number selects a quadrant', () => {
  const page = openPage('eisenhower-matrix');
  const chosen = [];
  const tool = page.tool('EisenhowerMatrix', { setActiveQuadrant: quadrant => chosen.push(quadrant) });
  tool.logger.debug = () => {};
  const event = press('eisenhower-matrix', 'INPUT', { key: '@', code: 'Digit2', ctrlKey: true, shiftKey: true });
  assert.equal(event.key, '2');
  tool.handleKeyboard(event);
  assert.deepEqual(chosen, [page.get('QUADRANTS').SCHEDULE]);
  assert.equal(press('eisenhower-matrix', 'INPUT', { key: '@', code: 'Digit2', shiftKey: true }).key, '@');
});
