# Quickstart: Project Download

## Prerequisites

Node.js 22.15 or newer and `npm run setup`. No browser has to be installed.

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
| 2 | Go from a project to another without a reload and look at the page data | A field, or the first address, tells that the data is of another project | 2026-12-29: ok. The data stays that of the first project, and its `project.slug` is the last part of that project's address |
| 3 | "Copiar script", run it on the project's page and wait | It clicks each track, then prints the list in one line and how many have a link | 2026-12-29: ok, one project, 16 of 16 tracks with a link |
| 4 | Paste the list and download | Every file plays and is the track it is named after. Listen to the start of at least 5, two of them neighbors | 2026-12-29: ok on the second try. The first failed on every track, because the antivirus replaces the certificates (research.md section 6). Then 16 of 16 downloaded, and the owner listened to them |
| 5 | Stop the script halfway with `__stopCollection()`, paste and submit the list, then run the script again and paste the new one | The first time, nothing is downloaded and the message names them. The second time, all are downloaded | 2026-12-30: the first half is ok, with 7 of 8 links the app named the missing track. The script itself had skipped it, not waiting for a slow audio, and got it only on the second run. Fixed, and checked on the site the same day: 111 of 111 links in a single run |
| 6 | Stop the app (`Ctrl+C`) in the middle of a track, reload the project, run the script and paste | The others "já existia". No partial file with a final name, and the project is completed | |
| 7 | Paste a list more than 3 hours old | The message names the tracks that are not saved, and nothing is downloaded | |
| 8 | Paste any other text | The message below the field, and the field empty | 2026-12-30: ok |
| 9 | Reload the page during a run, and open a second tab | Both show the current state | 2026-12-30: ok, both during a run of 111 tracks |
| 10 | The page at 360 px and at full width | As the spec's "Page and Messages" describes | 2026-12-30: ok, at 360 and 1280 px |
| 11 | Click "Cancelar" in the middle of a download, then paste the same list | The field is empty at once. The second time, the finished tracks "já existia" | 2026-12-30: ok, on a project with 111 tracks. The 5 finished ones "já existia", and it went on from the 6th |
| 12 | Save in another place, with another name | The files are there, and the place is remembered for the next list | Not checked on the site yet. 2026-12-30: ok with fake audio. On the site, only another name was used, and it worked |
| 13 | Turn the internet off during a download, turn it on after the run ends and click "Tentar de novo" | Only the tracks that failed are downloaded, without pasting the list | 2026-12-30: ok, on a project with 111 tracks. 14 failed while the internet was off, and all of them were downloaded on the second try: 111 files, all distinct |
