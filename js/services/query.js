/**
 * Поиск, фильтрация и сортировка задач.
 *
 * Функции получают массив и возвращают новый — исходный список не меняется.
 */
(function (global) {
  'use strict';

  var Task = (typeof module !== 'undefined' && module.exports)
    ? require('../model/task.js')
    : global.TaskApp.Task;
  var DateUtils = (typeof module !== 'undefined' && module.exports)
    ? require('../utils/date.js')
    : global.TaskApp.DateUtils;

  // Варианты сортировки для выпадающего списка.
  var SORT_OPTIONS = {
    'due-asc': 'Сначала ближайший срок',
    'priority-desc': 'Сначала высокий приоритет',
    'title-asc': 'По названию (А–Я)',
    'created-desc': 'Сначала новые'
  };

  // Приводит строку к нижнему регистру и заменяет «ё» на «е».
  function normalizeForSearch(value) {
    if (value === null || value === undefined) value = '';
    return String(value).toLowerCase().replace(/ё/g, 'е').trim();
  }

  function matchesSearch(task, searchTerm) {
    var term = normalizeForSearch(searchTerm);
    if (!term) return true;

    var text = normalizeForSearch(task.title) + ' ' + normalizeForSearch(task.description);
    return text.indexOf(term) !== -1;
  }

  function matchesFilters(task, criteria) {
    if (criteria.status && criteria.status !== 'all' && task.status !== criteria.status) {
      return false;
    }
    if (criteria.priority && criteria.priority !== 'all' && task.priority !== criteria.priority) {
      return false;
    }
    return true;
  }

  function filterTasks(tasks, criteria) {
    var options = criteria || {};

    return tasks.filter(function (task) {
      return matchesFilters(task, options) && matchesSearch(task, options.search);
    });
  }

  function priorityWeight(task) {
    var priority = Task.PRIORITIES[task.priority];
    return priority ? priority.weight : 0;
  }

  // Завершённые задачи при равных условиях должны быть ниже активных.
  function doneRank(task) {
    return task.status === 'done' ? 1 : 0;
  }

  function compareTitles(a, b) {
    return a.title.localeCompare(b.title, 'ru');
  }

  // Сначала ближайший срок, задачи без срока — в конце.
  function compareByDueDate(a, b) {
    var byDate = DateUtils.compareDateOnly(a.dueDate, b.dueDate);
    if (byDate !== 0) return byDate;

    var byDone = doneRank(a) - doneRank(b);
    if (byDone !== 0) return byDone;

    var byPriority = priorityWeight(b) - priorityWeight(a);
    if (byPriority !== 0) return byPriority;

    return compareTitles(a, b);
  }

  // Сначала высокий приоритет, затем ближайший срок.
  function compareByPriority(a, b) {
    var byPriority = priorityWeight(b) - priorityWeight(a);
    if (byPriority !== 0) return byPriority;

    var byDone = doneRank(a) - doneRank(b);
    if (byDone !== 0) return byDone;

    var byDate = DateUtils.compareDateOnly(a.dueDate, b.dueDate);
    if (byDate !== 0) return byDate;

    return compareTitles(a, b);
  }

  // Сначала новые задачи.
  function compareByCreatedAt(a, b) {
    var left = new Date(a.createdAt).getTime() || 0;
    var right = new Date(b.createdAt).getTime() || 0;

    if (left !== right) return right - left;
    return compareTitles(a, b);
  }

  function sortTasks(tasks, sortKey) {
    var sorted = tasks.slice();

    switch (sortKey) {
      case 'priority-desc':
        sorted.sort(compareByPriority);
        break;
      case 'title-asc':
        sorted.sort(compareTitles);
        break;
      case 'created-desc':
        sorted.sort(compareByCreatedAt);
        break;
      case 'due-asc':
      default:
        sorted.sort(compareByDueDate);
        break;
    }

    return sorted;
  }

  function isSortKey(value) {
    return SORT_OPTIONS[value] !== undefined;
  }

  // Подставляет значения по умолчанию для всех критериев.
  function normalizeCriteria(criteria) {
    var options = criteria || {};

    return {
      search: typeof options.search === 'string' ? options.search : '',
      status: options.status && Task.STATUSES[options.status] ? options.status : 'all',
      priority: options.priority && Task.PRIORITIES[options.priority] ? options.priority : 'all',
      sort: isSortKey(options.sort) ? options.sort : 'due-asc'
    };
  }

  // Главная функция: фильтрует и сортирует список.
  function selectTasks(tasks, criteria) {
    var normalized = normalizeCriteria(criteria);
    return sortTasks(filterTasks(tasks, normalized), normalized.sort);
  }

  var Query = {
    SORT_OPTIONS: SORT_OPTIONS,
    normalizeForSearch: normalizeForSearch,
    matchesSearch: matchesSearch,
    filterTasks: filterTasks,
    sortTasks: sortTasks,
    isSortKey: isSortKey,
    normalizeCriteria: normalizeCriteria,
    selectTasks: selectTasks
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Query;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.Query = Query;
  }
})(typeof window !== 'undefined' ? window : globalThis);
