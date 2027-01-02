# Feature Specification: Project Download

**Feature Branch**: `feat/1-project-download`

**Created**: 2026-12-29

**Status**: Approved, revised on 2026-12-29 to replace the automated browser with a pasted list, and again to download only with a complete list

**Input**: GitHub issue #1, "Baixar projeto": get every track of an untitled.stream project saved in `./downloads/<project name>`, for personal archiving. The issue asked for the project's URL and an automated browser. This revision takes a list of links that the user copies from their own browser.

## Clarifications

### Session 2026-12-29

- Q: Where does a second project with the same name as another one go? → A: To its own folder, `<name> (2)`, with a small file in each folder that holds the project's id.
- Q: Does the file name carry the track's position? → A: No, only the title.
- Q: Does the app download projects that their owner marked as not downloadable? → A: Yes. It saves the audio that the player receives and does not read that mark.

### Revision 2026-12-29: the pasted list

On the real site, Cloudflare refused the automated browser, even with the user solving the verification
in its window. Hiding the automation is not an option, so the app no longer opens the site.

- Q: How does the app learn the tracks and their links? → A: The user opens the project in their own browser, runs a script that the app's page offers and copies the list that it prints. The user pastes it on the page.
- Q: Does the script play or select the tracks? → A: Yes, changed by the owner later on the same day. It clicks the tracks one by one in the user's own browser. The page warns that running it is the user's responsibility. The first version only read what the player had loaded.
- Q: What about a list made by someone else, for a project the user cannot open? → A: The app cannot tell who made a list. The steps on the page say to use only lists that the user copied, and that is the user's responsibility.
- Q: What happens when tracks of the list have no link? → A: The app waits for the complete list. It names the tracks that are missing, joins the lists the user pastes, and downloads only when nothing is missing.
- Q: After an interrupted run, do the tracks already saved need a link again? → A: No. A saved track counts as ready.
- Checked by hand on a real project with 38 tracks: the list linked 36 played tracks to their audio, and all 36 were downloaded outside the browser, complete, in MP3 and all different. The other 2 had no link.

### Revision 2026-12-29: folder, name and cancel

The project will be open source, so other people will run it on their own computers.

- Q: How does the user choose where to save? → A: In a field with the full path, filled in with the last folder used. A browser does not tell a page the path of a folder, and a folder window opened by the app would work only on Windows.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Archive a project from its list (Priority: P1)

The user has the list of a project. They start the app with one command, open the local page, paste
the list and press "Baixar projeto". When tracks are missing, the app names them and waits for another
list. Once the list is complete, it downloads one track after another, and at the end every track is a
complete, correctly named file in the project's folder.

**Why this priority**: it is the reason the app exists. Everything else makes this easier to prepare,
to follow or to recover.

**Independent Test**: with a local fake of the audio server, paste a list written by hand and compare
each saved file with the audio the fake holds for the track of that name.

**Acceptance Scenarios**:

1. **Given** a list of 12 tracks, all with a link, and no folder for the project, **When** the user
   submits it, **Then** `./downloads/<project name>/` is created with 12 files, each named after its
   track and holding that track's complete audio.
2. **Given** a list where 2 of 12 tracks have no link and are not saved, **When** the user submits it,
   **Then** nothing is downloaded or created, a message names those 2 and says how to get them, and the
   page keeps the 10 links.
3. **Given** a track whose link leads to another track's file, **When** the list is submitted,
   **Then** nothing is saved for it, it is marked "falhou" as not identified and the other tracks are
   downloaded.
4. **Given** a pasted text that is not a list made by the script, **When** the user pastes it,
   **Then** a message in Portuguese appears right below the field, the field stays empty and nothing is
   downloaded.
5. **Given** a list with a link to an address that is not the site's audio server, **When** the user
   submits it, **Then** the app makes no request to that address and the track is marked "falhou" as
   not identified.
6. **Given** a pasted list, **When** the user looks at the page, **Then** it shows the project's name
   and how many tracks have a link, and never the links.
7. **Given** a page that keeps a list with 10 of 12 links, **When** the user pastes a list of the same
   project with the other 2, whether or not it repeats the first 10, **Then** the field shows 12 of 12,
   and submitting downloads the 12 tracks.
8. **Given** a page that keeps a list, **When** the user pastes a list of another project, **Then** the
   new list takes its place and no link of the first one is used.
