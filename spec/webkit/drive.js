// Uses one tool in the panel like a user, and returns what happened as JSON.
// run.swift runs this as the body of an async function with `tool` and `phase`.
// `steps` maps each step to true, or to what was seen instead.
const ENTRIES = ['Zebra one', 'Zebra two'];
const steps = {};
const doc = () => frame.contentDocument;
const $ = selector => doc().querySelector(selector);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(condition, ms = 3000) {
  for (const end = Date.now() + ms; Date.now() < end; await pause(20)) if (condition()) return true;
  return false;
}
const toasts = () => [...doc().querySelectorAll('.toast')].map(toast => toast.innerText.trim());
const shown = text => doc().body.innerText.includes(text);
const allShown = () => ENTRIES.every(shown);
async function step(name, condition) {
  steps[name] = await until(condition) || `messages: ${toasts().join(' | ') || 'none'}`;
}
const messages = () => window.testMessages ?? [];
// Answers the tool's dialog if it asks
async function answer(label) {
  const button = () => [...doc().querySelectorAll('.confirm-modal button')].find(b => b.textContent.trim() === label);
  if (await until(button, 500)) button().click();
}

// The panel marks a tool's tab when its page has loaded
const tab = document.querySelector(`.tab[data-file="${tool}-tool.html"]`);

// A click on a reminder can create the panel, and then Lua asks for the journal
// as soon as the panel has loaded, while its first tool is still loading.
// run.swift has done that by now.
if (phase === 'reminder') {
  await step('a reminder opens the journal in a new panel', () =>
    document.querySelector('.tab.sel')?.dataset.file === 'decision-journal-tool.html' && $('#main-input'));
  storageSet(LAST_KEY, tab.dataset.file);   // for the next run
  return JSON.stringify({ tool, phase, steps, errors: window.testErrors ?? [] });
}

