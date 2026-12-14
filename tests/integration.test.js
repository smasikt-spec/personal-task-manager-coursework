'use strict';

/**
 * Интеграционные тесты: проверяют совместную работу модели, хранилища и запросов
 * в сценариях, приближенных к действиям пользователя.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const Task = require('../js/model/task.js');
const { createTaskStore } = require('../js/model/task-store.js');
const Storage = require('../js/services/storage.js');
const Query = require('../js/services/query.js');
const { createMemoryStorage } = require('./helpers/memory-storage.js');

const NOW = new Date('2026-12-13T10:00:00.000Z');

test('сценарий: создание → сохранение → повторная загрузка', () => {
  const memory = createMemoryStorage();
  const firstStorage = Storage.createStorage({ storage: memory });
  const firstStore = createTaskStore([]);

  firstStore.add({
    title: 'Сдать курсовой проект',
    description: 'Загрузить архив и записку',
    dueDate: '2026-12-20',
    priority: 'high',
    status: 'in-progress'
  }, { now: NOW, id: 't-1' });

  const saved = firstStorage.save(firstStore.getAll());
  assert.equal(saved.ok, true);

  // Имитация перезагрузки страницы: новые экземпляры зависимостей.
  const secondStorage = Storage.createStorage({ storage: memory });
  const loaded = secondStorage.load();
  assert.equal(loaded.status, 'ok');

  const sanitized = Task.sanitizeList(loaded.tasks);
  const secondStore = createTaskStore(sanitized.tasks);

  assert.equal(secondStore.count(), 1);
  assert.equal(secondStore.getById('t-1').title, 'Сдать курсовой проект');
  assert.equal(secondStore.getById('t-1').status, 'in-progress');
  assert.equal(secondStore.stats('2026-12-13').overdue, 0);
});

test('сценарий: повреждённые записи не мешают загрузке корректных', () => {
  const memory = createMemoryStorage();
  memory.setItem(Storage.DEFAULT_KEY, JSON.stringify({
    version: 1,
    tasks: [
      { id: 't-1', title: 'Корректная', priority: 'high' },
      { id: 't-2', title: '' },
      { id: 't-3', title: 'С неверной датой', dueDate: '32.13.2026' },
      null
    ]
  }));

  const adapter = Storage.createStorage({ storage: memory });
  const result = adapter.load();
  const sanitized = Task.sanitizeList(result.tasks, { now: NOW });

  assert.equal(sanitized.tasks.length, 2);
  assert.equal(sanitized.dropped, 2);
  assert.equal(sanitized.tasks[1].dueDate, '');
});

test('сценарий: фильтрация, поиск и сортировка работают совместно', () => {
  const store = createTaskStore([]);
  store.add({ title: 'Отчёт по практике', dueDate: '2026-12-20', priority: 'high', status: 'in-progress' }, { now: NOW, id: 'a' });
  store.add({ title: 'Отчёт по курсовой', dueDate: '2026-12-15', priority: 'high', status: 'planned' }, { now: NOW, id: 'b' });
  store.add({ title: 'Купить продукты', dueDate: '2026-12-14', priority: 'low', status: 'planned' }, { now: NOW, id: 'c' });
  store.add({ title: 'Позвонить руководителю', dueDate: '', priority: 'medium', status: 'planned' }, { now: NOW, id: 'd' });

  const result = Query.selectTasks(store.getAll(), {
    search: 'отчет',
    status: 'planned',
    priority: 'high',
    sort: 'due-asc'
  });

  assert.deepEqual(result.map((task) => task.id), ['b']);
});

test('сценарий: экспорт и импорт резервной копии', () => {
  const sourceStore = createTaskStore([]);
  sourceStore.add({ title: 'Задача 1', priority: 'high', dueDate: '2026-12-20' }, { now: NOW, id: 't-1' });
  sourceStore.add({ title: 'Задача 2', status: 'done' }, { now: NOW, id: 't-2' });

  const payload = JSON.parse(JSON.stringify({
    version: Storage.SCHEMA_VERSION,
    app: 'task-planner',
    tasks: sourceStore.getAll()
  }));

  const sanitized = Task.sanitizeList(payload.tasks);
  const targetStore = createTaskStore(sanitized.tasks);

  assert.equal(sanitized.dropped, 0);
  assert.deepEqual(targetStore.getAll(), sourceStore.getAll());
});

test('сценарий: завершение задачи убирает её из числа просроченных', () => {
  const store = createTaskStore([]);
  store.add({ title: 'Просроченная', dueDate: '2026-12-01' }, { now: NOW, id: 't-1' });
  assert.equal(store.stats('2026-12-13').overdue, 1);

  store.toggleCompleted('t-1', { now: NOW });
  assert.equal(store.stats('2026-12-13').overdue, 0);
  assert.equal(store.stats('2026-12-13').done, 1);
});

test('сценарий: удаление всех задач оставляет хранилище согласованным', () => {
  const memory = createMemoryStorage();
  const adapter = Storage.createStorage({ storage: memory });
  const store = createTaskStore([]);
  store.add({ title: 'Единственная задача' }, { now: NOW, id: 't-1' });
  adapter.save(store.getAll());

  store.remove('t-1');
  adapter.save(store.getAll());

  const reloaded = adapter.load();
  assert.equal(reloaded.status, 'ok');
  assert.deepEqual(reloaded.tasks, []);
});