9. **Given** a pasted list of 12 tracks, **When** the user looks at the page, **Then** the 12 tracks
   are listed and checked, and nothing is downloaded until they press the button.
10. **Given** a list of 12 tracks with 3 checked, **When** the user submits it, **Then** only those 3
    are downloaded, and the run shows "3 de 3" at the end.
11. **Given** a list where 2 of 12 tracks have no link, **When** the user unchecks those 2 and submits,
    **Then** the other 10 are downloaded.
12. **Given** two tracks with the same title, **When** the user downloads only the second one, **Then**
    its file is named `<title> (2)`, as if both had been chosen.
13. **Given** a pasted list, **When** the user writes `D:\Músicas` in "Salvar em" and "Verão" in "Nome da
    pasta" and submits, **Then** the files go to `D:\Músicas\Verão\`, and nothing is written elsewhere.
14. **Given** a run that was accepted in `D:\Músicas`, **When** the user pastes another list, even after a
    reload, **Then** "Salvar em" already says `D:\Músicas`, and the name is the one of the new project.
15. **Given** "Salvar em" with `Músicas`, which is not a full path, **When** the user submits, **Then** a
    message says so, nothing is created and the page keeps the list.

---

### User Story 2 - Follow the download (Priority: P2)

While the download runs, the user sees on the page the project's name, how many tracks are done, a
progress bar and the state of each track, without reloading. At the end a summary says what happened
and where the files are.

**Why this priority**: a project takes minutes. Without progress, the user cannot tell a slow
download from a stuck one, nor learn which tracks are missing.

**Independent Test**: start a download against the fake audio server with one track already on disk
and one that fails, and check the page at each step and the final summary.

**Acceptance Scenarios**:

1. **Given** a list of 12 tracks, all with a link and none on disk, **When** the run starts, **Then**
   the page shows the project's name, "0 de 12", an empty bar and 12 tracks "na fila", in the
   project's order.
2. **Given** a running download, **When** a track starts and finishes, **Then** its state goes from
   "na fila" to "baixando" to its final state, and the count and the bar advance.
3. **Given** a finished run with 9 downloaded, 2 skipped and 1 failed, **When** the
   summary appears, **Then** it shows those three numbers and the full path of the folder, and the
   failed track is marked in the list with its reason.
4. **Given** a running download, **When** the user reloads the page or opens it in another tab,
   **Then** the current state of the download appears again and keeps updating.
5. **Given** a running download, **When** the user looks at the form, **Then** the field and the
   button are disabled, and a second download cannot be started from any tab.
6. **Given** the log is collapsed, **When** the user opens "Ver logs do sistema", **Then** the entries so far
   appear and new ones are added as they happen, with no link or token in them.
7. **Given** a run with 5 of 12 tracks downloaded and one in progress, **When** the user clicks
   "Cancelar", **Then** the download stops, the 5 files stay, nothing is left of the one in progress, and
   every open page forgets the run, ready for another list. A list pasted in another page and not sent
   yet stays there.
8. **Given** a cancelled run, **When** the user pastes a list of the same project again, **Then** the 5
   tracks are marked "já existia" and the others are downloaded.

---

### User Story 3 - Complete a project (Priority: P2)

A download was interrupted or some tracks failed. The user runs the script again, pastes the new list of
the same project, and only what is missing is downloaded.

**Why this priority**: links expire about 3 hours after the track is played and a run can be cut short,
so running the script and pasting again must be enough to finish.

**Independent Test**: stop a run halfway, submit a list again and check that finished files were not
requested again and that no partial file was taken for a finished one.

**Acceptance Scenarios**:

1. **Given** a folder with 5 of the 12 tracks, **When** the user submits a list of the project again,
   **Then** those 5 are marked "já existia" without being downloaded, even the ones that have no link
   in the new list, and the others are downloaded.
2. **Given** the app was closed in the middle of a track, **When** a list of the project is submitted
   again, **Then** that track is downloaded from the start and ends up complete.
3. **Given** a project already complete on disk, **When** a list of it with at least one link is
   submitted, **Then** the summary shows 0 downloaded, 12 skipped and 0 failed.
4. **Given** a folder with 5 of the 12 tracks, **When** the user submits a list with a link for only 6 of
   the other 7, **Then** nothing is downloaded and the message names only the one that is missing.
