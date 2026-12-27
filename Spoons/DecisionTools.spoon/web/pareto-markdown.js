// The Pareto analysis as Markdown; see copy-markdown.js
CopyMarkdown.add(ParetoAnalyzer, function () {
  const { text, names, number, table } = CopyMarkdown;
  this.updateGroupScores();
  this.calculatePercentages();
  this.identifyPriorityGroups();
  if (!this.analysis.totalScore) return null;

  const groups = this.sortGroupsByScore();
  const priority = groups.filter(g => g.isPriority);
  const percent = value => `${number(value)}%`;
  const byImpact = this.scoringMethod === SCORING_METHODS.IMPACT;
  const scoring = {
    [SCORING_METHODS.FREQUENCY]: 'number of items',
    [SCORING_METHODS.IMPACT]: 'sum of the items\' impact',
    [SCORING_METHODS.CUSTOM]: 'set by hand',
  }[this.scoringMethod];

  const section = (title, items) => (items.length ? [`### ${title}`, items.map(i =>
    `- ${text(i.text)}${byImpact ? ` (${i.impact || CONFIG.IMPACT_DEFAULT})` : ''}`).join('\n')] : []);
  return `${[
    '## Pareto Analysis',
    `**Result:** focus on ${names(priority.map(g => text(g.name)))} (${percent(priority.at(-1).cumulativePercentage)} of the total)`,
    table(['Group', 'Score', 'Share', 'Cumulative', 'Priority'], groups.map(g =>
      [text(g.name), number(g.score), percent(g.percentage), percent(g.cumulativePercentage), g.isPriority ? 'yes' : 'no'])),
    `Score: ${scoring}.`,
    ...groups.flatMap(g => section(text(g.name), this.items.filter(i => i.groupId === g.id))),
    ...section('Ungrouped (not counted)', this.items.filter(i => !groups.some(g => g.id === i.groupId))),
  ].join('\n\n')}\n`;
});
