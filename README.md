# Untitled Stream Downloader

**English** | [Português](README.pt-BR.md)

A web app that runs only on your computer and archives the audio tracks of an
[untitled.stream](https://untitled.stream) project you have access to, for
personal use.

![The app downloading a project: the progress on the left and the state of each track on the right](docs/images/downloading.webp)

**This is a student project, made to learn.** It is non-profit and has no
commercial purpose: the author does not sell it, charge for it or earn anything
from it.

**It is open source, and you are free to do what you want with it**: download
it, use it, change it, share it, sell it or build something new on top of it.
All it asks is that you [credit the author](#license-and-credits).
[Contributions](#contributing) are welcome.

It is not meant to exploit vulnerabilities, break into anything or help anyone
break the law. See [Responsible use](#responsible-use).

- Choose which tracks to download, where to save them and the folder's name.
- Follow each track live, cancel at any moment and try a failed track again.
- Run it again to complete a project: what is already saved is skipped.
- Use it in the dark or in the light theme.

The page is in Brazilian Portuguese.

## Install and run

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.15 or
newer.

```bash
git clone https://github.com/silasoli/untitled-stream-downloader.git
cd untitled-stream-downloader
npm run setup
npm start
```

Then open <http://localhost:3000>. To close the app, press `Ctrl+C` in the
terminal. Next time, only `npm start` is needed.

## Download a project

1. **Get the list.** Open the project in your own browser, reload the page and
   click the project's cover to open it.
   In the app, "Como conseguir a lista" has the "Copiar script" button, and
   "Saber mais" shows each step with pictures. Paste the script in the console (`F12`) of the project's page. It
   clicks the tracks one by one and, at the end, prints one line that starts
   with `{`. Copy the whole line.
2. **Paste it** in the app, in "Cole aqui a lista do projeto".
3. **Choose** the tracks, the place ("Salvar em") and the name of the folder
   ("Nome da pasta"). By default, it is the project's name inside
   `downloads/`, in the folder of this repository.
4. **Press "Baixar projeto".** At the end, a summary shows what was saved and
   where.

![The steps of the app, at the one that pastes the script in the console](docs/images/steps.webp)

![The pasted list: the destination on the left and the tracks to choose on the right](docs/images/choosing.webp)

The script clicks on the site for you, and running it is your responsibility.
If the site asks for a verification, stop the script. The app never tries to
get past one.

### Keep the list to yourself

The list holds links that open the tracks without a password, for about 3 hours.
**Do not send it to anyone, nor paste it in an issue.** Use only lists that you
copied yourself. The app keeps the links in memory, never on disk.

### Complete a project

Some tracks failed, or the download was interrupted? While the links are valid,
use "Tentar de novo". Otherwise, get a new list and paste it, with the same
place and name: only what is missing is downloaded.

### When something goes wrong

| What you see | What to do |
| --- | --- |
| Tracks are missing from the list | Run the script again and paste the new list: the app joins the two. Or uncheck those tracks |
| The link of a track expired | Reload the project's page, run the script again and paste the new list |
| Every track fails | Start the app with `npm start`. It makes Node trust the certificates of your system, which antivirus programs that inspect HTTPS need |
| It cannot save in the folder | Check the disk space, the permissions and the path in "Salvar em" |

## Responsible use

This project exists to study and to keep a personal copy of music you already
have access to. It is **not** meant to exploit vulnerabilities, attack the site,
pirate music or commit any crime, and the author does not support such uses.

What it does not do:

- It does not break passwords, open private projects or give access to anything
  that you cannot already play in your own browser.
- It does not read cookies, hide what it is or get past a verification. When the
  site asks for one, it stops.
- It does not upload or share what it downloads.

What is up to you:

- Follow the law of your country and the site's terms of use.
- Have the right to keep a copy. The app does not know whether the owner of a
  project allows downloads: when in doubt, ask them.

If you find a security problem in this project, please report it to the author
without publishing links, tokens or other people's data.

## Contributing

Issues and pull requests are welcome, in Portuguese or English. For something
big, open an issue first, so we can agree on the idea.

| Folder | What it is |
| --- | --- |
| [`downloader-api`](downloader-api) | The API: NestJS |
| [`downloader-app`](downloader-app) | The page: React, Vite and TanStack |
| [`specs`](specs) | What each feature does, and why |

To work on it, run each project in its own terminal and open
<http://localhost:5173>:

```bash
npm run start:dev --prefix downloader-api
npm run dev --prefix downloader-app
```

Before a pull request, run the checks of the project you changed:

```bash
# in downloader-api
npm run typecheck && npm run lint:check && npm run format:check && npm run test:unit && npm run test:int

# in downloader-app
npm run typecheck && npm run lint && npm run format:check && npm test
```

The conventions of the code, the branches and the commits are in
[CLAUDE.md](CLAUDE.md).

## License and credits

[MIT](LICENSE) © 2026 [silasoli](https://github.com/silasoli).

You can use, change, share and sell it, in personal or commercial projects. In
return, **keep the copyright notice and the license text** in your copies. That
is what the license requires.

If you publish something made with it, please also mention the author where
people can see it, for example:

> Based on [Untitled Stream Downloader](https://github.com/silasoli/untitled-stream-downloader) by [silasoli](https://github.com/silasoli)

The author keeps this project for study, with no profit or commercial purpose.
That describes the project, and does not limit what the license lets you do.

The license covers this code, not the music. The tracks belong to their artists:
download only what you have the right to, and do not redistribute it without
their permission. This project has no connection with untitled.stream.
