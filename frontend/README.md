# Desktop frontend

Prepare the [backend](../backend/README.md) and install Node 22. In this folder
run `npm ci` and `npm run desktop:dev`. Electron reuses a healthy API or starts
the backend virtual environment. For a browser session start the API first
and run `npm run dev`.

Use `npm run format` to format source and `npm run build` for the renderer.
See the [Windows packaging guide](../docs/DEPLOYMENT.md) for the installer.
