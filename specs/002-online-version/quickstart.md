# Quickstart: Online Version

## Automated checks

```bash
cd downloader-app
npm test               # the page of both versions, and the function against a fake audio server
npm run build:online
cd ../downloader-api
npm run test:unit && npm run test:int   # the local app did not change
```

They never reach untitled.stream or Vercel.

## Deploy

Done by the owner, once: import the repository at Vercel, with `downloader-app` as the Root Directory. `vercel.json`
has the rest. Each push to a branch gets a preview address. Analytics stay off.

`main` holds both versions. `web` and `local` are copies of it, one per version, and nobody commits to them. The public
address comes from `web`: after the first merge, the owner creates both with the command below, and sets `web` as the
production branch in the project's settings at Vercel. The same command publishes each later version:

```bash
git fetch origin
git push origin origin/main:refs/heads/web origin/main:refs/heads/local
```

## By hand, on a preview deploy

Use a project you can open. Record the date and the result. Never paste a list, a link or a screenshot that shows one.

| # | Check | Expected | Date and result |
| --- | --- | --- | --- |
| 1 | **Before the release**: one real track over 4.5 MB through the function | It arrives whole | 2027-01-01: postponed by the owner. Only an invalid link was tried on the preview, answered with `400` and `ONL-002`. 2027-01-02: passed, through the page of the preview and not the console. A project of 38 tracks came in one `.zip`, with at least 12 tracks over 4.5 MB, the largest of 10.0 MB. The sizes are the ones Windows shows, and were not compared with the local app's |
| 2 | Download a project of about 10 tracks | One `.zip`, which Windows opens, with every track playing under its own name. Listen to at least 5 | |
| 3 | A project with more than 100 tracks | It ends without a verification, or the page says that one was asked | |
| 4 | Vercel's usage page before and after check 3 | The traffic per project, written here | |
| 5 | About 900 MB of audio, in Chrome and in Firefox | 3 parts, each track once, and the tab alive | |
| 6 | One part on a phone, with a list sent from the computer | It is saved and opens | |
| 7 | Turn the internet off during a run, then on, and try again | The run ends with the message, and the new try completes the `.zip` | |
| 8 | Cancel with tracks that arrived, and close the tab during a run | The orange question, and the browser's own | |
| 9 | Vercel's logs after check 2 | No link, token, title or project name | |
| 10 | Two browsers, two projects, at once | Each `.zip` has only its own tracks | |
| 11 | The page at 360 px and at full width, in both themes | As "Page and Messages" says | |
| 12 | `npm start`, and a download in the local app | As before | |

### How to do check 1

The request is made from the console of the preview page, which has the right `Origin`:

1. Get the list of a project with a long track, over about 5 minutes, and copy it. Note the track's position.
2. Open the preview address, paste this in its console and press Enter. Then click on the page within 3 seconds, and
   allow it to read the clipboard, so that the list is never typed in the console.

```js
setTimeout(async () => {
  const position = 1 // the track's position
  const { tracks } = JSON.parse(await navigator.clipboard.readText())
  const body = tracks[position - 1].url
  const answer = await fetch('/api/audio', { method: 'POST', body })
  const { size } = await answer.blob()
  console.log(answer.status, size, answer.headers.get('x-audio-size'))
}, 3000)
```

It passes with a `200`, a size over 4,500,000 and the same number twice. If the last one is `null`, the audio server did not
give the size: compare with the size of the same track saved by the local app. Record only the numbers.
