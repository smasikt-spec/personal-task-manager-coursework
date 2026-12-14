'use strict';

/**
 * Простая реализация Storage для тестов: хранит значения в Map
 * и позволяет имитировать ошибки записи и чтения.
 */
function createMemoryStorage(options) {
  const config = options || {};
  const data = new Map();
  let failWrites = Boolean(config.failWrites);
  let failReads = Boolean(config.failReads);

  return {
    get length() {
      return data.size;
    },
    key(index) {
      return Array.from(data.keys())[index] || null;
    },
    getItem(key) {
      if (failReads) throw new Error('read failure');
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (failWrites) {
        const error = new Error('quota');
        error.name = 'QuotaExceededError';
        throw error;
      }
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
    setFailWrites(value) {
      failWrites = Boolean(value);
    },
    setFailReads(value) {
      failReads = Boolean(value);
    },
    dump() {
      return Object.fromEntries(data.entries());
    }
  };
}

module.exports = { createMemoryStorage };
