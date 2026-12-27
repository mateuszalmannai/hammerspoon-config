const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, plain } = require('./page.js');

// What "Plan as tasks" leaves: Pareto's priority groups, or the critical risks
const KEY = 'tasks_eisenhower-matrix';
const priorities = { source: 'Pareto', quadrant: 'schedule', tasks: ['Billing', 'Login'] };
const risks = { source: 'the risk analysis', quadrant: 'do-first', tasks: ['Reduce risk: Rain'] };
const mine = [{ id: 't1', text: 'billing', quadrant: 'do-first' }, { id: 't2', text: 'Taxes', quadrant: 'delegate' }];

async function takeOver(tasks, { handover = priorities, answer } = {}) {
  const page = openPage('eisenhower-matrix', { answer, storage: { [KEY]: JSON.stringify(handover) } });
  const tool = page.tool('EisenhowerMatrix', { tasks: plain(tasks) });
  await tool.takeOverTasks();
  return { page, tool, list: plain(tool.tasks.map(t => `${t.text}: ${t.quadrant}`)) };
}

test('an empty matrix schedules the priority groups without asking, once', async () => {
  const { page, tool, list } = await takeOver([]);
  assert.deepEqual(list, ['Billing: schedule', 'Login: schedule']);
  assert.equal(new Set(tool.tasks.map(t => t.id)).size, 2);
  assert.deepEqual(page.dialogs, []);
  assert.equal(page.saved.tasks.length, 2);
  assert.deepEqual(page.messages.map(m => m.message), ['2 tasks from Pareto added to Schedule. Move what is urgent to Do First']);
  await tool.takeOverTasks();
  assert.equal(tool.tasks.length, 2);
});

test('critical risks go to Do First', async () => {
  const { page, list } = await takeOver(mine, { handover: risks, answer: 'Add to Existing' });
  assert.match(page.dialogs[0].message, /^Take over 1 task from the risk analysis\./);
  assert.deepEqual(list, ['billing: do-first', 'Taxes: delegate', 'Reduce risk: Rain: do-first']);
  assert.equal(page.messages[0].message, '1 task from the risk analysis added to Do First');
});

test('groups with the same name become one task', async () => {
  const { list } = await takeOver([], { handover: { ...priorities, tasks: ['Billing', 'billing'] } });
  assert.deepEqual(list, ['Billing: schedule']);
});

test('added to existing tasks, one with the same text stays in its quadrant', async () => {
  const { page, list } = await takeOver(mine, { answer: 'Add to Existing' });
  assert.deepEqual(page.dialogs[0].buttons.sort(), ['Add to Existing', 'Cancel', 'Replace All']);
  assert.deepEqual(list, ['billing: do-first', 'Taxes: delegate', 'Login: schedule']);
  assert.equal(page.messages[0].message, '1 task from Pareto added to Schedule. Move what is urgent to Do First. Already there: 1');
});

test('when every task is already there, the message says only that', async () => {
  const { page, list } = await takeOver(mine, { handover: { ...priorities, tasks: ['Billing'] }, answer: 'Add to Existing' });
  assert.deepEqual(list, ['billing: do-first', 'Taxes: delegate']);
  assert.equal(page.messages[0].message, 'No new tasks from Pareto. Already there: 1');
});

test('the priority groups can replace the existing tasks', async () => {
  const { page, list } = await takeOver(mine, { answer: 'Replace All' });
  assert.deepEqual(list, ['Billing: schedule', 'Login: schedule']);
  assert.equal(page.saved.tasks.length, 2);
});

for (const answer of ['Cancel', 'Esc']) {
  test(`"${answer}" leaves the tasks as they were`, async () => {
    const { page, tool } = await takeOver(mine, { answer });
    assert.deepEqual(plain(tool.tasks), mine);
    assert.equal(page.saved, undefined);
    assert.equal(page.storage[KEY], undefined);
  });
}

const doFirst = n => Array.from({ length: n }, (_, i) => ({ text: `Task ${i + 1}`, quadrant: 'do-first' }));

test('"Compare in pairs" hands the Do First tasks to the paired comparison, each text once', () => {
  const page = openPage('eisenhower-matrix');
  const tool = page.tool('EisenhowerMatrix', { tasks: [...doFirst(2), { text: 'Later', quadrant: 'schedule' }, { text: 'task 1', quadrant: 'do-first' }] });
  tool.compareInPairs();
  assert.deepEqual(JSON.parse(page.storage['options_paired-comparison']), { options: ['Task 1', 'Task 2'] });
  assert.equal(page.get('window.location.href'), page.get("HistoryManager.getToolUrl('paired-comparison')"));
});

test('more tasks than the paired comparison takes are not handed over', () => {
  const page = openPage('eisenhower-matrix');
  page.tool('EisenhowerMatrix', { tasks: doFirst(11) }).compareInPairs();
  assert.equal(page.storage['options_paired-comparison'], undefined);
  assert.deepEqual(page.messages, [{ message: 'Do First has 11 tasks, but the paired comparison takes up to 10. Move or delete some first', type: 'error' }]);
});

test('"Compare in pairs" only shows with two tasks or more in Do First', () => {
  const tool = openPage('eisenhower-matrix').tool('EisenhowerMatrix', { compareInPairsBtn: { style: {} } });
  for (const [tasks, display] of [[[...doFirst(1), { text: 'Later', quadrant: 'schedule' }], 'none'], [doFirst(2), '']]) {
    tool.tasks = tasks;
    tool.updateCounts();
    assert.equal(tool.compareInPairsBtn.style.display, display);
  }
});
