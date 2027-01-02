# Research: Project Download

Checked by hand on 2026-12-29, in one public project with 38 tracks. No signed URL is recorded here.

## 1. What the site shows

| Fact | Seen | Consequence |
| --- | --- | --- |
| Page data | `window.__remixContext.state.loaderData["routes/library.project.$projectSlug"].project`, with `project` (`title`) and `tracks[]` in the page's order | Source of the name and the track list. The project's id comes from the address |
| A track's audio | Each `tracks[]` item has `id`, `title` and `audio_fallback_url`, an unsigned address ending in `private-transcoded-audio/<owner>/<file>.mp3`. The 38 file names are distinct | Says which audio belongs to which track |
| Signed link | `https://sb.untitled.stream/storage/v1/object/sign/private-transcoded-audio/<owner>/<file>.mp3?token=<JWT>`, with the same file name. The token's payload has `exp`, 3 hours after the link is created | A link is matched by file name, and its expiry is known without a request |
| Prefetch | Playing a track loads it and the next one. A track that was already loaded is not signed again | A link is never matched by order. A new link needs a page reload |
| Loaded audio | It appears in `performance.getEntriesByType("resource")` with its full address | The script reads it without any request |
| Record of loads | The browser keeps 250 entries by default, and a long page fills it | The script raises the limit |
| Audio | MP3 with an `ID3` tag, 1.7 to 10 MB per track | Save as `.mp3`, in memory first |
| Download flag | `downloadable: false` in the project seen | Not read, see section 9 |

## 2. Why the app does not open the site

- **Seen**: a visible Chromium driven by Playwright opened the project once and read its 38 tracks, but
  got no audio for the 3 tracks it selected. The cause was not confirmed. On the next openings
  Cloudflare answered `403` with `cf-mitigated: challenge`, and solving it by hand led to another
  challenge, with the error 600010.
- **Decision**: the app never opens or requests a page of the site. The user does it, in their own
  browser.
- **Alternatives considered**: hiding the automation, copying cookies, or driving the user's own Chrome
  (all work around the protection, which the constitution forbids); a browser extension (more to
  build, install and maintain than a script; it may come later).

## 3. The script

**Replaced on 2026-12-29**: the owner put their own script in `list-script.js`. It clicks the tracks that
have no link, one at a time, waits up to 8 seconds for each audio and 0.9 more before the next, goes
through the missing ones once more, and prints the list in one line. `__stopCollection()` stops it.
When the data's `project.slug` is not the end of the address, it stops and asks for a reload.
Known limits: it keeps the first link of each file, not the newest; and it prints links, although the
site wraps `console.log`. What follows describes the first script, which only read.

- **Decision**: one plain JavaScript file, `downloader-app/src/lib/list-script.js`, that the page copies
  as text (`?raw` import of Vite). Run in the console, it checks the page, raises the limit of the
  resource record with `performance.setResourceTimingBufferSize(10000)`, without clearing it, and
  defines `listar()`. `listar()` reads the page data and the record again, checks them against the
  address, links each file to its track, keeps the newest link of each file, and copies the list with
  the console's `copy()`.
- **Rationale**: this is what was run by hand on the real site, and it linked 36 of 38 tracks right. It
  only reads, as FR-025 asks: no click, no request, no cookie.
- **Page data after moving between projects without a reload**: `__remixContext` keeps the first page.
  Its `project.slug` is the last part of the first project's address, so the script asks for it to be the
  same as in the current address (checked by hand on 2026-12-29, quickstart, check 2). When the first page
  was not a project's, there is no project data at all, and only a reload brings it (seen on 2027-01-02).
- **What it prints**: only counts and titles. The site wraps `console.log`, so a printed text may leave
  the browser.
- **Alternatives considered**: a bookmarklet (the site's security policy may block it, and it has no
  console to print to); a `PerformanceObserver` (no limit to raise, but misses nothing more than this).

## 4. The list

