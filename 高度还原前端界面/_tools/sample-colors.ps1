Add-Type -AssemblyName System.Drawing
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$img = [System.Drawing.Image]::FromFile((Join-Path $dir 'ref3.jpg'))
Write-Output ("size: " + $img.Width + "x" + $img.Height)
$bmp = New-Object System.Drawing.Bitmap($img)

$points = @(
    @(770, 35, 'hero-sky'),
    @(120, 300, 'hero-left-mountain'),
    @(770, 200, 'hero-title-behind'),
    @(1430, 120, 'search-box-bg'),
    @(1500, 120, 'register-btn'),
    @(150, 330, 'cat-card-bg'),
    @(170, 470, 'filter-tab-active'),
    @(120, 560, 'filter-panel-bg'),
    @(760, 600, 'map-green'),
    @(1230, 470, 'platform-data-bg'),
    @(1250, 680, 'news-area'),
    @(1300, 830, 'ai-card-bg'),
    @(100, 980, 'page-bg'),
    @(700, 960, 'entry-card-bg'),
    @(60, 60, 'nav-area'),
    @(1480, 300, 'right-poem-area')
)
foreach ($p in $points) {
    $x = [int]$p[0]; $y = [int]$p[1]; $name = [string]$p[2]
    if ($x -lt $bmp.Width -and $y -lt $bmp.Height) {
        $c = $bmp.GetPixel($x, $y)
        $hex = '#' + $c.R.ToString('X2') + $c.G.ToString('X2') + $c.B.ToString('X2')
        Write-Output ("{0,-20} {1}" -f $name, $hex)
    }
}

# scan a horizontal strip on register button for its dominant color
$colors = @{}
for ($x = 1450; $x -lt 1530; $x += 2) {
    for ($y = 100; $y -lt 140; $y += 2) {
        $c = $bmp.GetPixel($x, $y)
        $key = ('#' + $c.R.ToString('X2') + $c.G.ToString('X2') + $c.B.ToString('X2'))
        if ($colors.ContainsKey($key)) { $colors[$key]++ } else { $colors[$key] = 1 }
    }
}
Write-Output '--- register-btn dominant ---'
$colors.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 5 | ForEach-Object { Write-Output ("{0} {1}" -f $_.Key, $_.Value) }

$bmp.Dispose()
$img.Dispose()
