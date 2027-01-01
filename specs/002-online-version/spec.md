# Feature Specification: Online Version

**Feature Branch**: `feat/9-online-version`

**Created**: 2027-01-01

**Status**: Draft

**Input**: GitHub issue #9, "Versão online do app": a version of the app on a website, for those who do not want to install anything. The visitor pastes the project's list, chooses the tracks and gets a `.zip`. The local app goes on with everything it does today.

This spec says only what the online version does differently from the local app, described in
[001-project-download](../001-project-download/spec.md). "001 FR-029" means the requirement FR-029 of that spec.

## Clarifications

### Session 2027-01-01

- Q: What happens to the tracks that already arrived when the visitor clicks "Cancelar"? → A: The page asks for a confirmation, saying that they will be lost. Once confirmed, everything is dropped and the page goes back to how it opens.
- Q: What does the online version do with a project too big for the browser's memory? → A: It splits it into several `.zip` files: each time the limit is reached, a part is saved and the download goes on.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get a project as a .zip without installing (Priority: P1)

The visitor opens the site, pastes the list of a project, chooses the tracks and presses the button. The
tracks arrive one after another, and at the end the browser saves a `.zip` with them. A project too big for one
file comes in parts.

**Why this priority**: it is the reason for the online version.

**Independent Test**: with a local fake of the audio server, paste a list, download it and compare each
file inside the `.zip` with the audio that the fake holds for the track of that name.

**Acceptance Scenarios**:

1. **Given** a list of 12 tracks, all with a link, **When** the visitor presses "Baixar projeto", **Then**
   the browser saves `<project name>.zip`, with 12 files, each named after its track and holding that
   track's complete audio.
2. **Given** the same list with 3 tracks checked, **When** the visitor presses "Baixar 3 faixas", **Then**
   the `.zip` holds only those 3 and the run shows "3 de 3".
3. **Given** a pasted list, **When** the visitor looks at the form, **Then** there is no "Salvar em", and
   "Nome do arquivo" holds the project's name.
4. **Given** "Verão" in "Nome do arquivo", **When** the run ends, **Then** the file is `Verão.zip`.
5. **Given** a list where 2 of 12 tracks have no link, **When** the visitor submits it, **Then** nothing is
   requested, and a message names those 2 and says how to get them.
6. **Given** a list with a link to an address that is not the site's audio server, **When** the visitor
   submits it, **Then** no request is made to that address and the track is marked "falhou" as not
   identified.
7. **Given** a project bigger than the limit of a part, **When** the tracks that arrived fill a part, **Then** the
   browser saves `<project name> (parte 1).zip` and the download goes on, and the last part is saved at the end.
   Together, the parts hold every track once.

---

### User Story 2 - Follow the download and recover from failures (Priority: P2)

The visitor sees the progress of each track, can cancel, can try again what failed, and never loses the
tracks that arrived because of one that did not.

**Why this priority**: a project takes minutes, and here nothing is saved until the end.

**Independent Test**: run against the fake audio server with one track that fails and one that asks for a
verification, and check the page and the `.zip` at each step.

**Acceptance Scenarios**:

1. **Given** a running download, **When** a track starts and finishes, **Then** its state, the count and the
   bar change as in the local app.
2. **Given** a run that ended with 11 tracks downloaded and 1 failed, **When** the summary appears, **Then**
   nothing is saved by itself, "Baixar .zip com 11 faixas" is offered and the failed track has "Tentar de novo".
3. **Given** that run, **When** the visitor tries the failed track again and it arrives, **Then** the `.zip`
   with the 12 tracks is saved.
4. **Given** the audio server asks for a verification, **When** the run stops, **Then** the page says so, and
   offers the `.zip` with the tracks that had already arrived.
5. **Given** a running download with 5 tracks that arrived, **When** the visitor presses "Cancelar", **Then** the
   page asks for a confirmation and the download goes on. With "Descartar faixas" it stops, no `.zip` is saved and
   the page goes back to how it opens. With "Voltar" nothing changes.
6. **Given** a running download, or tracks that arrived and were not saved in a `.zip`, **When** the visitor
   closes or reloads the page, **Then** the browser asks for a confirmation first.
7. **Given** a run that ended with tracks in no saved `.zip`, **When** the visitor presses "Limpar" or starts
   another run, **Then** the same confirmation comes first.
8. **Given** a run that ended, **When** the visitor presses the button of the `.zip` again, **Then** the same
   file is saved again, with no new request.

---

### User Story 3 - Each visitor on their own (Priority: P2)

