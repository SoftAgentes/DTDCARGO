@echo off
rem Acceso a estado-runner.ps1 (docs/runbooks/ci-runner-pc.md). El acceso "Estado del runner" del escritorio deja
rem la ventana abierta.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0estado-runner.ps1"
