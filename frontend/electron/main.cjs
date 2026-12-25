const { app, BrowserWindow, dialog, session, protocol, net } = require("electron");
const path = require("node:path");
const { probeBackend, startBackend, waitForBackend, stopBackend } = require("./backend.cjs");
const { pathToFileURL } = require("node:url");

// A dedicated secure origin avoids exposing the local POS API to arbitrary
// file:// and sandboxed "null" origins.
protocol.registerSchemesAsPrivileged([
  {
    scheme: "smartvoice",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function registerAppProtocol() {
  const root = path.resolve(__dirname, "../dist");
  protocol.handle("smartvoice", (request) => {
    try {
      const url = new URL(request.url);
      if (url.hostname !== "app") return new Response("Forbidden", { status: 403 });
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
      const target = path.resolve(root, relative);
      if (target !== root && !target.startsWith(root + path.sep)) {
        return new Response("Forbidden", { status: 403 });
      }
      return net.fetch(pathToFileURL(target).toString());
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

let mainWindow;
const isDev = !app.isPackaged;

async function createWindow() {
  // Reuse a healthy local API (e.g. one started manually for debugging).
  // Never spawn a second process blindly on the same fixed port.
  const alreadyRunning = await probeBackend();
  if (!alreadyRunning) startBackend();
  const ready = alreadyRunning || (await waitForBackend());
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: "#eeede7",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (isDev) await mainWindow.loadURL("http://127.0.0.1:5173");
  else await mainWindow.loadURL("smartvoice://app/index.html");
  if (!ready) {
    dialog.showErrorBox(
      "Local backend unavailable",
      "VoiceGroceryPOS could not connect to its local API on 127.0.0.1:8000. Close other processes using that port, then restart the app.",
    );
  }
}

app.whenReady().then(() => {
  if (!isDev) registerAppProtocol();
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const currentUrl = webContents.getURL();
    const trusted =
      currentUrl.startsWith("http://127.0.0.1:5173/") ||
      currentUrl.startsWith("smartvoice://app/");
    callback(trusted && (permission === "media" || permission === "microphone"));
  });
  return createWindow();
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", stopBackend);
