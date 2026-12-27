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

// The example in the guide, with one item that isn't sorted yet
const arguments_ = [
  { id: '1', text: 'No contract', type: 'pro', weight: 3 }, { id: '2', text: 'Lower bill', type: 'pro', weight: 5 },
  { id: '3', text: 'Weaker coverage', type: 'con', weight: 4 }, { id: '4', text: 'No roaming', type: 'con', weight: 2 },
  { id: '5', text: 'Less data might change habits', type: 'interesting', weight: 2 },
  { id: '6', text: 'Port the *number*', type: 'uncategorized', weight: 3 },
];
const pmi = items => openPage('pmi').tool('ProsConsManager', { items: plain(items) });

test('PMI: the verdict, the scores and the items, heaviest first', () => {
  assert.equal(pmi(arguments_).toMarkdown(), `## PMI

**Result:** Plus wins (Plus 8, Minus 6, Interesting 2)

### Plus

- Lower bill (5)
- No contract (3)

### Minus

- Weaker coverage (4)
- No roaming (2)

### Interesting

- Less data might change habits (2)

### Uncategorized (not counted)

- Port the \\*number\\* (3)
`);
});

test('PMI: categories with the same highest score are a tie, and empty ones are left out', () => {
  const markdown = pmi([arguments_[1], { ...arguments_[2], weight: 5 }]).toMarkdown();
  assert.match(markdown, /^\*\*Result:\*\* tie between Plus and Minus \(Plus 5, Minus 5, Interesting 0\)$/m);
  assert.doesNotMatch(markdown, /### (Interesting|Uncategorized)/);
});

test('PMI: nothing to copy while no item is sorted', () => {
  assert.equal(pmi([]).toMarkdown(), null);
  assert.equal(pmi([arguments_[5]]).toMarkdown(), null);
});

test('Eisenhower: the tasks by quadrant, without empty quadrants', () => {
  const tasks = [{ text: 'Book a room', quadrant: 'schedule' }, { text: 'Fix the *login*\nthen tell support', quadrant: 'do-first' }, { text: 'Plan the budget', quadrant: 'schedule' }];
  const eisenhower = list => openPage('eisenhower-matrix').tool('EisenhowerMatrix', { tasks: list });
  assert.equal(eisenhower(tasks).toMarkdown(), `## Eisenhower Matrix

### Do First (Urgent & Important)

- Fix the \\*login\\* then tell support

### Schedule (Not Urgent & Important)

- Book a room
- Plan the budget
`);
  assert.equal(eisenhower([]).toMarkdown(), null);
});
