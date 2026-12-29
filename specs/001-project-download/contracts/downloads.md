# HTTP Contract: Downloads

Every route is under `/api`. Shapes and error ids are in [data-model.md](../data-model.md). Every
error body is `{ "id": string, "message": string }`, with the message in Portuguese.

Any request whose `Host` or `Origin` is not the app's own is answered `403` with `COM-001`.

## `POST /api/downloads`

Starts a run. Body: `{ "url": string }`.

| Status | When | Body |
| --- | --- | --- |
| `202` | The run started. The browser may still fail to open the project: that arrives in the stream | The Run, in `opening` |
| `400` | `url` is missing, not a string or not a project's URL | `DWN-001` |
| `409` | A run is in `opening`, `waiting` or `downloading` | `DWN-002` |

Accepted `url`: after trimming, `https://untitled.stream/library/project/<id>` with an optional `/`,
query string and fragment. `<id>` matches `[A-Za-z0-9_-]+`.

## `GET /api/downloads/events`

`text/event-stream`, open until the page closes it. `data` is always JSON.

| Event | Data | When |
| --- | --- | --- |
| `run` | The Run, or `null` when nothing ran since the app started | On connection, and after every change |
| `ping` | `{}` | Every 15 s, so a dead connection is noticed |

```text
event: run
data: {"url":"https://untitled.stream/library/project/abc123","state":"downloading","project":{"name":"Meu Projeto"},"folder":"C:\\dev\\untitled-stream-downloader\\downloads\\Meu Projeto","tracks":[{"position":1,"title":"Intro","state":"downloaded","reason":null},{"position":2,"title":"Fim","state":"downloading","reason":null}],"counts":{"total":2,"finished":1,"downloaded":1,"skipped":0,"failed":0},"error":null,"log":[{"time":"2026-12-29T15:00:00.000Z","text":"Abrindo o projeto..."}]}
```

The page relies on `EventSource` to reconnect, and shows "Sem conexão com o aplicativo. Tentando de
novo..." between its `error` and the next `run`.

No response or event ever holds a signed URL, a token, a cookie or the site's internal ids.
