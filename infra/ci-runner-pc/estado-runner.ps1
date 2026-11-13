# estado-runner.ps1 — ¿el runner de CI en la PC de Sam (dtd-pc) está libre u ocupado?
# Runbook: docs/runbooks/ci-runner-pc.md. Uso: estado-runner (desde %USERPROFILE%\bin) o doble clic en el acceso.
# Solo lee: no arranca ni para nada. Si Ubuntu está apagado lo dice y no lo enciende.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$distro = 'Ubuntu-24.04'

function Linea($etiqueta, $valor, $color = 'Gray') {
  Write-Host ("{0,-18}" -f $etiqueta) -NoNewline; Write-Host $valor -ForegroundColor $color
}

$corriendo = (wsl.exe -l --running -q) -replace "`0", '' | Where-Object { $_.Trim() -eq $distro }
if (-not $corriendo) {
  Linea 'Runner' 'APAGADO: Ubuntu no está corriendo, así que no hay CI.' Red
  Write-Host 'Para encenderlo: wsl -d Ubuntu-24.04 --exec true   (o cierra y abre sesión en Windows)'
  exit 1
}

# Un solo viaje a Ubuntu: servicio, job en curso, contenedores, CPU y RAM.
$script = @'
svc=$(systemctl list-units --type=service --all --no-legend 'actions.runner.*' | awk '{print $1}' | head -1)
echo "svc=$(systemctl is-active "$svc" 2>/dev/null)"
if pgrep -f 'bin/Runner.Worker' >/dev/null; then echo "ocupado=1"; else echo "ocupado=0"; fi
echo "job=$(journalctl -u "$svc" --no-pager -o cat -n 200 2>/dev/null | grep -E 'Running job:' | tail -1 | sed 's/.*Running job: //')"
echo "ultimo=$(journalctl -u "$svc" --no-pager -o cat -n 200 2>/dev/null | grep -E 'completed with result' | tail -1)"
echo "contenedores=$(docker ps -q 2>/dev/null | wc -l)"
read -r _ a b c d e f g _ < /proc/stat; t1=$((a+b+c+d+e+f+g)); i1=$((d+e)); sleep 1
read -r _ a b c d e f g _ < /proc/stat; t2=$((a+b+c+d+e+f+g)); i2=$((d+e))
echo "cpu=$(( (100*((t2-t1)-(i2-i1))) / (t2-t1) ))"
free -m | awk '/^Mem:/ {print "ramusada=" $3; print "ramtotal=" $2}'
'@
$datos = @{}
# El guion va en base64 como argumento: por la tubería, PowerShell 5.1 le pone BOM y CR y bash no lo entiende.
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($script -replace "`r", '')))
wsl.exe -d $distro -u root -- bash -c "echo $b64 | base64 -d | bash" 2>$null | ForEach-Object {
  if ($_ -match '^([a-z]+)=(.*)$') { $datos[$Matches[1]] = $Matches[2] }
}

if ($datos.svc -ne 'active') {
  Linea 'Runner' "DETENIDO: el servicio está «$($datos.svc)». Ver el runbook para reiniciarlo." Red
} elseif ($datos.ocupado -eq '1') {
  Linea 'Runner' 'OCUPADO: está corriendo un job. No cierres VmmemWSL ni wsl.' Yellow
  Linea 'Job' $datos.job Yellow
} else {
  Linea 'Runner' 'LIBRE: esperando trabajo de GitHub.' Green
  if ($datos.ultimo) { Linea 'Último job' $datos.ultimo }
}
Linea 'Contenedores' "$($datos.contenedores) en marcha"
Linea 'CPU de Ubuntu' "$($datos.cpu) %"
Linea 'RAM de Ubuntu' "$($datos.ramusada) MB de $($datos.ramtotal) MB"
$vmmem = Get-Process -Name vmmemWSL, vmmem -ErrorAction SilentlyContinue | Select-Object -First 1
if ($vmmem) { Linea 'VmmemWSL (Win)' ("{0:N1} GB en memoria" -f ($vmmem.WorkingSet64 / 1GB)) }
