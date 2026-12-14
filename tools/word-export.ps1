param(
  [Parameter(Mandatory = $true)][string]$HtmlPath,
  [Parameter(Mandatory = $true)][string]$DocxPath,
  [string]$PdfPath = ""
)

$ErrorActionPreference = "Stop"
$word = $null
$doc = $null

try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0

  $doc = $word.Documents.Open($HtmlPath, $false, $false)

  # Page setup: A4, margins 30/15/20/20 mm.
  $page = $doc.PageSetup
  $page.PaperSize = 7
  $page.TopMargin = $word.CentimetersToPoints(2.0)
  $page.BottomMargin = $word.CentimetersToPoints(2.0)
  $page.LeftMargin = $word.CentimetersToPoints(3.0)
  $page.RightMargin = $word.CentimetersToPoints(1.5)
  $page.HeaderDistance = $word.CentimetersToPoints(1.25)
  $page.FooterDistance = $word.CentimetersToPoints(1.25)

  # Normal style: Times New Roman 12, 1.5 spacing, first line 1.25 cm, justify.
  $normal = $doc.Styles.Item(-1)
  $normal.Font.Name = "Times New Roman"
  $normal.Font.Size = 12
  $normal.ParagraphFormat.LineSpacingRule = 1
  $normal.ParagraphFormat.FirstLineIndent = $word.CentimetersToPoints(1.25)
  $normal.ParagraphFormat.Alignment = 3
  $normal.ParagraphFormat.SpaceBefore = 0
  $normal.ParagraphFormat.SpaceAfter = 0
  $normal.ParagraphFormat.WidowControl = -1

  $h1 = $doc.Styles.Item(-2)
  $h1.Font.Name = "Times New Roman"
  $h1.Font.Size = 14
  $h1.Font.Bold = $true
  $h1.ParagraphFormat.Alignment = 1
  $h1.ParagraphFormat.FirstLineIndent = 0
  $h1.ParagraphFormat.LineSpacingRule = 1
  $h1.ParagraphFormat.SpaceBefore = 12
  $h1.ParagraphFormat.SpaceAfter = 12
  $h1.ParagraphFormat.KeepWithNext = $true

  $h2 = $doc.Styles.Item(-3)
  $h2.Font.Name = "Times New Roman"
  $h2.Font.Size = 14
  $h2.Font.Bold = $true
  $h2.ParagraphFormat.Alignment = 0
  $h2.ParagraphFormat.FirstLineIndent = $word.CentimetersToPoints(1.25)
  $h2.ParagraphFormat.LineSpacingRule = 1
  $h2.ParagraphFormat.SpaceBefore = 12
  $h2.ParagraphFormat.SpaceAfter = 6
  $h2.ParagraphFormat.KeepWithNext = $true

  # Page number in header, centered; no number on the title page.
  $section = $doc.Sections.Item(1)
  $section.PageSetup.DifferentFirstPageHeaderFooter = $true
  $header = $section.Headers.Item(1)
  $header.Range.Text = ""
  $header.Range.ParagraphFormat.Alignment = 1
  $header.Range.ParagraphFormat.FirstLineIndent = 0
  $header.Range.ParagraphFormat.LineSpacingRule = 0
  $header.Range.Font.Name = "Times New Roman"
  $header.Range.Font.Size = 11.5
  $header.Range.Fields.Add($header.Range, 33) | Out-Null

  # Remove page-break paragraphs imported from HTML: they leave blank pages
  # and interfere with the table of contents placement.
  for ($i = $doc.Paragraphs.Count; $i -ge 1; $i--) {
    $paragraph = $doc.Paragraphs.Item($i)
    if ($paragraph.Style.NameLocal -like "page-break*") {
      $paragraph.Range.Delete() | Out-Null
    }
  }

  # Remove the [[TOC]] marker paragraph.
  $markerRange = $doc.Content
  $markerRange.Find.ClearFormatting()
  if ($markerRange.Find.Execute("[[TOC]]")) {
    $markerRange.Paragraphs.Item(1).Range.Delete() | Out-Null
  }

  # Every top-level heading starts on a new page.
  foreach ($paragraph in $doc.Paragraphs) {
    if ($paragraph.OutlineLevel -eq 1) {
      $paragraph.Format.PageBreakBefore = $true
    }
  }

  # The assignment page also starts on a new page.
  foreach ($paragraph in $doc.Paragraphs) {
    if ($paragraph.Style.NameLocal -like "assign-title*") {
      $paragraph.Format.PageBreakBefore = $true
      break
    }
  }

  # The contents title also starts on a new page.
  $tocTitle = $null
  foreach ($paragraph in $doc.Paragraphs) {
    if ($paragraph.Style.NameLocal -like "toc-title*") {
      $tocTitle = $paragraph
      $tocTitle.Format.PageBreakBefore = $true
      break
    }
  }

  # Insert the table of contents right after the "РЎРћР”Р•Р Р–РђРќРР•" title.
  if ($tocTitle -ne $null) {
    $tocTitle.Range.InsertParagraphAfter()
    $tocParagraph = $tocTitle.Next()
    $tocParagraph.Format.PageBreakBefore = $false
    $tocRange = $tocParagraph.Range
    $doc.TablesOfContents.Add($tocRange, $true, 1, 2, $false, "", $true, $true, "", $true) | Out-Null
  }

  # Contents styles: Times New Roman 12, 1.5 spacing.
  foreach ($style in $doc.Styles) {
    if ($style.NameLocal -like "TOC*") {
      $style.Font.Name = "Times New Roman"
      $style.Font.Size = 12
      $style.ParagraphFormat.LineSpacingRule = 1
      $style.ParagraphFormat.SpaceAfter = 0
      $style.ParagraphFormat.FirstLineIndent = 0
    }
  }

  # Format all data tables.
  for ($i = 1; $i -le $doc.Tables.Count; $i++) {
    $table = $doc.Tables.Item($i)
    $table.Range.Font.Name = "Times New Roman"
    $table.Range.Font.Size = 10.5
    $table.Range.ParagraphFormat.LineSpacingRule = 0
    $table.Range.ParagraphFormat.FirstLineIndent = 0
    $table.Range.ParagraphFormat.SpaceAfter = 0
    $table.Range.ParagraphFormat.Alignment = 0
    $table.Borders.InsideLineStyle = 1
    $table.Borders.OutsideLineStyle = 1
    $table.Rows.Item(1).HeadingFormat = $true
    $table.Rows.Item(1).Range.Font.Bold = $true
    $table.Rows.AllowBreakAcrossPages = $false
    $table.PreferredWidthType = 2
    $table.PreferredWidth = 100
    $table.AutoFitBehavior(2)
  }

  # Align list items: marker at 1.25 cm, text at 1.85 cm.
  foreach ($paragraph in $doc.Paragraphs) {
    if ($paragraph.Range.ListFormat.ListType -ne 0) {
      $paragraph.Range.ParagraphFormat.LeftIndent = $word.CentimetersToPoints(1.85)
      $paragraph.Range.ParagraphFormat.FirstLineIndent = $word.CentimetersToPoints(-0.6)
    }
  }

  # Limit image widths so screenshots fit the page.
  foreach ($shape in $doc.InlineShapes) {
    $maxWidth = $word.CentimetersToPoints(15.5)
    if ($shape.Width -gt $maxWidth) {
      $shape.LockAspectRatio = -1
      $shape.Width = $maxWidth
    }
  }

  $doc.Fields.Update() | Out-Null
  if ($doc.TablesOfContents.Count -gt 0) {
    $doc.TablesOfContents.Item(1).Update()
  }
  $doc.Repaginate()

  if (Test-Path $DocxPath) { Remove-Item $DocxPath -Force }
  $doc.SaveAs2($DocxPath, 16)

  if ($PdfPath -ne "") {
    if (Test-Path $PdfPath) { Remove-Item $PdfPath -Force }
    $doc.SaveAs2($PdfPath, 17)
  }

  $doc.Close(0)
  $doc = $null
  $word.Quit()
  $word = $null
  Write-Output "OK"
}
finally {
  if ($doc -ne $null) {
    try { $doc.Close(0) } catch { }
  }
  if ($word -ne $null) {
    try { $word.Quit() } catch { }
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
  }
}

