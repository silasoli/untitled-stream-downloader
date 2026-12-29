# Quickstart: Project Download

## Prerequisites

Node.js 22 or newer, `npm run setup`, and Chromium installed as the README says. In the Claude
desktop app, anything that opens the visible browser runs in the Terminal panel.

## Automated checks

```bash
cd downloader-api
npm run test:unit
npm run test:int     # headless Chromium against the fake site

cd ../downloader-app
npm test
```

They cover US1 to US4 with the fake site. They never reach untitled.stream.

## By hand, on the real site

Run `npm start`, open `http://localhost:3000` and use a project you can open. Record the date and
the result here. Never paste a signed URL, a cookie or a screenshot that shows one.

| # | Check | Expected | Date and result |
| --- | --- | --- | --- |
| 1 | Page structure, click, prefetch and format | As in [research.md](research.md), section 1 | 2026-12-29: ok, one project with 38 tracks |
| 2 | Download a whole project | Every file plays and is the track it is named after. Listen to the start of at least 5, two of them neighbors | |
| 3 | Download it again | All "já existia", nothing downloaded | |
| 4 | Close the browser in the middle, then submit again | The rest fails with the reason, then only the missing tracks are downloaded | |
| 5 | Stop the app (`Ctrl+C`) in the middle of a track, then run again | No partial file with a final name, and the project is completed | |
| 6 | A URL that does not exist | The message below the field, the form enabled with the URL in it | |
| 7 | A Cloudflare verification, when one appears | The notice within 5 s, and the run goes on by itself once solved | |
| 8 | A project that asks for a login | The same as 7 | |
| 9 | Reload the page during a run, and open a second tab | Both show the current state | |
| 10 | The page at 360 px and at full width | As the spec's "Page and Messages" describes | |

Checks 7 and 8 depend on the site and may stay pending: say so in the pull request.
