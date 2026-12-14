'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Storage = require('../js/services/storage.js');
const { createMemoryStorage } = require('./helpers/memory-storage.js');

const KEY = 'task-planner.tasks.v1';

test('пустое хранилище сообщает об отсутствии данных', () => {
  const adapter = Storage.createStorage({ storage: createMemoryStorage() });
  assert.equal(adapter.isAvailable(), true);
  assert.deepEqual(adapter.load(), { status: 'empty', tasks: [] });
});

test('сохранение и загрузка возвращают тот же набор задач', () => {
  const memory = createMemoryStorage();
  const adapter = Storage.createStorage({ storage: memory });
  const tasks = [{ id: 't-1', title: 'Задача' }];

  const saved = adapter.save(tasks);
  assert.equal(saved.ok, true);

  const loaded = adapter.load();
  assert.equal(loaded.status, 'ok');
  assert.deepEqual(loaded.tasks, tasks);
  assert.equal(loaded.versionMismatch, false);

  const raw = JSON.parse(memory.getItem(KEY));
  assert.equal(raw.version, Storage.SCHEMA_VERSION);
  assert.ok(raw.savedAt);
});

test('повреждённый JSON распознаётся как corrupt', () => {
  const memory = createMemoryStorage();
  memory.setItem(KEY, '{не json');
  const adapter = Storage.createStorage({ storage: memory });

  const result = adapter.load();
  assert.equal(result.status, 'corrupt');
  assert.deepEqual(result.tasks, []);
  assert.match(result.error, /повреждены/);
});

test('неизвестная структура данных распознаётся как corrupt', () => {
  const memory = createMemoryStorage();
  memory.setItem(KEY, JSON.stringify({ foo: 'bar' }));
  const adapter = Storage.createStorage({ storage: memory });

  const result = adapter.load();
  assert.equal(result.status, 'corrupt');
});

test('поддерживается старый формат — просто массив задач', () => {
  const memory = createMemoryStorage();
  memory.setItem(KEY, JSON.stringify([{ id: 't-1', title: 'Старая задача' }]));
  const adapter = Storage.createStorage({ storage: memory });

  const result = adapter.load();
  assert.equal(result.status, 'ok');
  assert.equal(result.tasks[0].title, 'Старая задача');
});

test('несовпадение версии схемы отмечается флагом', () => {
  const memory = createMemoryStorage();
  memory.setItem(KEY, JSON.stringify({ version: 0, tasks: [{ id: 't-1', title: 'Задача' }] }));
  const adapter = Storage.createStorage({ storage: memory });

  const result = adapter.load();
  assert.equal(result.status, 'ok');
  assert.equal(result.versionMismatch, true);
});

test('ошибка квоты обрабатывается без исключения', () => {
  const memory = createMemoryStorage({ failWrites: true });
  const adapter = Storage.createStorage({ storage: memory });

  assert.equal(adapter.isAvailable(), false);
  assert.equal(adapter.save([{ id: 't-1', title: 'Задача' }]).ok, false);
  assert.equal(adapter.save([]).error, 'unavailable');
});

test('недоступное хранилище переводит приложение в режим памяти', () => {
  const adapter = Storage.createStorage({ storage: null });
  assert.equal(adapter.isAvailable(), false);

  const loaded = adapter.load();
  assert.equal(loaded.status, 'unavailable');
  assert.match(loaded.error, /недоступно/);

  const saved = adapter.save([]);
  assert.equal(saved.ok, false);
  assert.equal(saved.error, 'unavailable');
});

test('ошибка записи после успешной инициализации возвращает quota', () => {
  const memory = createMemoryStorage();
  const adapter = Storage.createStorage({ storage: memory });
  assert.equal(adapter.isAvailable(), true);

  memory.setFailWrites(true);
  const saved = adapter.save([{ id: 't-1', title: 'Задача' }]);
  assert.equal(saved.ok, false);
  assert.equal(saved.error, 'quota');
  assert.match(saved.message, /Превышен объём/);
});

test('clear удаляет сохранённые данные', () => {
  const memory = createMemoryStorage();
  const adapter = Storage.createStorage({ storage: memory });
  adapter.save([{ id: 't-1', title: 'Задача' }]);
  assert.equal(adapter.clear().ok, true);
  assert.equal(memory.getItem(KEY), null);
});

test('probeStorage не оставляет служебных ключей', () => {
  const memory = createMemoryStorage();
  assert.equal(Storage.probeStorage(memory), true);
  assert.equal(memory.length, 0);
  assert.equal(Storage.probeStorage(null), false);
});
