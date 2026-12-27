// The cost-benefit analysis as Markdown; see copy-markdown.js
CopyMarkdown.add(CostBenefitAnalyzer, function () {
  const { text } = CopyMarkdown;
  if (!this.items.length) return null;
  const totals = this.calculateTotals();
  const money = amount => this.formatCurrency(amount).replace(/\s/g, ' ');   // it has a no-break space
  // Without costs there is no ratio; the tool shows "N/A"
  const ratios = totals.totalCosts > 0 ? ` (benefit-cost ratio ${totals.bcr.toFixed(2)}, ROI ${totals.roi.toFixed(1)}%)` : '';

  const when = item => {
    if (item.category === CATEGORIES.ONE_TIME) return 'one-time';
    return item.frequency === FREQUENCIES.MONTHLY ? `${money(item.amount)} per month` : 'yearly';
  };
  const section = (type, title, total) => {
    const items = this.items.filter(i => i.type === type)
      .sort((a, b) => this.getAnnualizedAmount(b) - this.getAnnualizedAmount(a));
    return items.length ? [`### ${title}: ${money(total)}`,
      items.map(i => `- ${text(i.description)}: ${money(this.getAnnualizedAmount(i))} (${when(i)})`).join('\n')] : [];
  };
  return `${[
    '## Cost-Benefit Analysis',
    `**Result:** net benefit ${money(totals.netBenefit)} in the first year${ratios}`,
    ...section(ITEM_TYPES.COST, 'Costs', totals.totalCosts),
    ...section(ITEM_TYPES.BENEFIT, 'Benefits', totals.totalBenefits),
  ].join('\n\n')}\n`;
});
