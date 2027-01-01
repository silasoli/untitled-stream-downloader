// @vitest-environment node
import { inspect } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as audioFunction from '../../../api/audio'
import { createAudioHandler } from './audio-handler'
import { type Answer, FAKE_TOKEN_MARK, FakeAudioServer } from './fake-audio-server'

const PAGE = 'https://online.example'
const FILE = 'a1.mp3'
const SITE_LINK =
  'https://sb.untitled.stream/storage/v1/object/sign/private-transcoded-audio/owner/a1.mp3?token=fake'

let server: FakeAudioServer

beforeEach(async () => {
  server = await FakeAudioServer.start()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await server.close()
})

const requestWith = (body: BodyInit, init: RequestInit = {}) =>
  new Request(`${PAGE}/api/audio`, {
    method: 'POST',
    headers: { origin: PAGE },
    body,
    ...init,
  })

const ask = (body: BodyInit, init?: RequestInit) =>
  createAudioHandler(server.origin)(requestWith(body, init))

const expectRefusal = async (response: Response, status: number, id: string) => {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual({ id })
}

describe('a good link', () => {
  it('should pass the whole audio on, with a single request', async () => {
    const response = await ask(server.linkTo(FILE))
    const audio = server.audioOf(FILE)

    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toEqual({
      'content-type': 'audio/mpeg',
      'cache-control': 'no-store',
      'x-audio-size': String(audio.length),
    })
    expect(Buffer.from(await response.arrayBuffer()).equals(audio)).toBe(true)
    expect(server.requests.map(({ file }) => file)).toEqual([FILE])
  })

  it('should leave the size out when the audio server does not give it', async () => {
    server.answer(FILE, 'no-size')
    const response = await ask(server.linkTo(FILE))

    expect(response.status).toBe(200)
    expect(response.headers.has('x-audio-size')).toBe(false)
    expect(Buffer.from(await response.arrayBuffer()).equals(server.audioOf(FILE))).toBe(true)
  })

  it('should answer before the audio is complete', async () => {
    server.answer(FILE, 'stuck')
    const response = await ask(server.linkTo(FILE))
    const reader = response.body!.getReader()

    expect((await reader.read()).value!.length).toBeGreaterThan(0)
    await reader.cancel()
  })

  it('should pass on nothing about the visitor', async () => {
    const headers = {
      origin: PAGE,
      cookie: 'a=b',
      referer: PAGE,
      'user-agent': 'Mozilla/5.0',
      'x-forwarded-for': '203.0.113.7',
    }
    await (await ask(server.linkTo(FILE), { headers })).arrayBuffer()

    const [received] = server.requests
    for (const name of ['origin', 'cookie', 'referer', 'x-forwarded-for']) {
      expect(received.headers).not.toHaveProperty(name)
    }
    expect(received.headers['user-agent']).not.toMatch(/mozilla/i)
  })
})

describe('another site', () => {
  it.each<[string, Record<string, string>]>([
    ['no origin', {}],
    ['an opaque origin', { origin: 'null' }],
    ['another site', { origin: 'https://evil.example' }],
    ['HTTP', { origin: 'http://online.example' }],
    ['another port', { origin: 'https://online.example:8443' }],
    ['a host that starts like it', { origin: `${PAGE}.evil.example` }],
    ['only the referer', { referer: PAGE }],
  ])('should be refused with %s, without a request', async (_, headers) => {
    await expectRefusal(await ask(server.linkTo(FILE), { headers }), 403, 'ONL-001')
    expect(server.requests).toEqual([])
  })
})

describe('a body that is not an audio link', () => {
  it.each<[string, () => string]>([
    ['an empty body', () => ''],
    ['a list', () => JSON.stringify({ tracks: [{ url: server.linkTo(FILE) }] })],
    ['another path', () => `${server.origin}/${FILE}?token=fake`],
    ['credentials', () => server.linkTo(FILE).replace('//', '//user:pass@')],
    ['an encoded slash', () => server.linkTo(FILE).replace('fake-owner/', 'fake-owner%2F')],
  ])('should refuse %s, without a request', async (_, body) => {
    await expectRefusal(await ask(body()), 400, 'ONL-002')
    expect(server.requests).toEqual([])
  })

  it('should not request another server', async () => {
    const other = await FakeAudioServer.start()
    try {
      await expectRefusal(await ask(other.linkTo(FILE)), 400, 'ONL-002')
      expect(other.requests).toEqual([])
    } finally {
      await other.close()
    }
  })

  it('should accept 4 kB, and not one byte more', async () => {
    const link = `${server.linkTo(FILE)}&x=`
    const longest = link.padEnd(4096, 'x')

    expect((await ask(longest)).status).toBe(200)
    await expectRefusal(await ask(`${longest}x`), 400, 'ONL-002')
    expect(server.requests).toHaveLength(1)
  })

  it('should refuse a body that cannot be read', async () => {
    const body = new ReadableStream({ start: (stream) => stream.error(new Error('gone')) })
    const response = await ask(body, { duplex: 'half' } as RequestInit)

    await expectRefusal(response, 400, 'ONL-002')
  })
})

