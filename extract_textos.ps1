Add-Type -AssemblyName System.IO.Compression.FileSystem
$docx = "C:\Users\Usuario\Desktop\MemoriaTripera\TEXTOS PARA LA WEB.docx"
$zip = "C:\Users\Usuario\Desktop\MemoriaTripera\textos_web.zip"
Copy-Item $docx $zip -Force
$temp = Join-Path $env:TEMP "textos_web_extracted"
if (Test-Path $temp) { Remove-Item $temp -Recurse -Force }
[System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $temp)
$xml = Join-Path $temp "word/document.xml"
if (Test-Path $xml) {
    [xml]$x = Get-Content $xml -Encoding UTF8
    $ns = New-Object System.Xml.XmlNamespaceManager($x.NameTable)
    $ns.AddNamespace("w", "http://schemas.openxmlformats.org/wordprocessingml/2006/main")
    $nodes = $x.SelectNodes("//w:p", $ns)
    $lines = @()
    foreach ($p in $nodes) {
        $tNodes = $p.SelectNodes(".//w:t", $ns)
        $pText = ""
        foreach ($tn in $tNodes) { $pText += $tn.InnerText }
        $lines += $pText
    }
    $lines | Out-File -FilePath "extracted_textos_web.txt" -Encoding UTF8
    Write-Host "Extracted successfully to extracted_textos_web.txt"
}
Remove-Item $zip -Force
if (Test-Path $temp) { Remove-Item $temp -Recurse -Force }
