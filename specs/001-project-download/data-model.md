# Data Model: Project Download

Everything lives in memory, except the files. The API holds one run at most: the current or the last.
The list a run came from is described in [contracts/project-list.md](contracts/project-list.md).

## Run

| Field | Type | Rules |
| --- | --- | --- |
| `state` | `downloading` \| `finished` | Only from `finished`, or with no run, can another one start. A new try takes the run back to `downloading` |
| `project` | `{ name }` | From the list |
| `folder` | string | Full path |
| `tracks` | Track[] | The chosen ones, in the project's order |
| `counts` | `{ total, finished, downloaded, skipped, failed }` | `finished = downloaded + skipped + failed`; equals `total` when `finished` |
| `error` | `{ id, message }` or null | Why it ended early. Gone when the user tries again |
| `log` | LogEntry[] | Append only |

A run exists only once its folder is ready. When it ends early, every track in `queued` or
`downloading` becomes `failed` with its reason. A cancelled run has no state of its own: it stops and is
forgotten.

## Track

| Field | Type | Rules |
| --- | --- | --- |
| `position` | number | Its place in the project, from 1. With tracks left out, the run's positions have gaps |
| `title` | string | As on the site |
| `state` | `queued` \| `downloading` \| `downloaded` \| `skipped` \| `failed` | |
| `reason` | string or null | In Portuguese, only when `failed` |
| `canRetry` | boolean | Only when `failed` with `UNT-006`, or by a run that ended early while its link was still valid |

When the run starts, each track takes the first state that fits:

1. `skipped`: its file exists.
2. `failed` with `UNT-004`: the list gives it no file, an earlier track has the same file, or its link is
   not a link to its own audio.
3. `queued`.

The tracks left out take part in rule 2, as an earlier track with the same file, and in the naming of the
files, but never enter the run.

A chosen track that would be `queued` with no link, or with an expired one, makes the list incomplete: it is
refused with `DWN-005`, and no run nor folder is created.

Then `queued` → `downloading` → `downloaded` or `failed`. A link that expires during the run is
noticed when the track's turn comes, before any request.

When the user tries again, a `failed` track with `canRetry` goes back to `queued`, or to `skipped` when its
file exists by then.

Kept inside the API and never sent to the page: the project's id, the site's track id, the audio's file
name on the site, the local file name, and the link. When the run ends, only the
links of the tracks with `canRetry` are kept, until none is left, the run is cleared or another starts.

## LogEntry

`{ time, text }`: `time` in ISO 8601, `text` one of the texts in the spec's log table.

## Files

```text
<place>/<folder name>/       # by default, downloads/<project name>/
├── .untitled-project.json   # { "id": "<project id>", "tracks": { "<track id>": "<track>.mp3" } }
├── <track>.mp3
└── <track>.mp3.part         # only while downloading
```

**Naming the tracks**: a track listed in `tracks` keeps that name. The others take names that are free
among the listed ones and among each other, and are added to the file before the first download. An
entry whose track left the project stays, so its name is not reused. A name in the file that is not a
plain, valid file name is ignored.

**Picking the folder**: the folder of the chosen place whose id file holds this project's id. With several,
the one with the project's name comes first. When the user wrote another name, only a folder with that name
counts, numbered or not. Without one, the first free name among `<name>`, `<name> (2)`, `<name> (3)`... where an existing folder is
never free. An id file that is missing or unreadable means that the folder is not this project's.

## Errors

| Id | Where | Message |
| --- | --- | --- |
| `COM-001` | HTTP 403 | "Requisição recusada: ela não veio deste computador." |
| `DWN-001` | HTTP 400 | "Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui." |
| `DWN-002` | HTTP 409 | "Já existe um download em andamento. Espere ele terminar." |
| `DWN-003` | HTTP 500, run | "Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões." |
| `DWN-004` | HTTP 422 | "Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista." |
| `DWN-005` | HTTP 422 | The "Incomplete list" text of the spec, with the titles of the missing tracks in the project's order |
| `DWN-006` | HTTP 422 | "Não há faixa para tentar de novo. Rode o script de novo na página do projeto e cole a nova lista." |
| `DWN-007` | HTTP 422 | "Escreva em \"Salvar em\" o caminho completo da pasta, como C:\Músicas." |
| `UNT-002` | HTTP 422 | "Este projeto não tem faixas para baixar." |
| `UNT-004` | track | "Não foi possível identificar o áudio desta faixa." |
| `UNT-006` | track | "O download desta faixa não foi concluído." |
| `UNT-007` | track | "O áudio desta faixa não está em MP3." |
| `UNT-008` | track | "O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista." |
| `UNT-009` | run | "O site pediu uma verificação, e o download parou. Tente de novo mais tarde." |

`UNT-001`, `UNT-003` and `UNT-005` belonged to the automated browser and are not reused.

An unexpected exception in a track becomes `UNT-006`. The raw exception is never logged nor sent, since
its message can hold a link: this includes the error of a body that is not valid JSON.