Several people use the site at once. None sees or waits for the download of another, and the server remembers
nothing about any of them.

**Why this priority**: the site is open to anyone, and the lists hold secrets.

**Independent Test**: run two downloads of different projects at once in two browsers, compare the two
`.zip` files, and look for links, titles and audio in everything the server wrote.

**Acceptance Scenarios**:

1. **Given** two visitors downloading different projects, **When** both finish, **Then** each one got only
   the tracks of their own list, and neither saw a sign of the other.
2. **Given** a finished download, **When** the server's logs and storage are examined, **Then** they hold no
   link, token, list, project name, track title or audio.
3. **Given** another website, **When** its page asks the server for an audio, **Then** it is refused.
4. **Given** a request for any address other than an audio link of untitled.stream, **When** it reaches the
   server, **Then** it is refused and no request is made to that address.

---

### User Story 4 - The local app stays as it is (Priority: P1)

Whoever installed the app goes on using it, with its folders, its resuming and its privacy.

**Why this priority**: the online version is an addition. Losing anything of the local app is a regression.

**Independent Test**: the whole test suite of 001 passes, and the local app still refuses other computers.

**Acceptance Scenarios**:

1. **Given** the local app, **When** the user downloads a project, **Then** everything in 001 holds,
   "Salvar em" and "Nome da pasta" included.
2. **Given** the local app running, **When** a request comes from another computer or another site, **Then**
   it is refused, as today.

### Edge Cases

- Every track failed: there is no `.zip`, and the summary shows the failures.
- Two tracks with the same title, forbidden characters, reserved names or long titles: the names inside the
  `.zip` follow the same rules as the local files, with every name set from the whole list.
- "Nome do arquivo" emptied: the project's name is used. A name that is not valid on Windows is made valid. A
  name that already ends in `.zip` does not repeat the extension.
- An audio that arrives incomplete, empty or not in MP3 never goes into the `.zip`.
- A link expires before its turn: the track fails with the reason of the local app, and no request is made.
- The page gets no valid answer from the server, because the visitor lost the connection, the server failed or
  the hosting reached its free limit: the run ends, with one message for all these causes, since the page cannot
  tell them apart. What arrived is still offered, and the tracks left behind can be tried again while their
  links are valid. An error that the server reports about the audio, or an audio cut off after it began to
  arrive, fails only its track.
- The hosting reached its free limit before the visitor came: when the page still opens, the first track gets the
  message above. When it does not, nothing of ours can say why.
- A track alone is bigger than the limit of a part: it goes in a part of its own.
- A part is saved and a track of it had failed: when it arrives in a new try, it goes in the next part.
- The browser asks whether the site may save several files and the visitor refuses: the page cannot know it, and the
  tracks of the parts already saved have to be downloaded again. The text about the parts warns about it.
- The browser runs out of memory below the limit: the tab may close with no message, and the download starts over.
- The visitor opens the site in two tabs: they are two independent downloads.
- The visitor reloads after confirming: the list, the run and the tracks are gone, and the page opens empty.

## Requirements *(mandatory)*

### Functional Requirements

**The two versions**

- **FR-001**: The online version MUST be a page on the internet that works without an installation or a login.
- **FR-002**: The local app MUST keep every requirement of 001. It MUST still refuse other computers and sites.
- **FR-003**: Unless this spec says otherwise, the online version MUST behave as 001 says about the list
  (001 FR-002, FR-003, FR-025, FR-026, FR-028, FR-029), the tracks (001 FR-006 to FR-010), the page (001 FR-017, FR-018,
  FR-020, FR-023, FR-030, FR-034), trying again (001 FR-031) and showing a change within 1 second (the first part
  of 001 FR-021). The run does not come back after a reload.

**Downloading**

- **FR-004**: A download MUST start only when every chosen track has a link that did not expire, leaving out the
  tracks whose audio cannot be identified. Otherwise it is refused before any request, naming the missing ones.
- **FR-005**: Each page MUST download one track at a time, with the pause of 1 to 3 seconds between two. Downloads
  of different visitors MUST be independent: none waits for, sees or changes another.
- **FR-006**: The server MUST request only audio links of untitled.stream, in the form described in 001, over HTTPS
  and without following redirects. It MUST refuse anything else without making a request.
- **FR-007**: The server MUST refuse an audio request that does not say which site it comes from, or that says
  another site than the online version's own.
- **FR-008**: The server MUST pass the audio on without keeping it. It MUST NOT store or log lists, links, tokens,
  project names, titles or audio. The visitor's browser MUST send it only the link of the track in progress.
