const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openPage } = require('./page.js');

const TOOLS = path.join(__dirname, '../../Spoons/DecisionTools.spoon/web/tools');
const html = fs.readFileSync(path.join(TOOLS, 'history-tool.html'), 'utf8');

test('every tool has a name, a page and a filter entry', () => {
  const History = openPage('history').get('HistoryManager');
  const tools = fs.readdirSync(TOOLS).filter(f => f.endsWith('-tool.html') && f !== 'history-tool.html').map(f => f.replace('-tool.html', ''));
  assert.ok(tools.includes('cost-benefit'));
  const filter = html.match(/<select id="filter-tool"[^]*?<\/select>/)[0];
  const entries = Object.fromEntries([...filter.matchAll(/<option value="([^"]+)">([^<]+)</g)].map(m => [m[1], m[2]]));
  // Only tools that save to the history have an entry in its filter
  const saving = tools.filter(tool => fs.readFileSync(path.join(TOOLS, `${tool}-tool.html`), 'utf8').includes('save-history-btn'));
  assert.deepEqual(Object.keys(entries).sort(), saving.sort());
  for (const tool of tools) {
    if (entries[tool]) assert.equal(History.getToolDisplayName(tool), entries[tool]);
    assert.notEqual(History.getToolDisplayName(tool), tool);
    assert.equal(History.getToolUrl(tool), `${tool}-tool.html`);
  }
});

test('messages have a place to appear', () => {
  assert.match(html, /<div id="toast-container" class="toast-container"/);
});
