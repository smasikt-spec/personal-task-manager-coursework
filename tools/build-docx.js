/**
 * Сборка пояснительной записки в DOCX.
 *
 * Скрипт преобразует Markdown в HTML с оформлением по требованиям
 * методических указаний, затем через Microsoft Word сохраняет документ
 * в формате DOCX и (при возможности) PDF.
 *
 * Запуск: node tools/build-docx.js
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const PROJECT = path.resolve(ROOT, '..');
const DOCS = path.join(PROJECT, '02_Документы', 'Пояснительная записка');
const BUILD = path.join(ROOT, 'build');
const SOURCE = path.join(DOCS, 'ПОЯСНИТЕЛЬНАЯ_ЗАПИСКА.md');
const HTML_PATH = path.join(BUILD, 'note.html');
const DOCX_PATH = path.join(DOCS, 'ПОЯСНИТЕЛЬНАЯ_ЗАПИСКА.docx');
const PDF_PATH = path.join(DOCS, 'ПОЯСНИТЕЛЬНАЯ_ЗАПИСКА.pdf');

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<span class="mono">$1</span>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}

function isBlockStart(line) {
  return (
    /^#{1,6}\s/.test(line) ||
    line.startsWith('|') ||
    line.startsWith('```') ||
    line.startsWith('![') ||
    line === '[[PAGEBREAK]]' ||
    /^-\s/.test(line) ||
    /^\d+\.\s/.test(line)
  );
}

function convertTable(lines) {
  const rows = lines.map((line) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim())
  );
  const header = rows[0];
  const body = rows.slice(2);
  const head = '<thead><tr>' + header.map((cell) => '<th>' + inline(cell) + '</th>').join('') + '</tr></thead>';
  const rest = body
    .map((row) => '<tr>' + row.map((cell) => '<td>' + inline(cell) + '</td>').join('') + '</tr>')
    .join('');
  return '<table class="data">' + head + '<tbody>' + rest + '</tbody></table>';
}

function convertImage(line) {
  const match = line.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/);
  if (!match) return '<p>' + inline(line) + '</p>';
  const alt = match[1];
  const src = '../' + match[2].replace(/\\/g, '/');
  return (
    '<p class="figure" style="text-align:center;text-indent:0;">' +
    '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '"><br>' +
    '<span class="caption">' + inline(alt) + '</span></p>'
  );
}

function convertMarkdown(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line === '[[PAGEBREAK]]') {
      html.push('<p class="page-break"></p>');
      index += 1;
      continue;
    }

    const heading = line.match(/^(#{1,2})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      html.push('<h' + level + '>' + inline(heading[2]) + '</h' + level + '>');
      index += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith('```')) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      html.push('<pre class="code">' + escapeHtml(code.join('\n')) + '</pre>');
      continue;
    }

    if (line.startsWith('|')) {
      const table = [];
      while (index < lines.length && lines[index].startsWith('|')) {
        table.push(lines[index]);
        index += 1;
      }
      html.push(convertTable(table));
      continue;
    }

    if (line.startsWith('![')) {
      html.push(convertImage(line));
      index += 1;
      continue;
    }

    if (/^-\s/.test(line)) {
      const items = [];
      while (index < lines.length && /^-\s/.test(lines[index])) {
        items.push('<li>' + inline(lines[index].replace(/^-\s/, '')) + '</li>');
        index += 1;
      }
      html.push('<ul>' + items.join('') + '</ul>');
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\.\s/.test(lines[index])) {
        items.push('<li>' + inline(lines[index].replace(/^\d+\.\s/, '')) + '</li>');
        index += 1;
      }
      html.push('<ol>' + items.join('') + '</ol>');
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    html.push('<p>' + inline(paragraph.join(' ')) + '</p>');
  }

  return html.join('\n');
}

const TITLE_PAGE = `
<div class="title-page">
  <p class="tp-org">Автономная некоммерческая профессиональная образовательная организация<br>&laquo;Хекслет колледж&raquo;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-kind">КУРСОВОЙ ПРОЕКТ</p>
  <p class="tp-sub">по дисциплине &laquo;Инструментальные средства разработки&raquo;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-topic-label">Тема:</p>
  <p class="tp-topic">Разработка веб-приложения<br>для управления личными задачами</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-spec">Специальность 09.02.07<br>&laquo;Информационные системы и программирование&raquo;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-right">Руководитель ____________________ Чуксин Д.С.</p>
  <p class="tp-right">Студент ____________________ Волосский Сергей</p>
  <p class="tp-right">Группа 01.24.ИСИП.ОФ.9-НСК</p>
  <p class="tp-right">Работа выполнена с оценкой ____________________</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-bottom">Новосибирск &mdash; 2026</p>
</div>`;

const TASK_PAGE = `
<div class="task-page">
  <p class="assign-title" style="text-align:center;text-indent:0;">Автономная некоммерческая профессиональная образовательная организация<br>&laquo;Хекслет колледж&raquo;</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-kind" style="text-align:center;text-indent:0;">ЗАДАНИЕ</p>
  <p class="tp-sub" style="text-align:center;text-indent:0;">для выполнения курсового проекта</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-left"><b>Профессиональный модуль:</b> ПМ.02 Осуществление интеграции программных модулей, МДК.02.02 &laquo;Инструментальные средства разработки&raquo;</p>
  <p class="tp-left"><b>Специальность:</b> 09.02.07 &laquo;Информационные системы и программирование&raquo;</p>
  <p class="tp-left"><b>Группа:</b> 01.24.ИСИП.ОФ.9-НСК</p>
  <p class="tp-left"><b>Студент:</b> Волосский Сергей</p>
  <p class="tp-left"><b>Тема курсового проекта:</b> &laquo;Разработка веб-приложения для управления личными задачами&raquo;</p>
  <p class="tp-left"><b>Дата выдачи задания:</b> &laquo;___&raquo; ____________ 2026 г.</p>
  <p class="tp-left"><b>Проект должен быть сдан не позднее:</b> &laquo;___&raquo; ____________ 2026 г.</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-left"><b>Содержание курсового проекта</b></p>
  <p class="tp-left">Введение</p>
  <p class="tp-left">1 Аналитическая часть</p>
  <p class="tp-left">1.1 Описание предметной области</p>
  <p class="tp-left">1.2 Анализ существующих аналогов</p>
  <p class="tp-left">1.3 Требования к разрабатываемой информационной системе</p>
  <p class="tp-left">1.4 Обоснование выбора методики, технологии и инструментальных средств</p>
  <p class="tp-left">2 Проектная часть</p>
  <p class="tp-left">2.1 Проектирование архитектуры и структур данных</p>
  <p class="tp-left">2.2 Реализация базового функционала</p>
  <p class="tp-left">2.3 Работа с массивами и алгоритмами</p>
  <p class="tp-left">2.4 Взаимодействие с DOM</p>
  <p class="tp-left">2.5 Локальное хранение данных</p>
  <p class="tp-left">2.6 Валидация и обработка ошибок</p>
  <p class="tp-left">3 Практическая реализация и тестирование</p>
  <p class="tp-left">3.1 Интеграция модулей и запуск приложения</p>
  <p class="tp-left">3.2 Реализация пользовательских сценариев</p>
  <p class="tp-left">3.3 Тестирование приложения</p>
  <p class="tp-left">3.4 Оценка результатов и соответствие требованиям</p>
  <p class="tp-left">Заключение</p>
  <p class="tp-left">Список использованных источников</p>
  <p class="tp-left">Приложения</p>
  <p class="tp-gap">&nbsp;</p>
  <p class="tp-right">Руководитель курсового проекта __________________ / Чуксин Д.С. /</p>
</div>`;

const STYLE = `
  @page {
    size: A4;
    margin: 2cm 1.5cm 2cm 3cm;
  }
  body {
    font-family: "Times New Roman", serif;
    font-size: 12pt;
    line-height: 150%;
    text-align: justify;
    margin: 0;
  }
  p {
    margin: 0;
    text-indent: 1.25cm;
  }
  h1 {
    font-family: "Times New Roman", serif;
    font-size: 14pt;
    font-weight: bold;
    text-align: center;
    text-indent: 0;
    line-height: 150%;
    margin: 12pt 0;
  }
  h2 {
    font-family: "Times New Roman", serif;
    font-size: 14pt;
    font-weight: bold;
    text-align: left;
    text-indent: 1.25cm;
    line-height: 150%;
    margin: 12pt 0 6pt 0;
  }
  ul, ol {
    margin: 0 0 0 1.25cm;
    padding-left: 0.6cm;
    text-align: justify;
  }
  li {
    margin: 0;
    text-indent: 0;
    line-height: 150%;
  }
  table.data {
    border-collapse: collapse;
    width: 100%;
    margin: 6pt 0 10pt 0;
    font-size: 10.5pt;
    line-height: 100%;
  }
  table.data th, table.data td {
    border: 0.5pt solid #000000;
    padding: 2pt 4pt;
    text-align: left;
    vertical-align: top;
    text-indent: 0;
  }
  table.data th {
    font-weight: bold;
    text-align: center;
    background: #f2f2f2;
  }
  pre.code {
    font-family: Consolas, "Courier New", monospace;
    font-size: 9.5pt;
    line-height: 110%;
    text-indent: 0;
    text-align: left;
    background: #f5f5f5;
    border: 0.5pt solid #d0d0d0;
    padding: 4pt 6pt;
    margin: 6pt 0 10pt 0;
    white-space: pre-wrap;
  }
  span.mono {
    font-family: Consolas, "Courier New", monospace;
    font-size: 10.5pt;
  }
  p.figure {
    text-align: center;
    text-indent: 0;
    margin: 8pt 0 12pt 0;
    line-height: 100%;
  }
  p.figure img {
    max-width: 15.5cm;
  }
  span.caption {
    font-size: 11pt;
    line-height: 150%;
  }
  p.page-break {
    page-break-before: always;
    font-size: 1pt;
    line-height: 1pt;
    margin: 0;
  }
  p.toc-title {
    text-align: center;
    text-indent: 0;
    font-weight: bold;
    font-size: 14pt;
    margin-bottom: 12pt;
  }
  div.title-page p {
    text-align: center;
    text-indent: 0;
    line-height: 150%;
    margin: 0;
  }
  .tp-org { font-size: 12pt; }
  .tp-gap { font-size: 12pt; }
  .tp-kind { font-size: 16pt; font-weight: bold; }
  .tp-sub { font-size: 12pt; }
  .tp-topic-label { font-size: 12pt; }
  .tp-topic { font-size: 14pt; font-weight: bold; }
  .tp-spec { font-size: 12pt; }
  .tp-right { text-align: right; text-indent: 0; font-size: 12pt; }
  .tp-bottom { font-size: 12pt; }
  .tp-left { text-align: left; text-indent: 0; font-size: 12pt; line-height: 130%; }
  .assign-title { text-align: center; text-indent: 0; font-size: 12pt; line-height: 150%; }
  div.task-page p {
    text-align: left;
    text-indent: 0;
    line-height: 130%;
    margin: 0;
  }
`;

function buildHtml(markdown) {
  const body = convertMarkdown(markdown);
  return (
    '\uFEFF<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n' +
    '<title>Пояснительная записка</title>\n<style>' + STYLE + '</style>\n</head>\n<body>\n' +
    TITLE_PAGE +
    '\n<p class="page-break"></p>\n' +
    TASK_PAGE +
    '\n<p class="page-break"></p>\n<p class="toc-title">СОДЕРЖАНИЕ</p>\n<p>[[TOC]]</p>\n' +
    '<p class="page-break"></p>\n' +
    body +
    '\n</body>\n</html>\n'
  );
}

function runWord() {
  const script = path.join(__dirname, 'word-export.ps1');
  const result = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', script,
      '-HtmlPath', HTML_PATH,
      '-DocxPath', DOCX_PATH,
      '-PdfPath', PDF_PATH
    ],
    { stdio: 'inherit' }
  );
  if (result.status !== 0) {
    throw new Error('Не удалось собрать DOCX: Word завершился с ошибкой.');
  }
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    throw new Error('Не найден файл ' + SOURCE);
  }
  fs.mkdirSync(BUILD, { recursive: true });
  const markdown = fs.readFileSync(SOURCE, 'utf8');
  fs.writeFileSync(HTML_PATH, buildHtml(markdown), 'utf8');
  console.log('HTML подготовлен: ' + HTML_PATH);
  runWord();
  console.log('DOCX сохранён: ' + DOCX_PATH);
  if (fs.existsSync(PDF_PATH)) {
    console.log('PDF сохранён: ' + PDF_PATH);
  }
}

main();
