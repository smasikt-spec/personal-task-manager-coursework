'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const DateUtils = require('../js/utils/date.js');

test('toISODate форматирует локальную дату', () => {
  assert.equal(DateUtils.toISODate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(DateUtils.toISODate(new Date(2026, 11, 31)), '2026-12-31');
});

test('parseDateOnly принимает только реальные даты', () => {
  assert.deepEqual(DateUtils.parseDateOnly('2026-12-13'), { year: 2026, month: 12, day: 13 });
  assert.equal(DateUtils.parseDateOnly('2024-02-29') !== null, true);
  assert.equal(DateUtils.parseDateOnly('2026-02-29'), null);
  assert.equal(DateUtils.parseDateOnly('2026-13-01'), null);
  assert.equal(DateUtils.parseDateOnly('2026-04-31'), null);
  assert.equal(DateUtils.parseDateOnly('13.12.2026'), null);
  assert.equal(DateUtils.parseDateOnly(''), null);
  assert.equal(DateUtils.parseDateOnly(null), null);
});

test('compareDateOnly ставит задачи без срока в конец', () => {
  assert.equal(DateUtils.compareDateOnly('2026-01-01', '2026-01-02'), -1);
  assert.equal(DateUtils.compareDateOnly('2026-01-02', '2026-01-01'), 1);
  assert.equal(DateUtils.compareDateOnly('2026-01-02', '2026-01-02'), 0);
  assert.equal(DateUtils.compareDateOnly('', '2026-01-02'), 1);
  assert.equal(DateUtils.compareDateOnly('2026-01-02', ''), -1);
  assert.equal(DateUtils.compareDateOnly('', ''), 0);
});

test('daysBetween считает разницу в днях', () => {
  assert.equal(DateUtils.daysBetween('2026-01-01', '2026-01-04'), 3);
  assert.equal(DateUtils.daysBetween('2026-01-04', '2026-01-01'), -3);
  assert.equal(DateUtils.daysBetween('2026-02-28', '2026-03-01'), 1);
  assert.equal(DateUtils.daysBetween('', '2026-03-01'), null);
});

test('isOverdue не помечает завершённые и задачи без срока', () => {
  assert.equal(DateUtils.isOverdue('2026-01-01', 'planned', '2026-01-02'), true);
  assert.equal(DateUtils.isOverdue('2026-01-02', 'planned', '2026-01-02'), false);
  assert.equal(DateUtils.isOverdue('2026-01-01', 'done', '2026-01-02'), false);
  assert.equal(DateUtils.isOverdue('', 'planned', '2026-01-02'), false);
});

test('describeDue формирует понятные подписи', () => {
  assert.equal(DateUtils.describeDue('2026-01-02', 'planned', '2026-01-02').text, 'Сегодня');
  assert.equal(DateUtils.describeDue('2026-01-03', 'planned', '2026-01-02').text, 'Завтра');
  assert.equal(DateUtils.describeDue('2026-01-04', 'planned', '2026-01-02').text, 'Через 2 дня');
  assert.equal(DateUtils.describeDue('2026-01-10', 'planned', '2026-01-02').text, '10 янв. 2026');
  assert.equal(DateUtils.describeDue('', 'planned', '2026-01-02').text, 'Без срока');

  const overdue = DateUtils.describeDue('2025-12-30', 'planned', '2026-01-02');
  assert.equal(overdue.overdue, true);
  assert.equal(overdue.text, 'Просрочено на 3 дня');

  const soon = DateUtils.describeDue('2026-01-03', 'planned', '2026-01-02');
  assert.equal(soon.soon, true);
});

test('pluralDays склоняет слово «день»', () => {
  assert.equal(DateUtils.pluralDays(1), 'день');
  assert.equal(DateUtils.pluralDays(3), 'дня');
  assert.equal(DateUtils.pluralDays(5), 'дней');
  assert.equal(DateUtils.pluralDays(11), 'дней');
  assert.equal(DateUtils.pluralDays(21), 'день');
  assert.equal(DateUtils.pluralDays(22), 'дня');
});

test('formatLongDate и formatShortDate корректны для русской локали', () => {
  assert.equal(DateUtils.formatLongDate('2026-12-13'), '13 декабря 2026');
  assert.equal(DateUtils.formatShortDate('2026-12-13'), '13 дек. 2026');
  assert.equal(DateUtils.formatLongDate(''), '—');
});
