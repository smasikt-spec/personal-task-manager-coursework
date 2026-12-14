'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Task = require('../js/model/task.js');

const FIXED_NOW = new Date('2026-12-13T10:00:00.000Z');

test('create создаёт задачу со значениями по умолчанию', () => {
  const result = Task.create({ title: '  Подготовить отчёт  ' }, { now: FIXED_NOW, id: 't-1' });

  assert.equal(result.ok, true);
  assert.deepEqual(result.task, {
    id: 't-1',
    title: 'Подготовить отчёт',
    description: '',
    dueDate: '',
    priority: 'medium',
    status: 'planned',
    createdAt: FIXED_NOW.toISOString(),
    updatedAt: FIXED_NOW.toISOString()
  });
});

test('create сохраняет переданные поля', () => {
  const result = Task.create({
    title: 'Сдать проект',
    description: 'Принести распечатку',
    dueDate: '2026-12-20',
    priority: 'high',
    status: 'in-progress'
  }, { now: FIXED_NOW });

  assert.equal(result.ok, true);
  assert.equal(result.task.priority, 'high');
  assert.equal(result.task.status, 'in-progress');
  assert.equal(result.task.dueDate, '2026-12-20');
  assert.match(result.task.id, /^t-/);
});

test('create отклоняет пустое название', () => {
  const result = Task.create({ title: '   ' }, { now: FIXED_NOW });
  assert.equal(result.ok, false);
  assert.equal(result.errors.title, 'Введите название задачи.');
});

test('create отклоняет слишком длинные поля', () => {
  const longTitle = Task.create({ title: 'а'.repeat(Task.TITLE_MAX_LENGTH + 1) }, { now: FIXED_NOW });
  assert.equal(longTitle.ok, false);
  assert.match(longTitle.errors.title, /не должно превышать/);

  const longDescription = Task.create(
    { title: 'Задача', description: 'б'.repeat(Task.DESCRIPTION_MAX_LENGTH + 1) },
    { now: FIXED_NOW }
  );
  assert.equal(longDescription.ok, false);
  assert.match(longDescription.errors.description, /не должно превышать/);
});

test('create отклоняет некорректную дату и неизвестные значения', () => {
  const badDate = Task.create({ title: 'Задача', dueDate: '2026-02-30' }, { now: FIXED_NOW });
  assert.equal(badDate.ok, false);
  assert.ok(badDate.errors.dueDate);

  const badPriority = Task.create({ title: 'Задача', priority: 'urgent' }, { now: FIXED_NOW });
  assert.equal(badPriority.ok, false);
  assert.ok(badPriority.errors.priority);

  const badStatus = Task.create({ title: 'Задача', status: 'deleted' }, { now: FIXED_NOW });
  assert.equal(badStatus.ok, false);
  assert.ok(badStatus.errors.status);
});

test('update сохраняет id и createdAt, меняет updatedAt', () => {
  const created = Task.create({ title: 'Черновик', priority: 'low' }, {
    now: new Date('2026-12-01T08:00:00.000Z'),
    id: 't-42'
  }).task;

  const later = new Date('2026-12-13T12:30:00.000Z');
  const result = Task.update(created, { title: 'Готово', status: 'done' }, { now: later });

  assert.equal(result.ok, true);
  assert.equal(result.task.id, 't-42');
  assert.equal(result.task.createdAt, '2026-12-01T08:00:00.000Z');
  assert.equal(result.task.updatedAt, '2026-12-13T12:30:00.000Z');
  assert.equal(result.task.title, 'Готово');
  assert.equal(result.task.status, 'done');
  assert.equal(result.task.priority, 'low');
});

test('update отклоняет пустое название', () => {
  const created = Task.create({ title: 'Задача' }, { now: FIXED_NOW }).task;
  const result = Task.update(created, { title: '' }, { now: FIXED_NOW });
  assert.equal(result.ok, false);
  assert.ok(result.errors.title);
});

test('update возвращает ошибку для отсутствующей задачи', () => {
  const result = Task.update(null, { title: 'Задача' }, { now: FIXED_NOW });
  assert.equal(result.ok, false);
  assert.equal(result.errors.form, 'Задача не найдена.');
});

test('sanitizeStored восстанавливает допустимые значения', () => {
  const task = Task.sanitizeStored({
    id: '  t-5  ',
    title: '  Задача  ',
    description: null,
    dueDate: '31.12.2026',
    priority: 'critical',
    status: 'unknown',
    createdAt: 'не дата',
    updatedAt: null
  }, { now: FIXED_NOW });

  assert.equal(task.id, 't-5');
  assert.equal(task.title, 'Задача');
  assert.equal(task.description, '');
  assert.equal(task.dueDate, '');
  assert.equal(task.priority, 'medium');
  assert.equal(task.status, 'planned');
  assert.equal(task.createdAt, FIXED_NOW.toISOString());
  assert.equal(task.updatedAt, FIXED_NOW.toISOString());
});

test('sanitizeStored отбрасывает записи без названия', () => {
  assert.equal(Task.sanitizeStored(null), null);
  assert.equal(Task.sanitizeStored('строка'), null);
  assert.equal(Task.sanitizeStored([]), null);
  assert.equal(Task.sanitizeStored({ title: '   ' }), null);
});

test('sanitizeList отбрасывает мусор и устраняет дубликаты id', () => {
  const result = Task.sanitizeList([
    { id: 'same', title: 'Первая' },
    { id: 'same', title: 'Вторая' },
    { title: 'Без идентификатора' },
    { title: '' },
    null
  ], { now: FIXED_NOW });

  assert.equal(result.tasks.length, 3);
  assert.equal(result.dropped, 2);
  assert.equal(new Set(result.tasks.map((task) => task.id)).size, 3);
  assert.notEqual(result.tasks[0].id, result.tasks[1].id);
});

test('sanitizeList возвращает пустой результат для не-массива', () => {
  assert.deepEqual(Task.sanitizeList(null), { tasks: [], dropped: 0 });
  assert.deepEqual(Task.sanitizeList({ tasks: [] }), { tasks: [], dropped: 0 });
});

test('метки приоритетов и статусов доступны', () => {
  assert.equal(Task.priorityLabel('high'), 'Высокий');
  assert.equal(Task.priorityLabel('unknown'), 'Средний');
  assert.equal(Task.statusLabel('in-progress'), 'В работе');
  assert.equal(Task.statusLabel('unknown'), 'Запланирована');
  assert.equal(Task.isPriority('low'), true);
  assert.equal(Task.isPriority('LOW'), false);
  assert.equal(Task.isStatus('done'), true);
});
