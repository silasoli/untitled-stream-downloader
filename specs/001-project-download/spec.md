# Feature Specification: Project Download

**Feature Branch**: `feat/1-project-download`

**Created**: 2026-12-29

**Status**: Draft

**Input**: GitHub issue #1, "Baixar projeto": paste the URL of an untitled.stream project on a local page and get every track saved in `./downloads/<project name>`, for personal archiving.

## Clarifications

### Session 2026-12-29

- Q: Where does a second project with the same name as another one go? â†’ A: To its own folder, `<name> (2)`, with a small file in each folder that holds the project's id.
- Q: What happens to the remaining tracks when the browser window is closed during a run? → A: The run ends, they are marked "falhou", and submitting the URL again resumes it.
- Q: Does the file name carry the track's position? → A: No, only the title.
- Q: Does the app download projects that their owner marked as not downloadable? → A: Yes. It saves the audio that the player receives and does not read that mark.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Archive a whole project (Priority: P1)

The user starts the app with one command, opens the local page, pastes the URL of a project they can
open on untitled.stream and presses "Baixar projeto". A browser window opens, the app goes through
the project one track after another, and at the end every track is a complete, correctly named file
in the project's folder.

**Why this priority**: it is the reason the app exists. Everything else makes this easier to follow
or to recover.

**Independent Test**: with a local fake of the site that prefetches the next track, start a download
and compare each saved file with the audio the fake holds for the track of that name.

**Acceptance Scenarios**:

1. **Given** a project with 12 tracks and no folder for it, **When** the user submits its URL,
   **Then** `./downloads/<project name>/` is created with 12 files, each named after its track and
   holding that track's complete audio.
2. **Given** a site that fetches the next track in advance, **When** a track is requested, **Then**
   the audio fetched in advance is never saved under the requested track's name.
3. **Given** a track whose audio was already fetched in advance, so that selecting it produces no
   new audio request, **When** its turn comes, **Then** it is saved with its own audio.
4. **Given** a track whose audio cannot be identified with certainty, **When** its turn comes,
   **Then** nothing is saved for it, it is marked as "falhou" and the next track starts.
5. **Given** the text in the field is not the URL of an untitled.stream project, **When** the user
   submits it, **Then** a message in Portuguese appears right below the field and no browser opens.
6. **Given** a well-formed URL whose project does not open, **When** the user submits it, **Then** a
   message in Portuguese appears right below the field and the form can be used again.

---

### User Story 2 - Follow the download (Priority: P2)

While the download runs, the user sees on the page the project's name, how many tracks are done, a
progress bar and the state of each track, without reloading. At the end a summary says what happened
and where the files are.

**Why this priority**: a project takes minutes. Without progress, the user cannot tell a slow
download from a stuck one, nor learn which tracks failed.

**Independent Test**: start a download against the fake site with one track already on disk and one
that fails, and check the page at each step and the final summary.

**Acceptance Scenarios**:

1. **Given** a download that has just read the project, **When** the page updates, **Then** it shows
   the project's name, "0 de 12", an empty bar and 12 tracks "na fila", in the project's order.
2. **Given** a running download, **When** a track starts and finishes, **Then** its state goes from
   "na fila" to "baixando" to its final state, and the count and the bar advance.
3. **Given** a finished run with 9 downloaded, 2 skipped and 1 failed, **When** the summary appears,
   **Then** it shows those three numbers and the full path of the folder, and the failed track is
   marked in the list with its reason.
4. **Given** a running download, **When** the user reloads the page or opens it in another tab,
   **Then** the current state of the download appears again and keeps updating.
5. **Given** a running download, **When** the user looks at the form, **Then** the field and the
   button are disabled, and a second download cannot be started from any tab.
6. **Given** the log is collapsed, **When** the user opens "Ver log", **Then** the entries so far
   appear and new ones are added as they happen, with no signed URL, token or cookie in them.

---

### User Story 3 - Resume an interrupted download (Priority: P2)

A download was interrupted, or some tracks failed. The user submits the same URL again and only what
is missing is downloaded.

**Why this priority**: long projects get interrupted, and running again must be enough to finish.

**Independent Test**: stop a run halfway, run it again and check that finished files were not
downloaded again and that no partial file was taken for a finished one.