- **Decision**: JSON with the project's name and id and the tracks, described in
  `contracts/project-list.md`. It is the shape of a list that the owner made by hand on 2026-12-29, with
  38 of 38 tracks linked, so lists like that one can be pasted as they are.
  The page checks it on paste, to show the count or the error at once, and the API checks it again.
- **Rationale**: the API cannot trust what it receives, and the two projects share no code by decision.
- **Size**: about 700 bytes per track. Nest's JSON limit of 100 KB would refuse a project of some 140
  tracks, so the API raises it to 2 MB.

## 5. Accepting a link

- **Decision**: a link is used only when its origin is exactly `https://sb.untitled.stream`, its path is
  that of a signed transcoded audio, and its file name is the track's, without regard to case. The address is parsed with `URL`
  and compared whole, never by a piece of text. The expiry is the `exp` of the token's payload, decoded
  without checking the signature. When it cannot be read, the request decides.
- **Rationale**: the list is text from outside. Without this, a crafted list would make the app request
  any address, on the local network included.

## 6. Downloading and checking the audio

- **Decision**: Node's own `fetch`, with `redirect: 'error'`, no cookies and no invented headers, a
  5-minute limit, the body in memory. It is accepted when the status is 200, the body is not empty, its
  size equals `Content-Length` when there is one, and it starts with `ID3` or an MPEG frame sync of a layer, which raw AAC does not have. It is
  written to `<name>.mp3.part` and then renamed.
- **Checked**: 36 tracks downloaded in a row this way, 1 second apart, all complete, MP3 and distinct,
  with no `Origin` or `Referer` and no verification.
- **Verification**: a response with `cf-mitigated: challenge` ends the run (FR-012). Never seen on the
  audio server.
- **Cancelling**: the same `fetch` signal that holds the time limit takes the one of "Cancelar"
  (`AbortSignal.any`), and an audio is written only once whole. One that was already being written when the user cancelled is
  finished, and stays as a complete file.
- **Certificates**: Node runs with `--use-system-ca`. On 2026-12-29 all 16 tracks of a real project failed
  because Avast signs HTTPS connections with its own certificate, which only the system trusts. The
  certificate is still checked.
- **Errors**: an exception of `fetch` can hold the address, so it is dropped and becomes `UNT-006`.
- **Rationale**: a rename in the same folder is atomic, so a final name always means a complete file
  (FR-016). A leftover `.part` is overwritten by the next run.

## 7. Progress, other sites and file names

Unchanged from the first version, and already built except for the stream:

- One `GET /api/downloads/events` stream. Each message is the whole run, log included, so a reload, a
  second tab and a lost connection are the same case.
- A middleware ahead of the API and the page accepts only the app's own `Host` and `Origin`.
- File names are made valid and unique by a pure function, and names already given are kept in the
  folder's id file, by the site's track id. Without this, two tracks with the same title that change
  places would swap files.

## 8. Tests

- **Decision**: a fake audio server on `node:http`, on a free port, with one distinct MP3-like body per
  track and switches for a cut body, an empty one, a refusal, a body that is not MP3, a redirect and a
  verification. It records every request. The audio origin, the pause and the downloads folder are
  injected through Nest providers, never through environment variables.
- The script is tested as text, run against a fake page data, fake track buttons, a fake resource record,
  a fake console and a fake clock.
- No test needs a browser, so Playwright leaves the API and the CI.

## 9. The owner's download mark

- **Decision**: the app does not read `downloadable` nor `can_download_project`. Decided by the
  repository's owner on 2026-12-29.
- **Alternatives considered**: refusing such projects with their own message.

## 10. The page without new dependencies

- **Decision**: `<details>` for "Como conseguir a lista" and "Ver logs do sistema", a `div` with
  `role="progressbar"` for the bar, the existing `button`, `input`, `label` and `card`, icons from
  `lucide-react`, the browser's `EventSource`. The field is an `input` whose `paste` event is handled and
  cancelled, so the pasted text never enters it.
