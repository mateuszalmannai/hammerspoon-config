// The paired comparison as Markdown; see copy-markdown.js
CopyMarkdown.add(PairedComparison, function () {
  const { text, names, number } = CopyMarkdown;
  const compared = o => o.wins + o.losses > 0;
  // Not calculateRankings(): it divides by `comparisons`, which a CSV import
  // leaves at 0. Options without a comparison come last.
  const rankings = this.options
    .map(o => ({ ...o, winRate: compared(o) ? o.wins / (o.wins + o.losses) * 100 : -1 }))
    .sort((a, b) => b.winRate - a.winRate || b.wins - a.wins);
  const best = rankings[0];
  if (!best || !compared(best)) return null;

  const rate = o => `${number(o.winRate)}%`;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const winners = rankings.filter(o => o.winRate === best.winRate && o.wins === best.wins).map(o => text(o.name));
  const result = winners.length > 1
    ? `tie between ${names(winners)} (${rate(best)} win rate each)`
    : `${winners[0]} (${rate(best)} win rate)`;

  // Deleting an option leaves the others' wins and losses against it
  const exists = id => this.options.some(o => o.id === id);
  const sum = key => this.options.reduce((total, o) => total + o[key], 0);
  const othersGone = sum('wins') !== sum('losses') || this.comparisons.some(c => !exists(c.optionA) || !exists(c.optionB));
  const pairs = this.options.length * (this.options.length - 1) / 2;

  const parts = [
    '## Paired Comparison',
    `**Result:** ${result}`,
    rankings.map((o, i) => `${i + 1}. ${text(o.name)}: ${compared(o)
      ? `${rate(o)} (${count(o.wins, 'win', 'wins')}, ${count(o.losses, 'loss', 'losses')})` : 'not compared'}`).join('\n'),
  ];
  if (othersGone) parts.push('The wins and losses include comparisons with options that are not listed here.');
  else if (sum('wins') < pairs) parts.push(`${sum('wins')} of ${pairs} pairs compared.`);
  return `${parts.join('\n\n')}\n`;
});
