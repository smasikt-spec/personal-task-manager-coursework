/**
 * Работа с датами.
 *
 * Даты хранятся строками YYYY-MM-DD. Такую строку можно сравнивать как обычный текст,
 * поэтому отдельная библиотека для дат не нужна.
 */
(function (global) {
  'use strict';

  var MONTHS_GENITIVE = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];

  var MONTHS_SHORT = [
    'янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.',
    'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'
  ];

  var DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

  // Добавляет ноль, чтобы получилось две цифры: 5 -> «05».
  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  // Текущая дата в формате YYYY-MM-DD.
  function toISODate(date) {
    var current = date || new Date();
    return current.getFullYear() + '-' + pad2(current.getMonth() + 1) + '-' + pad2(current.getDate());
  }

  function todayISO() {
    return toISODate(new Date());
  }

  // Разбирает дату и проверяет, что она существует. 31 февраля вернёт null.
  function parseDateOnly(value) {
    if (typeof value !== 'string') return null;

    var match = DATE_ONLY_PATTERN.exec(value);
    if (!match) return null;

    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);

    if (year < 1900 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }

    var probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day
    ) {
      return null;
    }

    return { year: year, month: month, day: day };
  }

  function isValidDateOnly(value) {
    return parseDateOnly(value) !== null;
  }

  // Сравнивает даты. Пустая дата всегда идёт в конец списка.
  function compareDateOnly(a, b) {
    var left = isValidDateOnly(a) ? a : '';
    var right = isValidDateOnly(b) ? b : '';

    if (left === right) return 0;
    if (!left) return 1;
    if (!right) return -1;
    return left < right ? -1 : 1;
  }

  // Сколько дней между датами (to - from).
  function daysBetween(fromISO, toISOValue) {
    if (!isValidDateOnly(fromISO) || !isValidDateOnly(toISOValue)) return null;

    var from = Date.UTC(
      Number(fromISO.slice(0, 4)),
      Number(fromISO.slice(5, 7)) - 1,
      Number(fromISO.slice(8, 10))
    );
    var to = Date.UTC(
      Number(toISOValue.slice(0, 4)),
      Number(toISOValue.slice(5, 7)) - 1,
      Number(toISOValue.slice(8, 10))
    );

    return Math.round((to - from) / 86400000);
  }

  // Просрочена ли задача. Завершённые задачи просроченными не считаются.
  function isOverdue(dueDate, status, today) {
    var reference = today || todayISO();
    if (!isValidDateOnly(dueDate) || status === 'done') return false;
    return dueDate < reference;
  }

  // Подпись срока: «Сегодня», «Завтра», «Просрочено на 2 дня» и т. п.
  function describeDue(dueDate, status, today) {
    var reference = today || todayISO();
    var result = { text: 'Без срока', overdue: false, soon: false };

    if (!isValidDateOnly(dueDate)) return result;

    var diff = daysBetween(reference, dueDate);
    result.overdue = isOverdue(dueDate, status, reference);
    result.soon = !result.overdue && status !== 'done' && diff !== null && diff >= 0 && diff <= 2;

    if (result.overdue) {
      var late = Math.abs(diff);
      result.text = 'Просрочено на ' + late + ' ' + pluralDays(late);
      return result;
    }

    if (diff === 0) {
      result.text = 'Сегодня';
    } else if (diff === 1) {
      result.text = 'Завтра';
    } else if (diff === 2) {
      result.text = 'Через 2 дня';
    } else {
      result.text = formatShortDate(dueDate);
    }

    return result;
  }

  // Склонение слова «день»: 1 день, 2 дня, 5 дней.
  function pluralDays(number) {
    var mod10 = number % 10;
    var mod100 = number % 100;

    if (mod10 === 1 && mod100 !== 11) return 'день';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня';
    return 'дней';
  }

  // «20 декабря 2026»
  function formatLongDate(value) {
    var parts = parseDateOnly(value);
    if (!parts) return '—';
    return parts.day + ' ' + MONTHS_GENITIVE[parts.month - 1] + ' ' + parts.year;
  }

  // «20 дек. 2026»
  function formatShortDate(value) {
    var parts = parseDateOnly(value);
    if (!parts) return '—';
    return parts.day + ' ' + MONTHS_SHORT[parts.month - 1] + ' ' + parts.year;
  }

  // «20.12.2026 14:30»
  function formatDateTime(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return pad2(date.getDate()) + '.' + pad2(date.getMonth() + 1) + '.' + date.getFullYear() +
      ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  var DateUtils = {
    MONTHS_GENITIVE: MONTHS_GENITIVE,
    MONTHS_SHORT: MONTHS_SHORT,
    pad2: pad2,
    toISODate: toISODate,
    todayISO: todayISO,
    parseDateOnly: parseDateOnly,
    isValidDateOnly: isValidDateOnly,
    compareDateOnly: compareDateOnly,
    daysBetween: daysBetween,
    isOverdue: isOverdue,
    describeDue: describeDue,
    pluralDays: pluralDays,
    formatLongDate: formatLongDate,
    formatShortDate: formatShortDate,
    formatDateTime: formatDateTime
  };

  // В браузере модуль доступен через TaskApp.DateUtils, в тестах — через require.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DateUtils;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.DateUtils = DateUtils;
  }
})(typeof window !== 'undefined' ? window : globalThis);
