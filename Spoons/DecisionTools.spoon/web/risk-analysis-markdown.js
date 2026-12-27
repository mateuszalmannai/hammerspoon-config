// The risk analysis as Markdown; see copy-markdown.js
CopyMarkdown.add(RiskAnalyzer, function () {
  const { text, number, table } = CopyMarkdown;
  const total = this.risks.length;
  if (!total) return null;
  const score = risk => Number(risk.riskScore) || 0;
  const critical = this.risks.filter(r => r.quadrant === QUADRANTS.CRITICAL).length;
  const average = this.risks.reduce((sum, r) => sum + score(r), 0) / total;
  const rows = [...this.risks].sort((a, b) => score(b) - score(a))
    .map(r => [text(r.text), r.probability, r.impact, score(r), this.getQuadrantLabel(r.quadrant)]);
  return `${[
    '## Risk Analysis',
    `**Result:** ${critical} of ${total} ${total === 1 ? 'risk' : 'risks'} critical (average score ${number(average)} of 25)`,
    table(['Risk', 'Probability', 'Impact', 'Score', 'Quadrant'], rows),
  ].join('\n\n')}\n`;
});