5. **Given** a list with expired links of tracks that are not saved, **When** the user submits it,
   **Then** those tracks are named as missing and no request is made.
6. **Given** a run that ended with 3 tracks whose download was not completed, **When** the user clicks
   "Tentar de novo" on one of them, **Then** only that one is requested again, without pasting a list, and
   the summary counts it by its new state.
7. **Given** the same run, **When** the user clicks "Tentar de novo as 3 faixas", **Then** the 3 are
   downloaded one after another and the others are left alone.
8. **Given** a run that ended because of a verification, **When** the user tries again later, **Then** the
   tracks that it left behind are downloaded, unless the site asks for a verification again.
9. **Given** a failed track whose link expired since then, **When** the user tries it again, **Then** no
   request is made, its reason says how to get a new link and it has no "Tentar de novo" anymore.

---

### User Story 4 - Get the list from the site (Priority: P2)

The user does not have a list yet. The page explains the steps and gives a script to copy. The user
runs it in the console of their own browser, on the project's page. The script clicks the tracks one by
one and prints the list, which the user copies.

**Why this priority**: without the list nothing works, but a list can be made with a script kept
elsewhere, so US1 has value before this.

**Independent Test**: run the script on a local fake of the project's page, load some audio files the
way the player does, and check the tracks it clicked and the list and texts it printed.

**Acceptance Scenarios**:

1. **Given** the page with no run, **When** the user looks at it, **Then** the steps of "Como conseguir
   a lista" are already visible, with a button that copies the script. After a run they are collapsed,
   and the user can open them again.
2. **Given** the project's page, **When** the user runs the script, **Then** it clicks each track that
   has no link yet, one at a time, and prints in one line a list with every track in the project's
   order, with a link for each track whose audio the player loaded, then how many have a link and which
   are missing.
3. **Given** the player loaded the next track in advance, **When** the script prints the list,
   **Then** that audio is linked to its own track and not to the one that was played.
4. **Given** a page that is not a project, or whose data the script does not recognize, **When** the
   user runs the script, **Then** the console says so and no list is printed.
5. **Given** the script is clicking the tracks, **When** the user types `__stopCollection()`, **Then**
   it stops clicking and prints the list with the links it has so far.
6. **Given** a page where the browser loads more than 250 resources after the script was run, **When**
   the script prints the list, **Then** every track that was loaded still has its link.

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
- A list with no tracks, or in which no track has a link: refused with its own message, even when every
  file already exists. Nothing is created on disk.
- A track whose audio cannot be identified, because the page gave it no audio file, an earlier track has
  the same one or its link leads elsewhere, does not make the list incomplete, since playing it again
  would not help. It is marked "falhou" when the run starts, unless its file is on disk, when it is "já
  existia".
- A refused text pasted over a list: the message appears and the list pasted before stays.
- The user reloads the app's page before submitting: the links it kept are gone, and the list has to be
  pasted again.
- The audio server answers a track with an error: the track is marked "falhou" and the next starts.
- The audio server asks for a verification: the run ends, the track in progress and the ones in the
  queue are marked "falhou", and the reason appears in the summary. The app does not try again
  by itself.
- The audio download is cut off or comes back empty or incomplete: the track is marked "falhou" and
  no file with its final name is left.
- The audio of a track is not MP3: the track is marked "falhou" and nothing is saved for it.
- A link expires during a long run, before its turn: the track is marked "falhou" with a reason that says
  how to get a new link, and no request is made for it.
- The list holds the same track twice: refused, as a text that is not a list.
- The player loaded the same track more than once: the list holds its first link, so the steps ask for a
  reload before running the script.
- The user goes from one project to another without reloading, before or while the script runs: the page
  still holds the first project's data. The script stops clicking, asks for a reload and prints no list.
- The user reaches the project from another page of the site, without reloading: the page has no data of
  the project. The script clicks nothing, asks for a reload and prints no list.
- The disk is full or the folder cannot be written: the run ends, the track in progress and the ones
  in the queue are marked "falhou", and the message says why.
- The page loses contact with the app: it says so and shows the current state once contact is back.
- The user reloads the project's page while the script runs: it stops, and has to be pasted again. The
  steps on the page warn about it.

## Requirements *(mandatory)*

Numbers are kept from the first version, so FR-024 to FR-026 appear next to what they relate to.

### Functional Requirements

**Starting**

