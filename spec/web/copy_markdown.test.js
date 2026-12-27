const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, plain } = require('./page.js');

const matrix = state => openPage('decision-matrix').tool('DecisionMatrix', plain(state));
// The example in the guide (web/README.md)
const example = {
  criteria: [{ id: 'c1', name: 'Cost', weight: 8 }, { id: 'c2', name: 'Speed', weight: 5 }, { id: 'c3', name: 'Support', weight: 3 }],
  options: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
  scores: { a: { c1: 6, c2: 9, c3: 7 }, b: { c1: 9, c2: 5, c3: 6 }, c: { c1: 7, c2: 6 } },
};

test('decision matrix: the ranking, the scores behind it and how many are missing', () => {
  assert.equal(matrix(example).toMarkdown(), `## Decision Matrix

**Result:** B (115)

1. B: 115
2. A: 114
3. C: 86

| Option | Cost (×8) | Speed (×5) | Support (×3) |
| --- | --- | --- | --- |
| B | 9 | 5 | 6 |
| A | 6 | 9 | 7 |
| C | 7 | 6 | - |

1 of 9 scores is missing and counted as 0.
`);
});

test('decision matrix: no note when every score is there', () => {
  const markdown = matrix({ ...example, options: example.options.slice(0, 2) }).toMarkdown();
  assert.ok(markdown.endsWith('| A | 6 | 9 | 7 |\n'), markdown);
});

test('decision matrix: options with the same highest score are a tie', () => {
  const markdown = matrix({ ...example, scores: { a: { c1: 5 }, b: { c1: 5 }, c: { c1: 1 } } }).toMarkdown();
  assert.match(markdown, /\*\*Result:\*\* tie between A and B \(40 each\)/);
  assert.match(markdown, /^6 of 9 scores are missing and counted as 0\.$/m);
});

test('decision matrix: nothing to copy without a score', () => {
  assert.equal(matrix({ ...example, scores: {} }).toMarkdown(), null);
  assert.equal(matrix({ criteria: [], options: [], scores: {} }).toMarkdown(), null);
});

test('names are copied as text, not as Markdown', () => {
  const markdown = matrix({
    criteria: [{ id: 'c', name: 'Cost | *net*', weight: 1 }],
    options: [{ id: 'o', name: '1. snake_case\n<b>' }],
    scores: { o: { c: 2 } },
  }).toMarkdown();
  assert.ok(markdown.includes('1. 1\\. snake\\_case \\<b\\>: 2\n'), markdown);
  assert.ok(markdown.includes('| Option | Cost \\| \\*net\\* (×1) |'), markdown);
});
