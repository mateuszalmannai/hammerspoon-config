// The decision matrix as Markdown; see copy-markdown.js
CopyMarkdown.add(DecisionMatrix, function () {
  const { text, names, number, table } = CopyMarkdown;
  this.calculateScores();
  const rankings = this.getRankings();
  const best = rankings[0]?.weightedScore;
  if (!best) return null;

  const winners = rankings.filter(o => o.weightedScore === best).map(o => text(o.name));
  const result = winners.length > 1
    ? `tie between ${names(winners)} (${number(best)} each)`
    : `${winners[0]} (${number(best)})`;

  const score = (option, criterion) => this.scores[option.id]?.[criterion.id] || '-';
  const rows = rankings.map(o => [text(o.name), ...this.criteria.map(c => score(o, c))]);
  const cells = rankings.length * this.criteria.length;
  const missing = rankings.flatMap(o => this.criteria.filter(c => score(o, c) === '-')).length;

  const parts = [
    '## Decision Matrix',
    `**Result:** ${result}`,
    rankings.map((o, i) => `${i + 1}. ${text(o.name)}: ${number(o.weightedScore)}`).join('\n'),
    table(['Option', ...this.criteria.map(c => `${text(c.name)} (×${c.weight})`)], rows),
  ];
  if (missing) parts.push(`${missing} of ${cells} scores ${missing === 1 ? 'is' : 'are'} missing and counted as 0.`);

  // Null for a tie or a single option, where there is no winner to check
  const check = this.checkWeights();
  if (check) {
    const stable = check.smallest === Infinity;
    parts.push(`**How stable is the result?** ${stable
      ? `${text(check.winner)} wins at every weight from 1 to 10, if only one weight changes.`
      : `If only one weight changes, a change of ${check.smallest} in the weight of ${names(check.closest.map(text), 'or')} is enough for another option to win.`}`);
    const cell = change => (change ? `${change.weight}: ${names(change.winners.map(text))}` : '–');
    if (!stable) {
      parts.push(table(['Criterion', 'Weight now', 'Lower: who wins', 'Higher: who wins'],
        check.criteria.map(c => [text(c.name), c.weight, cell(c.lower), cell(c.higher)])));
    }
  }
  return `${parts.join('\n\n')}\n`;
});
