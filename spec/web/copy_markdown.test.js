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

test('decision matrix: the ranking, the scores behind it, how many are missing and the weight check', () => {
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

**How stable is the result?** If only one weight changes, a change of 1 in the weight of Cost or Speed is enough for another option to win.

| Criterion | Weight now | Lower: who wins | Higher: who wins |
| --- | --- | --- | --- |
| Cost | 8 | 7: A | – |
| Speed | 5 | – | 6: A |
| Support | 3 | – | 5: A |
`);
});

test('decision matrix: no note when every score is there', () => {
  const markdown = matrix({ ...example, options: example.options.slice(0, 2) }).toMarkdown();
  assert.ok(markdown.includes('| A | 6 | 9 | 7 |\n\n**How stable'), markdown);
  assert.doesNotMatch(markdown, /missing/);
});

test('decision matrix: one sentence when no single weight changes the winner', () => {
  const markdown = matrix({ ...example, scores: { a: { c1: 9, c2: 9, c3: 9 }, b: { c1: 5, c2: 5, c3: 5 }, c: { c1: 1, c2: 1, c3: 1 } } }).toMarkdown();
  assert.ok(markdown.endsWith('\n\n**How stable is the result?** A wins at every weight from 1 to 10, if only one weight changes.\n'), markdown);
});

test('decision matrix: no weight check for a single option', () => {
  assert.doesNotMatch(matrix({ ...example, options: example.options.slice(0, 1) }).toMarkdown(), /How stable/);
});

test('decision matrix: options with the same highest score are a tie', () => {
  const markdown = matrix({ ...example, scores: { a: { c1: 5 }, b: { c1: 5 }, c: { c1: 1 } } }).toMarkdown();
  assert.match(markdown, /\*\*Result:\*\* tie between A and B \(40 each\)/);
  assert.match(markdown, /^6 of 9 scores are missing and counted as 0\.$/m);
  assert.doesNotMatch(markdown, /How stable/);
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

  const check = matrix({
    ...example,
    criteria: example.criteria.map(c => ({ ...c, name: `${c.name} | *net*` })),
    options: example.options.map(o => ({ ...o, name: `${o.name}_x` })),
  }).toMarkdown();
  assert.ok(check.includes('in the weight of Cost \\| \\*net\\* or Speed \\| \\*net\\* is enough'), check);
  assert.ok(check.includes('| Cost \\| \\*net\\* | 8 | 7: A\\_x | – |'), check);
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

test('paired comparison: results imported from a CSV, which has no number of comparisons', () => {
  const tool = paired({ D: [2, 0], A: [2, 1], B: [1, 2], C: [0, 2] });
  for (const option of tool.options) option.comparisons = 0;
  assert.match(tool.toMarkdown(), /\*\*Result:\*\* D \(100% win rate\)\n\n1\. D: 100% .*\n2\. A: 66\.7% /);
});

test('paired comparison: added results count as compared pairs too', () => {
  const tool = paired({ A: [1, 0], B: [0, 1], C: [1, 0], D: [0, 1] }, [['A', 'B']]);
  assert.match(tool.toMarkdown(), /^2 of 6 pairs compared\.$/m);
});

test('paired comparison: says when the wins include options that are gone', () => {
  const note = /\n\nThe wins and losses include comparisons with options that are not listed here\.\n$/;
  const one = paired({ A: [1, 0], B: [0, 0] }, [['A', 'deleted']]).toMarkdown();
  assert.match(one, note);
  assert.doesNotMatch(one, /pairs compared/);
  assert.match(paired({ A: [1, 0], B: [0, 1] }, [['A', 'deleted'], ['deleted', 'B']]).toMarkdown(), note);
});

test('Pareto: custom scores are copied as they were entered', () => {
  const groups = [2.25, 0.04].map((customScore, i) => ({ id: `g${i}`, name: `G${i}`, customScore, createdAt: `${i}` }));
  const markdown = pareto('custom', { groups }).toMarkdown();
  assert.match(markdown, /\| G0 \| 2\.25 \|[^]*\| G1 \| 0\.04 \|/);
});

test('links keep working, and entities and a closing # stay text', () => {
  const { text, number } = openPage('pmi').get('CopyMarkdown');
  assert.equal(text('see_this https://x.io/a_b~c?d=1|2'), 'see\\_this https://x.io/a_b~c?d=1%7C2');
  assert.equal(text('&lt;b&gt; R&D & more'), '\\&lt;b\\&gt; R&D & more');
  assert.equal(text('Issue #'), 'Issue \\#');
  assert.equal(text('C# and #1'), 'C# and #1');
  assert.equal(number(87 / 20), (87 / 20).toFixed(1));   // rounded as on the screen
});
