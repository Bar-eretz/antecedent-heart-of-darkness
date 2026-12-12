Add-Type -AssemblyName System.Drawing

$artifactDir = "C:\Users\chalo\.gemini\antigravity\brain\bea38168-f73f-4199-8da2-88bc44ef9e40"
$portraitsDir = "D:\antecedent-works\heart-of-darkness\app\public\assets\portraits"
$scenesDir = "D:\antecedent-works\heart-of-darkness\app\public\assets\scenes"
New-Item -ItemType Directory -Force -Path $portraitsDir | Out-Null
New-Item -ItemType Directory -Force -Path $scenesDir | Out-Null

# 1. Process transparent 2D character portraits (4-border BFS flood-fill preserving interior ivory faces/collars)
$portraitMapping = @{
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
  "aunt_tea_"               = "aunt-tea.png"
  "swede_captain_"          = "swede-captain.png"
}

foreach ($prefix in $portraitMapping.Keys) {
  $outPath = Join-Path $portraitsDir $portraitMapping[$prefix]
  $srcFile = Get-ChildItem -Path $artifactDir -Filter "$prefix*.jpg" | Select-Object -First 1
  if (-not $srcFile) { continue }
  # Skip re-processing existing portraits if already present and newer
  if ((Test-Path $outPath) -and ((Get-Item $outPath).LastWriteTime -gt $srcFile.LastWriteTime)) {
    continue
  }

  $srcBmp = [System.Drawing.Bitmap]::FromFile($srcFile.FullName)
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

  for ($x = 0; $x -lt $targetW; $x++) {
    $queue.Enqueue($x); $visited[$x] = $true
    $bot = ($targetH - 1) * $targetW + $x
    $queue.Enqueue($bot); $visited[$bot] = $true
  }
  for ($y = 1; $y -lt ($targetH - 1); $y++) {
    $left = $y * $targetW
    $queue.Enqueue($left); $visited[$left] = $true
    $right = $y * $targetW + ($targetW - 1)
    $queue.Enqueue($right); $visited[$right] = $true
  }

  while ($queue.Count -gt 0) {
    $idx = $queue.Dequeue()
    $off = $idx * 4
    $lum = ($pixels[$off + 2] * 0.299) + ($pixels[$off + 1] * 0.587) + ($pixels[$off] * 0.114)
    if ($lum -lt 236) { continue }
    $pixels[$off + 3] = 0
    $px = $idx % $targetW
    $py = [int][Math]::Floor($idx / $targetW)
    if ($px -gt 0) { $n = $idx - 1; if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) } }
    if ($px -lt ($targetW - 1)) { $n = $idx + 1; if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) } }
    if ($py -gt 0) { $n = $idx - $targetW; if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) } }
    if ($py -lt ($targetH - 1)) { $n = $idx + $targetW; if (-not $visited[$n]) { $visited[$n] = $true; $queue.Enqueue($n) } }
  }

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
      $t = [Math]::Min(1.0, [Math]::Max(0.0, $lum / 255.0))
      $pixels[$off + 2] = [byte](27 + $t * (243 - 27))
      $pixels[$off + 1] = [byte](21 + $t * (234 - 21))
      $pixels[$off]     = [byte](17 + $t * (216 - 17))
      $pixels[$off + 3] = [byte]([Math]::Round($alpha * $vFade))
    }
  }

  [System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $data.Scan0, $byteCount)
  $bmp.UnlockBits($data)
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "Processed portrait $($portraitMapping[$prefix])"
}

