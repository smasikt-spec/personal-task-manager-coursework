/**
 * Представление: отрисовка интерфейса и работа с окнами.
 *
 * Модуль не содержит бизнес-логики и не обращается к localStorage.
 */
(function (global) {
  'use strict';

  var Task = (typeof module !== 'undefined' && module.exports)
    ? require('../model/task.js')
    : global.TaskApp.Task;
  var DateUtils = (typeof module !== 'undefined' && module.exports)
    ? require('../utils/date.js')
    : global.TaskApp.DateUtils;

  /** Склонение существительного после числительного. */
  function pluralize(count, one, few, many) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  /**
   * Создаёт представление, связанное с разметкой страницы.
   */
  function createTaskView(documentRef) {
    var doc = documentRef || document;
    var byId = function (id) { return doc.getElementById(id); };

    var refs = {
      taskList: byId('task-list'),
      emptyState: byId('empty-state'),
      emptyTitle: byId('empty-title'),
      emptyText: byId('empty-text'),
      emptyAddBtn: byId('empty-add-btn'),
      loadDemoBtn: byId('load-demo-btn'),
      emptyResetBtn: byId('empty-reset-btn'),
      resultsSummary: byId('results-summary'),
      liveRegion: byId('live-region'),
      searchInput: byId('search-input'),
      clearSearch: byId('clear-search'),
      filterStatus: byId('filter-status'),
      filterPriority: byId('filter-priority'),
      sortSelect: byId('sort-select'),
      resetFilters: byId('reset-filters'),
      addTaskBtn: byId('add-task-btn'),
      exportBtn: byId('export-btn'),
      importBtn: byId('import-btn'),
      importFile: byId('import-file'),
      storageWarning: byId('storage-warning'),
      storageWarningText: byId('storage-warning-text'),
      overdueCard: byId('stat-overdue-card'),
      cardTemplate: byId('task-card-template'),
      dialog: byId('task-dialog'),
      dialogTitle: byId('task-dialog-title'),
      dialogSubtitle: byId('task-dialog-subtitle'),
      form: byId('task-form'),
      formError: byId('task-form-error'),
      taskId: byId('task-id'),
      title: byId('task-title'),
      description: byId('task-description'),
      descriptionCounter: byId('description-counter'),
      dueDate: byId('task-due-date'),
      priority: byId('task-priority'),
      status: byId('task-status'),
      submitBtn: byId('task-submit'),
      confirmDialog: byId('confirm-dialog'),
      confirmTitle: byId('confirm-title'),
      confirmMessage: byId('confirm-message'),
      confirmOk: byId('confirm-ok'),
      toastRegion: byId('toast-region'),
      statNodes: doc.querySelectorAll('[data-stat]')
    };

    var statElements = {};
    refs.statNodes.forEach(function (node) {
      statElements[node.getAttribute('data-stat')] = node;
    });

    var statLabels = {
      total: 'Всего задач',
      planned: 'Запланировано',
      inProgress: 'В работе',
      overdue: 'Просрочено',
      done: 'Завершено'
    };

    var lastFocusedElement = null;
    var confirmCallback = null;
    var toastTimers = [];

    /** Показывает/скрывает элемент без изменения CSS-свойств. */
    function setHidden(element, hidden) {
      if (!element) return;
      if (hidden) {
        element.setAttribute('hidden', '');
      } else {
        element.removeAttribute('hidden');
      }
    }

    /** Рисует карточку задачи по шаблону. */
    function buildCard(task, today) {
      var node = refs.cardTemplate.content.firstElementChild.cloneNode(true);
      node.dataset.id = task.id;
      node.dataset.priority = task.priority;
      node.dataset.status = task.status;

      node.querySelector('[data-field="title"]').textContent = task.title;

      var descriptionNode = node.querySelector('[data-field="description"]');
      descriptionNode.textContent = task.description;

      var priorityBadge = node.querySelector('[data-field="priority"]');
      priorityBadge.textContent = Task.priorityLabel(task.priority);
      priorityBadge.dataset.priority = task.priority;

      var statusBadge = node.querySelector('[data-field="status"]');
      statusBadge.textContent = Task.statusLabel(task.status);
      statusBadge.dataset.status = task.status;

      var dueNode = node.querySelector('[data-field="due"]');
      var dueText = node.querySelector('[data-field="due-text"]');
      var overdueBadge = node.querySelector('[data-field="overdue"]');
      var overdue = DateUtils.isOverdue(task.dueDate, task.status, today);

      if (!task.dueDate) {
        setHidden(dueNode, true);
      } else if (overdue) {
        dueText.textContent = 'Срок: ' + DateUtils.formatShortDate(task.dueDate);
        dueNode.classList.add('is-overdue');
        setHidden(overdueBadge, false);
      } else {
        var dueInfo = DateUtils.describeDue(task.dueDate, task.status, today);
        dueText.textContent = dueInfo.text;
        dueNode.classList.toggle('is-soon', dueInfo.soon);
      }

      var toggleButton = node.querySelector('[data-action="toggle"]');
      var isDone = task.status === 'done';
      toggleButton.textContent = isDone ? 'Вернуть в работу' : 'Завершить';
      toggleButton.setAttribute(
        'aria-label',
        (isDone ? 'Вернуть в работу задачу «' : 'Завершить задачу «') + task.title + '»'
      );

      var editButton = node.querySelector('[data-action="edit"]');
      editButton.setAttribute('aria-label', 'Изменить задачу «' + task.title + '»');

      var deleteButton = node.querySelector('[data-action="delete"]');
      deleteButton.setAttribute('aria-label', 'Удалить задачу «' + task.title + '»');

      return node;
    }

    var view = {
      elements: refs,

      /** Отрисовывает счётчики. */
      renderStats: function (stats) {
        Object.keys(statElements).forEach(function (key) {
          statElements[key].textContent = String(stats[key] || 0);
        });
        if (refs.overdueCard) {
          refs.overdueCard.classList.toggle('is-alert', stats.overdue > 0);
        }
      },

      /**
       * Полная отрисовка списка и связанных состояний.
       */
      render: function (state) {
        var today = state.today || DateUtils.todayISO();

        view.renderStats(state.stats);
        refs.taskList.textContent = '';

        state.tasks.forEach(function (task) {
          refs.taskList.appendChild(buildCard(task, today));
        });

        var hasTasks = state.total > 0;
        var hasVisible = state.tasks.length > 0;
        var showEmpty = !hasVisible;
        setHidden(refs.emptyState, !showEmpty);

        if (showEmpty) {
          var filtered = Boolean(state.filtered);
          refs.emptyTitle.textContent = filtered ? 'Ничего не найдено' : 'Пока нет ни одной задачи';
          refs.emptyText.textContent = filtered
            ? 'Попробуйте изменить поисковый запрос или сбросить фильтры — возможно, подходящие задачи есть в другом статусе.'
            : 'Добавьте первую задачу, чтобы начать планировать дела и не потерять важные сроки.';
          setHidden(refs.emptyAddBtn, filtered);
          setHidden(refs.emptyResetBtn, !filtered);
          setHidden(refs.loadDemoBtn, filtered || !state.demoAvailable);
          setHidden(refs.emptyState.querySelector('.empty-icon'), false);
        }

        var total = state.total;
        if (total === 0) {
          refs.resultsSummary.textContent = '';
        } else if (state.filtered) {
          refs.resultsSummary.textContent = 'Показано ' + state.tasks.length + ' из ' + total;
        } else {
          refs.resultsSummary.textContent = total + ' ' + pluralize(total, 'задача', 'задачи', 'задач');
        }
      },

      /** Синхронизирует поля управления с текущими критериями. */
      syncControls: function (criteria) {
        refs.searchInput.value = criteria.search;
        refs.filterStatus.value = criteria.status;
        refs.filterPriority.value = criteria.priority;
        refs.sortSelect.value = criteria.sort;
        setHidden(refs.clearSearch, !criteria.search);
      },

      /** Обновляет индикатор длины описания. */
      updateDescriptionCounter: function () {
        var length = refs.description.value.length;
        refs.descriptionCounter.textContent = length + ' / ' + Task.DESCRIPTION_MAX_LENGTH;
        refs.descriptionCounter.classList.toggle('is-limit', length >= Task.DESCRIPTION_MAX_LENGTH);
      },

      /** Очищает сообщения об ошибках формы. */
      clearFormErrors: function () {
        refs.form.querySelectorAll('.field-error').forEach(function (node) {
          node.textContent = '';
          setHidden(node, true);
        });
        refs.form.querySelectorAll('.field').forEach(function (node) {
          node.classList.remove('has-error');
        });
        refs.formError.textContent = '';
        setHidden(refs.formError, true);
      },

      /** Показывает ошибки валидации. */
      showFormErrors: function (errors) {
        view.clearFormErrors();
        var firstInvalid = null;

        Object.keys(errors).forEach(function (field) {
          if (field === 'form') {
            refs.formError.textContent = errors.form;
            setHidden(refs.formError, false);
            return;
          }
          var messageNode = refs.form.querySelector('[data-error-for="' + field + '"]');
          var input = refs.form.querySelector('[name="' + field + '"]');
          if (messageNode) {
            messageNode.textContent = errors[field];
            setHidden(messageNode, false);
          }
          if (input) {
            var wrapper = input.closest('.field');
            if (wrapper) wrapper.classList.add('has-error');
            if (!firstInvalid) firstInvalid = input;
          }
        });

        if (firstInvalid) firstInvalid.focus();
      },

      /** Заполняет форму для создания или редактирования. */
      fillForm: function (task) {
        refs.form.reset();
        refs.taskId.value = task ? task.id : '';
        refs.title.value = task ? task.title : '';
        refs.description.value = task ? task.description : '';
        refs.dueDate.value = task ? task.dueDate : '';
        refs.priority.value = task ? task.priority : Task.DEFAULT_PRIORITY;
        refs.status.value = task ? task.status : Task.DEFAULT_STATUS;
        view.updateDescriptionCounter();
        view.clearFormErrors();
      },

      /** Открывает диалог задачи. */
      openTaskDialog: function (task) {
        lastFocusedElement = doc.activeElement;
        refs.dialogTitle.textContent = task ? 'Редактирование задачи' : 'Новая задача';
        refs.dialogSubtitle.textContent = task
          ? 'Измените нужные поля и сохраните результат.'
          : 'Опишите дело и укажите срок, если он важен.';
        refs.submitBtn.textContent = task ? 'Сохранить изменения' : 'Добавить задачу';
        view.fillForm(task || null);
        if (typeof refs.dialog.showModal === 'function') {
          refs.dialog.showModal();
        } else {
          refs.dialog.setAttribute('open', '');
        }
        refs.title.focus();
      },

      /** Закрывает диалог задачи. */
      closeTaskDialog: function () {
        if (typeof refs.dialog.close === 'function' && refs.dialog.open) {
          refs.dialog.close();
        } else {
          refs.dialog.removeAttribute('open');
        }
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
          lastFocusedElement.focus();
        }
      },

      /** Читает значения формы. */
      getFormValues: function () {
        return {
          title: refs.title.value,
          description: refs.description.value,
          dueDate: refs.dueDate.value,
          priority: refs.priority.value,
          status: refs.status.value
        };
      },

      /** Идентификатор редактируемой задачи (пустая строка для новой). */
      getEditingId: function () {
        return refs.taskId.value;
      },

      /** Блокирует кнопку сохранения на время операции. */
      setSubmitting: function (isSubmitting) {
        refs.submitBtn.disabled = isSubmitting;
        refs.submitBtn.textContent = isSubmitting ? 'Сохранение…' : (refs.taskId.value ? 'Сохранить изменения' : 'Добавить задачу');
      },

      /** Открывает окно подтверждения. */
      openConfirm: function (options) {
        lastFocusedElement = doc.activeElement;
        refs.confirmTitle.textContent = options.title || 'Подтверждение';
        refs.confirmMessage.textContent = options.message || '';
        refs.confirmOk.textContent = options.confirmLabel || 'Подтвердить';
        refs.confirmOk.className = 'btn ' + (options.tone === 'danger' ? 'btn-danger' : 'btn-primary');
        confirmCallback = typeof options.onConfirm === 'function' ? options.onConfirm : null;
        if (typeof refs.confirmDialog.showModal === 'function') {
          refs.confirmDialog.showModal();
        } else {
          refs.confirmDialog.setAttribute('open', '');
        }
        refs.confirmOk.focus();
      },

      /** Закрывает окно подтверждения. */
      closeConfirm: function () {
        if (typeof refs.confirmDialog.close === 'function' && refs.confirmDialog.open) {
          refs.confirmDialog.close();
        } else {
          refs.confirmDialog.removeAttribute('open');
        }
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
          lastFocusedElement.focus();
        }
      },

      /** Выполняет подтверждённое действие. */
      confirmAction: function () {
        var callback = confirmCallback;
        confirmCallback = null;
        view.closeConfirm();
        if (callback) callback();
      },

      /** Закрывает окно подтверждения без выполнения действия. */
      cancelConfirm: function () {
        confirmCallback = null;
        view.closeConfirm();
      },

      /** Показывает всплывающее уведомление. */
      toast: function (message, type) {
        var node = doc.createElement('div');
        node.className = 'toast is-' + (type || 'info');
        node.setAttribute('role', type === 'error' ? 'alert' : 'status');
        node.textContent = message;
        refs.toastRegion.appendChild(node);

        var timer = setTimeout(function () {
          node.classList.add('is-leaving');
          var removeTimer = setTimeout(function () {
            if (node.parentNode) node.parentNode.removeChild(node);
          }, 220);
          toastTimers.push(removeTimer);
        }, 4200);
        toastTimers.push(timer);
      },

      /** Объявляет сообщение для скринридеров. */
      announce: function (message) {
        refs.liveRegion.textContent = '';
        setTimeout(function () {
          refs.liveRegion.textContent = message;
        }, 30);
      },

      /** Показывает предупреждение о недоступности localStorage. */
      showStorageWarning: function (message) {
        refs.storageWarningText.textContent = message;
        setHidden(refs.storageWarning, false);
      },

      /** Скрывает предупреждение. */
      hideStorageWarning: function () {
        setHidden(refs.storageWarning, true);
      },

      /** Очищает таймеры уведомлений (используется при выгрузке страницы). */
      dispose: function () {
        toastTimers.forEach(function (timer) { clearTimeout(timer); });
        toastTimers = [];
      }
    };

    return view;
  }

  var TaskView = {
    createTaskView: createTaskView,
    pluralize: pluralize
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskView;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.TaskView = TaskView;
  }
})(typeof window !== 'undefined' ? window : globalThis);
