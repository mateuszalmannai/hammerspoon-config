// Fixes for the PMI tool. The spoon adds this file after its script
// (files.toolPage), before the tool starts.
(() => {
  // The × in a category's header deleted all its items without asking
  const { clearSection } = ProsConsManager.prototype;
  ProsConsManager.prototype.clearSection = async function (type) {
    const count = this.items.filter(item => item.type === type).length;
    if (count === 0) return;
    const name = this.getCategoryName(type);
    const what = count === 1 ? 'the only item' : `all ${count} items`;
    const confirmed = await ModalManager.confirm(
      `Delete ${what} in "${name}"?\n\nThis action cannot be undone.`,
      { title: `Clear ${name}`, confirmText: 'Delete', cancelText: 'Cancel' },
    );
    if (confirmed) clearSection.call(this, type);
  };
})();
