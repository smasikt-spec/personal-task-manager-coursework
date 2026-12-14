/**
 * Работа с localStorage.
 *
 * Модуль сохраняет задачи в JSON, проверяет версию данных и не даёт приложению
 * упасть, если хранилище недоступно или данные повреждены.
 */
(function (global) {
  'use strict';

  var DEFAULT_KEY = 'task-planner.tasks.v1';
  var SCHEMA_VERSION = 1;

  function getDefaultStorage() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (error) {
      return null;
    }
  }

  // Пробует записать и удалить служебное значение.
  function probeStorage(storage) {
    if (!storage) return false;

    try {
      storage.setItem('__task_planner_probe__', '1');
      storage.removeItem('__task_planner_probe__');
      return true;
    } catch (error) {
      return false;
    }
  }

  // Создаёт объект хранилища. options нужен для тестов.
  function createStorage(options) {
    var config = options || {};
    var key = config.key || DEFAULT_KEY;
    var version = config.version || SCHEMA_VERSION;
    var storage = config.storage !== undefined ? config.storage : getDefaultStorage();
    var available = probeStorage(storage);

    function unavailableResult() {
      return {
        status: 'unavailable',
        tasks: [],
        error: 'Локальное хранилище недоступно. Изменения сохраняются только до закрытия страницы.'
      };
    }

    return {
      key: key,
      version: version,

      isAvailable: function () {
        return available;
      },

      // Загружает задачи. Возвращает статус: ok, empty, corrupt или unavailable.
      load: function () {
        if (!available) return unavailableResult();

        var raw;
        try {
          raw = storage.getItem(key);
        } catch (error) {
          available = false;
          return unavailableResult();
        }

        if (raw === null || raw === undefined || raw === '') {
          return { status: 'empty', tasks: [] };
        }

        var parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (error) {
          return {
            status: 'corrupt',
            tasks: [],
            error: 'Данные в локальном хранилище повреждены и не могут быть прочитаны.'
          };
        }

        // Новый формат: { version, tasks }. Старый формат: просто массив.
        var list;
        var versionMismatch = false;

        if (Array.isArray(parsed)) {
          list = parsed;
        } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)) {
          list = parsed.tasks;
          versionMismatch = parsed.version !== version;
        } else {
          return {
            status: 'corrupt',
            tasks: [],
            error: 'Структура данных в локальном хранилище не распознана.'
          };
        }

        return {
          status: 'ok',
          tasks: list,
          versionMismatch: versionMismatch
        };
      },

      // Сохраняет массив задач.
      save: function (tasks) {
        if (!available) {
          return {
            ok: false,
            error: 'unavailable',
            message: 'Локальное хранилище недоступно. Изменения не сохранятся после закрытия страницы.'
          };
        }

        var payload = {
          version: version,
          savedAt: new Date().toISOString(),
          tasks: tasks
        };

        try {
          storage.setItem(key, JSON.stringify(payload));
          return { ok: true };
        } catch (error) {
          var isQuota = error && (error.name === 'QuotaExceededError' || error.code === 22);

          return {
            ok: false,
            error: isQuota ? 'quota' : 'write',
            message: isQuota
              ? 'Превышен объём локального хранилища. Удалите часть задач или выгрузите резервную копию.'
              : 'Не удалось сохранить данные в браузере. Проверьте настройки приватности.'
          };
        }
      },

      clear: function () {
        if (!available) return { ok: false };

        try {
          storage.removeItem(key);
          return { ok: true };
        } catch (error) {
          return { ok: false };
        }
      }
    };
  }

  var Storage = {
    DEFAULT_KEY: DEFAULT_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    getDefaultStorage: getDefaultStorage,
    probeStorage: probeStorage,
    createStorage: createStorage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Storage;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.Storage = Storage;
  }
})(typeof window !== 'undefined' ? window : globalThis);
