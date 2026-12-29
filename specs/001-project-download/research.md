# Research: Project Download

The site's facts below were checked by hand on 2026-12-29, in a public project with 38 tracks, by
opening the page and clicking tracks. No audio was saved and no signed URL was recorded.

## 1. What the site shows

| Fact | Seen | Consequence |
| --- | --- | --- |
| Project's name | Two `<h1>` with the same text, one of them hidden | Read the first non-empty `<h1>` |
| Tracks | One `<li data-project-track-id>` per track, title in its `<h3>`, a `<button>` that selects it | Click the row's first button, found by track id |
| Long list | All 38 rows present without scrolling | Scroll only when a row is missing |
| Page data | `window.__remixContext.state.loaderData["routes/library.project.$projectSlug"].project`, with `project` and `tracks[]` in the page's order | Source of the track list |
| A track's audio | Each `tracks[]` item has `id`, `title` and `audio_fallback_url`, an unsigned address ending in `private-transcoded-audio/<owner>/<file>.mp3`. The 38 file names are distinct | Says which audio belongs to which track |
| Signing | On a click the page calls `GET untitled.stream/api/storage/buckets/private-transcoded-audio/objects/<owner>%2F<file>.mp3/signedUrl`, answered with `{ url, expiresInMs }`, valid for 3 hours | The response links a signed URL to a file name |
| Prefetch | A click signs the clicked track and the next one, about 0.4 s apart. Clicking a prefetched track signs only the one after it | Every signed URL is kept by file name from the moment the page opens |
| Audio | `200`/`206`, `audio/mpeg`, starting with an `ID3` tag. The original may be M4A, but the transcoded one was MP3 in all 38 | Save the transcoded audio as `.mp3` |
| Project that does not exist | HTTP 404 and `<h2>` "Link not available" | Any main response of 400 or more, other than a verification, means that the project does not open |
| Download flag | `downloadable: false` and `can_download_project: false` in the project seen | Not read, see section 10 |

**Not seen**: a Cloudflare verification, a login page, a project with more than 38 tracks. The first
two are handled as section 4 describes and are on the manual checklist of `quickstart.md`.

## 2. Linking a click to its audio

- **Decision**: match by file name. The page data says which file belongs to the track. A listener
  on the signing responses, registered before the page opens, keeps `file name -> signed URL`. For
  each track: if its file is already there, no click is needed. Otherwise click its row and wait up
  to 30 s for the response of that file. Other files that arrive are kept for later.
- **Rationale**: the match does not depend on time or order, so the prefetch cannot be taken for the
  clicked track (FR-008) and a prefetched track needs no new request (US1 scenario 3).
- **When two tracks have the same file** in the page data: the first in the project's order keeps it,
  and the others fail with `UNT-004` without a click, even when the first is skipped or fails
  (constitution IV: one audio is never saved under two tracks).
- **When the page data has no file for a track**, or the format changed: the track fails with
  `UNT-004` and nothing is saved, as constitution IV asks.
- **Alternatives considered**: taking the first request after a click (wrong with the prefetch);
  clicking and deducing by elimination (fragile, and wrong in silence); calling the signing address
  directly (the app would act on the site beyond what a click does, against the issue).

## 3. Downloading and checking the audio

- **Decision**: `context.request.get(url)` with the site's `Origin` and `Referer`, a 5-minute limit,
  the body in memory. It is accepted when the status is 200, the body is not empty, its size equals
  `Content-Length` when there is one, and it starts with `ID3` or an MPEG frame sync
  (`0xFF`, then the top 3 bits set). It is written to `<name>.mp3.part` and then renamed.
- **Rationale**: a rename in the same folder is atomic, so a final name always means a complete
  file (FR-016). A leftover `.part` is overwritten by the next run and never counts as finished.
  Tracks are a few MB, so memory is not a concern.