**Acceptance Scenarios**:

1. **Given** a folder with 5 of the 12 tracks, **When** the user downloads the project again,
   **Then** those 5 are marked "já existia" without being downloaded and the other 7 are downloaded.
2. **Given** the app was closed in the middle of a track, **When** the project is downloaded again,
   **Then** that track is downloaded from the start and ends up complete.
3. **Given** a project already complete on disk, **When** it is downloaded again, **Then** the
   summary shows 0 downloaded, 12 skipped and 0 failed.

---

### User Story 4 - Pass a verification by hand (Priority: P3)

The site shows a Cloudflare verification or asks for a login. The page tells the user, who solves it
in the browser window, and the download goes on by itself.

**Why this priority**: it does not happen in every run, but when it does nothing works without it.

**Independent Test**: have the fake site show a verification page, check the notice, clear the
verification and check that the run continues with no other action.

**Acceptance Scenarios**:

1. **Given** the site asks for a verification, **When** the app notices it, **Then** the page shows
   the notice within 5 seconds and the download waits.
2. **Given** the notice is on the page, **When** the user solves the verification in the browser
   window, **Then** the notice disappears and the download continues by itself.
3. **Given** a verification was solved in an earlier run, **When** a new run starts, **Then** the
   browser still has that session, and asks again only if the site does.

### Edge Cases

- Two different projects with the same name: the second goes to `<project name> (2)`, the third to
  `<project name> (3)`. A folder with that name that does not hold this project's id belongs to
  something else and is left untouched.
- Two tracks with the same title: the second is saved as `<title> (2)`, the third as `<title> (3)`,
  in the project's order. All names are set before the first download and are unique in the project:
  when a name is already taken, the next free number is used, so "Intro", "Intro" and "Intro (2)"
  become `Intro`, `Intro (2)` and `Intro (2) (2)`. Titles that differ only in
  case, or that become equal once made valid for Windows, count as the same.
- Titles with forbidden characters, reserved names (`CON`, `NUL`), trailing dots or spaces, or too
  long: the file gets a valid name, and the page still shows the original title.
- Tracks with the same title change places on the site between two runs: each one keeps its own file,
  and a new track never takes a name that belongs to another one.
- A title that already ends in `.mp3`: the file name does not repeat the extension.
- A title with nothing left once made valid: the file is named `Faixa <position>`, and a project in
  that case `Projeto sem nome`.
- A project with no tracks: treated as a project that does not open, with its own message.
- A long project that shows its tracks only as the page scrolls: every track is listed before the
  first one is downloaded.
- The audio download is cut off or comes back empty or incomplete: the track is marked "falhou" and
  no file with its final name is left.
- The user closes the browser window during the run: the run ends, the track in progress and the
  ones in the queue are marked "falhou", and the summary appears with the reason. If the tracks were
  not read yet, the run ends as "could not open", with the reason below the field.
- A verification or login appears after a track was selected: the track stays "baixando" while the
  app waits, and is then selected again with its time limit restarted.
- The audio of a track is not MP3: the track is marked "falhou" and nothing is saved for it.
- The disk is full or the folder cannot be written: the run ends the same way, and the message says
  why.
- The page loses contact with the app: it says so and shows the current state once contact is back.

## Requirements *(mandatory)*

### Functional Requirements

**Starting**

- **FR-001**: One command at the repository root MUST build the app and serve the page at
  `http://localhost:3000`.
- **FR-002**: The page MUST have a field for the project's URL and a "Baixar projeto" button.
- **FR-003**: The app MUST accept only `https://untitled.stream/library/project/<id>` URLs, ignoring
  surrounding spaces, one trailing slash, query string and fragment, and MUST refuse anything else
  before opening a browser. The `<id>` is one non-empty segment of letters, digits, `-` and `_`.
- **FR-004**: The app MUST run one download at a time. A request to start another one while one is
  running MUST be refused with a message in Portuguese.
- **FR-005**: The app MUST accept connections only from the user's own computer and MUST refuse
  requests that come from another site.

**Downloading**

- **FR-006**: The app MUST read the project's name and every track's title, in the project's order,
  before downloading the first track. When the site shows an error, or no project appears within 30
  seconds, the project does not open. Time spent waiting for the user (FR-012) does not count.
