# HTTP Contract: Audio (online version)

The only route of the online version, a function beside the page. The local app does not have it, and the online
version has none of the routes of [001](../../001-project-download/contracts/downloads.md).

## `POST /api/audio`

The body is the link of one audio, as plain text, up to 4 kB. Nothing else about the list is sent.

| Status | When | Answer |
| --- | --- | --- |
| `200` | The audio server answered with the audio | The audio, streamed |
| `403` | `Origin` is missing, or is not the one of the page | `ONL-001` |
| `400` | The body is not a link of the audio server, in the form below | `ONL-002` |
| `502` | The audio server asked for a verification (`cf-mitigated: challenge`) | `UNT-009` |
| `502` | It answered anything but `200`, redirected or could not be reached | `UNT-006` |

Every refusal is `{ "id": string }`. The page has the texts. Any other method is answered `405` by the hosting.

Headers of a `200`: `Content-Type: audio/mpeg`, `Cache-Control: no-store` and, when the audio server gives the size,
`X-Audio-Size`, in bytes. Refusals are `no-store` too.

## Rules

- The link must be `https://sb.untitled.stream/storage/v1/object/sign/private-transcoded-audio/<owner>/<file>?token=...`,
  with no user, password or port, and no encoded character in the owner.
- Redirects are not followed.
- When the page gives up, the request to the audio server is aborted.
- Nothing is written to the console, and no exception leaves the function.

## How the page reads the answer

- `200` with the audio's type: the size has to match `X-Audio-Size`, when there is one, and the content has to be MP3. A
  body that stops halfway is `UNT-006`, and fails only its track.
- `UNT-006` and `UNT-009`: as in the local app.
- Anything else, a request that fails before any answer included: `ONL-003`, which ends the run.
