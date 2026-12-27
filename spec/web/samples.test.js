const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage } = require('./page.js');

const TOOLS = [
  ['pmi', 'ProsConsManager', { items: [], saveItems() {} }, 'Technical', 'Everyday'],
  ['eisenhower-matrix', 'EisenhowerMatrix', { tasks: [], saveState() {} }, 'Technical', 'Everyday'],
  ['decision-matrix', 'DecisionMatrix', { options: [], criteria: [], scores: {}, saveState() {}, calculateScores() {} }, 'Technical', 'Everyday'],
  ['risk-analysis', 'RiskAnalyzer', { risks: [], saveState() {} }, 'Technical', 'Everyday'],
  ['paired-comparison', 'PairedComparison', { options: [], saveState() {}, showInputSection() {}, showResultsSection() {} },
    'Programming Languages', 'Vacation Destinations'],
  ['pareto', 'ParetoAnalyzer', { groups: [], items: [], saveState() {}, updateAnalysis() {} },
    'Customer Support Issues', 'Household Time Wasters'],
];

// As the tools' constructors do; without a validator the samples can be refused
const managerOptions = tool => ({
  appName: 'x', toastManager: tool.toasts,
  validateItem: item => (tool.validateRisk ?? tool.validateImportItem ?? (() => true)).call(tool, item),
});

for (const [name, className, fields, technical, everyday] of TOOLS) {
  test(`${name}: the message names the sample that was loaded`, async () => {
    for (const [type, title] of [['technical', technical], ['everyday', everyday], ['edge-cases', 'Edge Cases']]) {
      const page = openPage(name);
      const tool = page.tool(className, { ...fields }, managerOptions);
      const { toasts } = tool;
      tool.showSampleTypeModal = async () => type;
      await tool.handleLoadSample();
      const { message } = page.messages.at(-1);
      assert.match(message, new RegExp(`^${title} sample (data )?loaded`), type);
      assert.equal(tool.toasts, toasts);
    }
  });
}