- **FR-009**: When the audio server asks for a verification, the run MUST stop and say so. Nothing may try to
  solve, hide from or work around it, and that includes changing the server's address or region on purpose.

**The .zip**

- **FR-010**: The `.zip` MUST be built in the visitor's browser and hold only complete MP3 audio, each file named
  `<track title>.mp3` by the rules of 001, at the root of the `.zip`.
- **FR-011**: The `.zip` MUST be named by the "Nome do arquivo" field, by default the project's name, made valid for
  Windows.
- **FR-020**: The tracks that arrived MUST NOT pass a maximum total size in one `.zip`, set in the plan by measuring.
  When the next track would pass it, the page MUST save what it has as `<name> (parte 1).zip`, drop that audio from
  memory and go on with `(parte 2)`, in the project's order. A project that fits in one file has no "(parte N)".
  The names inside are unique across all parts, so they can be extracted to the same folder.
- **FR-012**: When every chosen track arrived, the `.zip`, or its last part, MUST be saved without another click. When
  some failed, the page MUST offer it with the ones that arrived and are in no saved part, and MUST NOT save it by
  itself. A part that fills up is always saved by itself, even when some track failed.
- **FR-013**: After a run, a button MUST save the `.zip` again, or its last part, until the visitor clears the page, starts another
  run or leaves.
- **FR-014**: "Cancelar" MUST stop the run, drop the tracks that arrived and the links, and save nothing, also when
  the run is a new try of some tracks.
- **FR-019**: While tracks that arrived are in no saved `.zip`, "Cancelar", "Limpar" and the start of another run
  MUST ask for a confirmation before dropping them. Without such tracks they act at once. The download goes on
  while the question is open. If it ends and the `.zip` is saved meanwhile, the question closes by itself.
- **FR-015**: Leaving the page MUST ask for a confirmation during a run, and while tracks that arrived are in no
  saved `.zip`.
- **FR-016**: The links, the list and the audio MUST live only in the memory of the visitor's page. When a run ends,
  the page drops every link but the ones of the tracks that can be tried again, by the rule of 001 FR-011. Only
  the theme is kept between visits.

**What the page says**

- **FR-017**: The page MUST say that it is the online version, that the audio passes through the server without
  being kept, and that the visitor must have the right to keep a copy. It MUST link to the local app.
- **FR-018**: Links and tokens MUST NOT appear on the page, in its log or in an error message.

### Page and Messages

The page is the one of 001: same structure, colors, typeface, themes, steps and widths. It is different here:

- **Top bar**: "Online" in a small muted label beside the name, and a link "Instalar no computador", which opens
  `README.pt-BR.md` on GitHub in another tab. On a phone, the link is only an icon, with the same accessible name.
- **Notice**: with no list and no run, one muted line of text below the form.
- **"Destino do Download"**: a single field, "Nome do arquivo", with ".zip" shown, fixed, at its right end.
- **Bottom of the tracks to choose**: the `.zip` name takes the place of the folder's path.
- **Progress**: below the bar, during the run, a muted text asks the visitor to keep the page open.
- **Parts**: once a part is saved, a muted text below the bar says so, and stays in the summary.
- **Summary**: the button of the `.zip`, in purple, takes the place of the folder's path. When something failed it
  comes above "Tentar de novo", which is then a secondary button.
- **Confirmation**: an orange box in the page, not a pop-up, right below the buttons of the form, with the question,
  "Voltar" and, in red, "Descartar faixas". The focus goes to "Voltar", and Esc does the same as it. On a phone
  the box is brought into view.
- **Tracks**: there is no "já existia", nor its count in the summary.

| State of the page | What it shows |
| --- | --- |
| Nothing run yet | The form, the notice and the open steps |
| List pasted | The form, "Nome do arquivo", the steps and the tracks to choose, then the last run, if any |
| Downloading | Progress with the text to keep the page open, collapsed steps, tracks and log, and "Cancelar" |
| Finished, all arrived | Summary with "Baixar de novo", tracks and log |
| Finished, some failed | The reason if it ended early, summary with "Baixar .zip com 11 faixas", "Tentar de novo", tracks and log |
| Finished, none arrived | The reason if it ended early, summary without the button of the `.zip`, tracks and log |

