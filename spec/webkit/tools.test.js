// Clicks through the decision tools in WebKit, as the popup shows them. Slower
// than spec/web and needs macOS with Swift: `make test-web`.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFile, execFileSync } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const TOOLS = ['pmi', 'eisenhower-matrix', 'paired-comparison', 'decision-matrix', 'pareto', 'risk-analysis', 'cost-benefit', 'decision-journal'];

// Prints the type and then the file, as the spoon's server would serve it
const SERVE = `
  local files = dofile("Spoons/DecisionTools.spoon/files.lua")
  local rel = files.resolve(arg[1])
  local f = rel and io.open("Spoons/DecisionTools.spoon/web/" .. rel, "rb")
  local body = f and f:read("a")
  if body then io.write(files.mimeType(rel), "\\n", files.toolPage(rel, body)) end`;

function serve(request, response) {
  const output = execFileSync('lua', ['-', request.url], { cwd: ROOT, input: SERVE, maxBuffer: 1e8 });
  const end = output.indexOf('\n');
  if (end < 0) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': output.subarray(0, end).toString(), 'Cache-Control': 'no-store' });
  response.end(output.subarray(end + 1));
}

const runs = [];
const server = http.createServer(serve);

before(async () => {
  await new Promise(resolve => server.listen(0, 'localhost', resolve));
  const args = [path.join(__dirname, 'run.swift'), `http://localhost:${server.address().port}/`, path.join(__dirname, 'drive.js'), ...TOOLS];
  await new Promise((resolve, reject) => {
    execFile('swift', args, { timeout: 300_000, maxBuffer: 1e8 }, (error, stdout, stderr) => {
      runs.push(...stdout.split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line)));
      if (error) reject(new Error(`${error.message}\n${stderr}`)); else resolve();
    });
  });
});
after(() => server.close());

for (const tool of TOOLS) {
  for (const phase of ['use', 'reopen', ...(tool === 'decision-matrix' ? ['reminder'] : [])]) {
    test(`${tool}: ${phase}`, () => {
      const found = runs.filter(r => r.tool === tool && r.phase === phase);
      assert.ok(found.length, 'did not run');
      for (const run of found) {
        assert.deepEqual(Object.entries(run.steps).filter(([, result]) => result !== true), []);
        assert.deepEqual(run.errors, []);
      }
    });
  }
}
