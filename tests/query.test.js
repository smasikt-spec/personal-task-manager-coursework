'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Query = require('../js/services/query.js');

function task(overrides) {
  return Object.assign({
    id: 't-' + Math.random().toString(36).slice(2),
    title: 'Задача',
    description: '',
    dueDate: '',
    priority: 'medium',
    status: 'planned',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }, overrides);
}

const SAMPLE = [
  task({ id: 'a', title: 'Отчёт по практике', description: 'Собрать материалы', dueDate: '2026-12-20', priority: 'high', status: 'in-progress', createdAt: '2026-12-03T10:00:00.000Z' }),
  task({ id: 'b', title: 'Ёлка для группы', description: 'Купить украшения', dueDate: '2026-12-15', priority: 'low', status: 'planned', createdAt: '2026-12-01T10:00:00.000Z' }),
  task({ id: 'c', title: 'Проверить почту', description: 'Ответить на письма', dueDate: '', priority: 'medium', status: 'done', createdAt: '2026-12-05T10:00:00.000Z' }),
  task({ id: 'd', title: 'Записаться к врачу', description: 'Позвонить в клинику', dueDate: '2026-12-15', priority: 'high', status: 'planned', createdAt: '2026-12-02T10:00:00.000Z' })
];

test('поиск не зависит от регистра и буквы ё', () => {
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'ОТЧЁТ' }).map((t) => t.id), ['a']);
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'елка' }).map((t) => t.id), ['b']);
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'письма' }).map((t) => t.id), ['c']);
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: '  ' }).length, 4);
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'нет такого' }), []);
});

test('поиск ищет по названию и описанию одновременно', () => {
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'клинику' }).map((t) => t.id), ['d']);
  assert.deepEqual(Query.filterTasks(SAMPLE, { search: 'почту' }).map((t) => t.id), ['c']);
});

test('фильтры по статусу и приоритету комбинируются', () => {
  assert.deepEqual(
    Query.filterTasks(SAMPLE, { status: 'planned' }).map((t) => t.id).sort(),
    ['b', 'd']
  );
  assert.deepEqual(
    Query.filterTasks(SAMPLE, { priority: 'high' }).map((t) => t.id).sort(),
    ['a', 'd']
  );
  assert.deepEqual(
    Query.filterTasks(SAMPLE, { status: 'planned', priority: 'high' }).map((t) => t.id),
    ['d']
  );
  assert.equal(Query.filterTasks(SAMPLE, { status: 'done', priority: 'low' }).length, 0);
});

test('сортировка по сроку: ближайшие первыми, без срока в конце', () => {
  assert.deepEqual(
    Query.sortTasks(SAMPLE, 'due-asc').map((t) => t.id),
    ['d', 'b', 'a', 'c']
  );
});

test('сортировка по приоритету и названию', () => {
  const byPriority = Query.sortTasks(SAMPLE, 'priority-desc').map((t) => t.id);
  assert.deepEqual(byPriority.slice(0, 2).sort(), ['a', 'd']);
  assert.equal(byPriority[3], 'b');

  const byTitle = Query.sortTasks(SAMPLE, 'title-asc').map((t) => t.title);
  assert.deepEqual(byTitle, [
    'Ёлка для группы',
    'Записаться к врачу',
    'Отчёт по практике',
    'Проверить почту'
  ]);
});

test('сортировка по дате создания: новые первыми', () => {
  assert.deepEqual(
    Query.sortTasks(SAMPLE, 'created-desc').map((t) => t.id),
    ['c', 'a', 'd', 'b']
  );
});

test('selectTasks применяет фильтры, поиск и сортировку', () => {
  const result = Query.selectTasks(SAMPLE, {
    search: 'за',
    status: 'planned',
    priority: 'high',
    sort: 'due-asc'
  });
  assert.deepEqual(result.map((t) => t.id), ['d']);
});

test('normalizeCriteria подставляет значения по умолчанию', () => {
  assert.deepEqual(Query.normalizeCriteria({}), {
    search: '',
    status: 'all',
    priority: 'all',
    sort: 'due-asc'
  });
  assert.equal(Query.normalizeCriteria({ sort: 'unknown' }).sort, 'due-asc');
  assert.equal(Query.normalizeCriteria({ status: 'deleted' }).status, 'all');
  assert.equal(Query.normalizeCriteria({ priority: 'urgent' }).priority, 'all');
});

test('исходный массив не изменяется сортировкой', () => {
  const original = SAMPLE.map((t) => t.id);
  Query.sortTasks(SAMPLE, 'title-asc');
  assert.deepEqual(SAMPLE.map((t) => t.id), original);
});

test('завершённые задачи при равных условиях идут после активных', () => {
  const list = [
    task({ id: 'done', title: 'Готово', dueDate: '2026-12-20', priority: 'high', status: 'done' }),
    task({ id: 'active', title: 'В работе', dueDate: '2026-12-20', priority: 'high', status: 'planned' })
  ];

  assert.deepEqual(Query.sortTasks(list, 'due-asc').map((t) => t.id), ['active', 'done']);
  assert.deepEqual(Query.sortTasks(list, 'priority-desc').map((t) => t.id), ['active', 'done']);
});
