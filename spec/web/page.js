// Runs a decision tool's scripts in Node, without a browser: those of the page
// as the spoon serves it (files.toolPage), so also our own files. Only the parts
// of the DOM the tests need exist. The tools don't start (that needs their
// page); a test makes one with `tool()` and gives it the fields it uses.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const WEB = path.join(ROOT, 'Spoons/DecisionTools.spoon/web');

function servedPage(name) {
  return execFileSync('lua', ['-e', `
    local files = dofile("Spoons/DecisionTools.spoon/files.lua")
    local f = assert(io.open("Spoons/DecisionTools.spoon/web/tools/${name}-tool.html", "rb"))
    io.write(files.toolPage("tools/${name}-tool.html", f:read("a")))`], { cwd: ROOT, encoding: 'utf8' });
}

// An element with just what the tests need
class FakeElement {
  children = []; listeners = []; textContent = ''; className = ''; value = '';
  // DOMHelpers.escapeHtml reads the text back as HTML
  get innerHTML() { return this.html ?? String(this.textContent).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  set innerHTML(html) { this.html = html; }
  append(...elements) { this.children.push(...elements); }
  addEventListener(_, listener) { this.listeners.push(listener); }
  click() { this.listeners.forEach(listener => listener()); }
  attributes = {}; dataset = {};
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  querySelectorAll() { return []; }
  querySelector(selector) { return this.children.find(c => `.${c.className}`.startsWith(selector)) ?? null; }
}

// `answer`: the label of the button that confirm() dialogs get clicked, or 'Esc'
function openPage(name, { storage = {}, elements = {}, answer = 'Esc' } = {}) {
  const page = { downloads: [], messages: [], dialogs: [], elements, storage, answer };
  const body = new FakeElement();
  const document = {
    readyState: 'loading', body, activeElement: null, addEventListener() {},
    getElementById: id => elements[id] ?? body.children.find(c => c.id === id) ?? null,
    querySelector: () => null,
    createElement: () => new FakeElement(),
  };
  const localStorage = Object.create({
    getItem: key => storage[key] ?? null,
    setItem: (key, value) => { storage[key] = String(value); },
    removeItem: key => { delete storage[key]; },
  });
  const quiet = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
  const context = vm.createContext({ document, localStorage, console: quiet, setTimeout() {}, Blob, URL, location: { hostname: 'localhost' } });
  context.window = context;
  context.addEventListener = () => {};

  // Shaped like the real one: Esc counts as the cancel button
  const confirm = (message, options) => new Promise(resolve => {
    const dialog = new FakeElement();
    for (const [label, result] of [[options.cancelText ?? 'Cancel', false], [options.otherText, 'other'], [options.confirmText, true]]) {
      if (!label) continue;
      const button = Object.assign(new FakeElement(), { textContent: label });
      button.addEventListener('click', () => resolve(result));
      dialog.append(button);
    }
    setImmediate(() => {
      const buttons = dialog.children.map(b => b.textContent);
      page.dialogs.push({ message, buttons });
      if (page.answer === 'Esc') return resolve(false);
      dialog.children.find(b => b.textContent === page.answer).click();
    });
  });

  for (const [, src] of servedPage(name).matchAll(/<script src="\.\.\/([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(WEB, src), 'utf8'), context, { filename: src });
    if (src === 'utils/modal-manager.js') vm.runInContext('ModalManager', context).confirm = confirm;
    if (src === 'utils/import-export-manager.js') {
      vm.runInContext('ImportExportManager', context).prototype.downloadFile =
        (blob, filename) => { page.downloads.push({ blob, filename }); };
    }
  }

  const show = (message, options = {}) => { page.messages.push({ message, type: options.type }); };
  page.toasts = { show, success: m => show(m, { type: 'success' }), info: m => show(m, { type: 'info' }), error: m => show(m, { type: 'error' }) };
  page.get = expression => vm.runInContext(expression, context);
  // A tool that hasn't started. `managerOptions` are those its constructor passes.
  page.tool = (className, fields, managerOptions = () => ({})) => {
    const tool = Object.create(page.get(className).prototype);
    const Manager = page.get('ImportExportManager');
    Object.assign(tool, {
      toasts: page.toasts, logger: quiet, render() {},
      // the journal has no samples, so its page doesn't load this
      sampleDataManager: page.get("typeof SampleDataManager === 'undefined' ? null : new SampleDataManager()"),
      storage: { load: () => null, updateToolIndicator() {}, save: data => { page.saved = JSON.parse(JSON.stringify(data)); } },
    }, fields);
    tool.importExportManager = new Manager(managerOptions(tool));
    return tool;
  };
  return page;
}

const file = (name, text) => ({ name, size: text.length, text: async () => text });
// Objects made by the page have other prototypes, which deepEqual would report
const plain = value => JSON.parse(JSON.stringify(value));

module.exports = { openPage, file, plain };
