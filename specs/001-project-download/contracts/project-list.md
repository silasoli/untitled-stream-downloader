# Contract: Project List

What the script prints in the user's console, the page receives and `POST /api/downloads` takes. It holds
signed links: the app never logs, shows, stores or commits it.

```json
{
  "project": "Meu Projeto",
  "id": "abc123",
  "collectedAt": "2026-12-29T15:00:00.000Z",
  "scriptVersion": 2,
  "tracks": [
    { "position": 1, "id": "trck_1", "title": "Intro", "file": "a1.mp3", "url": "https://sb.untitled.stream/..." },
    { "position": 2, "id": "trck_2", "title": "Fim", "file": "b2.mp3", "url": null }
  ]
}
```

| Field | Rule |
| --- | --- |
| `project` | The project's name: string, may be empty, or null |
| `id` | `[A-Za-z0-9_-]+` |
| `scriptVersion` | The number of the script that printed the list. Never refuses it: without a number, or with one lower than the page's own script, the page warns that the script is old. Not sent to the API |
| `tracks` | Array in the project's order |
| `tracks[].position` | 1, 2, 3... in the array's order |
| `tracks[].id` | Non-empty string, unique in the list |
| `tracks[].title` | string, may be empty |
| `tracks[].file` | A file name ending in `.mp3`, or null when the page gave none or another format. Compared with the link's without regard to case, since a list may bring it in lower case |
| `tracks[].url` | string, or null when the player did not load the track |

The page sends one list, joined from the ones pasted for the same project: the newest says the tracks, and
a track with `url` null keeps the link it had when `id` and `file` are the same.

The JSON may be in one line or indented, with spaces around it. Unknown fields, `collectedAt` included,
are ignored. A list that breaks a rule is refused whole, with `DWN-001`. A `url` that is not a link to the
track's own audio does not refuse the list: only that track fails, with `UNT-004`.
