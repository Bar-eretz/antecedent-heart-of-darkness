Add-Type -AssemblyName System.Drawing

$artifactDir = "C:\Users\chalo\.gemini\antigravity\brain\bea38168-f73f-4199-8da2-88bc44ef9e40"
$outDir = "D:\antecedent-works\heart-of-darkness\app\public\assets\portraits"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$mapping = @{
  "marlow_calm_"            = "marlow-calm.png"
  "marlow_haunted_"         = "marlow-haunted.png"
  "knitting_women_knitting_" = "knitting-women-knitting.png"
  "knitting_women_gaze_"    = "knitting-women-gaze.png"
  "doctor_measuring_"       = "doctor-measuring.png"
  "doctor_warning_"         = "doctor-warning.png"
  "accountant_immaculate_"  = "accountant-immaculate.png"
  "accountant_annoyed_"     = "accountant-annoyed.png"
  "manager_hollow_"         = "manager-hollow.png"
  "manager_calculating_"    = "manager-calculating.png"
  "brickmaker_flattering_"  = "brickmaker-flattering.png"
  "brickmaker_probing_"     = "brickmaker-probing.png"
}

foreach ($prefix in $mapping.Keys) {
  $srcFile = Get-ChildItem -Path $artifactDir -Filter "$prefix*.jpg" | Select-Object -First 1
  if (-not $srcFile) {
    Write-Warning "Missing file for prefix $prefix"
    continue
  }

  $srcBmp = [System.Drawing.Bitmap]::FromFile($srcFile.FullName)
  # Resize cleanly to max height 960 for crisp fast web loading
  $targetH = 960
  $targetW = [int]([Math]::Round($srcBmp.Width * ($targetH / [double]$srcBmp.Height)))
  $bmp = New-Object System.Drawing.Bitmap($targetW, $targetH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($srcBmp, 0, 0, $targetW, $targetH)
  $g.Dispose()
  $srcBmp.Dispose()

  $rect = New-Object System.Drawing.Rectangle(0, 0, $targetW, $targetH)
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $byteCount = $data.Stride * $targetH
  $pixels = New-Object byte[] $byteCount
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $pixels, 0, $byteCount)

  $total = $targetW * $targetH
  $visited = New-Object bool[] $total
  $queue = New-Object System.Collections.Generic.Queue[int]

  # Seed flood fill from all 4 outer borders
  for ($x = 0; $x -lt $targetW; $x++) {
    $queue.Enqueue($x)
    $visited[$x] = $true
    $bot = ($targetH - 1) * $targetW + $x
    $queue.Enqueue($bot)
    $visited[$bot] = $true
  }
  for ($y = 1; $y -lt ($targetH - 1); $y++) {
    $left = $y * $targetW
    $queue.Enqueue($left)
    $visited[$left] = $true
    $right = $y * $targetW + ($targetW - 1)
    $queue.Enqueue($right)
    $visited[$right] = $true
  }

  while ($queue.Count -gt 0) {
    $idx = $queue.Dequeue()
    $off = $idx * 4
    $b = $pixels[$off]
    $gVal = $pixels[$off + 1]
    $r = $pixels[$off + 2]
    $lum = ($r * 0.299) + ($gVal * 0.587) + ($b * 0.114)
    if ($lum -lt 236) { continue }

    # Transparent exterior paper
    $pixels[$off + 3] = 0

    $px = $idx % $targetW
    $py = [int][Math]::Floor($idx / $targetW)

    if ($px -gt 0) {
      $n = $idx - 1
      if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) }
    }
    if ($px -lt ($targetW - 1)) {
      $n = $idx + 1
      if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) }
    }
    if ($py -gt 0) {
      $n = $idx - $targetW
      if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) }
    }
    if ($py -lt ($targetH - 1)) {
      $n = $idx + $targetW
      if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) }
    }
  }

  # Feather bottom 8% vignette smoothly into transparency + neutralize RGB to crisp monochrome ink/vellum
  $featherStart = [int]($targetH * 0.88)
  for ($y = 0; $y -lt $targetH; $y++) {
    $vFade = 1.0
    if ($y -gt $featherStart) {
      $vFade = [Math]::Max(0.0, 1.0 - (($y - $featherStart) / [double]($targetH - $featherStart)))
    }
    for ($x = 0; $x -lt $targetW; $x++) {
      $off = ($y * $targetW + $x) * 4
      $alpha = $pixels[$off + 3]
      if ($alpha -eq 0) { continue }
      $lum = ($pixels[$off + 2] * 0.299) + ($pixels[$off + 1] * 0.587) + ($pixels[$off] * 0.114)
      # Map white paper to warm parchment ivory (#F3EAD8) and black ink to walnut-lampblack (#1B1511)
      $t = [Math]::Min(1.0, [Math]::Max(0.0, $lum / 255.0))
      $pixels[$off + 2] = [byte](27 + $t * (243 - 27))
      $pixels[$off + 1] = [byte](21 + $t * (234 - 21))
      $pixels[$off]     = [byte](17 + $t * (216 - 17))
      $pixels[$off + 3] = [byte]([Math]::Round($alpha * $vFade))
    }
  }

  [System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $data.Scan0, $byteCount)
  $bmp.UnlockBits($data)

  $outPath = Join-Path $outDir $mapping[$prefix]
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "Processed $($mapping[$prefix]) -> $((Get-Item $outPath).Length) bytes"
}