- **FR-007**: The app MUST download the tracks one after another, with a pause of 1 to 3 seconds
  between two tracks that need the site. Skipped tracks need no pause.
- **FR-008**: The app MUST save under a track's name only the audio that belongs to that track, and
  MUST never save one audio under two tracks. When the site gives two tracks the same audio, the first
  one in the project's order keeps it and the other fails as not identified.
- **FR-009**: When the app cannot tell which audio belongs to a track within 30 seconds, it MUST
  save nothing, mark the track as failed and go on. Time spent waiting for the user (FR-012) does not
  count, and the limit restarts when the track is selected again.
- **FR-010**: A failure in one track MUST NOT stop the others.
- **FR-011**: The browser MUST be visible during the whole run and MUST close when the run ends. Its
  session MUST be kept on the user's computer for the next run.
- **FR-012**: When the site asks for a verification or a login, the app MUST wait, with no time
  limit, until the user solves it or closes the browser window. It MUST NOT try to solve, hide from
  or work around it.

**Files**

- **FR-013**: Files MUST go to `./downloads/<project name>/` at the repository root (or the folder
  that FR-024 picks), created when needed, and nothing MUST be written outside `./downloads`.
- **FR-024**: Each project folder MUST hold a small file with the project's id, taken from its URL and
  written before the first track, and with the file name given to each track. A run MUST reuse the folder that holds the id of its project, and
  MUST take the next free `<project name> (N)` when the name belongs to another project.
- **FR-014**: A file MUST be named `<track title>.mp3`, and folder and file names MUST be valid on
  Windows.
- **FR-015**: A track whose file already exists MUST be skipped without being downloaded. A track keeps
  the file name it got in an earlier run, even when the project's order changed since then.
- **FR-016**: A file MUST appear under its final name only once complete.

**What the page shows**

- **FR-017**: During a run the page MUST show the project's name, the count of finished tracks
  ("4 de 12"), a progress bar and the list of tracks. Downloaded, skipped and failed tracks all
  count as finished.
- **FR-018**: Each track MUST show one state: "na fila", "baixando", "baixada", "já existia" or
  "falhou". A failed track MUST also show its reason in Portuguese.
- **FR-019**: At the end the page MUST show a summary with the downloaded, skipped and failed counts
  and the full path of the folder.
- **FR-020**: The page MUST have a "Ver log" section, collapsed by default, with the time and text of
  each event of the current or last run, updated live.
- **FR-021**: The page MUST show a change of state within 1 second, without a reload, and MUST show
  the current or last run again after a reload, until the app is closed or another run starts.
- **FR-022**: Signed audio URLs, tokens and cookies MUST NOT appear on the page, in the log or in
  error messages.
- **FR-023**: Every text the user sees MUST be in Brazilian Portuguese.

### Page and Messages

One dark page, a single centered column (at most about 670 px), usable down to 360 px wide. It uses
the theme that already exists in the app: near-black background, green as the primary color, red
only for failures. From top to bottom:

1. **Title and form**: "Untitled Downloader", then the field, with
   `https://untitled.stream/library/project/...` as its placeholder, and the green button beside it
   (below it on a narrow screen).
2. **Error**: small red text right below the field, gone when the user submits again. It shows why a
   URL was refused or a project could not open, browser start failures included.
3. **Verification notice**: a highlighted yellow box above the progress, shown only while the app
   waits. The same box says when the page lost contact with the app, and the last known state stays
   visible below it.
4. **Progress**: the project's name as a heading, the count at the right, the bar across the column.
5. **Summary**: takes the place right below the bar when the run ends, with the three counts and the
   folder's path in monospaced text that can be selected. When the run ended early, the reason comes
   first, in red.
6. **Tracks**: one row per track, with its position, its title (cut with an ellipsis when long) and
   its state at the right, as an icon and a word, never as color alone. "Na fila" is muted,
   "baixando" is animated, "baixada" is green, "já existia" is neutral and "falhou" is red, with the
   reason below the title.
7. **"Ver log"**: closed at the bottom. Open, it is a monospaced box of limited height that scrolls
   and follows the newest entry. It is present in every state except "Nothing run yet".

Messages appear only in these places, never as pop-up toasts.

