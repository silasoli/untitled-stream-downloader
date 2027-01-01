# Data Model: Online Version

Everything lives in the memory of one open page. The list is the one of
[project-list.md](../001-project-download/contracts/project-list.md).

## Run

The `Run` of `downloader-app/src/lib/run.ts`, which the components already draw, with these differences:

| Field | Online |
| --- | --- |
| `folder` | Empty, never shown |
| `tracks[].state` | Never `skipped` |
| `counts.skipped` | Always 0, and left out of the texts |
| `zip` | New, `null` in the local app: what the summary needs to know about the files |

`zip` holds `name` (the base name, valid on Windows), `savedParts` (how many were handed over during the run),
`waiting` (how many tracks arrived and are in no saved file) and `canSaveAgain`.

States: `downloading` → `finished`, and back to `downloading` with a new try. Clearing or cancelling drops the run.

## What the page keeps beside the run, never in it

| Data | Until |
| --- | --- |
| Links of the tracks to download | The track ends. After the run, only the ones with `canRetry` stay |
| Audio of each track that arrived, a `Blob` | The part that holds it is saved and another track arrives, or the run is dropped |
| File name of each track, from the whole list | The run is dropped |

## Parts

- A part takes the tracks that arrived, in the order of the project, up to `PART_LIMIT_BYTES` (300 MB of audio).
- Before a track that would pass the limit is added, the part is saved and its audio dropped. A track alone over the
  limit makes a part of its own.
- The names are `<name>.zip` when nothing was split, and `<name> (parte N).zip` otherwise. The first part is only named
  when it is saved, so a project that fits never gets a number.
- At the end, the last part is saved by itself when every chosen track arrived. Otherwise it waits for the button.
- The last file saved can be saved again until the run is dropped, another track arrives in a new try, or another run starts.

After a new try that follows a saved `.zip`, the audio that was saved and the one that just arrived make the file
together when no part was split, as US2 scenario 3 asks. After a split, the new tracks go in the next part.

## Errors

| Id | Meaning | Effect |
| --- | --- | --- |
| `DWN-004`, `DWN-005`, `UNT-002` | The texts of the local app: no link, incomplete list, no tracks | The run does not start |
| `UNT-004`, `UNT-007`, `UNT-008` | Not identified, not MP3, link expired | The track fails, with no new try |
| `UNT-006` | Audio refused or cut off | The track fails, and can be tried again |
| `UNT-009` | Verification asked | The run ends. What was left behind can be tried again |
| `ONL-001`, `ONL-002` | The function refused the site, or the link | The run ends, as no valid answer |
| `ONL-003` | No valid answer from the server | The run ends. What was left behind can be tried again |
