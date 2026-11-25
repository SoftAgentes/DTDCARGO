param([Parameter(Mandatory=$true)][string]$Page)
$ErrorActionPreference = "Stop"
function Invoke-Orca([string[]]$ToolArgs) {
 $receipt = & orca @ToolArgs | ConvertFrom-Json
 if (!$receipt.ok) { throw ($receipt.error | ConvertTo-Json -Compress) }
 return $receipt
}
function Invoke-Eval([string]$Code) {
 $codes = ($Code.ToCharArray() | ForEach-Object { [int]$_ }) -join ','
 $expression = 'eval(String.fromCharCode(' + $codes + '))'
 $receipt = Invoke-Orca -ToolArgs @('eval','--page',$Page,'--expression',$expression,'--json')
 return $receipt.result.result
}
function Save-Pdf([string]$Name) {
 $receipt = Invoke-Orca -ToolArgs @('pdf','--page',$Page,'--json')
 [IO.File]::WriteAllBytes((Join-Path $PWD ('output/pdf/' + $Name + '.pdf')), [Convert]::FromBase64String($receipt.result.data))
 Write-Output ('PDF ' + $Name)
}

Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.074&case=empate-guiado-10.074-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.074-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.074-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.074&case=empate-clasico-10.074-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.074-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.074-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.074&same=1&case=empate-guiado-10.074-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.074-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.074-subfila'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.074&same=1&case=empate-clasico-10.074-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.074-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.074-subfila'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.075&case=empate-guiado-10.075-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.075-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.075-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.075&case=empate-clasico-10.075-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.075-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.075-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.075&same=1&case=empate-guiado-10.075-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.075-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.075-subfila'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.075&same=1&case=empate-clasico-10.075-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.075-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.075-subfila'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.076&case=empate-guiado-10.076-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.076-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.076-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.076&case=empate-clasico-10.076-filas','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.076-filas-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.076-filas'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.076&same=1&case=empate-guiado-10.076-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-guiado-10.076-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-guiado-10.076-subfila'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&lang=es&rounding=10.076&same=1&case=empate-clasico-10.076-subfila','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Formato estándar'').click()'
Invoke-Eval -Code 'JSON.stringify({mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent,locale:document.querySelector(''select[aria-label]'').value})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>b.textContent.trim()===''Ver documento'').click()'
$preview = Invoke-Eval -Code 'JSON.stringify({rows:[...document.querySelectorAll(''dialog tbody tr'')].map(row=>[...row.children].map(cell=>cell.textContent)),foot:document.querySelector(''dialog tfoot'').textContent})'
[IO.File]::WriteAllText((Join-Path $PWD 'output/pdf/empate-clasico-10.076-subfila-previa.json'), $preview)
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'')'
Save-Pdf -Name 'empate-clasico-10.076-subfila'