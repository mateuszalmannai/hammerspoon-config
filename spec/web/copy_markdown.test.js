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

const paired = (stats, comparisons = []) => openPage('paired-comparison').tool('PairedComparison', {
  options: Object.entries(stats).map(([name, [wins, losses]]) => ({ id: name, name, wins, losses, comparisons: wins + losses })),
  comparisons: comparisons.map(([optionA, optionB]) => ({ optionA, optionB })),
});

test('paired comparison: the ranking and how many pairs were skipped', () => {
  // The example in the guide: C against D is skipped
  const stats = { A: [2, 1], B: [1, 2], C: [0, 2], D: [2, 0] };
  assert.equal(paired(stats, [['D', 'A'], ['D', 'B'], ['A', 'B'], ['A', 'C'], ['B', 'C']]).toMarkdown(), `## Paired Comparison

**Result:** D (100% win rate)

1. D: 100% (2 wins, 0 losses)
2. A: 66.7% (2 wins, 1 loss)
3. B: 33.3% (1 win, 2 losses)
4. C: 0% (0 wins, 2 losses)

5 of 6 pairs compared.
`);
  // Imported results have no list of comparisons
  assert.match(paired(stats).toMarkdown(), /^5 of 6 pairs compared\.$/m);
  assert.doesNotMatch(paired({ A: [1, 0], B: [0, 1] }).toMarkdown(), /pairs compared/);
});

test('paired comparison: ties, options without a comparison, and no result', () => {
  assert.match(paired({ A: [1, 1], B: [1, 1], C: [1, 1] }).toMarkdown(), /^\*\*Result:\*\* tie between A, B and C \(50% win rate each\)$/m);
  assert.match(paired({ New: [0, 0], A: [1, 0], B: [0, 1] }).toMarkdown(), /1\. A: .*\n2\. B: 0% .*\n3\. New: not compared\n\n1 of 3 pairs/);
  assert.equal(paired({ A: [0, 0], B: [0, 0] }).toMarkdown(), null);
  assert.equal(paired({}).toMarkdown(), null);
});

const pareto = (scoringMethod, extra = {}) => openPage('pareto').tool('ParetoAnalyzer', {
  scoringMethod, paretoThreshold: 80, analysis: {},
  groups: [['g1', 'Login', 1], ['g2', 'Payment', 9], ['g3', 'Search', 0]].map(([id, name, customScore]) => ({ id, name, customScore, createdAt: id })),
  items: [['Reset fails', 'g1', 2], ['Slow', 'g1', 3], ['Locked out', 'g1', 1], ['Card refused', 'g2', 10], ['Typo', null, 5]]
    .map(([text, groupId, impact]) => ({ text, groupId, impact })),
  ...extra,
});

test('Pareto: the priority groups, all shares and the items', () => {
  assert.equal(pareto('frequency').toMarkdown(), `## Pareto Analysis

**Result:** focus on Login (75% of the total)

| Group | Score | Share | Cumulative | Priority |
| --- | --- | --- | --- | --- |
| Login | 3 | 75% | 75% | yes |
| Payment | 1 | 25% | 100% | no |
| Search | 0 | 0% | 100% | no |

Score: number of items.

### Login

- Reset fails
- Slow
- Locked out

### Payment

- Card refused

### Ungrouped (not counted)

- Typo
`);
});

test('Pareto: the other scoring methods, and nothing to copy without a score', () => {
  const byImpact = pareto('impact').toMarkdown();
  assert.match(byImpact, /focus on Payment \(62\.5% of the total\)/);
  assert.match(byImpact, /^- Card refused \(10\)$/m);
  assert.match(pareto('custom').toMarkdown(), /focus on Payment \(90% of the total\)[^]*Score: set by hand\./);
  assert.equal(pareto('frequency', { items: [] }).toMarkdown(), null);
  assert.equal(pareto('frequency', { groups: [] }).toMarkdown(), null);
});

test('risk analysis: how many are critical, and the risks by score', () => {
  const risk = (text, probability, impact, quadrant) => ({ text, probability, impact, quadrant, riskScore: probability * impact });
  const analysis = risks => openPage('risk-analysis').tool('RiskAnalyzer', { risks });
  assert.equal(analysis([risk('Office move', 2, 2, 'accept'), risk('Data loss | leak', 4, 5, 'critical')]).toMarkdown(), `## Risk Analysis

**Result:** 1 of 2 risks critical (average score 12 of 25)

| Risk | Probability | Impact | Score | Quadrant |
| --- | --- | --- | --- | --- |
| Data loss \\| leak | 4 | 5 | 20 | Critical |
| Office move | 2 | 2 | 4 | Accept |
`);
  assert.equal(analysis([]).toMarkdown(), null);
});

const costBenefit = items => openPage('cost-benefit').tool('CostBenefitAnalyzer', { items });

test('cost-benefit: the net benefit, the ratios and the amounts per year', () => {
  assert.equal(costBenefit([
    { description: 'Setup', type: 'cost', amount: 600, category: 'one-time' },
    { description: 'Licence', type: 'cost', amount: 400, category: 'recurring', frequency: 'monthly' },
    { description: 'Time saved', type: 'benefit', amount: 9000, category: 'recurring', frequency: 'yearly' },
  ]).toMarkdown(), `## Cost-Benefit Analysis

**Result:** net benefit 3.600 € in the first year (benefit-cost ratio 1.67, ROI 66.7%)

### Costs: 5.400 €

- Licence: 4.800 € (400 € per month)
- Setup: 600 € (one-time)

### Benefits: 9.000 €

- Time saved: 9.000 € (yearly)
`);
});

test('cost-benefit: no ratios without costs, and nothing to copy without items', () => {
  const markdown = costBenefit([{ description: 'Gift', type: 'benefit', amount: 50, category: 'one-time' }]).toMarkdown();
  assert.match(markdown, /^\*\*Result:\*\* net benefit 50 € in the first year$/m);
  assert.doesNotMatch(markdown, /### Costs|Infinity/);
  assert.equal(costBenefit([]).toMarkdown(), null);
});
