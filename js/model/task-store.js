/**
 * Хранилище задач в памяти.
 *
 * Хранит массив задач и выполняет основные операции: добавить, изменить,
 * удалить, получить статистику. Откуда пришли задачи — из localStorage,
 * импорта или демо-набора — этому модулю не важно.
 */
(function (global) {
  'use strict';

  var Task = (typeof module !== 'undefined' && module.exports)
    ? require('./task.js')
    : global.TaskApp.Task;
  var DateUtils = (typeof module !== 'undefined' && module.exports)
    ? require('../utils/date.js')
    : global.TaskApp.DateUtils;

  function createTaskStore(initialTasks) {
    var tasks = Array.isArray(initialTasks) ? initialTasks.slice() : [];

    function indexOf(id) {
      for (var i = 0; i < tasks.length; i += 1) {
        if (tasks[i].id === id) return i;
      }
      return -1;
    }

    var store = {
      // Возвращает копию, чтобы список нельзя было изменить снаружи.
      getAll: function () {
        return tasks.slice();
      },

      getById: function (id) {
        var index = indexOf(id);
        return index === -1 ? null : tasks[index];
      },

      count: function () {
        return tasks.length;
      },

      add: function (input, options) {
        var result = Task.create(input, options);
        if (result.ok) {
          tasks.push(result.task);
        }
        return result;
      },

      update: function (id, patch, options) {
        var index = indexOf(id);

        if (index === -1) {
          return { ok: false, errors: { form: 'Задача не найдена. Возможно, она была удалена.' } };
        }

        var result = Task.update(tasks[index], patch, options);
        if (result.ok) {
          tasks[index] = result.task;
        }
        return result;
      },

      remove: function (id) {
        var index = indexOf(id);

        if (index === -1) {
          return { ok: false, task: null };
        }

        var removed = tasks.splice(index, 1)[0];
        return { ok: true, task: removed };
      },

      setStatus: function (id, status, options) {
        return store.update(id, { status: status }, options);
      },

      // Переключает «Завершена» и «Запланирована».
      toggleCompleted: function (id, options) {
        var current = store.getById(id);

        if (!current) {
          return { ok: false, errors: { form: 'Задача не найдена.' } };
        }

        var nextStatus = current.status === 'done' ? 'planned' : 'done';
        return store.update(id, { status: nextStatus }, options);
      },

      replaceAll: function (list) {
        tasks = Array.isArray(list) ? list.slice() : [];
      },

      clear: function () {
        tasks = [];
      },

      // Считает задачи для карточек со сводкой.
      stats: function (today) {
        var reference = today || DateUtils.todayISO();
        var result = {
          total: tasks.length,
          planned: 0,
          inProgress: 0,
          done: 0,
          overdue: 0
        };

        tasks.forEach(function (task) {
          if (task.status === 'planned') result.planned += 1;
          if (task.status === 'in-progress') result.inProgress += 1;
          if (task.status === 'done') result.done += 1;
          if (DateUtils.isOverdue(task.dueDate, task.status, reference)) result.overdue += 1;
        });

        result.active = result.total - result.done;
        return result;
      }
    };

    return store;
  }

  var TaskStore = { createTaskStore: createTaskStore };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskStore;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.TaskStore = TaskStore;
  }
})(typeof window !== 'undefined' ? window : globalThis);
