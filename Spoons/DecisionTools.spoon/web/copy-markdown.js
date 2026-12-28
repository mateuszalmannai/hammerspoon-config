// "Copy as Markdown": a button after "Export..." that copies the tool's result
// for pasting into notes. The spoon adds this file after the tool's script
// (files.toolPage), and after it the tool's own *-markdown.js, which calls add().
const CopyMarkdown = {
  // A name as plain text on one line, whatever Markdown characters are in it.
  // Links stay as they are, because a backslash would become part of them.
  text(value) {
    return String(value).trim().replace(/\s+/g, ' ')
      .split(/(https?:\/\/\S+)/).map((part, i) => (i % 2
        ? part.replace(/[|<>]/g, encodeURIComponent)
        : part.replace(/[\\`*_[\]<>|~]|&(?=#?\w+;)/g, '\\$&'))).join('')
      .replace(/^(\d+(?=[.)])|(?=[#+-]))/, '$1\\')   // would start a list or heading
      .replace(/ (#+)$/, ' \\$1');                    // would be dropped from a heading
  },

  // At most one decimal, rounded as the tools do, and none for whole numbers
  number: value => String(Number(value.toFixed(1))),

  // "A", "A and B", "A, B and C", or with another word than "and"
  names: (list, word = 'and') => [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(` ${word} `),

  table(header, rows) {
    return [header, header.map(() => '---'), ...rows].map(cells => `| ${cells.join(' | ')} |`).join('\n');
  },

  // `toMarkdown` is called on the tool and returns null when it has no result yet
  add(Tool, toMarkdown) {
    Tool.prototype.toMarkdown = toMarkdown;
    // The constructor calls it once; the tools don't agree on its name
    const setup = ['setupEventListeners', 'attachEventListeners'].find(name => Tool.prototype[name]);
    const original = Tool.prototype[setup];
    Tool.prototype[setup] = function () {
      original.call(this);
      const button = document.createElement('button');
      Object.assign(button, { type: 'button', id: 'copy-markdown-btn', className: 'btn-text', textContent: 'Copy as Markdown' });
      button.addEventListener('click', () => {
        const markdown = this.toMarkdown();
        if (markdown) window.copyText(markdown);   // from panel.html
        else this.toasts.show('Nothing to copy yet', { type: 'info' });
      });
      document.getElementById('export-select').after(button);
    };
  },
};
