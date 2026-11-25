param([Parameter(Mandatory=$true)][string]$Page, [Parameter(Mandatory=$true)][string]$Out)
$ErrorActionPreference = 'Stop'
$dom = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'calendario-radios-dom.js') -Raw
function Invoke-OrcaJson([string[]]$CliArgs) {
  $raw = & orca @CliArgs
  if ($LASTEXITCODE -ne 0) { throw "Orca fallo: $raw" }
  $reply = $raw | ConvertFrom-Json
  if (-not $reply.ok) { throw "Orca rechazo: $raw" }
  return $reply
}
foreach ($variant in @('base','candidata')) {
  $null = Invoke-OrcaJson @('goto','--page',$Page,'--url',"http://127.0.0.1:4897/$variant.html?f9=fuentes-locales-1",'--json')
  $null = Invoke-OrcaJson @('viewport','--page',$Page,'--width','1280','--height','1000','--json')
  foreach ($theme in @('light','dark')) {
    foreach ($density in @('normal','compact','ultra')) {
      foreach ($view in @('Mes','Agenda')) {
        $key = "$variant-$theme-$density-$view"
        $expression = "(async()=>{document.documentElement.dataset.theme='$theme';document.documentElement.dataset.density='$density';Array.from(document.querySelectorAll('[role=tab]')).find(e=>e.textContent.trim()==='$view').click();window.scrollTo(0,0);return await $dom })()"
        # Transporte sin comillas internas: PowerShell/Windows conserva el JS completo.
        $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($expression))
        $reply = Invoke-OrcaJson @('eval','--page',$Page,'--expression',"eval(atob('$encoded'))",'--json')
        $value = $reply.result.result | ConvertFrom-Json
        if (-not $value.elements.Count) { throw "Sin sitios en $key" }
        if ($value.bodyFont -notmatch 'Nunito Sans') { throw "Falta fuente Studio en $key" }
        $value | ConvertTo-Json -Depth 100 | Set-Content -LiteralPath (Join-Path $Out "$key.json") -Encoding UTF8
        $shot = Invoke-OrcaJson @('full-screenshot','--page',$Page,'--json')
        Copy-Item -LiteralPath $shot.result.path -Destination (Join-Path $Out "$key.png")
        Write-Output "$key : $($value.elements.Count) nodos"
      }
    }
  }
}