describe('a bad answer of the audio server', () => {
  it.each<[Answer, string]>([
    ['refused', 'UNT-006'],
    ['redirect', 'UNT-006'],
    ['verification', 'UNT-009'],
  ])('should turn "%s" into %s, without a second request', async (answer, id) => {
    server.answer(FILE, answer)

    await expectRefusal(await ask(server.linkTo(FILE)), 502, id)
    expect(server.requests).toHaveLength(1)
  })

  it('should turn an expired link into UNT-006', async () => {
    const link = server.linkTo(FILE, new Date(Date.now() - 1_000))

    await expectRefusal(await ask(link), 502, 'UNT-006')
  })

  it('should say UNT-006 when the audio server cannot be reached', async () => {
    const gone = await FakeAudioServer.start()
    const link = gone.linkTo(FILE)
    const handler = createAudioHandler(gone.origin)
    await gone.close()

    await expectRefusal(await handler(requestWith(link)), 502, 'UNT-006')
  })

  it.each([
    ['comes with status 200', 200, () => undefined],
    ['has a body that cannot be discarded', 403, () => Promise.reject(new Error('broken'))],
  ])('should notice a verification that %s', async (_, status, cancel) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new ReadableStream({ cancel }), {
        status,
        headers: { 'cf-mitigated': 'challenge' },
      }),
    )

    await expectRefusal(await ask(server.linkTo(FILE)), 502, 'UNT-009')
  })

  it('should break off an audio that was cut, never end it as if it were whole', async () => {
    server.answer(FILE, 'cut')
    const response = await ask(server.linkTo(FILE))

    await expect(response.arrayBuffer()).rejects.toThrow()
  })
})

describe('a page that gives up', () => {
  it.each<Answer>(['silent', 'stuck'])(
    'should abort the request to the audio server when it is "%s"',
    async (answer) => {
      server.answer(FILE, answer)
      const leaving = new AbortController()
      const attempt = ask(server.linkTo(FILE), { signal: leaving.signal }).then((response) =>
        response.arrayBuffer(),
      )
      const settled = attempt.catch(() => undefined)
      await vi.waitFor(() => expect(server.requests).toHaveLength(1))
      expect(server.requests[0].isAborted).toBe(false)

      leaving.abort()

      await vi.waitFor(() => expect(server.requests[0].isAborted).toBe(true))
      await settled
    },
  )
})

describe('secrets', () => {
  it.each<Answer>(['complete', 'cut', 'empty', 'not-mp3', 'refused', 'redirect', 'verification'])(
    'should show no token in the answer nor write anything on "%s"',
    async (answer) => {
      const outputs = [
        ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((name) =>
          vi.spyOn(console, name).mockReturnValue(undefined),
        ),
        vi.spyOn(process.stdout, 'write').mockReturnValue(true),
        vi.spyOn(process.stderr, 'write').mockReturnValue(true),
      ]
      server.answer(FILE, answer)

      const response = await ask(server.linkTo(FILE))
      const body: unknown = await response.text().catch((error: unknown) => error)
      const written = outputs.flatMap(({ mock }) => mock.calls as unknown[])
      outputs.forEach((output) => output.mockRestore())

      expect(written).toEqual([])
      const everything = inspect([[...response.headers], response.url, body], {
        depth: null,
        showHidden: true,
        maxStringLength: null,
      })
      expect(everything).not.toContain(FAKE_TOKEN_MARK)
      expect(everything).not.toContain(server.origin)
    },
  )
})

describe('api/audio', () => {
  it('should only export POST', () => {
    expect(Object.keys(audioFunction)).toEqual(['POST'])
  })

  it("should request only the site's audio server", async () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('audio'))

    await expectRefusal(await audioFunction.POST(requestWith(server.linkTo(FILE))), 400, 'ONL-002')
    expect(request).not.toHaveBeenCalled()

    expect((await audioFunction.POST(requestWith(SITE_LINK))).status).toBe(200)
    expect(request).toHaveBeenCalledOnce()
    expect(String(request.mock.calls[0][0])).toBe(SITE_LINK)
  })
})
