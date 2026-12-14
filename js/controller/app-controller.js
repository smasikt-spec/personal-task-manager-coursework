/**
 * Контроллер приложения.
 *
 * Связывает модель, поиск, хранилище и представление: обрабатывает действия
 * пользователя, хранит критерии выборки и запускает сохранение.
 */
(function (global) {
  'use strict';

  var Task = (typeof module !== 'undefined' && module.exports)
    ? require('../model/task.js')
    : global.TaskApp.Task;
  var TaskStore = (typeof module !== 'undefined' && module.exports)
    ? require('../model/task-store.js')
    : global.TaskApp.TaskStore;
  var Query = (typeof module !== 'undefined' && module.exports)
    ? require('../services/query.js')
    : global.TaskApp.Query;
  var Storage = (typeof module !== 'undefined' && module.exports)
    ? require('../services/storage.js')
    : global.TaskApp.Storage;
  var DateUtils = (typeof module !== 'undefined' && module.exports)
    ? require('../utils/date.js')
    : global.TaskApp.DateUtils;

  var DEFAULT_CRITERIA = {
    search: '',
    status: 'all',
    priority: 'all',
    sort: 'due-asc'
  };

  function copyCriteria() {
    return {
      search: DEFAULT_CRITERIA.search,
      status: DEFAULT_CRITERIA.status,
      priority: DEFAULT_CRITERIA.priority,
      sort: DEFAULT_CRITERIA.sort
    };
  }

  /** Обрезает длинный текст для уведомлений. */
  function shorten(text, maxLength) {
    var value = String(text || '');
    return value.length > maxLength ? value.slice(0, maxLength - 1) + '…' : value;
  }

  /** Возвращает дату, сдвинутую на указанное число дней, в формате YYYY-MM-DD. */
  function dateOffset(days) {
    var date = new Date();
    date.setDate(date.getDate() + days);
    return DateUtils.toISODate(date);
  }

  /** Демонстрационный набор задач для быстрого знакомства с приложением. */
  function buildDemoTasks() {
    return [
      {
        title: 'Сдать курсовой проект',
        description: 'Проверить пояснительную записку, приложения и презентацию перед загрузкой.',
        dueDate: dateOffset(3),
        priority: 'high',
        status: 'in-progress'
      },
      {
        title: 'Подготовить доклад к защите',
        description: 'Отрепетировать выступление на 7 слайдов, проверить тайминг.',
        dueDate: dateOffset(5),
        priority: 'high',
        status: 'planned'
      },
      {
        title: 'Сверить список источников',
        description: 'Убедиться, что все источники оформлены по ГОСТ и упомянуты в тексте.',
        dueDate: dateOffset(-1),
        priority: 'medium',
        status: 'planned'
      },
      {
        title: 'Согласовать тему с руководителем',
        description: 'Тема согласована, замечания учтены.',
        dueDate: '',
        priority: 'medium',
        status: 'done'
      },
      {
        title: 'Изучить методические указания',
        description: 'Разобраны требования к структуре, оформлению и тестированию.',
        dueDate: '',
        priority: 'low',
        status: 'done'
      },
      {
        title: 'Сделать резервную копию задач',
        description: 'Экспортировать данные в JSON и сохранить файл в облаке.',
        dueDate: '',
        priority: 'low',
        status: 'planned'
      }
    ];
  }

  /**
   * Инициализирует приложение.
   */
  function init(options) {
    var store = options.store;
    var storage = options.storage;
    var view = options.view;
    var doc = options.documentRef || document;
    var criteria = copyCriteria();
    var searchTimer = null;
    var storageWarningShown = false;

    /** Признак активности фильтров или поиска. */
    function isFiltered() {
      return Boolean(criteria.search.trim()) || criteria.status !== 'all' || criteria.priority !== 'all';
    }

    /** Перерисовывает интерфейс по текущему состоянию. */
    function refresh() {
      var total = store.count();
      var tasks = Query.selectTasks(store.getAll(), criteria);
      var today = DateUtils.todayISO();
      view.render({
        tasks: tasks,
        stats: store.stats(today),
        total: total,
        filtered: total > 0 && isFiltered(),
        today: today,
        demoAvailable: total === 0
      });
      if (total > 0) {
        view.announce(
          'Показано задач: ' + tasks.length + ' из ' + total + '. ' +
          'Просрочено: ' + store.stats(today).overdue + '.'
        );
      }
    }

    /**
     * Сохраняет состояние и обновляет интерфейс.
     */
    function commit(message, type) {
      var saved = storage.save(store.getAll());
      if (!saved.ok) {
        view.showStorageWarning(saved.message);
        if (!storageWarningShown) {
          view.toast(saved.message, 'error');
          storageWarningShown = true;
        }
      }
      refresh();
      if (message) {
        view.toast(message, type || 'success');
      }
    }

    /** Загружает задачи из localStorage при старте. */
    function loadInitialData() {
      var result = storage.load();

      if (result.status === 'unavailable') {
        view.showStorageWarning(result.error);
        view.toast(result.error, 'warning');
        return;
      }

      if (result.status === 'corrupt') {
        view.showStorageWarning(result.error + ' Повреждённые данные пропущены, приложение работает с пустым списком.');
        view.toast(result.error, 'error');
        return;
      }

      if (result.status === 'empty') {
        return;
      }

      var sanitized = Task.sanitizeList(result.tasks);
      store.replaceAll(sanitized.tasks);

      if (sanitized.dropped > 0) {
        view.toast(
          'При загрузке пропущено некорректных записей: ' + sanitized.dropped + '.',
          'warning'
        );
      }

      if (result.versionMismatch) {
        commit('Данные обновлены до актуальной версии формата.');
        view.toast('Формат хранения обновлён.', 'info');
      }
    }

    /** Открывает форму создания задачи. */
    function openCreateDialog() {
      view.openTaskDialog(null);
    }

    /** Открывает форму редактирования задачи. */
    function openEditDialog(id) {
      var task = store.getById(id);
      if (!task) {
        view.toast('Задача не найдена. Возможно, она уже удалена.', 'error');
        refresh();
        return;
      }
      view.openTaskDialog(task);
    }

    /** Обрабатывает отправку формы. */
    function handleSubmit(event) {
      event.preventDefault();
      var values = view.getFormValues();
      var editingId = view.getEditingId();
      var result = editingId ? store.update(editingId, values) : store.add(values);

      if (!result.ok) {
        view.showFormErrors(result.errors);
        view.announce('Форма содержит ошибки. Проверьте выделенные поля.');
        return;
      }

      view.closeTaskDialog();
      if (editingId) {
        commit('Задача «' + shorten(result.task.title, 48) + '» обновлена.');
      } else {
        commit('Задача «' + shorten(result.task.title, 48) + '» добавлена.');
      }
    }

    /** Запрашивает подтверждение удаления. */
    function requestDelete(id) {
      var task = store.getById(id);
      if (!task) {
        view.toast('Задача не найдена.', 'error');
        return;
      }
      view.openConfirm({
        title: 'Удалить задачу?',
        message: 'Задача «' + shorten(task.title, 80) + '» будет удалена без возможности восстановления.',
        confirmLabel: 'Удалить',
        tone: 'danger',
        onConfirm: function () {
          var result = store.remove(id);
          if (!result.ok) {
            view.toast('Не удалось удалить задачу.', 'error');
            return;
          }
          commit('Задача удалена.');
        }
      });
    }

    /** Переключает выполнение задачи. */
    function toggleTask(id) {
      var result = store.toggleCompleted(id);
      if (!result.ok) {
        view.toast('Не удалось изменить статус задачи.', 'error');
        refresh();
        return;
      }
      commit(result.task.status === 'done' ? 'Задача завершена.' : 'Задача возвращена в работу.');
    }

    /** Обрабатывает клики внутри списка задач. */
    function handleListClick(event) {
      var button = event.target.closest('[data-action]');
      if (!button) return;
      var card = button.closest('[data-id]');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var action = button.getAttribute('data-action');

      if (action === 'edit') openEditDialog(id);
      else if (action === 'delete') requestDelete(id);
      else if (action === 'toggle') toggleTask(id);
    }

    /** Сбрасывает поиск, фильтры и сортировку. */
    function resetCriteria(silent) {
      criteria = copyCriteria();
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
      view.syncControls(criteria);
      refresh();
      if (!silent) {
        view.toast('Фильтры сброшены.', 'info');
      }
    }

    /** Экспортирует задачи в JSON-файл. */
    function exportTasks() {
      if (store.count() === 0) {
        view.toast('Список задач пуст — экспортировать нечего.', 'warning');
        return;
      }

      var payload = {
        version: Storage.SCHEMA_VERSION,
        app: 'task-planner',
        exportedAt: new Date().toISOString(),
        tasks: store.getAll()
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = doc.createElement('a');
      link.href = url;
      link.download = 'task-planner-backup-' + DateUtils.todayISO() + '.json';
      doc.body.appendChild(link);
      link.click();
      doc.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      view.toast('Резервная копия сохранена в файл.', 'success');
    }

    /** Применяет импортированный набор задач. */
    function applyImport(tasks) {
      store.replaceAll(tasks);
      commit('Импортировано задач: ' + tasks.length + '.');
    }

    /** Разбирает и импортирует JSON-файл. */
    function importFromFile(file) {
      var reader = new FileReader();

      reader.onload = function () {
        var parsed;
        try {
          parsed = JSON.parse(String(reader.result));
        } catch (error) {
          view.toast('Файл не является корректным JSON.', 'error');
          return;
        }

        var list;
        if (Array.isArray(parsed)) {
          list = parsed;
        } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)) {
          list = parsed.tasks;
        } else {
          view.toast('Структура файла не распознана: ожидается массив задач или объект с полем tasks.', 'error');
          return;
        }

        var sanitized = Task.sanitizeList(list);
        if (sanitized.tasks.length === 0) {
          view.toast('В файле не найдено ни одной корректной задачи.', 'error');
          return;
        }

        var notes = [];
        if (sanitized.dropped > 0) {
          notes.push('Некорректных записей будет пропущено: ' + sanitized.dropped + '.');
        }

        var apply = function () {
          applyImport(sanitized.tasks);
          if (notes.length) {
            view.toast('Импорт выполнен. ' + notes.join(' '), 'warning');
          }
        };

        if (store.count() === 0) {
          apply();
          return;
        }

        view.openConfirm({
          title: 'Заменить текущие задачи?',
          message: 'В файле найдено задач: ' + sanitized.tasks.length + '. Текущий список (' +
            store.count() + ' ' + (store.count() === 1 ? 'задача' : 'задач') +
            ') будет заменён. ' + notes.join(' '),
          confirmLabel: 'Импортировать',
          tone: 'primary',
          onConfirm: apply
        });
      };

      reader.onerror = function () {
        view.toast('Не удалось прочитать файл.', 'error');
      };

      reader.readAsText(file);
    }

    /** Загружает демонстрационные задачи. */
    function loadDemoTasks() {
      var created = 0;
      buildDemoTasks().forEach(function (input) {
        var result = store.add(input);
        if (result.ok) created += 1;
      });
      if (created === 0) {
        view.toast('Не удалось добавить примеры задач.', 'error');
        return;
      }
      commit('Добавлено примеров задач: ' + created + '.');
    }

    /** Привязывает обработчики событий. */
    function bindEvents() {
      view.elements.addTaskBtn.addEventListener('click', openCreateDialog);
      view.elements.emptyAddBtn.addEventListener('click', openCreateDialog);
      view.elements.loadDemoBtn.addEventListener('click', loadDemoTasks);

      view.elements.form.addEventListener('submit', handleSubmit);

      doc.querySelectorAll('[data-close-dialog]').forEach(function (button) {
        button.addEventListener('click', function () { view.closeTaskDialog(); });
      });

      doc.querySelectorAll('[data-close-confirm]').forEach(function (button) {
        button.addEventListener('click', function () { view.cancelConfirm(); });
      });

      view.elements.confirmOk.addEventListener('click', function () { view.confirmAction(); });

      // Закрытие модальных окон кликом по затемнённому фону.
      [view.elements.dialog, view.elements.confirmDialog].forEach(function (dialog) {
        dialog.addEventListener('click', function (event) {
          if (event.target !== dialog) return;
          if (dialog === view.elements.dialog) view.closeTaskDialog();
          else view.cancelConfirm();
        });
      });

      view.elements.title.addEventListener('input', function () {
        var wrapper = view.elements.title.closest('.field');
        if (wrapper) wrapper.classList.remove('has-error');
        var errorNode = view.elements.form.querySelector('[data-error-for="title"]');
        if (errorNode) {
          errorNode.textContent = '';
          errorNode.setAttribute('hidden', '');
        }
      });

      view.elements.description.addEventListener('input', view.updateDescriptionCounter);

      view.elements.taskList.addEventListener('click', handleListClick);

      view.elements.searchInput.addEventListener('input', function () {
        var value = view.elements.searchInput.value;
        view.elements.clearSearch.hidden = !value;
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          criteria.search = value;
          refresh();
        }, 200);
      });

      view.elements.clearSearch.addEventListener('click', function () {
        view.elements.searchInput.value = '';
        view.elements.clearSearch.hidden = true;
        criteria.search = '';
        refresh();
        view.elements.searchInput.focus();
      });

      view.elements.filterStatus.addEventListener('change', function () {
        criteria.status = view.elements.filterStatus.value;
        refresh();
      });

      view.elements.filterPriority.addEventListener('change', function () {
        criteria.priority = view.elements.filterPriority.value;
        refresh();
      });

      view.elements.sortSelect.addEventListener('change', function () {
        criteria.sort = view.elements.sortSelect.value;
        refresh();
      });

      view.elements.resetFilters.addEventListener('click', function () { resetCriteria(false); });
      view.elements.emptyResetBtn.addEventListener('click', function () { resetCriteria(false); });

      view.elements.exportBtn.addEventListener('click', exportTasks);
      view.elements.importBtn.addEventListener('click', function () {
        view.elements.importFile.click();
      });

      view.elements.importFile.addEventListener('change', function () {
        var file = view.elements.importFile.files && view.elements.importFile.files[0];
        view.elements.importFile.value = '';
        if (file) importFromFile(file);
      });

      // Быстрый переход к поиску: Ctrl+K / Cmd+K.
      doc.addEventListener('keydown', function (event) {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          view.elements.searchInput.focus();
          view.elements.searchInput.select();
        }
      });

      window.addEventListener('beforeunload', function () { view.dispose(); });
    }

    // Порядок запуска: загрузка данных → отрисовка → обработчики.
    loadInitialData();
    view.syncControls(criteria);
    refresh();
    bindEvents();

    return {
      refresh: refresh,
      getCriteria: function () { return { search: criteria.search, status: criteria.status, priority: criteria.priority, sort: criteria.sort }; }
    };
  }

  var Controller = { init: init };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Controller;
  } else {
    global.TaskApp = global.TaskApp || {};
    global.TaskApp.Controller = Controller;
  }
})(typeof window !== 'undefined' ? window : globalThis);