# Generate Kurtz's Torchbearer Woodcut Oil-Sketch Plate (1890s Frans Masereel woodcut style)
$kw = 600
$kh = 800
$kbmp = New-Object System.Drawing.Bitmap($kw, $kh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$kg = [System.Drawing.Graphics]::FromImage($kbmp)
$kg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$kg.Clear([System.Drawing.Color]::FromArgb(255, 20, 17, 15))

# Woodcut cross-hatched nocturnal sky background
$hatchPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 62, 52, 42), 1.5)
for ($i = -$kh; $i -lt ($kw + $kh); $i += 8) {
  $kg.DrawLine($hatchPen, $i, 0, $i - $kh * 0.6, $kh)
}
$hatchPen.Dispose()

# Radiant torchlight gouge rays
$torchX = 395; $torchY = 175
$rayPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(210, 232, 198, 134), 2.2)
for ($a = 0; $a -lt 28; $a++) {
  $ang = ($a / 28.0) * [Math]::PI * 2.0
  $r1 = 22
  $r2 = 75 + (($a % 3) * 45)
  $kg.DrawLine($rayPen, [float]($torchX + [Math]::Cos($ang) * $r1), [float]($torchY + [Math]::Sin($ang) * $r1), [float]($torchX + [Math]::Cos($ang) * $r2), [float]($torchY + [Math]::Sin($ang) * $r2))
}
$rayPen.Dispose()

# Flame (amber-ivory woodcut gouge)
$flameBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 240, 168, 72))
$flamePts = [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF([float]$torchX, [float]($torchY - 62))),
  (New-Object System.Drawing.PointF([float]($torchX + 24), [float]($torchY - 12))),
  (New-Object System.Drawing.PointF([float]($torchX + 10), [float]($torchY + 12))),
  (New-Object System.Drawing.PointF([float]($torchX - 14), [float]($torchY + 10))),
  (New-Object System.Drawing.PointF([float]($torchX - 20), [float]($torchY - 18)))
)
$kg.FillPolygon($flameBrush, $flamePts)
$flameBrush.Dispose()

# Draped blindfolded figure silhouette + lit torch arm
$ivoryBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 236, 224, 198))
$inkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 18, 15, 13))

# Draped robe lit along right torch-facing edge
$robePts = [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(248, 250)),
  (New-Object System.Drawing.PointF(292, 245)),
  (New-Object System.Drawing.PointF(345, 760)),
  (New-Object System.Drawing.PointF(175, 760))
)
$kg.FillPolygon($ivoryBrush, $robePts)
# Shadowed left side of drapery folds
$robeShadow = [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(248, 250)),
  (New-Object System.Drawing.PointF(272, 250)),
  (New-Object System.Drawing.PointF(285, 760)),
  (New-Object System.Drawing.PointF(175, 760))
)
$kg.FillPolygon($inkBrush, $robeShadow)

# Head & blindfold band
$kg.FillEllipse($ivoryBrush, 240, 182, 54, 66)
$kg.FillRectangle($inkBrush, 239, 198, 56, 15) # Blindfold

# Outstretched arm + torch staff
$armPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 236, 224, 198), 14)
$kg.DrawLine($armPen, 286, 272, 392, 220)
$armPen.Dispose()
$staffPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 210, 188, 146), 8)
$kg.DrawLine($staffPen, 388, 265, $torchX, $torchY + 6)
$staffPen.Dispose()

# Gouged woodcut drapery lines
$cutPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 20, 17, 15), 3)
for ($f = 0; $f -lt 5; $f++) {
  $kg.DrawLine($cutPen, 278 + $f * 10, 290, 290 + $f * 11, 750)
}
$cutPen.Dispose()
$ivoryBrush.Dispose()
$inkBrush.Dispose()
$kg.Dispose()

$torchOut = Join-Path $outDir "kurtz-torchbearer-raw.jpg"
$kbmp.Save($torchOut, [System.Drawing.Imaging.ImageFormat]::Jpeg)
$kbmp.Dispose()
Write-Output "Generated kurtz-torchbearer-raw.jpg -> $((Get-Item $torchOut).Length) bytes"