- **Alternatives considered**: streaming to disk with `fetch` (loses the browser's session);
  `page.on('download')` (the site offers no download here).

## 4. Browser, verification and login

- **Decision**: `chromium.launchPersistentContext('.browser-profile', { headless: false })`, with
  `--mute-audio` as the only extra argument, since every click plays the track. One browser per run,
  closed at its end.
- **Waiting for the user** starts when a main response of the site carries `cf-mitigated: challenge`,
  the page holds a `challenges.cloudflare.com` frame without a project on it, or the address leaves
  `/library/project/<id>` for a login page. It ends when the project's rows are on the page again. The
  page is checked every second, which meets the 5 seconds of US4.
- **Verification on a signing request**: its response carries `cf-mitigated`, but the page shows
  nothing to solve. The app reloads the project so the verification appears, waits, and selects the
  same track again with a fresh 30 s.
- **Browser closed**: the `close` event of the context or of its page ends the run with `UNT-005`.
- **Rationale**: nothing hides the automation or solves anything (constitution II).
- **Alternatives considered**: connecting to the user's own Chrome (exposes all their sessions).

## 5. Progress to the page

- **Decision**: one `GET /api/downloads/events` stream. Each message is the whole run, log included.
  A new connection gets the current one at once.
- **Rationale**: a reload, a second tab and a lost connection are the same case, and the page never
  has to merge events. A run of 38 tracks is about 15 KB, over loopback.
- **Alternatives considered**: one event per change (needs a snapshot endpoint and merging);
  polling (constitution VI asks for Server-Sent Events).

## 6. Requests from other sites

- **Decision**: a middleware ahead of the API and the static page accepts only the `Host` values
  `localhost` and `127.0.0.1` with port 3000 or 5173 (Vite in development), and refuses a present
  `Origin` that is not one of those. No CORS headers. The server keeps listening on `127.0.0.1`.
- **Rationale**: `Host` stops DNS rebinding and `Origin` stops a foreign page's POST and stream.

## 7. File names on Windows

- **Decision**: a pure function. Normalize to NFC; replace `< > : " / \ | ? *` and control characters
  with a space; collapse spaces; trim trailing dots and spaces; add `_` after a reserved device name
  (also with an extension, as in `CON.demo`); cut at 120 characters, suffix included, without
  splitting a character. An empty result takes the fallback name.
- A title that already ends in `.mp3` (seen on the real site) does not get it twice.
- Uniqueness compares names in lower case, in the project's order, before the first download.
- Names already given are kept in the folder's id file, by the site's track id. A run first gives back
  those names, then names the new tracks with what is free. Without this, two tracks with the same
  title that change places would swap files, and the resumed run would skip the wrong one. A track
  renamed on the site keeps its file.
- **Alternatives considered**: a sanitizing package (a runtime dependency for 30 lines).

## 8. The page without new dependencies

- **Decision**: `<details>` for "Ver log", a `div` with `role="progressbar"` for the bar, the
  existing `button`, `input`, `label` and `card`, icons from `lucide-react`, the browser's
  `EventSource`. No runtime dependency is added to either project.

## 9. Tests

- **Decision**: a fake site served by `node:http` on a free port, used in `tests/integration` with
  real headless Chromium. It has the page data, the rows, the signing address with the prefetch of
  the next track, one distinct MP3-like body per track, and switches for: a missing file in the page
  data, two tracks with the same file, tracks in another order, a cut body, a body that is not MP3, a 404, no tracks, a verification at opening and in the
  middle, and a login. The addresses, `headless`, profile folder, downloads folder and time limits
  are injected through Nest providers, never through environment variables.
- **Rationale**: constitution VII. Headless exists only in the tests' providers, so the app itself
  cannot run hidden.

## 10. The owner's download mark

- **Decision**: the app does not read `downloadable` nor `can_download_project`. Decided by the
  repository's owner on 2026-12-29.
- **Rationale**: the issue describes saving the audio that the player receives, in projects the user
  can play.
- **Alternatives considered**: refusing such projects with their own message.
