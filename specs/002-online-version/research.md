# Research: Online Version

Checked on 2027-01-01. Sources: Vercel's pages on
[function limits](https://vercel.com/docs/functions/limitations),
[the Hobby plan](https://vercel.com/docs/plans/hobby),
[CDN usage](https://vercel.com/docs/manage-cdn-usage) and
[the functions API](https://vercel.com/docs/functions/functions-api-reference), and
[client-zip](https://github.com/Touffy/client-zip).

## 1. Tracks over 4.5 MB

- **Decision**: the function streams the audio, as the test did.
- **Rationale**: the 4.5 MB limit is for responses that are not streamed. On 2027-01-02, a
  real project of 38 tracks arrived through the preview, with tracks of up to 10.0 MB (quickstart.md, check 1).
- **Alternatives considered**: asking for the audio in pieces with `Range`. It would be the way out if
  the check had failed, and it makes several requests per track, so it is not built.

## 2. Time and traffic

- **Decision**: 300 s for a request, in the function (`maxDuration`) and in the page. The function stops reading when
  the visitor leaves: `supportsCancellation` in `vercel.json`, with `request.signal` passed to `fetch`.
- **Rationale**: 300 s is the default and the maximum of the free plan, and the limit the local app already uses.
  Without the cancellation, a cancelled track goes on spending traffic.
- **Traffic**: the response of a function counts in Fast Origin Transfer, with 10 GB included. At about 2 MB per track,
  a project of 40 tracks takes about 80 MB, so the month holds about 125 of them. This is an estimate, and SC-007 measures
  it. The project of 2027-01-02 had about 4 MB per track, or 160 MB in all: the month would hold about 60 like it. The documentation does not say whether the function's own request to the audio server counts too.
- **Over the limit**: the feature stops, in most cases until 30 days have passed.

## 3. Where the code lives

- **Decision**: in `downloader-app`. `npm run build:online` makes the online page from the same source, and
  `downloader-app/api/audio.ts` is the function. A constant set at build time picks the version, so each build holds
  only its own.
- **Rationale**: the form, the steps, the script, the track list, the log and the themes are the same. Vercel serves a
  Vite build and the `api/` folder beside it with no framework.
- **Alternatives considered**: a third project, which would copy the whole page, or need a shared package, which
  CLAUDE.md rules out. Running NestJS on Vercel: its run, its folder and its stream have no use there. Choosing the
  version by the address at run time: both builds would carry both versions.

## 4. Who runs the download

- **Decision**: the page. It keeps the list, settles the tracks, asks the function for one audio at a time and builds the
  `.zip`. The function knows one link and nothing else.
- **Rationale**: FR-005, FR-008 and FR-016. Nothing about a visitor is on the server, so visitors cannot mix.
- **Consequence**: the rules for names, links, MP3 and the run exist today only in the API, and the page needs its own
  copy of them. The projects share no code, so the tests of both sides carry the same cases.

## 5. The .zip

- **Decision**: `client-zip` (MIT, no dependencies, about 6 kB), without compression. Each track is kept as a `Blob`,
  and the `.zip` is made as a `Blob` and handed over by a link with `download`.
- **Rationale**: MP3 does not get smaller. A browser may move a `Blob` out of memory, which it cannot do with an array.
  A writer of our own would have to get the checksums, the names in UTF-8 and the limits of the format right.
- **Alternatives considered**: JSZip, larger and slower. The File System Access API, which would write straight to the disk and
  need no parts, but only works in some browsers.

## 6. The size of a part

- **Decision**: 300 MB of audio as the starting value, one constant. The quickstart measures it: a project of 3 parts
  in Chrome and Firefox on a computer, and one part on a phone. If a tab dies, the value is halved and tried again.
- **Rationale**: building the file may need twice its size for a moment. 300 MB holds about 150 tracks of 2 MB, so most
  projects fit in one file, and it is far from the 4 GB where the format changes.

## 7. Telling our server's answers apart

- **Decision**: every refusal of the function is JSON with an id of this contract, and every audio has the
  `X-Audio-Size` header. Anything else, such as an error page of the hosting, counts as no valid answer and ends the run.
- **Rationale**: the spec ends the run when the server fails, and fails only one track when the audio does.
  `Content-Length` may be dropped from a streamed response, so the size travels in a header of our own.

## 8. What the hosting records

- **Decision**: the link goes in the body of a `POST`. The function never writes to the console, and drops every exception.
  Vercel's analytics stay off.
- **Rationale**: the hosting's logs hold addresses and console output, never bodies.

## Still open, answered only by the real site

Large tracks (section 1), projects with more than 100 tracks, the traffic per project (section 2) and the size of a part
(section 6). The quickstart has one check for each.