- **FR-001**: One command at the repository root MUST build the app and serve the page at
  `http://localhost:3000`.
- **FR-002**: The page MUST have a field that takes the pasted list and a "Baixar projeto" button. Once
  a valid list is pasted, the field MUST show the project's name and how many tracks have a link, and
  MUST NOT show the pasted text. A refused text MUST NOT be shown either: the field goes back to what it
  showed before.
- **FR-029**: Before a download, the page MUST list the tracks of the pasted list, in the project's order,
  each with a checkbox, its position and its title, and "com link", or "sem link (falta áudio)" when it has none. All start checked.
  One more checkbox checks or unchecks all, and a count says how many are chosen. With none chosen the
  button is disabled. Only the chosen tracks are downloaded, shown in the run and counted in it. A
  refused start keeps the choice, and so does another list of the same project, whose new tracks come
  checked.
- **FR-027**: The app MUST download only with a complete list. A list is complete when every chosen track
  has a link that did not expire or has its file saved, leaving out the tracks whose audio cannot be
  identified. An incomplete list MUST be refused before any request to the site and before anything is
  written, with a message that names the missing tracks and says how to get them.
- **FR-028**: The page MUST join a pasted list with the one it keeps when both are of the same project:
  the new list says the tracks, and a track without a link in it keeps the link it had, when its audio
  file is the same. A list of another project MUST replace the one before.
- **FR-003**: The app MUST accept only a list in the script's format: the project's name and id, and for
  each track its position, id, title, audio file name and link, the last two possibly missing. No two
  tracks have the same id or position. It does not matter which tool wrote the list, as long as the
  format is the same. The
  project's id is one non-empty segment of letters, digits, `-` and `_`. Anything else MUST be refused
  before any request and before anything is written.
- **FR-004**: The app MUST run one download at a time. A request to start another one while one is
  running MUST be refused with a message in Portuguese.
- **FR-005**: The app MUST accept connections only from the user's own computer and MUST refuse
  requests that come from another site.

**Getting the list**

- **FR-025**: The script MUST click the project's tracks one at a time, with a pause between them, skip
  the ones that already have a link, and stop when the user asks. After a click it MUST wait for the audio of
  that track, up to 20 seconds, before it goes on. It reads the page's data and the
  links that the player loads, and may ask the browser to keep a longer record of what it loads. It MUST
  NOT make requests of its own, and MUST NOT read cookies or anything else of the user's session.
- **FR-026**: The page MUST have a "Como conseguir a lista" section with the steps, a button that
  copies the script and, before the button, a highlighted warning that the script clicks for the user and
  that running it is their responsibility. The script MUST link each audio to its track by the audio's
  file name, never by the order in which it was loaded. It takes the project's name and tracks from the
  page's data, and its id from the address, and MUST print no list when the two are of different projects.
  A button "Saber mais", beside the one that copies, MUST open the steps in a dialog, one at a time.
- **FR-035**: The script MUST have a version number, raised with each change, that it prints when it runs and
  puts in the list. The button MUST copy the version that came with the page. The page MUST accept a list
  made by an older script, and warn about it while it keeps the list.

**Downloading**

- **FR-006**: The app MUST take the project's name and the tracks, in the project's order, from the
  list, and MUST NOT open or request the project's page.
- **FR-007**: The app MUST download the tracks one after another, with a pause of 1 to 3 seconds
  between two downloads. Tracks that need no download need no pause.
- **FR-008**: The app MUST save under a track's name only the audio that belongs to that track, and
  MUST never save one audio under two tracks. A link is used only when it leads to the track's own audio
  file, on the site's audio server. When two tracks have the same audio file, the first one in the
  project's order keeps it and the other fails as not identified.
- **FR-009**: The app MUST request only links of the site's audio server, as the Assumptions describe
  them, over HTTPS, and MUST NOT follow redirects. It MUST read the expiry that the link itself carries
  and MUST NOT request an expired one.
- **FR-010**: A failure in one track MUST NOT stop the others, except in the cases that end the run: a
  verification asked by the audio server, and a folder that cannot be written.
- **FR-011**: The links MUST be kept only in memory and MUST NOT be written to disk. The page drops them
  once the run is accepted, and keeps them when the start is refused, so the user can try again. When
  the run ends, the rest of the app drops them too, except the links of the tracks that FR-031 lets the
  user try again. Those go when the track no longer needs them, when the user clears the page, when
  another run starts or when the app is closed.
