// The decision matrix as Markdown; see copy-markdown.js
CopyMarkdown.add(DecisionMatrix, function () {
  const { text, number, table } = CopyMarkdown;
  this.calculateScores();
  const rankings = this.getRankings();
  const best = rankings[0]?.weightedScore;
  if (!best) return null;

  const winners = rankings.filter(o => o.weightedScore === best).map(o => text(o.name));
  const result = winners.length > 1
    ? `tie between ${winners.slice(0, -1).join(', ')} and ${winners.at(-1)} (${number(best)} each)`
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
  return `${parts.join('\n\n')}\n`;
});
