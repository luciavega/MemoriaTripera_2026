$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$dataPath = Join-Path $repositoryRoot 'biografias.json'
$photoOutput = Join-Path $repositoryRoot 'fotos\optimizadas'
$archiveOutput = Join-Path $photoOutput 'archivo'
$photoManifestPath = Join-Path $repositoryRoot 'biografias_fotos.json'
$resourceOutput = Join-Path $repositoryRoot 'recursos\optimizados'
$personas = Get-Content -Raw -Encoding UTF8 $dataPath | ConvertFrom-Json
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' }

if (-not $jpegCodec) {
    throw 'No está disponible el codificador JPEG de Windows.'
}

New-Item -ItemType Directory -Path $photoOutput, $archiveOutput, $resourceOutput -Force | Out-Null
$created = 0
$archiveCreated = 0
$archivePhotographs = 0
$archiveOriginalBytes = 0L
$archiveOptimizedBytes = 0L
$skippedWebp = 0
$qualityLimitHits = [System.Collections.Generic.List[string]]::new()
$primaryPhotoHashes = [System.Collections.Generic.HashSet[string]]::new(
    [System.StringComparer]::OrdinalIgnoreCase
)
$archivePhotosById = @{}

foreach ($persona in $personas) {
    $originalPath = Join-Path $repositoryRoot ($persona.foto -replace '/', '\')
    if (Test-Path -LiteralPath $originalPath -PathType Leaf) {
        [void]$primaryPhotoHashes.Add(
            (Get-FileHash -LiteralPath $originalPath -Algorithm SHA256).Hash
        )
    }
}

function Get-IdentityTokens([string]$Name) {
    $normalized = $Name.Normalize([System.Text.NormalizationForm]::FormD)
    $normalized = [regex]::Replace($normalized, '\p{Mn}', '').ToLowerInvariant()
    return @(
        $normalized -split '[^a-z0-9]+' |
            Where-Object { $_ -and $_ -notin @('de', 'del', 'la', 'las', 'los', 'y', 'el') }
    )
}

function Get-OrientedImage([string]$Path) {
    $image = [System.Drawing.Image]::FromFile($Path)
    if ($image.PropertyIdList -contains 274) {
        $orientation = [BitConverter]::ToUInt16($image.GetPropertyItem(274).Value, 0)
        switch ($orientation) {
            2 { $image.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX) }
            3 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
            4 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipX) }
            5 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipX) }
            6 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
            7 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipX) }
            8 { $image.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
        }
    }
    return $image
}

function Save-JpegVariant(
    [System.Drawing.Image]$Source,
    [string]$TargetPath,
    [int]$MaximumDimension,
    [long]$MaximumBytes,
    [string]$Label,
    [string]$OriginalPath,
    [bool]$CanCopyOriginal
) {
    $maximumSourceDimension = [Math]::Max($Source.Width, $Source.Height)
    $targetDimension = $MaximumDimension
    $bytes = $null

    do {
        $scale = [Math]::Min(
            1.0,
            $targetDimension / [double]$maximumSourceDimension
        )
        $width = [Math]::Max(1, [int][Math]::Round($Source.Width * $scale))
        $height = [Math]::Max(1, [int][Math]::Round($Source.Height * $scale))
        $bitmap = [System.Drawing.Bitmap]::new($width, $height)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $quality = 84
        try {
            $graphics.DrawImage($Source, 0, 0, $width, $height)
            do {
                $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
                $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
                    [System.Drawing.Imaging.Encoder]::Quality,
                    [long]$quality
                )
                $stream = [System.IO.MemoryStream]::new()
                try {
                    $bitmap.Save($stream, $jpegCodec, $parameters)
                    $bytes = $stream.ToArray()
                }
                finally {
                    $stream.Dispose()
                    $parameters.Dispose()
                }
                if ($bytes.Length -le $MaximumBytes -or $quality -le 52) {
                    break
                }
                $quality -= 4
            } while ($quality -ge 52)
        }
        finally {
            $graphics.Dispose()
            $bitmap.Dispose()
        }

        $originalLength = if ($CanCopyOriginal) {
            (Get-Item -LiteralPath $OriginalPath).Length
        }
        if ($CanCopyOriginal -and
            $maximumSourceDimension -le $MaximumDimension -and
            $originalLength -le $MaximumBytes -and
            ($bytes.Length -gt $MaximumBytes -or $bytes.Length -gt $originalLength)) {
            [System.IO.File]::Copy($OriginalPath, $TargetPath, $true)
            $bytes = [System.IO.File]::ReadAllBytes($TargetPath)
        }
        if ($bytes.Length -gt $MaximumBytes -and
            $targetDimension -gt [int]($MaximumDimension * 0.75)) {
            $targetDimension = [int][Math]::Floor($targetDimension * 0.95)
        }
        else {
            break
        }
    }
    while ($true)

    [System.IO.File]::WriteAllBytes($TargetPath, $bytes)
    if ($bytes.Length -gt $MaximumBytes) {
        $qualityLimitHits.Add(
            ('{0}: {1:N1} KiB at quality {2}, dimension {3}px (target {4:N0} KiB)' -f
                $Label, ($bytes.Length / 1KB), $quality, $targetDimension, ($MaximumBytes / 1KB))
        )
    }
}

