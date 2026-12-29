# Quickstart: Project Download

## Prerequisites

Node.js 22 or newer and `npm run setup`. No browser has to be installed.

## Automated checks

```bash
cd downloader-api
npm run test:unit
npm run test:int     # against a fake audio server

cd ../downloader-app
npm test             # the page and the script
```

They cover US1 to US4. They never reach untitled.stream.

## By hand, on the real site

Run `npm start`, open `http://localhost:3000` and use a project you can open. Record the date and
the result here. Never paste a list, a link or a screenshot that shows one.

| # | Check | Expected | Date and result |
| --- | --- | --- | --- |
| 1 | Page data, prefetch, link and format | As in [research.md](research.md), section 1 | 2026-12-29: ok, one project with 38 tracks, with a first version of the script and a temporary downloader |
| 2 | Go from a project to another without a reload and look at the page data | A field, or the first address, tells that the data is of another project | |
| 3 | "Copiar script", run it, play some tracks, `listar()` | The texts of the spec in the console, no link printed | |
| 4 | Paste the list and download | Every file plays and is the track it is named after. Listen to the start of at least 5, two of them neighbors | |
| 5 | Paste a list with the missing tracks | The others "já existia", and the project is completed | |
| 6 | Stop the app (`Ctrl+C`) in the middle of a track, then paste again | No partial file with a final name, and the project is completed | |
| 7 | Paste a list more than 3 hours old | "O link desta faixa venceu..." on each missing track | |
| 8 | Paste any other text | The message below the field, and the field empty | |
| 9 | Reload the page during a run, and open a second tab | Both show the current state | |
| 10 | The page at 360 px and at full width | As the spec's "Page and Messages" describes | |
