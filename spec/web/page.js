// Runs a decision tool's scripts in Node, without a browser: those of the page
// as the spoon serves it (files.toolPage), so also our own fixes. Only the parts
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

// An element with just what the dialog and the History page need
class FakeElement {
  children = []; listeners = []; textContent = ''; className = ''; value = '';
  get options() { return this.children; }
  append(...elements) { this.children.push(...elements); }
  after(element) { this.parent.children.push(element); element.parent = this.parent; }
  cloneNode() { return Object.assign(new FakeElement(), { textContent: this.textContent, className: this.className }); }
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
  const page = { keyListeners: [], downloads: [], messages: [], dialogs: [], elements, storage, answer };
  let dialog = null;
  const body = new FakeElement();
  const document = {
    readyState: 'loading', body, activeElement: null, addEventListener() {},
    getElementById: id => elements[id] ?? body.children.find(c => c.id === id) ?? null,
    querySelector: selector => (selector === '.confirm-modal' ? dialog : null),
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
  context.addEventListener = (type, listener) => { if (type === 'keydown') page.keyListeners.push(listener); };

  // Shaped like the real one: Esc counts as the cancel button
  const confirm = (message, options) => new Promise(resolve => {
    dialog = new FakeElement();
    for (const [className, label, result] of [['btn-cancel', options.cancelText, false], ['btn-confirm', options.confirmText, true]]) {
      const button = Object.assign(new FakeElement(), { className, textContent: label, parent: dialog });
      button.addEventListener('click', () => resolve(result));
      dialog.append(button);
    }
    const shown = dialog;
    setImmediate(() => {
      const buttons = shown.children.map(b => b.textContent);
      page.dialogs.push({ message, buttons });
      if (page.answer === 'Esc') return resolve(false);
      shown.children.find(b => b.textContent === page.answer).click();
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
      sampleDataManager: new (page.get('SampleDataManager'))(),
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

module.exports = { openPage, file, plain, FakeElement };
