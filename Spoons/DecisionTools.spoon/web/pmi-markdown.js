// PMI as Markdown; see copy-markdown.js
CopyMarkdown.add(ProsConsManager, function () {
  const { text, names } = CopyMarkdown;
  const weight = item => item.weight || CONFIG.WEIGHT_DEFAULT;
  const scores = [ITEM_TYPES.PRO, ITEM_TYPES.CON, ITEM_TYPES.INTERESTING]
    .map(type => ({ type, name: this.getCategoryName(type), score: this.calculateWeightedScore(type) }));
  const best = Math.max(...scores.map(s => s.score));
  if (!best) return null;

  const winners = scores.filter(s => s.score === best).map(s => s.name);
  const verdict = winners.length > 1 ? `tie between ${names(winners)}` : `${winners[0]} wins`;

  const section = (type, title) => {
    const items = this.items.filter(i => i.type === type).sort((a, b) => weight(b) - weight(a));
    return items.length ? [`### ${title}`, items.map(i => `- ${text(i.text)} (${weight(i)})`).join('\n')] : [];
  };
  return `${[
    '## PMI',
    `**Result:** ${verdict} (${scores.map(s => `${s.name} ${s.score}`).join(', ')})`,
    ...scores.flatMap(s => section(s.type, s.name)),
    ...section(ITEM_TYPES.UNCATEGORIZED, 'Uncategorized (not counted)'),
  ].join('\n\n')}\n`;
});
