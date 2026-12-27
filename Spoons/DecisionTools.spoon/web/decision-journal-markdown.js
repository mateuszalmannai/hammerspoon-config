// The decision journal as Markdown; see copy-markdown.js
CopyMarkdown.add(DecisionJournal, function () {
  const { text } = CopyMarkdown;
  if (!this.entries.length) return null;
  const line = (label, value) => value && `- **${label}:** ${text(value)}`;
  const entry = e => [
    `#### ${text(e.decision)}`,
    [
      line('Recorded', this.toDay(new Date(e.createdAt))),
      line('Instead of', e.alternatives),
      line('Because', e.reasons),
      line('Expected', e.expected && `${e.expected} (${e.confidence}% sure)`),
      !e.review && line('Review on', e.reviewOn),
      ...(e.review ? [
        line('What happened', e.review.outcome),
        line('Came true', RESULTS[e.review.result]),
        line('Decision quality', QUALITIES[e.review.quality]),
        line('Reviewed', this.toDay(new Date(e.review.reviewedAt))),
      ] : []),
    ].filter(Boolean).join('\n'),
  ];
  const calibration = this.getCalibration().map(level => `- ${this.describeCalibration(level)}`);
  return `${[
    '## Decision Journal',
    ...(calibration.length ? ['### How sure, how right', calibration.join('\n')] : []),
    ...this.getSections().flatMap(({ title, entries }) => [`### ${title}`, ...entries.flatMap(entry)]),
  ].join('\n\n')}\n`;
});