- **FR-012**: When the audio server asks for a verification, the app MUST stop the run and say so. It
  MUST NOT try to solve, hide from or work around it.

**Files**

- **FR-013**: Files MUST go to `<place>/<name>/` (or the folder that FR-024 picks), created when needed,
  and nothing MUST be written outside it. The user chooses both. The place is a full path, by default
  `./downloads` at the repository root. The name is by default the project's.
- **FR-032**: The page MUST offer the last place used by a run it started, also after a reload. A place that
  is not a full path MUST be refused before anything is created.
- **FR-024**: Each project folder MUST hold a small file with the project's id, taken from the list and
  written before the first track, and with the file name given to each track. A run MUST reuse the
  folder that holds the id of its project, and MUST take the next free `<project name> (N)` when the
  name belongs to another project. It looks only in the chosen place. When the user writes another name,
  only a folder with that name is reused, and otherwise a new one is created. With the project's own name,
  any folder of the project is, and the one that has that name comes first.
- **FR-014**: A file MUST be named `<track title>.mp3`, and folder and file names MUST be valid on
  Windows.
- **FR-015**: A track whose file already exists MUST be skipped without being downloaded, with or
  without a link. A track keeps the file name it got in an earlier run, even when the project's order
  changed since then.
- **FR-016**: A file MUST appear under its final name only once complete.

**What the page shows**

- **FR-017**: During a run the page MUST show the project's name, the count of finished tracks
  ("4 de 12"), a progress bar and the list of tracks. Downloaded, skipped and failed tracks all count as
  finished. The skipped ones and the ones not identified are settled when the run starts.
- **FR-018**: Each track MUST show one state: "na fila", "baixando", "baixada", "já existia" or
  "falhou". A failed track MUST also show its reason in Portuguese.
- **FR-019**: At the end the page MUST show a summary with the downloaded, skipped and failed counts
  and the full path of the folder.
- **FR-020**: The page MUST have a "Ver logs do sistema" section, collapsed by default, with the time and text of
  each event of the current or last run, updated live.
- **FR-034**: The page MUST have a dark and a light theme, and a button at the top that changes from one to the
  other. It starts dark, and keeps the last theme chosen in that browser, also after a reload.
- **FR-030**: The page MUST have a "Limpar" button while it keeps a list or shows a run that ended. It
  drops the list, the choice of tracks and the error, and forgets the last run, so the page goes back to
  how it opens. It MUST NOT delete any file, and is not there during a run.
- **FR-033**: During a run the page MUST have a "Cancelar" button in the place of "Limpar". It stops the
  track in progress, starts no other, drops every link and forgets the run, so the page goes back to how it
  opens. The files already saved stay, and nothing incomplete is left of the track in progress: when
  its audio had already arrived whole, its file stays too. The app is ready for
  another list as soon as the page is empty.
- **FR-031**: Once a run ended, each track whose download was not completed, or that was left behind by
  a run that ended early with its link still valid, MUST have a "Tentar de novo" button, and with 2 or more of them there MUST be
  one button for all. It MUST NOT be offered when trying again cannot help: an audio not identified or
  not MP3, or an expired link. The same run goes on: only those tracks are requested, with the same pause
  between them, and the rest keep their state. The app MUST NOT try again by itself.
- **FR-021**: The page MUST show a change of state within 1 second, without a reload, and MUST show
  the current or last run again after a reload, until the app is closed, another run starts
  or the user clears it.
- **FR-022**: Links and their tokens MUST NOT appear on the page, in the log or in error messages. The
  only places that hold them are the list that the script prints in the user's own console, the
  clipboard, the request that starts the run, and the memory that FR-011 allows.
- **FR-023**: Every text the user sees MUST be in Brazilian Portuguese, except what the script prints.

### Page and Messages

One page, centered (at most about 1280 px), usable down to 360 px wide. It starts in a dark
theme, an almost black blue with lighter boxes, and has a light one, gray with white boxes, as FR-034 says. The
typeface is Jost. Purple is the primary color, green is for what went well, red for
failures and tracks with no link, and orange for warnings. The structure follows a picture that the owner chose.