# 2. Upgraded Kurtz Torchbearer woodcut plate
$torchSrc = Get-ChildItem -Path $artifactDir -Filter "kurtz_torchbearer_plate_*.jpg" | Select-Object -First 1
if ($torchSrc) {
  $srcBmp = [System.Drawing.Bitmap]::FromFile($torchSrc.FullName)
  $bmp = New-Object System.Drawing.Bitmap(720, 960)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($srcBmp, 0, 0, 720, 960)
  $g.Dispose(); $srcBmp.Dispose()
  $torchOut = Join-Path $portraitsDir "kurtz-torchbearer-raw.jpg"
  $bmp.Save($torchOut, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $bmp.Dispose()
  Write-Output "Updated kurtz-torchbearer-raw.jpg"
}

# 3. Process 16:9 Environmental Woodcut Scene Plates (1280x720)
$scenePrefixes = @(
  "scene_01_nellie_thames",
  "scene_02_roman_britain",
  "scene_04_fresleven_grass",
  "scene_05_brussels_anteroom",
  "scene_06_company_office",
  "scene_07_doctors_study",
  "scene_08_aunts_parlour",
  "scene_11_matadi_boiler",
  "scene_12_chain_gang",
  "scene_13_grove_of_death",
  "scene_14_accountant_hut",
  "scene_15_caravan_trail",
  "scene_17_manager_hut",
  "scene_19_brickmaker_cabin",
  "scene_20_upriver_moonlight"
)

foreach ($sp in $scenePrefixes) {
  $src = Get-ChildItem -Path $artifactDir -Filter "$sp*.jpg" | Select-Object -First 1
  if (-not $src) {
    Write-Warning "Missing scene plate $sp"
    continue
  }
  $srcBmp = [System.Drawing.Bitmap]::FromFile($src.FullName)
  $bmp = New-Object System.Drawing.Bitmap(1280, 720)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($srcBmp, 0, 0, 1280, 720)
  $g.Dispose(); $srcBmp.Dispose()
  $outPath = Join-Path $scenesDir "$sp.jpg"
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $bmp.Dispose()
  Write-Output "Saved scene plate $sp.jpg"
}

# Copy Wikimedia 1887 Congo chart as scene_03_map_snake.jpg
Copy-Item "D:\antecedent-works\heart-of-darkness\app\public\assets\archival\congo-map-1887.jpg" (Join-Path $scenesDir "scene_03_map_snake.jpg") -Force
Write-Output "Copied Wikimedia 1887 Congo map to scene_03_map_snake.jpg"

# 4. Process Transparent Diorama Foreground & River Woodcut Layers -> app/public/assets/layers/*.png
$layersDir = "D:\antecedent-works\heart-of-darkness\app\public\assets\layers"
if (-not (Test-Path $layersDir)) { New-Item -ItemType Directory -Path $layersDir -Force | Out-Null }

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class WoodcutLayerProcessor {
  public static void ProcessLayer(string srcPath, string dstPath, int targetW, int targetH, bool centerSeeds, bool bowSeeds) {
    using (var raw = new Bitmap(srcPath)) {
      int w = targetW;
      int h = targetH;
      if (w <= 0 || h <= 0) {
        double scale = Math.Min(900.0 / raw.Width, 900.0 / raw.Height);
        if (scale > 1.0) scale = 1.0;
        w = Math.Max(1, (int)Math.Round(raw.Width * scale));
        h = Math.Max(1, (int)Math.Round(raw.Height * scale));
      }

      using (var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(bmp)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.SmoothingMode = SmoothingMode.HighQuality;
          g.DrawImage(raw, 0, 0, w, h);
        }

        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);

        bool[] visited = new bool[w * h];
        var queue = new Queue<int>(w * 4);

        Func<int, double> lumAt = (int idx) => {
          int off = idx * 4;
          return 0.299 * buf[off + 2] + 0.587 * buf[off + 1] + 0.114 * buf[off];
        };

        Action<int, int> trySeed = (int sx, int sy) => {
          if (sx < 0 || sx >= w || sy < 0 || sy >= h) return;
          int idx = sy * w + sx;
          if (visited[idx]) return;
          if (lumAt(idx) >= 224.0) {
            visited[idx] = true;
            queue.Enqueue(idx);
          }
        };

        for (int x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
        for (int y = 0; y < h; y++) { trySeed(0, y); trySeed(w - 1, y); }

        if (centerSeeds) {
          trySeed(w / 2, h / 2);
          trySeed(w / 2, (int)(h * 0.35));
          trySeed(w / 2, (int)(h * 0.65));
          trySeed((int)(w * 0.35), h / 2);
          trySeed((int)(w * 0.65), h / 2);
        }
        if (bowSeeds) {
          trySeed(w / 2, 10);
          trySeed(w / 2, (int)(h * 0.25));
          trySeed(w / 4, (int)(h * 0.2));
          trySeed((int)(3 * w / 4), (int)(h * 0.2));
        }

        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };

        while (queue.Count > 0) {
          int cur = queue.Dequeue();
          int cx = cur % w;
          int cy = cur / w;
          int off = cur * 4;
          double lum = 0.299 * buf[off + 2] + 0.587 * buf[off + 1] + 0.114 * buf[off];

          if (lum >= 240.0) {
            buf[off + 3] = 0;
          } else {
            double alphaRatio = Math.Max(0.0, Math.Min(1.0, (240.0 - lum) / 28.0));
            buf[off + 3] = (byte)Math.Round(alphaRatio * 255.0);
          }

          if (lum >= 222.0) {
            for (int d = 0; d < 4; d++) {
              int nx = cx + dx[d];
              int ny = cy + dy[d];
              if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
              int nidx = ny * w + nx;
              if (visited[nidx]) continue;
              if (lumAt(nidx) >= 214.0) {
                visited[nidx] = true;
                queue.Enqueue(nidx);
              }
            }
          }
        }

        Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        bmp.UnlockBits(data);
        bmp.Save(dstPath, ImageFormat.Png);
      }
    }
  }
}
"@

