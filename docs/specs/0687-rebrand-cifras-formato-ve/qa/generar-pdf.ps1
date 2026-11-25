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

Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=es&case=revision-guiado-es','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-guiado-es'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=es&case=revision-clasico-es','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''es'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Formato estándar'',''Standard format'',''标准表格''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-clasico-es'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-guiado-en','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''en'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-guiado-en'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-clasico-en','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''en'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Formato estándar'',''Standard format'',''标准表格''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-clasico-en'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-guiado-zh','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''zh'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-guiado-zh'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-clasico-zh','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''zh'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Formato estándar'',''Standard format'',''标准表格''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-clasico-zh'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-guiado-en-vacio&empty-contact=1','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''en'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-guiado-en-vacio'
Invoke-Orca -ToolArgs @('goto','--page',$Page,'--url','http://127.0.0.1:4687/?fresh=1&shared=1&lang=en&case=revision-clasico-en-largo&long=1','--json') | Out-Null
Invoke-Orca -ToolArgs @('wait','--page',$Page,'--selector','.provider-capture','--json') | Out-Null
Invoke-Eval -Code 'const select=document.querySelector(''select[aria-label]'');select.value=''en'';select.dispatchEvent(new Event(''change'',{bubbles:true}))'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Formato estándar'',''Standard format'',''标准表格''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'JSON.stringify({locale:document.querySelector(''select[aria-label]'').value,mode:document.querySelector(''.provider-capture button[aria-pressed=true]'').textContent})'
Invoke-Eval -Code 'document.querySelector(''.provider-capture details summary'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''Ver documento'',''View document'',''查看文件''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'document.querySelector(''dialog header button'').click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''packing-list'')throw Error(''Selector incorrecto'');''selector packing-list confirmado'''
Save-Pdf -Name 'revision-clasico-en-largo'
Invoke-Eval -Code 'document.querySelector(''dialog header button:last-child'').click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''打印标签'',''Imprimir etiquetas'',''Print labels''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code '[...document.querySelectorAll(''button'')].find(b=>[''继续打印'',''Continuar e imprimir'',''Continue and print''].includes(b.textContent.trim())).click()'
Invoke-Eval -Code 'if(document.documentElement.dataset.printSurface!==''labels'')throw Error(''Selector incorrecto'');''selector labels confirmado'''
Save-Pdf -Name 'revision-etiquetas'