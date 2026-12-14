/**
 * Модель задачи.
 *
 * Здесь собраны создание, проверка и обновление задачи. Модуль не работает
 * с DOM и localStorage, поэтому его легко проверить в тестах.
 */
(function (global) {
  'use strict';

  var DateUtils = (typeof module !== 'undefined' && module.exports)
    ? require('../utils/date.js')
    : global.TaskApp.DateUtils;

  var TITLE_MAX_LENGTH = 120;
  var DESCRIPTION_MAX_LENGTH = 1000;

  // Приоритеты и статусы. Вес нужен для сортировки.
  var PRIORITIES = {
    low: { value: 'low', label: 'Низкий', weight: 1 },
    medium: { value: 'medium', label: 'Средний', weight: 2 },
    high: { value: 'high', label: 'Высокий', weight: 3 }
  };

  var STATUSES = {
    planned: { value: 'planned', label: 'Запланирована', weight: 1 },
    'in-progress': { value: 'in-progress', label: 'В работе', weight: 2 },
    done: { value: 'done', label: 'Завершена', weight: 3 }
  };

  var DEFAULT_PRIORITY = 'medium';
  var DEFAULT_STATUS = 'planned';
  var idCounter = 0;

  function isPriority(value) {
    return PRIORITIES[value] !== undefined;
  }

  function isStatus(value) {
    return STATUSES[value] !== undefined;
  }

  function priorityLabel(value) {
    return isPriority(value) ? PRIORITIES[value].label : PRIORITIES[DEFAULT_PRIORITY].label;
  }

  function statusLabel(value) {
    return isStatus(value) ? STATUSES[value].label : STATUSES[DEFAULT_STATUS].label;
  }

  // Идентификатор из времени и случайного числа. Библиотека не нужна.
  function generateId() {
    idCounter = (idCounter + 1) % 100000;
    var random = Math.floor(Math.random() * 1000000);
    return 't-' + Date.now() + '-' + idCounter + '-' + random;
  }

  function toTrimmedString(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  }

  function truncate(value, maxLength) {
    return value.length > maxLength ? value.slice(0, maxLength) : value;
  }

  function isValidTimestamp(value) {
    if (typeof value !== 'string' || !value) return false;
    return !Number.isNaN(new Date(value).getTime());
  }

  // Проверяет поля задачи. Возвращает объект с ошибками; пустой объект — всё верно.
  function validate(input) {
    var data = input || {};
    var errors = {};
    var title = toTrimmedString(data.title);
    var description = toTrimmedString(data.description);
    var dueDate = toTrimmedString(data.dueDate);

    if (!title) {
      errors.title = 'Введите название задачи.';
    } else if (title.length > TITLE_MAX_LENGTH) {
      errors.title = 'Название не должно превышать ' + TITLE_MAX_LENGTH + ' символов.';
    }

    if (description.length > DESCRIPTION_MAX_LENGTH) {
      errors.description = 'Описание не должно превышать ' + DESCRIPTION_MAX_LENGTH + ' символов.';
    }

    if (dueDate && !DateUtils.isValidDateOnly(dueDate)) {
      errors.dueDate = 'Укажите корректную дату в формате ГГГГ-ММ-ДД.';
    }

    if (data.priority !== undefined && data.priority !== '' && !isPriority(data.priority)) {
      errors.priority = 'Выберите приоритет из списка.';
    }

    if (data.status !== undefined && data.status !== '' && !isStatus(data.status)) {
      errors.status = 'Выберите статус из списка.';
    }

    return errors;
  }

  function hasErrors(errors) {
    return Object.keys(errors).length > 0;
  }

  function nowISO(options) {
    var now = options && options.now ? options.now : new Date();
    return now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  }

  // Создаёт новую задачу. options нужен тестам, чтобы задать id и дату.
  function create(input, options) {
    var data = input || {};
    var errors = validate(data);

    if (hasErrors(errors)) {
      return { ok: false, errors: errors };
    }

    var timestamp = nowISO(options);
    var task = {
      id: options && options.id ? String(options.id) : generateId(),
      title: truncate(toTrimmedString(data.title), TITLE_MAX_LENGTH),
      description: truncate(toTrimmedString(data.description), DESCRIPTION_MAX_LENGTH),
      dueDate: toTrimmedString(data.dueDate),
      priority: isPriority(data.priority) ? data.priority : DEFAULT_PRIORITY,
      status: isStatus(data.status) ? data.status : DEFAULT_STATUS,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    return { ok: true, task: task };
  }

  // Оставляет только поля задачи, без служебных данных.
  function pickFields(task) {
    return {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      priority: task.priority,
      status: task.status
    };
  }

  // Обновляет существующую задачу.
  function update(existing, patch, options) {
    if (!existing || typeof existing !== 'object') {
      return { ok: false, errors: { form: 'Задача не найдена.' } };
    }

    var merged = pickFields(existing);
    var changes = patch || {};

    ['title', 'description', 'dueDate', 'priority', 'status'].forEach(function (key) {
      if (changes[key] !== undefined) {
        merged[key] = changes[key];
      }
    });

    var errors = validate(merged);
    if (hasErrors(errors)) {
      return { ok: false, errors: errors };
    }

    return {
      ok: true,
      task: {
        id: existing.id,
        title: truncate(toTrimmedString(merged.title), TITLE_MAX_LENGTH),
        description: truncate(toTrimmedString(merged.description), DESCRIPTION_MAX_LENGTH),
        dueDate: toTrimmedString(merged.dueDate),
        priority: isPriority(merged.priority) ? merged.priority : DEFAULT_PRIORITY,
        status: isStatus(merged.status) ? merged.status : DEFAULT_STATUS,
        createdAt: existing.createdAt,
        updatedAt: nowISO(options)
      }
    };
  }

  // Приводит запись из localStorage или файла к правильному виду.
  // Если названия нет, возвращает null — такую запись нельзя показать.
  function sanitizeStored(raw, options) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

    var title = truncate(toTrimmedString(raw.title), TITLE_MAX_LENGTH);
    if (!title) return null;

    var timestamp = nowISO(options);
    var createdAt = isValidTimestamp(raw.createdAt) ? raw.createdAt : timestamp;
    var updatedAt = isValidTimestamp(raw.updatedAt) ? raw.updatedAt : createdAt;
    var dueDate = toTrimmedString(raw.dueDate);

    return {
      id: options && options.id ? String(options.id) : (toTrimmedString(raw.id) || generateId()),
      title: title,
      description: truncate(toTrimmedString(raw.description), DESCRIPTION_MAX_LENGTH),
      dueDate: DateUtils.isValidDateOnly(dueDate) ? dueDate : '',
      priority: isPriority(raw.priority) ? raw.priority : DEFAULT_PRIORITY,
      status: isStatus(raw.status) ? raw.status : DEFAULT_STATUS,
      createdAt: createdAt,
      updatedAt: updatedAt
    };
  }

  // Проверяет массив записей, убирает мусор и повторяющиеся id.
  function sanitizeList(list, options) {
    if (!Array.isArray(list)) {
      return { tasks: [], dropped: 0 };
    }

    var usedIds = [];
    var tasks = [];
    var dropped = 0;

    list.forEach(function (raw) {
      var candidate = sanitizeStored(raw, options);

      if (!candidate) {
        dropped += 1;
        return;
      }

      if (usedIds.indexOf(candidate.id) !== -1) {
        candidate.id = generateId();
      }

      usedIds.push(candidate.id);
      tasks.push(candidate);
    });

    return { tasks: tasks, dropped: dropped };
  }

  var Task = {
    TITLE_MAX_LENGTH: TITLE_MAX_LENGTH,
    DESCRIPTION_MAX_LENGTH: DESCRIPTION_MAX_LENGTH,
    PRIORITIES: PRIORITIES,
    STATUSES: STATUSES,
    DEFAULT_PRIORITY: DEFAULT_PRIORITY,
    DEFAULT_STATUS: DEFAULT_STATUS,
    isPriority: isPriority,
    isStatus: isStatus,
    priorityLabel: priorityLabel,
    statusLabel: statusLabel,
    generateId: generateId,
    validate: validate,
    create: create,
    update: update,
    sanitizeStored: sanitizeStored,
    sanitizeList: sanitizeList
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Task;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.Task = Task;
  }
})(typeof window !== 'undefined' ? window : globalThis);