From 1024 px on, a list and a run take two columns: where to save, or the progress and the summary, with the
steps below them, at the left, and the tracks at the right. In a window of at least 1024 by 608 px the page
itself does not scroll with a list or a run: only the tracks do, inside their box, and the left column when it
does not fit. With both, the last run comes below the list. Below that, everything is one column, in the
order below. On a phone, while the page keeps a list, the buttons of the form stay fixed at the bottom of the
screen, and an error is brought into view. From top to bottom:

0. **Top bar**: the symbol, "Untitled stream download", a button "Como conseguir a lista" that opens and closes
   the steps, and a button that changes the theme.
1. **Form**: the field, under the label "Cole aqui a lista do projeto ou JSON..." and with "Cole aqui a lista do
   projeto" as its placeholder, and the purple button beside it (below it on a narrow screen). With a list, the
   field reads "TETO: 36 de 38 faixas com link". The button is disabled until there is a valid list. It
   does not wait for all the links, since only the app knows which tracks are already saved. "Limpar"
   comes next to it, as FR-030 says, or "Cancelar" during a run, as FR-033 says.
2. **Error**: small red text right below the field, gone when the user pastes again. It shows why a
   list was refused or a run could not start. The names of the missing tracks come in an orange box instead, once,
   above the tracks to choose.
   **Tracks to choose**: below the error, only while the page keeps a list. The title is "Faixas do
   Projeto", with the count, "3 de 12 selecionadas", and the checkbox "Todas as faixas" at its right. Then one row per track, in a box of
   limited height that scrolls. The button reads "Baixar projeto" with all chosen, and "Baixar 3 faixas"
   or "Baixar 1 faixa" otherwise. Each track says "com link" or, in red, "sem link (falta áudio)".
   At the bottom come how many are ready, "13 faixas prontas para download", the full path of the folder and the log.
   **Where to save**: before the tracks, only while the page keeps a list, under "Destino do Download", two fields: "Salvar em", with the
   full path, and "Nome da pasta", with the project's name. Emptied, they mean the default.
3. **"Como conseguir a lista"**: a section, open until something runs and collapsed after. With no list and no run
   it takes the whole width, with numbered steps side by side when they fit, each with a small picture (a screenshot, or a drawing where a real one would show links), the orange warning about the script, the "Copiar script" button, which
   reads "Copiado" for a moment after a click, and the warning about links.
   With a list or a run it goes to the left column, below what is there, with shorter texts and no pictures. On a
   narrow screen it comes after the tracks.
   **"Saber mais"** opens a dialog, "Como conseguir a lista do projeto", with one step at a time: its picture, large,
   its text and a warning, and the button that copies the script up to step 3. The row of the 6 steps leads straight
   to any of them. "Voltar" and "Próximo passo" go through them, and so does "Avançar (2/6)" at the bottom, which a
   narrow screen does not show. "Fechar", "Cancelar", Esc or a click outside close it, and it opens again at the same
   step. After the last one it starts over.
4. **Lost contact**: a highlighted orange box above the progress, shown only while the page has no
   contact with the app. The last known state stays visible below it.
5. **Progress**: the project's name as a heading, the count at the right, and the bar, drawn as a sound wave that
   fills up.
6. **Summary**: takes the place right below the bar when the run ends, with the three counts and the
   folder's path in text that can be selected. When the run ended early, the reason comes
   first, in red. With 2 or more tracks to try again, "Tentar de novo as 3 faixas" comes last. When only some
   of the tracks that failed can be tried again, a text says how many cannot. When a new
   try is refused, its message appears there, in red.
7. **Tracks**: one row per track, with its position, its title (cut with an ellipsis when long) and
   its state at the right, as an icon and a word, never as color alone. "Na fila" is muted,
   "baixando" is animated, "baixada" is green, "já existia" is neutral and
   "falhou" is red, with the reason below the title and, as FR-031 says, "Tentar de novo" below it.
8. **"Ver logs do sistema"**: closed, at the bottom of the box of the tracks. Before any run it says "Nada foi baixado ainda.". Open, it is a monospaced box of limited height that scrolls
   and follows the newest entry. It is present in every state except the first one.

Messages appear only in these places, never as pop-up toasts.

| State of the page | What it shows |
| --- | --- |
| Nothing run yet | The title, the form and the open steps |
| List pasted | The form, where to save, the steps and the tracks to choose, then the last run, if any |
| Downloading | Progress, collapsed steps, tracks and log, with the form disabled and the button reading "Baixando..." |
| Finished | Summary, collapsed steps, tracks and log, with the form enabled and the field empty, ready for another list |

