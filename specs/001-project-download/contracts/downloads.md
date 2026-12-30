# HTTP Contract: Downloads

Every route is under `/api`. Shapes and error ids are in [data-model.md](../data-model.md). Every
error body is `{ "id": string, "message": string }`, with the message in Portuguese.

Any request whose `Host` or `Origin` is not the app's own is answered `403` with `COM-001`.

## `POST /api/downloads`

Starts a run. The body is a [project list](project-list.md), up to 2 MB, with three more fields, all optional:

| Field | Rule |
| --- | --- |
| `selected` | The `id` of each chosen track: a non-empty array, with no repeated id and only ids of the list. Without the field, every track is chosen |
| `place` | Full path of the folder that holds the project's folder. A text. Missing or blank, the default place. Quotes around it are dropped, since Windows copies a path with them |
| `folderName` | Name of the project's folder. A text, made valid for Windows. Missing or blank, the project's name |

The body always brings the whole list, since the file names depend on every track. Only the chosen ones
become tracks of the Run, each with its position in the project.

| Status | When | Body |
| --- | --- | --- |
| `202` | The folder is ready and the run started | The Run |
| `400` | The body is not a list, one of the fields above breaks a rule, is not JSON or is too big | `DWN-001` |
| `409` | A run is in progress | `DWN-002` |
| `422` | The list has no tracks | `UNT-002` |
| `422` | No track has a link | `DWN-004` |
| `422` | The list is incomplete: a chosen track that could be identified is neither saved nor has a valid link | `DWN-005`, with the titles of those tracks in the message |
| `422` | `place` is not a full path | `DWN-007` |
| `500` | The project's folder cannot be prepared | `DWN-003` |

Anything but `202` leaves the current or last run as it was, and creates no run.

## `POST /api/downloads/retry`

Goes on with the run that ended, for the tracks with `canRetry`. No list is sent: the API still has their
links.

| Field | Rule |
| --- | --- |
| `position` | The `position` of one track. Without the field, every track with `canRetry` |

| Status | When | Body |
| --- | --- | --- |
| `202` | The run is `downloading` again | The Run |
| `409` | A run is in progress | `DWN-002` |
| `422` | Nothing ran, or no track with `canRetry` fits | `DWN-006` |
| `500` | The project's folder cannot be prepared | `DWN-003` |

Anything but `202` leaves the last run as it was.

## `DELETE /api/downloads`

Forgets the run, and sends `null` to every open page. A run in progress is stopped first: the request on
its way is aborted, and the answer comes once another run can start. No saved file is deleted.

| Status | When | Body |
| --- | --- | --- |
| `204` | Done, or nothing to forget | None |
| `409` | A run is being prepared | `DWN-002` |

## `GET /api/downloads/place`

Answers `200` with `{ "place": string }`, the full path of the default place.

## `GET /api/downloads/events`

`text/event-stream`, open until the page closes it. `data` is always JSON.

| Event | Data | When |
| --- | --- | --- |
| `run` | The Run, or `null` when nothing ran since the app started or the run was cleared or cancelled | On connection, and after every change |
| `ping` | `{}` | Every 15 s, so a dead connection is noticed |

```text
event: run
data: {"state":"downloading","project":{"name":"Meu Projeto"},"folder":"C:\\dev\\untitled-stream-downloader\\downloads\\Meu Projeto","tracks":[{"position":1,"title":"Intro","state":"downloading","reason":null,"canRetry":false},{"position":2,"title":"Fim","state":"skipped","reason":null,"canRetry":false}],"counts":{"total":2,"finished":1,"downloaded":0,"skipped":1,"failed":0},"error":null,"log":[{"time":"2026-12-29T15:00:00.000Z","text":"Projeto Meu Projeto: 2 faixas, 1 com link."}]}
```

The page relies on `EventSource` to reconnect, and shows "Sem conexão com o aplicativo. Tentando de
novo..." between its `error` and the next `run`. The browser gives up when it gets an error answer, so
the page then opens the stream again every 3 s.

No response or event ever holds a link, a token, the site's track ids or a file name of the site.
