// Fixes for the tools' import and export (utils/import-export-manager.js). The
// spoon adds this file after the tool's script (files.toolPage), before the tool
// starts. What a newer version of the web app has fixed itself stays as it is.

// "Add to Existing" or "Replace All": the tools ask that with a yes/no dialog,
// in which Esc and a click beside it count as "Replace All". This adds a real
// Cancel, and makes a cancelled import return null, which the tools expect when
// there is nothing to import.
let importCancelled = false;
{
  const confirm = ModalManager.confirm;
  ModalManager.confirm = async function (message, options = {}) {
    if (options.cancelText !== 'Replace All') return confirm.call(this, message, options);
    const [question] = message.split('\n');   // the rest explains OK and Cancel
    const answer = confirm.call(this, `${question}\n\nAdd to your existing data, or replace all of it?`,
      { ...options, cancelText: 'Cancel' });

    // the dialog is on the page as soon as confirm() returns its promise
    let replace = false;
    const cancelButton = document.querySelector('.confirm-modal').querySelector('.btn-cancel');
    const replaceButton = cancelButton.cloneNode();
    replaceButton.className = 'btn-replace btn-secondary';
    replaceButton.textContent = 'Replace All';
    replaceButton.addEventListener('click', () => { replace = true; cancelButton.click(); });
    cancelButton.after(replaceButton);

    const add = await answer;
    importCancelled = !add && !replace;
    return add;
  };
}

ImportExportManager = class extends ImportExportManager {
  constructor(options = {}) {
    // Risk analysis and cost-benefit pass their messages as `toasts`, so import
    // errors stayed silent. Cost-benefit has no `text` column, without which
    // every CSV row is skipped: its description is the text.
    const { toasts, columnMappings: columns } = options;
    super({
      toastManager: toasts, ...options,
      ...(columns?.description && { columnMappings: { text: columns.description, ...columns } }),
    });
    this.toolColumns = columns ?? {};
  }

  async importFromFile(...args) {
    importCancelled = false;
    const result = await super.importFromFile(...args);
    // These three add entries under their old ID even if it exists already;
    // deleting the copy would then delete the original. Without one, they make
    // a new ID.
    if (result?.merge && ['eisenhower-matrix', 'risk-analysis', 'cost-benefit'].includes(this.appName)) {
      result.items = result.items.map(({ id, ...item }) => item);
    }
    return importCancelled ? null : result;
  }

  async importFromData(...args) {
    importCancelled = false;
    const result = await super.importFromData(...args);
    return importCancelled ? null : result;
  }

  // Risk analysis and cost-benefit pass the whole export object instead of its
  // entries, which put them in data.data, where the import doesn't look
  exportToJSON(items, metadata) {
    if (Array.isArray(items) || !Array.isArray(items?.data)) return super.exportToJSON(items, metadata);
    const { data, ...rest } = items;
    return super.exportToJSON(data, rest);
  }

  // Reads the files that were exported that way, too
  validateImportData(content) {
    if (Array.isArray(content?.data?.data)) content.data = content.data.data;
    return super.validateImportData(content);
  }

  // The same two tools pass rows as { column: value } without headers
  exportToCSV(items, headers, rowMapper) {
    if (Array.isArray(headers)) return super.exportToCSV(items, headers, rowMapper);
    if (!items.length) {
      this.toastManager?.show('No data to export', { type: 'info' });
      return null;
    }
    const columns = Object.keys(items[0]);
    return super.exportToCSV(items, columns, item => columns.map(c => this.escapeCsvValue(item[c])));
  }

  // Only a fixed set of columns was read: add the tool's others (amount,
  // probability, …). An unknown cost-benefit type came back as 'uncategorized'.
  csvRowToItem(headers, values) {
    const item = super.csvRowToItem(headers, values);
    if (!item) return item;
    const names = headers.map(h => h.toLowerCase().trim());
    for (const [key, columns] of Object.entries(this.toolColumns)) {
      if (item[key] !== undefined && !(key === 'type' && item.type === 'uncategorized')) continue;
      const value = columns.map(c => values[names.indexOf(c.toLowerCase())]).find(Boolean);
      if (value) item[key] = value;
    }
    return item;
  }
};
