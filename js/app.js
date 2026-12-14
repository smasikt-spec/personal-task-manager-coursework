/**
 * Точка входа приложения.
 *
 * Создаёт зависимости (хранилище, модель, представление) и запускает контроллер.
 */
(function () {
  'use strict';

  function bootstrap() {
    if (!window.TaskApp) {
      throw new Error('Модули приложения не загружены.');
    }

    var view = window.TaskApp.TaskView.createTaskView(document);
    var store = window.TaskApp.TaskStore.createTaskStore([]);
    var storage = window.TaskApp.Storage.createStorage();

    window.TaskApp.instance = window.TaskApp.Controller.init({
      view: view,
      store: store,
      storage: storage,
      documentRef: document
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
