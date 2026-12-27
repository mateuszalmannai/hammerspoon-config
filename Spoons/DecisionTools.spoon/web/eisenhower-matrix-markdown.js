// The Eisenhower matrix as Markdown; see copy-markdown.js. The tool has no
// verdict: the quadrants are the result.
CopyMarkdown.add(EisenhowerMatrix, function () {
  const { text } = CopyMarkdown;
  if (!this.tasks.length) return null;
  const sections = Object.values(QUADRANTS).flatMap(quadrant => {
    const tasks = this.tasks.filter(t => t.quadrant === quadrant);
    return tasks.length ? [`### ${this.getQuadrantLabel(quadrant)}`, tasks.map(t => `- ${text(t.text)}`).join('\n')] : [];
  });
  return `${['## Eisenhower Matrix', ...sections].join('\n\n')}\n`;
});
