const { app } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
let backend;
let ownsBackend = false;

const isDev = !app.isPackaged;

function probeBackend() {
  return new Promise((resolve) => {
    const req = http.get("http://127.0.0.1:8000/health", (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const health = JSON.parse(body);
          resolve(res.statusCode === 200 && health.database === "connected");
        } catch {
          resolve(false);
        }
      });
    });
    req.setTimeout(900, () => req.destroy());
    req.on("error", () => resolve(false));
  });
}

function startBackend() {
  if (isDev) {
    const backendDir = path.join(__dirname, "../../backend");
    const venvPython =
      process.platform === "win32"
        ? path.join(backendDir, ".venv", "Scripts", "python.exe")
        : path.join(backendDir, ".venv", "bin", "python");
    const python = fs.existsSync(venvPython) ? venvPython : "python";
    backend = spawn(
      python,
      ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
      {
        cwd: backendDir,
        windowsHide: true,
        stdio: "inherit",
      },
    );
  } else {
    const executable = path.join(process.resourcesPath, "backend", "voicegrocery-backend.exe");
    const databasePath = path
      .join(app.getPath("userData"), "voicegrocery.db")
      .replace(/\\/g, "/");
    const modelPath = path.join(process.resourcesPath, "models", "faster-whisper-small");
    backend = spawn(executable, [], {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: `sqlite:///${databasePath}`,
        VOICE_MODEL_PATH: modelPath,
      },
    });
  }
  ownsBackend = true;
}

async function waitForBackend(attempts = 120) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await probeBackend()) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function stopBackend() {
  if (ownsBackend && backend && !backend.killed) backend.kill();
}
module.exports = { probeBackend, startBackend, waitForBackend, stopBackend };
