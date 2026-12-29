# Data Model: Project Download

Everything lives in memory, except the files. The API holds one run at most: the current or the last.

## Run

| Field | Type | Rules |
| --- | --- | --- |
| `url` | string | The normalized URL: `https://untitled.stream/library/project/<id>` |
| `state` | `opening` \| `waiting` \| `downloading` \| `finished` \| `failed-to-open` | See below |
| `project` | `{ name }` or null | Null until the tracks are read |
| `folder` | string or null | Full path, set together with `project` |
| `tracks` | Track[] | In the project's order, empty until read |
| `counts` | `{ total, finished, downloaded, skipped, failed }` | `finished = downloaded + skipped + failed`; equals `total` when `finished` |
| `error` | `{ id, message }` or null | Why it could not open, or why it ended early |
| `log` | LogEntry[] | Append only |

```text
          ┌──────────► waiting ◄──────────┐
          ▼               │               ▼
start ► opening ──────────┼────────► downloading ──► finished
          │               ▼
          └────────► failed-to-open
```

- `waiting` returns to the state it came from. If the browser is closed while waiting, the run ends
  as `failed-to-open` when the tracks were not read yet, and as `finished` otherwise.
- `finished` and `failed-to-open` are final. Only from them, or with no run, can another one start.
- When a run ends early, every track in `queued` or `downloading` becomes `failed` with its reason.

## Track

| Field | Type | Rules |
| --- | --- | --- |
| `position` | number | From 1 |
| `title` | string | As on the site |
| `state` | `queued` \| `downloading` \| `downloaded` \| `skipped` \| `failed` | |
| `reason` | string or null | In Portuguese, only when `failed` |

`queued` → `skipped`, or `queued` → `downloading` → `downloaded` or `failed`.

Kept inside the API and never sent to the page: the site's track id, the audio's file name on the
site, the local file name, and the signed URL.

## LogEntry

`{ time, text }`: `time` in ISO 8601, `text` one of the texts in the spec's log table.

## Files

```text
downloads/<folder name>/
├── .untitled-project.json   # { "id": "<project id>", "tracks": { "<track id>": "<track>.mp3" } }
├── <track>.mp3
└── <track>.mp3.part         # only while downloading
```

**Naming the tracks**: a track listed in `tracks` keeps that name. The others take names that are free
among the listed ones and among each other, and are added to the file before the first download. An
entry whose track left the project stays, so its name is not reused. A name in the file that is not a
plain, valid file name is ignored.

**Picking the folder**: the folder of `downloads/` whose id file holds this project's id. Without
one, the first free name among `<name>`, `<name> (2)`, `<name> (3)`... where an existing folder is
never free. An id file that is missing or unreadable means that the folder is not this project's.

## Errors

| Id | Where | Message |
| --- | --- | --- |
| `COM-001` | HTTP 403 | "Requisição recusada: ela não veio deste computador." |
| `DWN-001` | HTTP 400 | "Cole o link de um projeto do untitled.stream, como https://untitled.stream/library/project/..." |
| `DWN-002` | HTTP 409 | "Já existe um download em andamento. Espere ele terminar." |
| `DWN-003` | run | "Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões." |
| `UNT-001` | run | "Não foi possível abrir o projeto. Confira o link e se você tem acesso a ele." |
| `UNT-002` | run | "Este projeto não tem faixas para baixar." |
| `UNT-003` | run | "Não foi possível abrir o navegador." |
| `UNT-004` | track | "Não foi possível identificar o áudio desta faixa." |
| `UNT-005` | run | "O navegador foi fechado antes do fim." |
| `UNT-006` | track | "O download desta faixa não foi concluído." |
| `UNT-007` | track | "O áudio desta faixa não está em MP3." |

An unexpected exception becomes `UNT-001` before the tracks are read and `UNT-006` in a track. The
raw exception is never logged, since its message can hold a signed URL.
