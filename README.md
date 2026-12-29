# Untitled Stream Downloader

A web app that runs only on your computer and archives the audio tracks of an
[untitled.stream](https://untitled.stream) project you have access to, for
personal use.

| Folder | What it is |
| --- | --- |
| [`downloader-api`](downloader-api) | The API: NestJS and Playwright |
| [`downloader-app`](downloader-app) | The page: React, Vite and TanStack |

## Setup

Needs Node.js 22 or newer.

```bash
npm run setup
cd downloader-api
npx playwright install chromium
```

If the browser download fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, an
antivirus is probably inspecting HTTPS. Make Node trust the certificates
Windows already trusts, then run it again:

```powershell
$env:NODE_OPTIONS = '--use-system-ca'
```

## Run

```bash
npm start
```

Then open <http://localhost:3000>. The download itself arrives with the first
feature.
