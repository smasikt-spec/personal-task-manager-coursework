param(
  [string]$OutPath = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) "02_Документы\Презентация\ПРЕЗЕНТАЦИЯ.pptx")
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$project = Split-Path -Parent $root
$shots = Join-Path $project "02_Документы\Скриншоты"
$diagrams = Join-Path $project "02_Документы\Техническая документация\diagrams"

# Crop the tall mobile screenshot for the slide.
$mobileSource = Join-Path $shots "06-mobile-320.png"
$mobileCrop = Join-Path $shots "06-mobile-top.png"
if (!(Test-Path $mobileSource)) { throw "Screenshot not found: $mobileSource" }
$srcImage = [System.Drawing.Image]::FromFile($mobileSource)
$cropHeight = [Math]::Min(960, $srcImage.Height)
$bitmap = New-Object System.Drawing.Bitmap(320, $cropHeight)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.DrawImage($srcImage, (New-Object System.Drawing.Rectangle(0, 0, 320, $cropHeight)), (New-Object System.Drawing.Rectangle(0, 0, 320, $cropHeight)), [System.Drawing.GraphicsUnit]::Pixel)
$bitmap.Save($mobileCrop, [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
$srcImage.Dispose()

function Color([int]$r, [int]$g, [int]$b) {
  return $r + $g * 256 + $b * 65536
}

$NAVY = Color 27 37 89
$NAVY_LIGHT = Color 35 49 112
$BLUE = Color 59 91 219
$BLUE_LIGHT = Color 219 227 255
$ACCENT = Color 240 180 0
$LIGHT = Color 244 246 251
$TEXT = Color 31 36 48
$MUTED = Color 90 103 125
$WHITE = Color 255 255 255
$BORDER = Color 219 226 242
$GREEN = Color 43 122 62
$GREEN_LIGHT = Color 233 249 238

function Add-Text {
  param(
    [object]$Slide,
    [string]$Text,
    [double]$Left,
    [double]$Top,
    [double]$Width,
    [double]$Height,
    [double]$Size,
    [bool]$Bold,
    [int]$TextColor,
    [int]$Align = 1,
    [string]$Font = "Segoe UI"
  )
  $box = $Slide.Shapes.AddTextbox(1, $Left, $Top, $Width, $Height)
  $box.TextFrame.WordWrap = -1
  $box.TextFrame.AutoSize = 0
  $box.TextFrame.MarginLeft = 0
  $box.TextFrame.MarginRight = 0
  $box.TextFrame.MarginTop = 0
  $box.TextFrame.MarginBottom = 0
  $box.TextFrame.VerticalAnchor = 1
  $range = $box.TextFrame.TextRange
  $range.Text = $Text
  $range.Font.Name = $Font
  $range.Font.Size = $Size
  $range.Font.Bold = $(if ($Bold) { -1 } else { 0 })
  $range.Font.Color.RGB = $TextColor
  $range.ParagraphFormat.Alignment = $Align
  $range.ParagraphFormat.SpaceWithin = 1.0
  $range.ParagraphFormat.SpaceAfter = 4
  return $box
}

function Add-Card {
  param(
    [object]$Slide,
    [double]$Left,
    [double]$Top,
    [double]$Width,
    [double]$Height,
    [int]$Fill,
    [int]$LineColor = $BORDER
  )
  $shape = $Slide.Shapes.AddShape(5, $Left, $Top, $Width, $Height)
  $shape.Fill.Solid()
  $shape.Fill.ForeColor.RGB = $Fill
  $shape.Line.Visible = -1
  $shape.Line.ForeColor.RGB = $LineColor
  $shape.Line.Weight = 1
  $shape.Adjustments.Item(1) = 0.08
  return $shape
}

function Add-Bar {
  param([object]$Slide, [double]$Left, [double]$Top, [double]$Width = 60, [double]$Height = 4, [int]$Fill = $BLUE)
  $shape = $Slide.Shapes.AddShape(1, $Left, $Top, $Width, $Height)
  $shape.Fill.Solid()
  $shape.Fill.ForeColor.RGB = $Fill
  $shape.Line.Visible = 0
}

function Add-Header {
  param([object]$Slide, [string]$Kicker, [string]$Title)
  Add-Text $Slide $Kicker 50 32 700 20 12 $true $BLUE 1 | Out-Null
  Add-Text $Slide $Title 50 56 860 44 28 $true $TEXT 1 | Out-Null
  Add-Bar $Slide 50 110 64 4 $BLUE
}

function Add-Footer {
  param([object]$Slide, [int]$Number)
  Add-Text $Slide "Планировщик задач  •  курсовой проект" 50 505 400 18 10 $false $MUTED 1 | Out-Null
  Add-Text $Slide "$Number / 7" 860 505 50 18 10 $false $MUTED 3 | Out-Null
}

function Add-ImageFit {
  param(
    [object]$Slide,
    [string]$Path,
    [double]$Left,
    [double]$Top,
    [double]$MaxWidth,
    [double]$MaxHeight
  )
  $image = [System.Drawing.Image]::FromFile($Path)
  $ratio = [Math]::Min($MaxWidth / $image.Width, $MaxHeight / $image.Height)
  $width = $image.Width * $ratio
  $height = $image.Height * $ratio
  $image.Dispose()
  $offsetX = ($MaxWidth - $width) / 2
  $offsetY = ($MaxHeight - $height) / 2
  return $Slide.Shapes.AddPicture($Path, 0, -1, $Left + $offsetX, $Top + $offsetY, $width, $height)
}

$powerPoint = New-Object -ComObject PowerPoint.Application
$powerPoint.Visible = -1
$powerPoint.DisplayAlerts = 1

try {
  $presentation = $powerPoint.Presentations.Add()
  $presentation.PageSetup.SlideWidth = 960
  $presentation.PageSetup.SlideHeight = 540

  # ---------------------------------------------------------------- Slide 1
  $slide = $presentation.Slides.Add(1, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $NAVY

  $panel = $slide.Shapes.AddShape(1, 760, 0, 200, 540)
  $panel.Fill.Solid()
  $panel.Fill.ForeColor.RGB = $NAVY_LIGHT
  $panel.Line.Visible = 0
  Add-Bar $slide 760 0 4 540 $BLUE

  Add-Text $slide "КУРСОВОЙ ПРОЕКТ  •  МДК.02.02" 70 64 620 22 13 $true $BLUE_LIGHT 1 | Out-Null
  Add-Text $slide "Планировщик задач" 70 116 660 70 46 $true $WHITE 1 | Out-Null
  Add-Text $slide "Разработка веб-приложения`r`nдля управления личными задачами" 70 196 650 82 24 $false $WHITE 1 | Out-Null
  Add-Bar $slide 70 300 92 4 $ACCENT
  Add-Text $slide "HTML5  •  CSS3  •  JavaScript ES6+  •  localStorage" 70 322 650 28 15 $false $BLUE_LIGHT 1 | Out-Null
  Add-Text $slide "Волосский Сергей  •  группа 01.24.ИСИП.ОФ.9-НСК`r`nРуководитель: Чуксин Д.С." 70 420 520 50 14 $false $WHITE 1 | Out-Null
  Add-Text $slide "Хекслет колледж  •  Новосибирск  •  2026" 70 478 460 20 12 $false $BLUE_LIGHT 1 | Out-Null

  Add-Text $slide "57" 800 150 120 60 40 $true $WHITE 2 | Out-Null
  Add-Text $slide "автотестов" 790 205 140 24 13 $false $BLUE_LIGHT 2 | Out-Null
  Add-Text $slide "22" 800 270 120 60 40 $true $WHITE 2 | Out-Null
  Add-Text $slide "сценария" 790 325 140 24 13 $false $BLUE_LIGHT 2 | Out-Null
  Add-Text $slide "320 px" 800 390 120 50 26 $true $WHITE 2 | Out-Null
  Add-Text $slide "минимальная ширина" 780 440 160 22 12 $false $BLUE_LIGHT 2 | Out-Null

  # ---------------------------------------------------------------- Slide 2
  $slide = $presentation.Slides.Add(2, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "АКТУАЛЬНОСТЬ" "Почему нужен простой планировщик"

  Add-Card $slide 50 140 410 330 $LIGHT | Out-Null
  Add-Text $slide "Проблема" 76 162 350 28 20 $true $TEXT 1 | Out-Null
  Add-Bar $slide 76 192 36 3 $ACCENT
  Add-Text $slide ("•  дел и сроков больше, чем можно удержать в памяти`r`n`r`n" +
    "•  бумажные заметки не упорядочивают информацию`r`n`r`n" +
    "•  сетевые сервисы требуют регистрации и передают данные`r`n`r`n" +
    "•  корпоративные системы избыточны для личных задач") 76 214 350 230 14 $false $TEXT 1 | Out-Null

  Add-Card $slide 500 140 410 330 $LIGHT | Out-Null
  Add-Text $slide "Цель и задачи" 526 162 350 28 20 $true $TEXT 1 | Out-Null
  Add-Bar $slide 526 192 36 3 $BLUE
  Add-Text $slide ("Цель — разработать клиентское веб-приложение для управления личными задачами.`r`n`r`n" +
    "•  CRUD и атрибуты задачи`r`n" +
    "•  поиск, фильтры, сортировка`r`n" +
    "•  localStorage и обработка ошибок`r`n" +
    "•  адаптивность от 320 px`r`n" +
    "•  автоматические тесты") 526 214 350 230 14 $false $TEXT 1 | Out-Null

  Add-Card $slide 50 488 860 36 $BLUE_LIGHT $BLUE_LIGHT | Out-Null
  Add-Text $slide "Результат: готовый инструмент без сервера, регистрации и установки" 70 496 820 22 14 $true $BLUE 1 | Out-Null

  # ---------------------------------------------------------------- Slide 3
  $slide = $presentation.Slides.Add(3, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "АНАЛИЗ" "Аналоги и требования к системе"

  $cards = @(
    @("Todoist", "Мощный сервис, но подписка и хранение на сервере"),
    @("Trello", "Канбан-доски избыточны для линейного списка"),
    @("Microsoft To Do", "Привязка к учётной записи Microsoft"),
    @("Google Tasks", "Минимум приоритизации и поиска")
  )
  $positions = @(@(50, 140), @(50, 268), @(50, 396), @(50, 420))
  $positions = @(@(50, 140), @(50, 268), @(280, 140), @(280, 268))
  for ($i = 0; $i -lt 4; $i++) {
    $left = $positions[$i][0]
    $top = $positions[$i][1]
    Add-Card $slide $left $top 210 112 $LIGHT | Out-Null
    Add-Text $slide $cards[$i][0] ($left + 18) ($top + 14) 176 24 15 $true $TEXT 1 | Out-Null
    Add-Text $slide $cards[$i][1] ($left + 18) ($top + 42) 176 62 11 $false $MUTED 1 | Out-Null
  }
  Add-Text $slide "Общие ограничения: регистрация, сеть, передача данных на сервер" 50 398 440 44 12 $false $MUTED 1 | Out-Null

  Add-Card $slide 520 140 390 302 $GREEN_LIGHT $GREEN | Out-Null
  Add-Text $slide "Наше решение" 546 162 340 28 20 $true $GREEN 1 | Out-Null
  Add-Bar $slide 546 192 36 3 $GREEN
  Add-Text $slide ("•  полностью клиентское приложение`r`n`r`n" +
    "•  без регистрации и сетевых запросов`r`n`r`n" +
    "•  данные остаются в браузере`r`n`r`n" +
    "•  открывается по file:// и с сервера`r`n`r`n" +
    "•  прозрачный код на чистом JavaScript") 546 214 340 210 14 $false $TEXT 1 | Out-Null

  Add-Text $slide "20" 520 462 80 44 30 $true $BLUE 2 | Out-Null
  Add-Text $slide "функциональных`r`nтребований" 610 462 130 44 11 $false $MUTED 1 | Out-Null
  Add-Text $slide "13" 750 462 80 44 30 $true $BLUE 2 | Out-Null
  Add-Text $slide "нефункциональных`r`nтребований" 840 462 120 44 11 $false $MUTED 1 | Out-Null

  # ---------------------------------------------------------------- Slide 4
  $slide = $presentation.Slides.Add(4, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "АРХИТЕКТУРА" "MVC, чистые функции и локальное хранение"

  Add-Text $slide ("Model  —  Task, валидация, CRUD, статистика`r`n`r`n" +
    "Query  —  поиск, фильтрация, сортировка`r`n`r`n" +
    "View  —  DOM, карточки, диалоги, уведомления`r`n`r`n" +
    "Controller  —  события и сценарии`r`n`r`n" +
    "Storage  —  JSON, версия схемы, ошибки`r`n`r`n" +
    "Экспорт модулей  —  браузер и Node.js") 50 146 330 300 13 $false $TEXT 1 | Out-Null

  Add-Card $slide 400 136 510 330 $LIGHT | Out-Null
  Add-ImageFit $slide (Join-Path $diagrams "architecture.png") 410 146 490 310 | Out-Null
  Add-Text $slide "Данные не покидают браузер пользователя" 400 478 510 20 11 $false $MUTED 2 | Out-Null

  # ---------------------------------------------------------------- Slide 5
  $slide = $presentation.Slides.Add(5, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "РЕАЛИЗАЦИЯ" "Все обязательные функции работают"

  Add-Card $slide 50 140 400 344 $LIGHT | Out-Null
  Add-ImageFit $slide (Join-Path $shots "01-main-desktop.png") 62 152 376 320 | Out-Null

  Add-Text $slide ("•  создание, просмотр, редактирование, удаление`r`n`r`n" +
    "•  название, описание, срок, приоритет, статус`r`n`r`n" +
    "•  поиск без учёта регистра и буквы «ё»`r`n`r`n" +
    "•  фильтры по статусу и приоритету`r`n`r`n" +
    "•  сортировка по сроку, приоритету, названию`r`n`r`n" +
    "•  счётчики и подсветка просрочки`r`n`r`n" +
    "•  экспорт и импорт JSON") 480 148 440 300 13 $false $TEXT 1 | Out-Null

  Add-Text $slide "Изменения сохраняются автоматически в localStorage" 480 468 440 24 12 $true $BLUE 1 | Out-Null

  # ---------------------------------------------------------------- Slide 6
  $slide = $presentation.Slides.Add(6, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "ТЕСТИРОВАНИЕ" "57 автотестов и 22 системных сценария"

  $metrics = @(
    @("57", "автотестов"),
    @("22", "сценария"),
    @("3", "разрешения"),
    @("0", "ошибок в консоли")
  )
  for ($i = 0; $i -lt 4; $i++) {
    $left = 50 + $i * 218
    Add-Card $slide $left 140 200 96 $LIGHT | Out-Null
    Add-Text $slide $metrics[$i][0] $left 154 200 40 28 $true $BLUE 2 | Out-Null
    Add-Text $slide $metrics[$i][1] $left 196 200 22 11 $false $MUTED 2 | Out-Null
  }

  Add-Text $slide "Что проверено" 50 264 300 24 17 $true $TEXT 1 | Out-Null
  Add-Bar $slide 50 292 36 3 $BLUE
  Add-Text $slide ("•  модель, валидация, нормализация`r`n" +
    "•  поиск, фильтры, сортировка`r`n" +
    "•  сохранение и повторная загрузка`r`n" +
    "•  импорт и экспорт резервной копии`r`n" +
    "•  повреждённые данные и квота`r`n" +
    "•  ширина 320, 768 и 1280 px`r`n" +
    "•  клавиатура, Escape, Ctrl+K") 50 306 420 180 13 $false $TEXT 1 | Out-Null

  Add-Card $slide 530 264 380 180 $GREEN_LIGHT $GREEN | Out-Null
  Add-Text $slide "57 / 57" 550 282 340 44 28 $true $GREEN 2 | Out-Null
  Add-Text $slide "автоматических тестов пройдено" 550 330 340 22 13 $false $GREEN 2 | Out-Null
  Add-Text $slide "22 / 22" 550 362 340 36 22 $true $GREEN 2 | Out-Null
  Add-Text $slide "системных сценария выполнено" 550 396 340 20 12 $false $GREEN 2 | Out-Null

  Add-Text $slide "Ошибок JavaScript в консоли не обнаружено" 50 470 600 24 13 $true $BLUE 1 | Out-Null

  # ---------------------------------------------------------------- Slide 7
  $slide = $presentation.Slides.Add(7, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $WHITE
  Add-Header $slide "ИТОГИ" "Цель курсового проекта достигнута"

  Add-Card $slide 50 140 270 230 $GREEN_LIGHT $GREEN | Out-Null
  Add-Text $slide "Реализовано" 72 158 226 26 17 $true $GREEN 1 | Out-Null
  Add-Text $slide ("•  CRUD и атрибуты`r`n`r`n" +
    "•  поиск, фильтры, сортировка`r`n`r`n" +
    "•  localStorage и JSON`r`n`r`n" +
    "•  адаптивность от 320 px`r`n`r`n" +
    "•  57 автотестов") 72 192 226 170 12 $false $TEXT 1 | Out-Null

  Add-Card $slide 345 140 270 230 $LIGHT | Out-Null
  Add-Text $slide "Ограничения" 367 158 226 26 17 $true $TEXT 1 | Out-Null
  Add-Text $slide ("•  нет синхронизации`r`n`r`n" +
    "•  квота localStorage`r`n`r`n" +
    "•  данные привязаны к браузеру`r`n`r`n" +
    "•  один пользователь") 367 192 226 170 12 $false $TEXT 1 | Out-Null

  Add-Card $slide 640 140 270 230 $BLUE_LIGHT $BLUE | Out-Null
  Add-Text $slide "Развитие" 662 158 226 26 17 $true $BLUE 1 | Out-Null
  Add-Text $slide ("•  серверная синхронизация`r`n`r`n" +
    "•  напоминания и повторы`r`n`r`n" +
    "•  теги и проекты`r`n`r`n" +
    "•  тёмная тема и PWA") 662 192 226 170 12 $false $TEXT 1 | Out-Null

  Add-Text $slide "Спасибо за внимание!" 50 410 860 50 32 $true $NAVY 2 | Out-Null
  Add-Text $slide "Готов ответить на вопросы" 50 466 860 24 14 $false $MUTED 2 | Out-Null

  # Slide 2 has a full-width result bar at the bottom, so its number is placed in the header area.
  Add-Text $presentation.Slides.Item(2) "2 / 7" 860 32 50 18 10 $false $MUTED 3 | Out-Null

  # Footers for the remaining content slides.
  for ($i = 3; $i -le 7; $i++) {
    Add-Footer $presentation.Slides.Item($i) $i
  }

  if (Test-Path $OutPath) { Remove-Item $OutPath -Force }
  $presentation.SaveAs($OutPath, 24)
  $presentation.Close()
  Write-Output "OK: $OutPath"
}
finally {
  $powerPoint.Quit()
  [System.Runtime.Interopservices.Marshal]::ReleaseComObject($powerPoint) | Out-Null
}
