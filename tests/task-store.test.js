'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createTaskStore } = require('../js/model/task-store.js');

const NOW = new Date('2026-12-13T10:00:00.000Z');

function makeStore() {
  return createTaskStore([]);
}

test('add создаёт задачу и увеличивает счётчик', () => {
  const store = makeStore();
  const result = store.add({ title: 'Первая задача' }, { now: NOW, id: 't-1' });

  assert.equal(result.ok, true);
  assert.equal(store.count(), 1);
  assert.equal(store.getById('t-1').title, 'Первая задача');
});

test('add не добавляет невалидную задачу', () => {
  const store = makeStore();
  const result = store.add({ title: '' }, { now: NOW });

  assert.equal(result.ok, false);
  assert.equal(store.count(), 0);
});

test('getAll возвращает копию массива', () => {
  const store = makeStore();
  store.add({ title: 'Задача' }, { now: NOW });

  const copy = store.getAll();
  copy.push({ id: 'fake' });
  assert.equal(store.count(), 1);
});

test('update изменяет задачу и сохраняет идентификатор', () => {
  const store = makeStore();
  const created = store.add({ title: 'Черновик', priority: 'low' }, { now: NOW, id: 't-7' }).task;

  const result = store.update('t-7', { title: 'Финальная версия', status: 'done' }, { now: NOW });
  assert.equal(result.ok, true);
  assert.equal(result.task.id, 't-7');
  assert.equal(store.getById('t-7').title, 'Финальная версия');
  assert.equal(store.getById('t-7').status, 'done');
  assert.equal(store.getById('t-7').priority, 'low');
  assert.equal(created.id, 't-7');
});

test('update отсутствующей задачи возвращает ошибку', () => {
  const store = makeStore();
  const result = store.update('нет-такой', { title: 'Задача' }, { now: NOW });
  assert.equal(result.ok, false);
  assert.match(result.errors.form, /не найдена/);
});

test('remove удаляет задачу по идентификатору', () => {
  const store = makeStore();
  store.add({ title: 'Задача' }, { now: NOW, id: 't-1' });
  store.add({ title: 'Другая' }, { now: NOW, id: 't-2' });

  const removed = store.remove('t-1');
  assert.equal(removed.ok, true);
  assert.equal(removed.task.title, 'Задача');
  assert.equal(store.count(), 1);
  assert.equal(store.getById('t-1'), null);
  assert.equal(store.remove('t-1').ok, false);
});

test('setStatus и toggleCompleted меняют статус', () => {
  const store = makeStore();
  store.add({ title: 'Задача' }, { now: NOW, id: 't-1' });

  store.setStatus('t-1', 'in-progress', { now: NOW });
  assert.equal(store.getById('t-1').status, 'in-progress');

  store.toggleCompleted('t-1', { now: NOW });
  assert.equal(store.getById('t-1').status, 'done');

  store.toggleCompleted('t-1', { now: NOW });
  assert.equal(store.getById('t-1').status, 'planned');
});

test('stats считает статусы и просроченные задачи', () => {
  const store = createTaskStore([]);
  store.add({ title: 'Просрочена', dueDate: '2026-12-10', status: 'planned' }, { now: NOW });
  store.add({ title: 'В работе', dueDate: '2026-12-20', status: 'in-progress' }, { now: NOW });
  store.add({ title: 'Готово', dueDate: '2026-12-01', status: 'done' }, { now: NOW });
  store.add({ title: 'Без срока' }, { now: NOW });

  const stats = store.stats('2026-12-13');
  assert.deepEqual(stats, {
    total: 4,
    planned: 2,
    inProgress: 1,
    done: 1,
    overdue: 1,
    active: 3
  });
});

test('replaceAll и clear заменяют набор задач', () => {
  const store = makeStore();
  store.add({ title: 'Старая' }, { now: NOW });
  store.replaceAll([{ id: 't-9', title: 'Новая' }]);

  assert.equal(store.count(), 1);
  assert.equal(store.getAll()[0].title, 'Новая');
  assert.equal(store.getById('t-9').title, 'Новая');

  store.clear();
  assert.equal(store.count(), 0);
});