function Save-PngVariant(
    [System.Drawing.Image]$Source,
    [string]$TargetPath,
    [int]$MaximumDimension
) {
    $scale = [Math]::Min(
        1.0,
        $MaximumDimension / [double][Math]::Max($Source.Width, $Source.Height)
    )
    $width = [Math]::Max(1, [int][Math]::Round($Source.Width * $scale))
    $height = [Math]::Max(1, [int][Math]::Round($Source.Height * $scale))
    $bitmap = [System.Drawing.Bitmap]::new(
        $width,
        $height,
        [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
    )
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    try {
        $graphics.DrawImage($Source, 0, 0, $width, $height)
        $bitmap.Save($TargetPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
        $graphics.Dispose()
        $bitmap.Dispose()
    }
}

foreach ($persona in $personas) {
    if ($persona.foto -match '\.webp$') {
        $skippedWebp++
        continue
    }

    $sourcePath = Join-Path $repositoryRoot ($persona.foto -replace '/', '\')
    $sourceImage = $null
    $fallbackImage = $null
    $usedFallback = $false
    try {
        try {
            $sourceImage = Get-OrientedImage $sourcePath
        }
        catch {
            $existingLarge = Join-Path $photoOutput ('{0}-1200.jpg' -f $persona.id)
            if (-not (Test-Path -LiteralPath $existingLarge -PathType Leaf)) {
                throw "No se pudo abrir la imagen original y no existe una variante de respaldo: $($_.Exception.Message)"
            }
            Write-Warning "Se usará la variante optimizada existente para $($persona.id): $($_.Exception.Message)"
            $fallbackImage = [System.Drawing.Image]::FromFile($existingLarge)
            $sourceImage = $fallbackImage
            $usedFallback = $true
        }

        $sourceBytes = (Get-Item -LiteralPath $sourcePath).Length
        foreach ($variant in @(
            @{ Width = 600; Limit = 153600 },
            @{ Width = 1200; Limit = 307200 }
        )) {
            $target = Join-Path $photoOutput ('{0}-{1}.jpg' -f $persona.id, $variant.Width)
            $maximumBytes = [Math]::Min([long]$variant.Limit, [long]$sourceBytes)
            Save-JpegVariant $sourceImage $target $variant.Width $maximumBytes $persona.id $sourcePath (-not $usedFallback)
            $created++
        }
    }
    finally {
        if ($fallbackImage) {
            $fallbackImage.Dispose()
        }
        elseif ($sourceImage) {
            $sourceImage.Dispose()
        }
    }
}

$imageFolders = Get-ChildItem -LiteralPath (Join-Path $repositoryRoot 'Biografias') -Directory
foreach ($folder in $imageFolders) {
    $sources = @(
        Get-ChildItem -LiteralPath $folder.FullName -File -Recurse |
            Where-Object { $_.Extension -match '^\.(jpg|jpeg|png)$' } |
            Sort-Object FullName
    )
    if (-not $sources.Count) {
        continue
    }

    $folderTokens = @(Get-IdentityTokens $folder.Name)
    $matches = @(
        foreach ($persona in $personas) {
            $personTokens = @(Get-IdentityTokens $persona.nombre)
            if ($folderTokens.Count -ge 2 -and
                @($folderTokens | Where-Object { $_ -notin $personTokens }).Count -eq 0) {
                $persona
            }
        }
    )

    if ($matches.Count -ne 1) {
        $names = ($matches | ForEach-Object { $_.nombre }) -join '; '
        Write-Warning (
            'Se omite la carpeta "{0}": se encontraron {1} biografías candidatas ({2}). Revisar asociación manual.' -f
                $folder.Name, $matches.Count, $names
        )
        continue
    }

    $persona = $matches[0]
    $photos = [System.Collections.Generic.List[object]]::new()
    $sourceHashes = [System.Collections.Generic.HashSet[string]]::new(
        [System.StringComparer]::OrdinalIgnoreCase
    )
    $photoIndex = 0
    foreach ($source in $sources) {
        $sourceHash = (Get-FileHash -LiteralPath $source.FullName -Algorithm SHA256).Hash
        if ($primaryPhotoHashes.Contains($sourceHash)) {
            Write-Output ('Se excluye duplicado exacto de la foto principal: {0}' -f $source.FullName)
            continue
        }
        if (-not $sourceHashes.Add($sourceHash)) {
            Write-Output ('Se excluye una copia duplicada dentro de la carpeta: {0}' -f $source.FullName)
            continue
        }

        $sourceImage = $null
        try {
            $sourceImage = Get-OrientedImage $source.FullName
            $photoIndex++
            $directory = Join-Path $archiveOutput $persona.id
            New-Item -ItemType Directory -Path $directory -Force | Out-Null
            $baseName = 'foto-{0:D3}' -f $photoIndex
            $thumbnail = Join-Path $directory ($baseName + '-600.jpg')
            $detail = Join-Path $directory ($baseName + '-1200.jpg')
            $sourceBytes = (Get-Item -LiteralPath $source.FullName).Length
            $maximumDimension = [Math]::Max($sourceImage.Width, $sourceImage.Height)

            Save-JpegVariant $sourceImage $thumbnail 600 ([Math]::Min(153600L, $sourceBytes)) `
                $source.FullName $source.FullName ($source.Extension -match '^\.(jpg|jpeg)$')
            $thumbnailInfo = Get-Item -LiteralPath $thumbnail
            $archiveOptimizedBytes += $thumbnailInfo.Length
            $archiveCreated++

            if ($maximumDimension -gt 600) {
                Save-JpegVariant $sourceImage $detail 1200 ([Math]::Min(307200L, $sourceBytes)) `
                    $source.FullName $source.FullName ($source.Extension -match '^\.(jpg|jpeg)$')
                $detailInfo = Get-Item -LiteralPath $detail
                $archiveOptimizedBytes += $detailInfo.Length
                $archiveCreated++
            }
            else {
                $detail = $thumbnail
            }

            $detailSize = Get-OrientedImage $thumbnail
            try {
                $photos.Add(@{
                    origen = 'Biografias/' + $source.FullName.Substring(
                        (Join-Path $repositoryRoot 'Biografias').Length
                    ).TrimStart('\').Replace('\', '/')
                    miniatura = 'fotos/optimizadas/archivo/' + $persona.id + '/' + $baseName + '-600.jpg'
                    detalle = 'fotos/optimizadas/archivo/' + $persona.id + '/' +
                        $baseName + $(if ($maximumDimension -gt 600) { '-1200.jpg' } else { '-600.jpg' })
                    ancho = $detailSize.Width
                    alto = $detailSize.Height
                    alt = ('Fotograf' + [char]0x00ED + 'a de archivo asociada a la biograf' +
                        [char]0x00ED + 'a de ' + $persona.nombre + '.')
                })
                $archivePhotographs++
            }
            finally {
                $detailSize.Dispose()
            }

            $archiveOriginalBytes += $sourceBytes
        }
        finally {
            if ($sourceImage) {
                $sourceImage.Dispose()
            }
        }
    }

    if ($photos.Count) {
        $archivePhotosById[$persona.id] = $photos.ToArray()
    }
}

$photoManifest = @(
    foreach ($persona in $personas) {
        if ($archivePhotosById.ContainsKey($persona.id)) {
            @{
                id = $persona.id
                fotos = @($archivePhotosById[$persona.id])
            }
        }
    }
)
[System.IO.File]::WriteAllText(
    $photoManifestPath,
    (ConvertTo-Json -InputObject $photoManifest -Depth 10),
    [System.Text.UTF8Encoding]::new($false)
)

$notasFotos = @(
    @{ Id = 'notas-1'; Path = 'fotos\Foto piola pibes.jpg.jpeg' },
    @{ Id = 'notas-2'; Path = ('fotos\Foto Gustavo ' + [char]0x00D1 + 'ato Cordoba oo.jpg.jpeg') },
    @{ Id = 'notas-3'; Path = 'fotos\Foto Filial en malvinas (1).jpg.jpeg' }
)
foreach ($foto in $notasFotos) {
    $sourcePath = Join-Path $repositoryRoot $foto.Path
    $sourceImage = Get-OrientedImage $sourcePath
    try {
        $sourceBytes = (Get-Item -LiteralPath $sourcePath).Length
        foreach ($variant in @(
            @{ Width = 600; Limit = 153600 },
            @{ Width = 1200; Limit = 307200 }
        )) {
            $target = Join-Path $photoOutput ('{0}-{1}.jpg' -f $foto.Id, $variant.Width)
            $maximumBytes = [Math]::Min([long]$variant.Limit, [long]$sourceBytes)
            Save-JpegVariant $sourceImage $target $variant.Width $maximumBytes $foto.Id $sourcePath $true
            $created++
        }
    }
    finally {
        $sourceImage.Dispose()
    }
}

$fondo = Get-OrientedImage (Join-Path $repositoryRoot 'recursos\fondo.png')
try {
    Save-JpegVariant $fondo (Join-Path $resourceOutput 'fondo.jpg') 1536 409600 'fondo'
}
finally {
    $fondo.Dispose()
}

foreach ($logo in @(
    @{ Source = 'logo2.png'; Target = 'logo-500.png'; Width = 500 },
    @{ Source = 'ddhh.png'; Target = 'ddhh-320.png'; Width = 320 }
)) {
    $image = Get-OrientedImage (Join-Path $repositoryRoot ('recursos\' + $logo.Source))
    try {
        Save-PngVariant $image (Join-Path $resourceOutput $logo.Target) $logo.Width
    }
    finally {
        $image.Dispose()
    }
}

Write-Output (
    'JPEG variants generated: {0}; original WebP portraits retained: {1}; optimized shared resources: {2}' -f
    $created, $skippedWebp, $resourceOutput
)
Write-Output (
    'Archive photographs optimized: {0} ({1} variants); source originals: {2:N2} MiB; generated files: {3:N2} MiB; reduction: {4:P1}; metadata: {5}' -f
    $archivePhotographs,
    $archiveCreated,
    ($archiveOriginalBytes / 1MB),
    ($archiveOptimizedBytes / 1MB),
    (1 - ($archiveOptimizedBytes / [Math]::Max(1, $archiveOriginalBytes))),
    $photoManifestPath
)
if ($qualityLimitHits.Count) {
    Write-Warning 'Some images exceed their size target even at the minimum quality:'
    $qualityLimitHits | ForEach-Object { Write-Warning $_ }
}
