// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListedTrack, ProjectList } from '@/lib/project-list'
import type { Run, Track } from '@/lib/run'
import { createAudioHandler } from './audio-handler'
import { FAKE_TOKEN_MARK, FakeAudioServer } from './fake-audio-server'
import { OnlineRun, type OnlineRunOptions, PAUSE_MS } from './online-run'
import { readZip } from './read-zip'

const PAGE = 'https://online.example'
const INCOMPLETE = 'O download desta faixa não foi concluído.'
const NOT_MP3 = 'O áudio desta faixa não está em MP3.'
const NOT_IDENTIFIED = 'Não foi possível identificar o áudio desta faixa.'
const EXPIRED =
  'O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista.'

let server: FakeAudioServer
let saved: { name: string; zip: Blob }[]
/** Every run that the page would draw, in order. */
let shown: Run[]
let online: OnlineRun

const serveThePage = () => {
  const realFetch = globalThis.fetch
  const handler = createAudioHandler(server.origin)
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) =>
    input.startsWith('http')
      ? realFetch(input, init)
      : handler(new Request(`${PAGE}${input}`, { ...init, headers: { origin: PAGE } })),
  )
}
const track = (position: number, overrides: Partial<ListedTrack> = {}): ListedTrack => ({
  position,
  id: `t${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: server.linkTo(`a${position}.mp3`),
  ...overrides,
})
const tracksUpTo = (count: number) => Array.from({ length: count }, (_, index) => track(index + 1))
const listOf = (tracks: ListedTrack[], project: string | null = 'TETO'): ProjectList => ({
  project,
  id: 'abc123',
  tracks,
})
const open = (options: Partial<OnlineRunOptions> = {}) => {
  online = new OnlineRun({
    audioOrigin: server.origin,
    pauseMs: 0,
    handOver: (zip, name) => void saved.push({ zip, name }),
    ...options,
  })
  online.subscribe(() => shown.push(online.current!))
}
const finished = () =>
  vi.waitFor(
    () => {
      expect(online.current?.state).toBe('finished')
      return online.current!
    },
    { timeout: 10_000, interval: 5 },
  )
const download = (
  tracks: ListedTrack[],
  { selected = tracks.map(({ id }) => id), name }: { selected?: string[]; name?: string } = {},
) => {
  expect(online.start(listOf(tracks), selected, name)).toBeNull()
  return finished()
}
const statesOf = (run: Run) => run.tracks.map(({ position, state }) => [position, state])
const textsOf = (run: Run) => run.log.map(({ text }) => text)
const requested = () => server.requests.map(({ file }) => file)
const filesOf = async (index = 0) => (await readZip(saved[index].zip)).map(({ name }) => name)
const expectAudioOf = async (index: number, files: string[]) => {
  const contents = (await readZip(saved[index].zip)).map(({ content }) => content)
  expect(contents).toHaveLength(files.length)
  files.forEach((file, at) => expect(contents[at].equals(server.audioOf(file))).toBe(true))
}

beforeEach(async () => {
  server = await FakeAudioServer.start()
  serveThePage()
  saved = []
  shown = []
  open()
})

afterEach(async () => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  await server.close()
})

describe('a whole project', () => {
  it('should save one .zip with the audio of each track, by itself', async () => {
    const run = await download(tracksUpTo(12))

    expect(saved.map(({ name }) => name)).toEqual(['TETO.zip'])
    const numbers = Array.from({ length: 12 }, (_, index) => index + 1)
    expect(await filesOf()).toEqual(numbers.map((number) => `Track ${number}.mp3`))
    await expectAudioOf(
      0,
      numbers.map((number) => `a${number}.mp3`),
    )
    expect(run).toMatchObject({
      project: { name: 'TETO' },
      folder: '',
      counts: { total: 12, finished: 12, downloaded: 12, skipped: 0, failed: 0 },
      error: null,
      zip: { name: 'TETO', savedParts: 0, waiting: 0, canSaveAgain: true },
    })
  })

  it('should show each step, without changing a run already shown', async () => {
    await download(tracksUpTo(2))

    const steps = shown.map((run) => [run.state, ...run.tracks.map(({ state }) => state)].join(' '))
    expect([...new Set(steps)]).toEqual([
      'downloading queued queued',
      'downloading downloading queued',
      'downloading downloaded queued',
      'downloading downloaded downloading',
      'downloading downloaded downloaded',
      'finished downloaded downloaded',
    ])
    const waiting = shown.map(({ zip }) => zip!.waiting)
    expect([...new Set(waiting)]).toEqual([0, 1, 2])
  })

  it('should log the run with the texts of the local app', async () => {
    const run = await download([track(1), track(2, { file: null, url: null })])

    expect(textsOf(run)).toEqual([
      'Projeto TETO: 2 faixas, 1 com link.',
      `Falhou: Track 2. ${NOT_IDENTIFIED}`,
      'Baixando: Track 1',
      'Baixada: Track 1',
      '1 baixada, 1 falhou',
    ])
    expect(run.log.every(({ time }) => !Number.isNaN(Date.parse(time)))).toBe(true)
  })

  it('should log the saved file', async () => {
    const run = await download([track(1)], { name: 'Verão' })
    expect(textsOf(run).slice(-2)).toEqual(['Arquivo salvo: Verão.zip', '1 baixada, 0 falharam'])
  })

  it.each([null, ' '])('should name a project called %j', async (project) => {
    online.start(listOf([track(1)], project), ['t1'])
    const run = await finished()
    expect(run.project.name).toBe('Projeto sem nome')
    expect(saved[0].name).toBe('Projeto sem nome.zip')
  })
})

it('should download only the chosen tracks, in the order of the project', async () => {
  const run = await download(tracksUpTo(5), { selected: ['t5', 't2', 't3'] })

  expect(run.counts).toMatchObject({ total: 3, finished: 3 })
  expect(requested()).toEqual(['a2.mp3', 'a3.mp3', 'a5.mp3'])
  expect(await filesOf()).toEqual(['Track 2.mp3', 'Track 3.mp3', 'Track 5.mp3'])
})

it('should name equal titles by the whole list, whatever was chosen', async () => {
  const tracks = [1, 2, 3].map((position) => track(position, { title: 'Ação' }))
  await download(tracks, { selected: ['t2', 't3'] })

  expect(await filesOf()).toEqual(['Ação (2).mp3', 'Ação (3).mp3'])
  await expectAudioOf(0, ['a2.mp3', 'a3.mp3'])
})

describe('requests', () => {
  it('should wait 2 seconds by default', () => {
    expect(PAUSE_MS).toBe(2_000)
  })

  it('should ask for one track at a time, with the pause between two', async () => {
    const started: number[] = []
    const ended: number[] = []
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      if (input.startsWith('http')) return answer(input, init)
      started.push(performance.now())
      const response = await answer(input, init)
      const body = await response.blob()
      ended.push(performance.now())
      return new Response(body, response)
    })
    open({ pauseMs: 100 })
    await download(tracksUpTo(3))

    expect(started).toHaveLength(3)
    // A timer may fire a little early.
    expect(started[1] - ended[0]).toBeGreaterThan(90)
    expect(started[2] - ended[1]).toBeGreaterThan(90)
  })

  it('should make none for a link to another site', async () => {
    const foreign = track(1, { url: 'https://evil.example/a1.mp3?token=x' })
    const run = await download([foreign, track(2)])

    expect(statesOf(run)).toEqual([
      [1, 'failed'],
      [2, 'downloaded'],
    ])
    expect(run.tracks[0]).toMatchObject({ reason: NOT_IDENTIFIED, canRetry: false })
    expect(requested()).toEqual(['a2.mp3'])
  })

  it('should make none for a link that expired before its turn', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const soon = server.linkTo('a2.mp3', new Date(Date.now() + 60_000))
    online.subscribe(() => {
      if (online.current?.tracks[0].state === 'downloaded') vi.setSystemTime(Date.now() + 120_000)
    })
    const run = await download([track(1), track(2, { url: soon }), track(3)])

    expect(requested()).toEqual(['a1.mp3', 'a3.mp3'])
    expect(run.tracks[1]).toMatchObject({ state: 'failed', reason: EXPIRED, canRetry: false })
  })
})

describe('a refused list', () => {
  it('should not start, nor make a request', () => {
    const tracks = [track(1), track(2, { title: 'Auge', url: null })]

    expect(online.start(listOf(tracks), ['t1', 't2'])).toMatchObject({
      id: 'DWN-005',
      message: expect.stringContaining('Falta 1 faixa: Auge.'),
    })
    expect(online.current).toBeNull()
    expect(shown).toEqual([])
    expect(server.requests).toEqual([])
  })

  it('should keep the last run', async () => {
    const run = await download([track(1)])
    expect(online.start(listOf([]), [])).toMatchObject({ id: 'UNT-002' })
    expect(online.current).toBe(run)
  })
})

describe('a failed track', () => {
  it('should not stop the others, and should leave the .zip waiting', async () => {
    server.answer('a1.mp3', 'cut')
    server.answer('a3.mp3', 'not-mp3')
    const run = await download(tracksUpTo(4))

    expect(run.tracks).toEqual<Track[]>([
      { position: 1, title: 'Track 1', state: 'failed', reason: INCOMPLETE, canRetry: true },
      { position: 2, title: 'Track 2', state: 'downloaded', reason: null, canRetry: false },
      { position: 3, title: 'Track 3', state: 'failed', reason: NOT_MP3, canRetry: false },
      { position: 4, title: 'Track 4', state: 'downloaded', reason: null, canRetry: false },
    ])
    expect(run.counts).toEqual({ total: 4, finished: 4, downloaded: 2, skipped: 0, failed: 2 })
    expect(run.zip).toMatchObject({ waiting: 2, canSaveAgain: false })
    expect(textsOf(run)).toContain(`Falhou: Track 1. ${INCOMPLETE}`)
    expect(saved).toEqual([])
  })

  it('should end a run where none arrived', async () => {
    const run = await download([track(1, { file: null })])
    expect(run.counts).toMatchObject({ total: 1, downloaded: 0, failed: 1 })
    expect(saved).toEqual([])
  })
})

describe('a project over the limit of a part', () => {
  const sizeOfOne = () => server.audioOf('a1.mp3').length

  it('should save each full part during the run, and the last one at the end', async () => {
    open({ partLimitBytes: sizeOfOne() * 2 })
    const run = await download(tracksUpTo(6))

    expect(saved.map(({ name }) => name)).toEqual([
      'TETO (parte 1).zip',
      'TETO (parte 2).zip',
      'TETO (parte 3).zip',
    ])
    await expectAudioOf(0, ['a1.mp3', 'a2.mp3'])
    await expectAudioOf(1, ['a3.mp3', 'a4.mp3'])
    await expectAudioOf(2, ['a5.mp3', 'a6.mp3'])
    expect(run.zip).toMatchObject({ savedParts: 3, waiting: 0, canSaveAgain: true })
    expect(textsOf(run).filter((text) => text.startsWith('Arquivo salvo'))).toEqual([
      'Arquivo salvo: TETO (parte 1).zip',
      'Arquivo salvo: TETO (parte 2).zip',
      'Arquivo salvo: TETO (parte 3).zip',
    ])
    expect(shown.some(({ state, zip }) => state === 'downloading' && zip!.savedParts === 1)).toBe(
      true,
    )
  })

  it('should save a full part even when a track failed', async () => {
    server.answer('a1.mp3', 'refused')
    open({ partLimitBytes: sizeOfOne() })
    const run = await download(tracksUpTo(3))

    expect(saved.map(({ name }) => name)).toEqual(['TETO (parte 1).zip'])
    expect(run.zip).toMatchObject({ savedParts: 1, waiting: 1 })
  })

  it('should give a track alone over the limit its own part', async () => {
    open({ partLimitBytes: sizeOfOne() - 1 })
    await download(tracksUpTo(2))
    await expectAudioOf(0, ['a1.mp3'])
    await expectAudioOf(1, ['a2.mp3'])
  })
})

describe('a file that the browser cannot build', () => {
  const failToSave = () => {
    throw new Error('out of memory')
  }

  it('should end the run with the tracks waiting', async () => {
    open({ handOver: failToSave })
    const run = await download(tracksUpTo(2))

    expect(run.counts.downloaded).toBe(2)
    expect(run.zip).toMatchObject({ waiting: 2, canSaveAgain: false })
    expect(textsOf(run).join()).not.toContain('Arquivo salvo')
  })

  it('should fail the track that had no room', async () => {
    open({ handOver: failToSave, partLimitBytes: 1 })
    const run = await download(tracksUpTo(2))

    expect(run.tracks[1]).toMatchObject({ state: 'failed', reason: INCOMPLETE, canRetry: true })
    expect(run.zip).toMatchObject({ waiting: 1, savedParts: 0 })
  })
})

it('should take one run at a time', async () => {
  online.start(listOf([track(1)]), ['t1'])
  expect(() => online.start(listOf([track(2)]), ['t2'])).toThrow()
  await finished()
  expect(requested()).toEqual(['a1.mp3'])

  const second = await download([track(2)])
  expect(statesOf(second)).toEqual([[2, 'downloaded']])
  expect(await filesOf(1)).toEqual(['Track 2.mp3'])
})

it('should stop telling who left', async () => {
  const listener = vi.fn()
  online.subscribe(listener)()
  await download([track(1)])
  expect(listener).not.toHaveBeenCalled()
})

it('should show no link', async () => {
  server.answer('a1.mp3', 'cut')
  await download(tracksUpTo(2))
  expect(JSON.stringify(shown)).not.toContain(FAKE_TOKEN_MARK)
})
