// @vitest-environment node
import { inspect } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAudioHandler } from './audio-handler'
import { type Answer, FAKE_TOKEN_MARK, FakeAudioServer } from './fake-audio-server'
import { fetchAudio } from './fetch-audio'

const PAGE = 'https://online.example'
const FILE = 'a1.mp3'
const INCOMPLETE = { id: 'UNT-006', message: 'O download desta faixa não foi concluído.' }
const NO_ANSWER = {
  id: 'ONL-003',
  message:
    'Não foi possível falar com o servidor. Confira sua internet e tente de novo. Se continuar, a versão online pode estar indisponível: tente mais tarde ou instale o app no computador.',
}

let server: FakeAudioServer
let asked: { path: string; init: RequestInit }[]

/** The function behind the page's fetch, as the browser and the hosting join them. */
const serveThePage = () => {
  const realFetch = globalThis.fetch
  const handler = createAudioHandler(server.origin)
  asked = []
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    if (input.startsWith('http')) return realFetch(input, init)
    asked.push({ path: input, init })
    const response = await handler(
      new Request(`${PAGE}${input}`, { ...init, headers: { origin: PAGE } }),
    )
    // The browser gives up by itself, whatever the function answers.
    init.signal?.throwIfAborted()
    return response
  })
}
const answerWith = (answer: () => Response | Promise<Response>) =>
  vi.stubGlobal('fetch', async () => answer())
const ask = (link = server.linkTo(FILE), limitMs?: number) =>
  fetchAudio(link, new AbortController().signal, limitMs)

beforeEach(async () => {
  server = await FakeAudioServer.start()
  serveThePage()
})

afterEach(async () => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  await server.close()
})

describe('a good link', () => {
  it.each<Answer>(['complete', 'no-size'])(
    'should give the whole audio on "%s"',
    async (answer) => {
      server.answer(FILE, answer)
      const result = await ask()

      if (!('audio' in result)) throw new Error(result.error.id)
      expect(Buffer.from(await result.audio.arrayBuffer()).equals(server.audioOf(FILE))).toBe(true)
    },
  )

  it('should send the link alone, in the body of a single request', async () => {
    const link = server.linkTo(FILE)
    await ask(link)

    expect(asked).toHaveLength(1)
    expect(asked[0].path).toBe('/api/audio')
    expect(asked[0].init).toMatchObject({ method: 'POST', body: link })
    expect(server.requests).toHaveLength(1)
  })
})

describe('a failure of the audio', () => {
  it.each<[Answer, string, string]>([
    ['cut', INCOMPLETE.id, INCOMPLETE.message],
    ['empty', INCOMPLETE.id, INCOMPLETE.message],
    ['refused', INCOMPLETE.id, INCOMPLETE.message],
    ['redirect', INCOMPLETE.id, INCOMPLETE.message],
    ['not-mp3', 'UNT-007', 'O áudio desta faixa não está em MP3.'],
    [
      'verification',
      'UNT-009',
      'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.',
    ],
  ])('should turn "%s" into %s', async (answer, id, message) => {
    server.answer(FILE, answer)
    expect(await ask()).toEqual({ error: { id, message } })
  })

  it('should say that a link expired, without a request', async () => {
    expect(await ask(server.linkTo(FILE, new Date(Date.now() - 1_000)))).toEqual({
      error: {
        id: 'UNT-008',
        message:
          'O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista.',
      },
    })
    expect(asked).toEqual([])
  })

  it('should refuse an audio with another size', async () => {
    answerWith(
      () => new Response('ID3', { headers: { 'content-type': 'audio/mpeg', 'x-audio-size': '4' } }),
    )
    expect(await ask()).toEqual({ error: INCOMPLETE })
  })

  it('should give up on an audio that never ends', async () => {
    server.answer(FILE, 'stuck')
    expect(await ask(undefined, 200)).toEqual({ error: INCOMPLETE })
    await vi.waitFor(() => expect(server.requests[0].isAborted).toBe(true))
  })

  it('should wait 300 seconds by default', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    await ask()
    expect(timeout).toHaveBeenCalledExactlyOnceWith(300_000)
  })
})

describe('no valid answer from the server', () => {
  const json = (body: unknown, status: number) => () => Response.json(body, { status })

  it.each<[string, () => Response | Promise<Response>]>([
    ['the request fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the site is refused', json({ id: 'ONL-001' }, 403)],
    ['the link is refused', json({ id: 'ONL-002' }, 400)],
    ['an id is unknown', json({ id: 'X' }, 502)],
    ['a refusal has no id', json(null, 502)],
    ['the hosting shows an error page', () => new Response('<html>', { status: 504 })],
    ['the hosting is paused', () => new Response('', { status: 402 })],
    [
      'a page comes in the place of the audio',
      () => new Response('<html>', { headers: { 'content-type': 'text/html' } }),
    ],
    ['the answer has no type', () => new Response(Uint8Array.of(0x49, 0x44, 0x33))],
  ])('should be told when %s', async (_, answer) => {
    answerWith(answer)
    expect(await ask()).toEqual({ error: NO_ANSWER })
  })

  it('should be told when nothing comes before the limit', async () => {
    server.answer(FILE, 'silent')
    expect(await ask(undefined, 200)).toEqual({ error: NO_ANSWER })
  })
})

it.each<Answer>(['silent', 'stuck'])('should stop when cancelled on "%s"', async (answer) => {
  server.answer(FILE, answer)
  const cancelling = new AbortController()
  const attempt = fetchAudio(server.linkTo(FILE), cancelling.signal)
  await vi.waitFor(() => expect(server.requests).toHaveLength(1))
  cancelling.abort()

  expect(await attempt).toHaveProperty('error')
  await vi.waitFor(() => expect(server.requests[0].isAborted).toBe(true))
})

it.each<Answer>(['cut', 'refused', 'redirect', 'not-mp3', 'verification'])(
  'should leak no link on "%s", in the error or in the console',
  async (answer) => {
    const outputs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) =>
      vi.spyOn(console, name).mockReturnValue(undefined),
    )
    server.answer(FILE, answer)
    const result = await ask()

    expect(outputs.flatMap(({ mock }) => mock.calls as unknown[])).toEqual([])
    expect(inspect(result, { depth: null, showHidden: true })).not.toContain(FAKE_TOKEN_MARK)
  },
)
