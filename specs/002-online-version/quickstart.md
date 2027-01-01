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
has the rest. Each push to the branch gets a preview address, and `main` is the public one. Analytics stay off.

## By hand, on a preview deploy

Use a project you can open. Record the date and the result. Never paste a list, a link or a screenshot that shows one.

| # | Check | Expected | Date and result |
| --- | --- | --- | --- |
| 1 | **Before the other tasks**: one real track over 4.5 MB through the function | It arrives whole | |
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