A refused list changes nothing else on the page: the error appears below the field, and the last run,
if any, stays.

| Steps in "Como conseguir a lista" |
| --- |
| 1. "Abra o projeto no seu navegador e recarregue a página." |
| 2. "Clique na capa do projeto, onde diz “click anywhere to open”, e espere a lista de faixas aparecer." |
| 3. "Abra o console (F12), cole o script e aperte Enter. Se o navegador bloquear a colagem, siga o aviso que ele mostrar no console." |
| 4. "Espere o script clicar em todas as faixas, sem recarregar nem sair da página. Para parar antes, digite __stopCollection() no console e aperte Enter." |
| 5. "No fim, o console mostra a lista: uma linha que começa com {. Copie essa linha inteira. Se ela aparecer cortada, use o botão de copiar no fim dela." |
| 6. "Cole a lista no campo acima. Os links valem por cerca de 3 horas." |
| Warning about the script: "O script clica nas faixas do site por você, e o uso dele é responsabilidade sua. Se o site pedir uma verificação, pare o script." |
| Warning about links: "Use só listas que você mesmo copiou. A lista dá acesso às faixas até os links vencerem: não a envie para ninguém." |

| The same steps beside a list or a run |
| --- |
| 1. "Abra o projeto no navegador e recarregue a página." |
| 2. "Clique na capa do projeto ("click anywhere to open")." |
| 3. "Abra o console (F12), cole o script e aperte Enter." |
| 4. "Espere o script clicar em todas as faixas." |
| 5. "Copie a linha final gerada no console (JSON)." |
| 6. "Cole no campo acima." |
| Warning about the script: "O script clica nas faixas por você. O uso é de sua responsabilidade." |
| Warning about links: "Use apenas listas que você copiou. Os links expiram em ~3 horas." |

| Situation | Message |
| --- | --- |
| Text that is not a list | "Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui." |
| List with no tracks | "Este projeto não tem faixas para baixar." |
| List from an older script, which is accepted | "Esta lista veio de uma versão antiga do script. Ela ainda serve, mas copie o script de novo na próxima vez." |
| No track has a link | "Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista." |
| Incomplete list | "Faltam 2 faixas: Paypal (Remix), Auge. Rode o script de novo na página do projeto e cole a nova lista. Se os links venceram, recarregue a página antes. Se preferir, desmarque essas faixas e baixe as outras." With 1, "Falta 1 faixa: Auge." and "essa faixa", the rest the same |
| Another run in progress | "Já existe um download em andamento. Espere ele terminar." |
| Summary, always with the three counts | "9 baixadas, 2 já existiam, 1 falhou". Only 1 takes the singular: "1 baixada, 1 já existia, 0 falharam" |
| Some failed tracks cannot be tried again | "Outra faixa não pode ser tentada de novo. O motivo está nela." With more, "Outras 2 faixas não podem ser tentadas de novo. O motivo está em cada uma." |
| Audio not identified, also when the link leads to another file or address | "Não foi possível identificar o áudio desta faixa." |
| Link expired during the run | "O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista." |
| Audio is not MP3 | "O áudio desta faixa não está em MP3." |
| Audio cut off, refused or redirected | "O download desta faixa não foi concluído." |
| Verification asked by the audio server | "O site pediu uma verificação, e o download parou. Tente de novo mais tarde." |
| Folder cannot be written | "Não foi possível salvar na pasta de downloads. Confira o espaço em disco e as permissões." |
| "Salvar em" is not a full path | "Escreva em \"Salvar em\" o caminho completo da pasta, como C:\Músicas." |
| Nothing to try again | "Não há faixa para tentar de novo. Rode o script de novo na página do projeto e cole a nova lista." |
| Page lost contact | "Sem conexão com o aplicativo. Tentando de novo..." |
| Script not copied, below its button | "Não foi possível copiar o script. Tente de novo." |
| The start request got no valid answer | "Não foi possível falar com o aplicativo. Confira se ele está aberto e tente de novo." |