try {
// The panel opens a tool by itself. Wait for that: WebKit can drop the click's
// navigation while the first one is still under way, and the first tool stays.
await step('the panel opens a tool', () => document.querySelector('.tab.sel'));
if (phase === 'use') {
  let loaded = false;
  frame.addEventListener('load', () => { loaded = true; }, { once: true });
  tab.click();
  await step('its tab opens the tool', () => loaded && tab.classList.contains('sel'));
} else {
  await step('the same tool opens again', () => tab.classList.contains('sel'));
}

if (phase === 'reopen') {
  await step('the entries are still there', allShown);
} else {
  steps['it starts empty'] = !ENTRIES.some(shown);

  const sent = messages().length;
  $('#copy-markdown-btn').click();
  await step('without a result there is nothing to copy', () => toasts().some(t => t.includes('Nothing to copy yet')));
  steps['and nothing is copied'] = !messages().slice(sent).some(m => m.type === 'copy');

  for (const [i, entry] of ENTRIES.entries()) {
    if (tool === 'decision-matrix') {
      $('#input-type').value = [...$('#input-type').options][i].value;   // one criterion, one option
      $('#input-type').dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (tool === 'cost-benefit') $('#amount-input').value = '100';
    if (tool === 'decision-journal') {
      $('#expected-input').value = 'It works';
      $('#review-input').value = ['31.01.2020', '31.01.2999'][i];   // one due, one open
    }
    $('#main-input').value = entry;
    $('#main-input').dispatchEvent(new Event('input', { bubbles: true }));
    $('#main-input').form.requestSubmit();
    await step(`"${entry}" is added`, () => shown(entry));
  }

  const files = {};
  for (const format of ['json', 'csv']) {
    const before = messages().length;
    $('#export-select').value = format;
    $('#export-select').dispatchEvent(new Event('change', { bubbles: true }));
    await step(`the ${format} export has the entries`, () => {
      files[format] = messages().slice(before).find(m => m.type === 'save' && m.name.endsWith(`.${format}`));
      return files[format] && ENTRIES.every(entry => files[format].text.includes(entry));
    });
  }

  const samples = { 'cost-benefit': ['technical', 'everyday'], 'decision-journal': [] }[tool] ?? ['technical', 'everyday', 'edge-cases'];
  for (const type of samples) {
    $('#load-sample-btn').click();
    await until(() => $('.sample-option-btn'));
    $(`.sample-option-btn[data-type="${type}"]`).click();
    await answer({ 'paired-comparison': 'Replace', pareto: 'Load Sample' }[tool] ?? 'Replace All');
    await step(`the ${type} sample replaces the entries`, () => !ENTRIES.some(shown) && toasts().some(t => /sample.*loaded/.test(t)));
    doc().querySelectorAll('.toast').forEach(toast => toast.remove());
    if (type === 'everyday') {
      if (tool === 'paired-comparison') {   // the sample isn't compared yet: decide one pair
        $('#start-btn').click();
        await until(() => $('#option-left').getClientRects().length);
        $('#option-left').click();
      }
      const before = messages().length;
      $('#copy-markdown-btn').click();
      await step('the result is copied as Markdown', () => messages().slice(before).some(m => m.type === 'copy' && /^## .+\n\n(\*\*Result:\*\* |### )/.test(m.text)));
      if (tool === 'decision-matrix') {
        const rows = () => doc().querySelectorAll('#weight-check tbody tr').length;
        steps['the weight check has a line per criterion'] = rows() > 0 && rows() === doc().querySelectorAll('#criteria-list .item').length;
      }
      if (tool === 'pareto') {
        const score = method => {
          $('#scoring-method').value = method;
          $('#scoring-method').dispatchEvent(new Event('change', { bubbles: true }));
        };
        score('custom');
        const { groupId } = $('.group-card').dataset;
        $('.group-card').focus();
        $('.group-card').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await step('Enter on a group asks for its score', () => $('.prompt-modal input'));
        $('.prompt-modal input').value = '42';
        $('.prompt-modal .btn-confirm').click();
        await step('the score is set and the group keeps the focus', () => {
          const card = doc().activeElement;
          return card.dataset.groupId === groupId && card.matches('.group-card') && card.querySelector('.group-score').textContent === '42';
        });
        score('frequency');
      }
    }
  }

  // Back to the entries, from the exported file
  const before = messages().length;
  ($('#import-btn').getClientRects().length ? $('#import-btn') : $('#import-btn-results')).click();
  await step('import asks for a file', () => messages().slice(before).some(m => m.type === 'open'));
  if (files.json) deliverFile({ ...files.json, type: 'application/json' });
  await answer('Replace All');
  await step('the export can be imported', allShown);
  await pause(300);   // some tools save after a delay

  // Clicked by the tool's page, as for a user: called from here, the click would
  // resolve the other tool's address against the panel's
  const clickInTool = button => frame.contentWindow.setTimeout(button.click.bind(button));

  if (tool === 'paired-comparison') {
    $('#start-btn').click();
    await until(() => $('#option-left').getClientRects().length);
    const winner = $('#option-left-name').textContent;
    $('#option-left').click();
    await until(() => $('#use-as-criteria-btn').getClientRects().length);
    clickInTool($('#use-as-criteria-btn'));
    const weight = entry => [...doc().querySelectorAll('#criteria-list .item')]
      .find(item => item.querySelector('.item-text').textContent === entry)?.querySelector('.item-weight').dataset.weight;
    await step('"Use as criteria" opens the matrix with the weights', () =>
      ENTRIES.every(entry => weight(entry) === (entry === winner ? '10' : '1')));
    await step('and marks its tab', () => document.querySelector('.tab.sel')?.dataset.file === 'decision-matrix-tool.html');
    // Back, because the same tool is expected when the panel opens again
    tab.click();
    await step('the comparison is still there', () => tab.classList.contains('sel') && allShown());
  }

  if (tool === 'eisenhower-matrix') {
    clickInTool($('#compare-in-pairs-btn'));
    await until(() => document.querySelector('.tab.sel')?.dataset.file === 'paired-comparison-tool.html');
    // Another tool's check can have left options there
    await answer('Replace All');
    await step('"Compare in pairs" opens the paired comparison with the tasks', () => {
      const button = $('#start-btn');
      return button?.getClientRects().length > 0 && !button.disabled
        && ENTRIES.every(entry => $('#options-list').innerText.includes(entry));
    });
    tab.click();
    await step('the matrix is still there', () => tab.classList.contains('sel') && allShown());
  }

  if (tool === 'pareto') {
    $('#main-input').value = '/group Zebra cause';
    $('#main-input').form.requestSubmit();
    await until(() => $('.group-card'));
    $('#scoring-method').value = 'custom';
    $('#scoring-method').dispatchEvent(new Event('change', { bubbles: true }));
    $('.group-card').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await until(() => $('.prompt-modal input'));
    $('.prompt-modal input').value = '42';
    $('.prompt-modal .btn-confirm').click();
    await step('a priority group can be planned', () => $('#plan-as-tasks-btn').getClientRects().length > 0);
    clickInTool($('#plan-as-tasks-btn'));
    await step('"Plan as tasks" opens the Eisenhower matrix with the group in Schedule', () =>
      document.querySelector('.tab.sel')?.dataset.file === 'eisenhower-matrix-tool.html'
        && $('#schedule-list')?.innerText.includes('Zebra cause'));
    tab.click();
    await step('the analysis is still there', () => tab.classList.contains('sel') && allShown());
  }

  if (tool === 'risk-analysis') {
    const button = () => $('#plan-as-tasks-btn').getClientRects().length > 0;
    steps['without critical risks there is nothing to plan'] = !button();
    $('.rating-btn[data-probability="5"]').click();
    $('.rating-btn[data-impact="5"]').click();
    $('#main-input').value = 'Zebra storm';
    $('#main-input').form.requestSubmit();
    await step('a critical risk can be planned', button);
    clickInTool($('#plan-as-tasks-btn'));
    // The Pareto check can have left a task there
    await answer('Add to Existing');
    await step('"Plan as tasks" opens the Eisenhower matrix with the risk in Do First', () =>
      document.querySelector('.tab.sel')?.dataset.file === 'eisenhower-matrix-tool.html'
        && $('#do-first-list')?.innerText.includes('Reduce risk: Zebra storm'));
    tab.click();
    await step('the risks are still there', () => tab.classList.contains('sel') && allShown());
  }

  if (tool === 'decision-journal') {
    const reviews = () => messages().findLast(m => m.type === 'reviews')?.reviews.map(r => `${r.day} ${r.decision}`).sort().join();
    await step('the panel tells Lua the review dates', () => reviews() === '2020-01-31 Zebra one,2999-01-31 Zebra two');
    steps['the due entry comes first'] = $('.journal-entry').matches('.due') && $('.journal-entry h3').textContent === 'Zebra one';
    // Its button isn't clicked: WebKit opens a calendar only on a real click
    $('#review-calendar').value = '2027-03-04';
    $('#review-calendar').dispatchEvent(new Event('input', { bubbles: true }));
    steps['the calendar fills in the date, day first'] = $('#review-input').value === '04.03.2027';
    $('.review-btn').click();
    $('.review-form [name="outcome"]').value = 'It worked';
    $('.review-form [name="outcome"]').dispatchEvent(new Event('input', { bubbles: true }));
    openToolFile({ file: 'pmi-tool.html' });
    await until(() => document.querySelector('.tab.sel')?.dataset.file === 'pmi-tool.html');
    openToolFile({ file: 'decision-journal-tool.html' });
    await step('an unsaved review survives a look at another tool', () => tab.classList.contains('sel') && $('.review-form [name="outcome"]')?.value === 'It worked');
    $('.review-form [name="result"]').value = 'yes';
    $('.review-form [name="quality"]').value = 'good';
    $('.review-form').requestSubmit();
    await step('a reviewed entry shows what happened', () => shown('It worked') && shown('Reviewed (1)'));
    steps['and only the open one can be edited'] = doc().querySelectorAll('.edit-btn').length === 1;
    await step('and Lua no longer hears of it', () => reviews() === '2999-01-31 Zebra two');
    const before = messages().length;
    $('#copy-markdown-btn').click();
    await step('the journal is copied as Markdown', () => messages().slice(before).some(m => m.type === 'copy' && m.text.includes('**What happened:** It worked')));

    $('#main-input').value = 'Half typed';
    $('#main-input').dispatchEvent(new Event('input', { bubbles: true }));
    openToolFile({ file: 'pmi-tool.html' });
    await until(() => document.querySelector('.tab.sel')?.dataset.file === 'pmi-tool.html');
    openToolFile({ file: 'decision-journal-tool.html' });
    await step('an unsaved entry survives a look at another tool', () => tab.classList.contains('sel') && $('#main-input')?.value === 'Half typed');
  }

  if (tool === 'decision-matrix') {
    const [criterion, option] = ENTRIES;
    const check = async score => {
      $('.score-selector').value = score;
      $('.score-selector').dispatchEvent(new Event('change', { bubbles: true }));
      clickInTool($('.check-risks-btn'));
      await until(() => document.querySelector('.tab.sel')?.dataset.file === 'risk-analysis-tool.html');
    };
    steps['one option has no rival to check the weights against'] = $('#weight-check').textContent === '';
    const risks = () => [...doc().querySelectorAll('.risk-item .risk-text')].map(risk => risk.textContent).join(' | ');
    const back = async () => {
      tab.click();
      await step('the matrix is still there', () => tab.classList.contains('sel') && $('.score-selector') && allShown());
    };
    const [three, two] = [3, 2].map(score => `${option}: weak on ${criterion} (${score}/10)`);
    await check('3');
    await step('"Check for risks" opens the risk analysis with a draft risk', () => risks() === three);
    await back();
    await check('2');
    await answer('Cancel');
    await step('"Cancel" leaves the risks as they were', () => !$('.confirm-modal') && risks() === three);
    await back();
    await check('2');
    await answer('Add to Existing');
    await step('"Add to Existing" adds the new draft', () => risks().split(' | ').sort().join() === [two, three].sort().join());
    await back();
    clickInTool($('.record-decision-btn'));
    await step('"Record decision" opens the journal with the option', () =>
      document.querySelector('.tab.sel')?.dataset.file === 'decision-journal-tool.html'
        && $('#main-input').value === option && $('#reasons-input').value.startsWith('Decision matrix: rank 1 of 1'));
    await back();
  }
}
} catch (error) {
  steps['no step fails'] = `${error}, after: ${Object.keys(steps).at(-1)}`;
}

return JSON.stringify({ tool, phase, steps, errors: window.testErrors ?? [] });