$layerSpecs = @(
  @{ prefix = "fg_ship_rigging_"; out = "fg-ship-rigging.png"; w = 1280; h = 720; center = $true; bow = $false },
  @{ prefix = "fg_victorian_arch_"; out = "fg-victorian-arch.png"; w = 1280; h = 720; center = $true; bow = $false },
  @{ prefix = "fg_jungle_lianas_"; out = "fg-jungle-lianas.png"; w = 1280; h = 720; center = $true; bow = $false },
  @{ prefix = "fg_cabin_frame_"; out = "fg-cabin-frame.png"; w = 1280; h = 720; center = $true; bow = $false },
  @{ prefix = "fg_marsh_reeds_"; out = "fg-marsh-reeds.png"; w = 1280; h = 720; center = $true; bow = $false },
  @{ prefix = "river_bow_steamer_"; out = "river-bow-steamer.png"; w = 1280; h = 720; center = $false; bow = $true },
  @{ prefix = "river_tree_palm_"; out = "river-tree-palm.png"; w = 0; h = 0; center = $false; bow = $false },
  @{ prefix = "river_tree_canopy_"; out = "river-tree-canopy.png"; w = 0; h = 0; center = $false; bow = $false },
  @{ prefix = "river_tree_mangrove_"; out = "river-tree-mangrove.png"; w = 0; h = 0; center = $false; bow = $false },
  @{ prefix = "river_gunboat_woodcut_"; out = "river-gunboat-woodcut.png"; w = 0; h = 0; center = $false; bow = $false },
  @{ prefix = "river_wreck_woodcut_"; out = "river-wreck-woodcut.png"; w = 0; h = 0; center = $false; bow = $false },
  @{ prefix = "river_fire_shed_woodcut_"; out = "river-fire-shed-woodcut.png"; w = 0; h = 0; center = $false; bow = $false }
)

foreach ($spec in $layerSpecs) {
  $src = Get-ChildItem -Path $artifactDir -Filter "$($spec.prefix)*.jpg" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $src) {
    Write-Warning "Missing layer image $($spec.prefix)"
    continue
  }
  $dstPath = Join-Path $layersDir $spec.out
  [WoodcutLayerProcessor]::ProcessLayer($src.FullName, $dstPath, $spec.w, $spec.h, $spec.center, $spec.bow)
  Write-Output "Saved transparent layer $($spec.out) from $($src.Name)"
}