| State of the page | What it shows |
| --- | --- |
| Nothing run yet | Only the title and the form |
| Opening the project | Form disabled, button reads "Baixando...", and "Abrindo o projeto..." where the progress will be |
| Waiting for the user | The notice, with the progress so far below it |
| Downloading | Progress, tracks and log, with the form disabled |
| Finished | Summary, tracks and log, with the form enabled again and the URL still in it |
| Could not open | The error below the field, the log, and the form enabled with the URL still in it |

| Situation | Message |
| --- | --- |
| Empty or invalid URL | "Cole o link de um projeto do untitled.stream, como https://untitled.stream/library/project/..." |
| Project does not open | "Não foi possível abrir o projeto. Confira o link e se você tem acesso a ele." |
| Project with no tracks | "Este projeto não tem faixas para baixar." |
| Another run in progress | "Já existe um download em andamento. Espere ele terminar." |
| Browser does not start | "Não foi possível abrir o navegador." |
| Verification or login | "O site pediu uma verificação. Resolva na janela do Chromium que se abriu: o download continua sozinho depois." |
| Summary, always with the three counts | "9 baixadas, 2 já existiam, 1 falhou". Only 1 takes the singular: "1 baixada, 1 já existia, 0 falharam" |
| Audio not identified | "Não foi possível identificar o áudio desta faixa." |
| Audio is not MP3 | "O áudio desta faixa não está em MP3." |
| Audio cut off or refused | "O download desta faixa não foi concluído." |
| Browser closed | "O navegador foi fechado antes do fim." |
| Folder cannot be written | "Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões." |
| Page lost contact | "Sem conexão com o aplicativo. Tentando de novo..." |

| Event in the log | Text |
| --- | --- |
| Run started | "Abrindo o projeto..." |
| Project read | "Projeto <nome> aberto: 12 faixas." |
| Verification asked | "O site pediu uma verificação. Esperando você resolver." |
| Verification solved | "Verificação resolvida. Continuando..." |
| Track started | "Baixando: <faixa>" |
| Track saved | "Baixada: <faixa>" |
| Track skipped | "Já existia: <faixa>" |
| Track failed | "Falhou: <faixa>. <motivo>" |
| Run ended | The summary's text, after the reason when it ended early |
| Project could not open | The message shown below the field |

### Key Entities

- **Download run**: one attempt to archive a project: its URL, state (opening, waiting for the user,
  downloading, finished, could not open), project, tracks, log and summary. It lives only while the
  app is open.
- **Project**: an id (from its URL), a name and an ordered list of tracks. It maps to one folder,
  recognized by the id.
- **Track**: a position, a title, a file name, a state and, when it failed, a reason.
- **Log entry**: a time and a text in Portuguese, free of secrets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the open page, the user starts archiving a project with one paste and one click.
- **SC-002**: In every run, 100% of the saved files hold the audio of the track they are named
  after, including in projects where the site fetches the next track in advance.
- **SC-003**: After an interruption at any point, running the same URL once more completes the
  project without downloading again any finished track.
- **SC-004**: At any moment of a run, the page shows what is happening with a delay of at most
  1 second, counted from when the app notices it. Noticing a verification may take up to 5 seconds.
- **SC-005**: Every track of the project is accounted for in the summary: downloaded, skipped and
  failed add up to the total.
- **SC-006**: No signed URL, token or cookie is found in the page, the log or the error messages of
  any run.

## Assumptions

- The user archives only projects they can already open on untitled.stream, on Windows, with one
  person using the app at a time.
- The site shows the project's name as the page's main heading and each track's title as a
  third-level heading, creates a track's audio address only when the track is selected, fetches the
  next one in advance, and serves the audio as MP3. If the site changes, the app has to be updated.
  These facts were checked by hand on a real project on 2026-12-29 (see `research.md`).
- File names carry only the title, so the folder does not keep the project's order.
- A project renamed on the site keeps the folder it already has, found by its id.
- An existing file is taken as good by its name alone, without checking its content. To download a track again, the user deletes
  its file.
- A failed track is not tried again in the same run: the user submits the URL again.
- There is no cancel button. Closing the browser window ends the run.
- A project that the user can play is downloaded even when its owner marked it as not downloadable.
- Out of scope: history of past downloads, several projects at once, choosing tracks or the folder,
  editing audio tags, and downloading cover art.
