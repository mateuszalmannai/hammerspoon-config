// A few actions of the Pareto and decision matrix tools ask with the browser's
// prompt() and confirm(), which Hammerspoon shows as white system dialogs. This
// asks with the tools' own dialog (ModalManager) instead. The spoon adds this
// file after the tool's script (files.toolPage), before the tool starts.
//
// ModalManager answers later, prompt() at once, so the action runs twice: first
// as if cancelled, which changes nothing and shows what it asks, then with the
// answer. An action that doesn't ask (any more) just runs once.
(() => {
  function runWith(answer, action) {
    const { prompt, confirm } = window;
    let question = null;
    window.prompt = (message, value) => { question = { kind: 'prompt', message, value }; return answer; };
    window.confirm = message => { question = { kind: 'confirm', message }; return answer; };
    try { action(); } finally { Object.assign(window, { prompt, confirm }); }
    return question;
  }

  function useOwnDialog(tool, method, options) {
    const original = tool.prototype[method];
    if (!original) return;
    tool.prototype[method] = async function (...args) {
      const action = () => original.apply(this, args);
      const question = runWith(null, action);
      if (!question) return;
      const answer = question.kind === 'prompt'
        ? await ModalManager.prompt(question.message, String(question.value ?? ''), options)
        : await ModalManager.confirm(question.message, options);
      if (answer !== null && answer !== false) runWith(answer, action);
    };
  }

  if (typeof ParetoAnalyzer !== 'undefined') {
    useOwnDialog(ParetoAnalyzer, 'createGroup', { title: 'New group', confirmText: 'Create' });
    useOwnDialog(ParetoAnalyzer, 'renameGroup', { title: 'Rename group', confirmText: 'Rename' });
    useOwnDialog(ParetoAnalyzer, 'changeGroupColor', { title: 'Change color', confirmText: 'Change' });
    useOwnDialog(ParetoAnalyzer, 'setCustomScore', { title: 'Set custom score', confirmText: 'Set' });
    useOwnDialog(ParetoAnalyzer, 'deleteGroup', { title: 'Delete group', confirmText: 'Delete' });
  }
  if (typeof DecisionMatrix !== 'undefined') {
    useOwnDialog(DecisionMatrix, 'deleteCriteria', { title: 'Delete criterion', confirmText: 'Delete' });
    useOwnDialog(DecisionMatrix, 'deleteOption', { title: 'Delete option', confirmText: 'Delete' });
  }
})();
