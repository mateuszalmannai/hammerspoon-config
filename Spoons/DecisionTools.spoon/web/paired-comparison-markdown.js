// The paired comparison as Markdown; see copy-markdown.js
CopyMarkdown.add(PairedComparison, function () {
  const { text, names, number } = CopyMarkdown;
  const compared = o => o.wins + o.losses > 0;
  // Options without a comparison have a win rate of 0 too: put them last
  const rankings = this.calculateRankings().sort((a, b) => compared(b) - compared(a));
  const best = rankings[0];
  if (!best || !compared(best)) return null;

  const rate = o => `${number(o.winRate)}%`;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const winners = rankings.filter(o => compared(o) && o.winRate === best.winRate && o.wins === best.wins).map(o => text(o.name));
  const result = winners.length > 1
    ? `tie between ${names(winners)} (${rate(best)} win rate each)`
    : `${winners[0]} (${rate(best)} win rate)`;

  // Imported results come without the list of comparisons, only with the wins
  const exists = id => this.options.some(o => o.id === id);
  const done = this.comparisons.length
    ? this.comparisons.filter(c => exists(c.optionA) && exists(c.optionB)).length
    : this.options.reduce((sum, o) => sum + o.wins, 0);
  const pairs = this.options.length * (this.options.length - 1) / 2;

  const parts = [
    '## Paired Comparison',
    `**Result:** ${result}`,
    rankings.map((o, i) => `${i + 1}. ${text(o.name)}: ${compared(o)
      ? `${rate(o)} (${count(o.wins, 'win', 'wins')}, ${count(o.losses, 'loss', 'losses')})` : 'not compared'}`).join('\n'),
  ];
  if (done < pairs) parts.push(`${done} of ${pairs} pairs compared.`);
  return `${parts.join('\n\n')}\n`;
});
