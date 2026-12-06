$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (!(Test-Path '.venv/Scripts/python.exe')) { py -m venv .venv; if ($LASTEXITCODE) { exit $LASTEXITCODE } }
& .venv/Scripts/python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE) { exit $LASTEXITCODE }
& .venv/Scripts/python.exe -m uvicorn server.app:app --host 127.0.0.1 --port 8000