| Situation | Text |
| --- | --- |
| Notice | "As faixas passam pelo nosso servidor, que não guarda nada, e o .zip é montado no seu navegador. Baixe só o que você tem direito de guardar." |
| During the run | "Não feche nem recarregue esta página até o .zip ser salvo." |
| Summary | "11 baixadas, 1 falhou" |
| Confirmation | "As 5 faixas que já chegaram ainda não foram salvas e serão perdidas. Quer mesmo descartar?" With 1, "A faixa que já chegou ainda não foi salva e será perdida. Quer mesmo descartar?" |
| Button, some failed | "Baixar .zip com 11 faixas", or "Baixar .zip com 1 faixa" |
| Button, all arrived | "Baixar de novo" |
| No valid answer from the server | "Não foi possível falar com o servidor. Confira sua internet e tente de novo. Se continuar, a versão online pode estar indisponível: tente mais tarde ou instale o app no computador." |
| Parts saved | "Projeto grande: 2 partes já foram salvas. Se o navegador perguntar, permita que o site baixe vários arquivos." With 1, "1 parte já foi salva", the rest the same |
| `.zip` or part saved, in the log | "Arquivo salvo: <nome>.zip" |

The other messages are the ones of 001, except the ones about folders, "Já existe um download em andamento...",
"Sem conexão com o aplicativo..." with its box, and "Não foi possível falar com o aplicativo...", which do not exist
here. The text for no valid answer from the server takes the place of the last two. Leaving the page shows the
browser's own confirmation, whose text the page does not choose.

### Key Entities

- **List**: the one of 001. Here it never leaves the visitor's browser as a whole.
- **Download run**: one attempt, which belongs to one open page and ends with it.
- **Track**: the one of 001, without the state "já existia". It holds its audio until the part that has it
  is saved and another track arrives, or the run is dropped.
- **Zip file**: a name, the tracks that arrived and, when the project has more than one, its part number.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With a complete list in the clipboard, a visitor who never used the site starts a download with one
  paste and one click, without installing anything or signing in.
- **SC-002**: 100% of the files in every `.zip` hold the complete audio of the track they are named after.
- **SC-003**: With 5 visitors downloading at once, each `.zip` holds only tracks of its visitor's list.
- **SC-004**: After any number of downloads, no link, token, title or audio is found in what the server stored or
  logged.
- **SC-008**: A project of 3 times the limit of a part ends with every track in exactly one of its parts.
- **SC-005**: Every chosen track is accounted for: downloaded and failed add up to the total.
- **SC-006**: Every automated test of 001 still passes.
- **SC-007**: Before the release, a real track over 4.5 MB arrives whole, a real project with more than 100 tracks
  is tried, and the traffic spent per project is measured, all recorded in the quickstart.

## Assumptions

- The hosting is the free plan of Vercel, with about 10 GB of traffic a month. On 2027-01-01, 3 of 3 real tracks,
  of 1.5 to 2.2 MB, arrived whole through it.
- Three facts are still unknown: whether tracks over 4.5 MB arrive whole, whether projects with more than 100
  tracks finish without a verification, and how much traffic each project takes. The plan checks the first one
  before anything is built on it, since a negative answer changes the design.
- When the free limit is reached, the online version stops, for up to 30 days by the hosting's rules, and the owner
  may have to turn it on again. Nobody pays for more.
- The site has no limit of its own per visitor in this version. Visitors share the server's address and the
  monthly traffic, so the heavy use of one can bring a verification or the end of the free limit to all.
- A program outside a browser can lie about the site it comes from. FR-007 does not stop it, and FR-006 limits what
  it can reach.
- "Saved" means handed to the browser. The page cannot know whether the visitor refused the file, and the button of
  FR-013 is the way to get it again.
- The server cannot tell who made a list. The page says what the visitor is responsible for, as the local app does.
- The hosting records what it always does about a request, such as its time and address. FR-008 is about what the
  request carries.
- Visitors use a current desktop browser, since the script needs its console. On a phone the page works, but the
  list has to come from a computer.
- There is no resuming between visits: the online version cannot see the files that the visitor already has.
- **Dependency**: version 4.0.0 of the constitution does not allow this feature. One amendment, approved by the
  owner before any code, has to cover, for the online version:
  - Principle I: a server that answers other computers, downloads of several visitors at once, and why passing the
    audio to the visitor who sent its link is not sharing it.
  - Principle III: links that go to a public server, one at a time, and not only in a local request.
  - Principle IV: a summary without "skipped".
  - Principle V: a `.zip` instead of a folder, and no resuming.
  - Principle VI: a deploy, progress without Server-Sent Events, and a page that checks links by itself, when
    today only the script and the `untitled` module know the site.
  CLAUDE.md repeats some of these rules and changes in the same pull request.
- Out of scope: login, accounts, history, storage on the server, paid hosting, resuming after a reload, several
  projects in one `.zip`, and any change to what the local app does.