| Printed by the script | Text |
| --- | --- |
| Start, always first | "Script da lista, versão 3." |
| First round | "Clicando em 38 faixas. Para parar, digite __stopCollection() e aperte Enter." |
| Second round, when some have no link | "Tentando de novo: 2 faixas.", or "1 faixa" |
| At each 10 tracks, and at the last one | "10 de 38" |
| End | "Com link: 36 de 38", followed by ". Sem link: 24 - Terra Redonda, 38 - Auge" when some have none, with up to 10 names "e mais 2". Then "Copie a linha inteira abaixo e cole na página do app:" and, last, the list in one line |
| Stopped by the user | "Parando. A lista sai com os links que já chegaram." |
| Data of another project | "Recarregue a página (F5), clique na capa do projeto e cole o script de novo. Você mudou de projeto sem recarregar, e a página ainda tem os dados do anterior." |
| Project not opened yet, its cover still there | "Clique na capa do projeto (“click anywhere to open”), espere as faixas aparecerem e cole o script de novo." |
| No project data on the page | "Recarregue a página (F5), clique na capa do projeto e cole o script de novo. A página ainda não tem os dados deste projeto. Se o aviso continuar depois disso, o site pode ter mudado." |

| Event in the log | Text |
| --- | --- |
| Run started | "Projeto <nome>: 38 faixas, 36 com link." |
| Track started | "Baixando: <faixa>" |
| Track saved | "Baixada: <faixa>" |
| Track skipped | "Já existia: <faixa>" |
| Track failed | "Falhou: <faixa>. <motivo>" |
| Track tried again | "Tentando de novo: <faixa>" |
| Run ended | The summary's counts, after the reason when it ended early |

### Key Entities

- **List**: what the script prints: the project's name and id, and its tracks in order, each with its
  id, title, audio file name and link. The page may join several into one. It holds secrets. After the
  run ends, only the links that FR-011 allows are kept.
- **Download run**: one attempt to archive a project: its state (downloading or finished), project,
  tracks, log and summary. It lives only while the app is open.
- **Project**: an id, a name and an ordered list of tracks. It maps to one folder, recognized by the id.
- **Track**: a position, a title, a file name, a state and, when it failed, a reason.
- **Log entry**: a time and a text in Portuguese, free of secrets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With a complete list in the clipboard and the page open, the user starts archiving a project with
  one paste and one click.
- **SC-002**: In every run, 100% of the saved files hold the audio of the track they are named
  after, including in projects where the player fetched the next track in advance.
- **SC-003**: After an interruption at any point, submitting valid links for the missing tracks alone
  completes the project without downloading again any finished track.
- **SC-004**: At any moment of a run, the page shows what is happening with a delay of at most
  1 second.
- **SC-005**: Every track of the list is accounted for in the summary: downloaded, skipped and failed
  add up to the total.
- **SC-007**: No run starts while a track that could be identified is neither saved nor has a valid link.
- **SC-006**: No link or token is found on the page, in the log, in the error messages or in any file of
  any run.

## Assumptions

- The user archives only projects they can already open on untitled.stream, on Windows, with one
  person using the app at a time.
- The user runs the script in a desktop browser that shows its console, such as Chrome.
- The project's page says which audio file belongs to each track, a track's link is created only when
  the player loads it, a link is valid for about 3 hours, and the audio is served as MP3. A link has the
  form `https://sb.untitled.stream/storage/v1/object/sign/private-transcoded-audio/<owner>/<file>.mp3?token=...`,
  and its token carries the time when it expires. A verification is recognized by the
  `cf-mitigated: challenge` header, seen on the project's page but never on the audio server. If the site
  changes, the script or the app has to be updated. These facts were checked by hand on a real project
  on 2026-12-29 (see `research.md`).
- File names carry only the title, so the folder does not keep the project's order.
- A project renamed on the site keeps the folder it already has, found by its id.
- An existing file is taken as good by its name alone, without checking its content. To download a
  track again, the user deletes its file.
- A failed track is tried again only when the user asks. Once its link expires, about 3 hours after it was
  played, the user submits a list again.
- "Cancelar" asks for no confirmation, since the files stay and pasting the list again goes on. Closing the
  app also ends the run.
- Anyone who can open the app's page can make it write in any folder that its user can. That is why the app
  keeps refusing requests from other computers and other sites.
- A project that the user can play is downloaded even when its owner marked it as not downloadable.
- Out of scope: opening the site from the app, a browser extension, history of past downloads, several
  projects at once, editing audio tags, and downloading cover art.
- This revision follows version 4.0.0 of the constitution. The plan tells what changed since 1.0.0.
