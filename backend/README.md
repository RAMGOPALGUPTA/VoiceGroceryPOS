# Local API on Windows

From the repository root in PowerShell, use Python 3.12. Keep the virtual
environment inside backend. Run the model setup once with internet access.

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-voice.txt
.\.venv\Scripts\python.exe -m scripts.setup_voice_model
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Startup performs migrations before serving requests. Keep lifespan enabled.
Check [health](http://127.0.0.1:8000/health) and the
[API reference](http://127.0.0.1:8000/docs). The model loads on the first
recording. For manual billing only, omit requirements-voice.txt and model setup.
