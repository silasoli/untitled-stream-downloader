import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import source from './list-script.js?raw'
import { readPastedList } from './project-list'
import { SCRIPT_VERSION } from './script-version'

const ROUTE = 'routes/library.project.$projectSlug'
const FOLDER = 'private-transcoded-audio/owner'
const TOKEN = 'secret-token'
const OTHER_PROJECT =
  'Recarregue a página (F5), clique na capa do projeto e cole o script de novo. Você mudou de projeto sem recarregar, e a página ainda tem os dados do anterior.'
const NO_PROJECT =
  'Recarregue a página (F5), clique na capa do projeto e cole o script de novo. A página ainda não tem os dados deste projeto. Se o aviso continuar depois disso, o site pode ter mudado.'
const GREETING = `Script da lista, versão ${SCRIPT_VERSION}.`
const COPY = 'Copie a linha inteira abaixo e cole na página do app:'

const linkTo = (file: string, version = 1) =>
  `https://sb.untitled.stream/storage/v1/object/sign/${FOLDER}/${file}?token=${TOKEN}${version}`

const trackOf = (number: number, overrides: object = {}) => ({
  id: `trck_${number}`,
  title: `Track ${number}`,
  audio_fallback_url: `https://cdn.example/${FOLDER}/a${number}.mp3`,
  ...overrides,
})

interface FakeButtonSpec {
  id: string
  title: string
}

type ObserverCallback = (list: { getEntries: () => Array<{ name: string }> }) => void

const observerRegistry = new WeakMap<
  object,
  { setCb: (cb: ObserverCallback) => void; flush: (cb: ObserverCallback) => void }
>()

class FakePage {
  readonly printed: string[] = []
  readonly warned: string[] = []
  readonly clicks: string[] = []
  readonly scrolls: string[] = []
  location = { pathname: '/library/project/abc123' }
  loads: string[] = []
  limit = 250
  /** Loads the clicked track and the next one, as the site's player does. */
  plays = false
  /** How long an audio takes to load, by file. The others load at once. */
  slow: Record<string, number> = {}
  private readonly arrivals: Array<{ at: number; address: string }> = []
  now = 0
  readonly clickedAt: number[] = []
  readonly forbidden: string[] = []
  readonly window: Record<string, any>
  private readonly buttons: FakeButtonSpec[]
  private observerCallback: ObserverCallback | null = null
  private readonly timers: Array<{ fn: () => void; delay: number }> = []

  constructor(
    tracks: Array<Record<string, any> | null> = [trackOf(1), trackOf(2), trackOf(3)],
    project: object = {},
    buttons?: FakeButtonSpec[],
  ) {
    const data = { project: { title: 'Demo', slug: 'abc123', ...project }, tracks }
    this.window = {
      __remixContext: { state: { loaderData: { [ROUTE]: { project: data } } } },
    }
    this.buttons =
      buttons ??
      tracks
        .filter((t): t is Record<string, any> => Boolean(t))
        .map((t, i) => ({ id: t.id ?? `trck_${i + 1}`, title: t.title ?? `Track ${i + 1}` }))

    observerRegistry.set(this.window, {
      setCb: (cb) => {
        this.observerCallback = cb
      },
      flush: (cb) => {
        if (this.loads.length) {
          cb({ getEntries: () => this.loads.map((name) => ({ name })) })
        }
      },
    })
  }

  get data() {
    return this.window.__remixContext.state.loaderData[ROUTE].project
  }

  get collector() {
    return this.window.__untitledCollector
  }

  load(...addresses: string[]) {
    for (const address of addresses) {
      if (this.loads.length < this.limit) this.loads.push(address)
      this.observerCallback?.({ getEntries: () => [{ name: address }] })
    }
  }

  private play(id: string) {
    const index = this.data.tracks.findIndex((track: { id: string }) => track.id === id)
    for (const track of this.data.tracks.slice(index, index + 2)) {
      const file = track.audio_fallback_url.split('/').pop()
      const address = linkTo(file)
      const isKnown =
        this.loads.includes(address) || this.arrivals.some((it) => it.address === address)
      if (!isKnown) this.arrivals.push({ at: this.now + (this.slow[file] ?? 0), address })
    }
    this.receive()
  }

  /** The browser records an audio only once it has loaded. */
  private receive() {
    for (const arrival of this.arrivals.filter(({ at }) => at <= this.now)) {
      this.arrivals.splice(this.arrivals.indexOf(arrival), 1)
      this.load(arrival.address)
    }
  }

  private makeButton(spec: FakeButtonSpec) {
    return {
      getAttribute: (attr: string) => (attr === 'data-project-track-id' ? spec.id : null),
      querySelector: (sel: string) => (sel === 'h3' ? { textContent: spec.title } : null),
      scrollIntoView: (opts: unknown) => {
        this.scrolls.push(`${spec.id}:${JSON.stringify(opts)}`)
      },
      click: () => {
        this.clicks.push(spec.id)
        this.clickedAt.push(this.now)
        if (this.plays) this.play(spec.id)
      },
    }
  }

  async run() {
    const winRef = this.window
    const registry = observerRegistry.get(winRef)

    const PerformanceObserverMock = class {
      private readonly cb: ObserverCallback

      constructor(cb: ObserverCallback) {
        this.cb = cb
        registry?.setCb(cb)
      }

      observe(opts: { buffered?: boolean }) {
        if (opts?.buffered) {
          registry?.flush(this.cb)
        }
      }
    }

    const forbid = (what: string) => () => void this.forbidden.push(what)
    const documentMock = {
      get cookie() {
        forbid('cookie')()
        return ''
      },
      querySelectorAll: (selector: string) =>
        selector.includes('project-detail-track-button')
          ? this.buttons.map((b) => this.makeButton(b))
          : [],
    }

    const globals: Record<string, unknown> = {
      window: this.window,
      document: documentMock,
      location: this.location,
      fetch: forbid('fetch'),
      XMLHttpRequest: forbid('XMLHttpRequest'),
      URL,
      Map,
      Set,
      MouseEvent: class {},
      PerformanceObserver: PerformanceObserverMock,
      performance: {
        now: () => this.now,
        getEntriesByType: (type: string) =>
          type === 'resource' ? this.loads.map((name) => ({ name })) : [],
        setResourceTimingBufferSize: (limit: number) => {
          this.limit = limit
        },
        clearResourceTimings: () => {
          this.loads = []
        },
      },
      console: {
        log: (...values: unknown[]) => void this.printed.push(values.join(' ')),
        warn: (...values: unknown[]) => void this.warned.push(values.join(' ')),
      },
      setTimeout: (fn: () => void, delay = 0) => {
        this.timers.push({ fn, delay })
        return this.timers.length
      },
    }

    const fn = new Function(...Object.keys(globals), source)
    fn(...Object.values(globals))

    // The clock moves with the timers, so that the script's time limits end.
    const advance = async (steps = 2000) => {
      for (let i = 0; i < steps; i++) {
        await Promise.resolve()
        await Promise.resolve()
        const next = this.timers.shift()
        if (!next) break
        this.now += Math.max(next.delay, 200)
        this.receive()
        next.fn()
      }
      await Promise.resolve()
    }

    this.advanceTimers = advance
    await advance()
  }

  private advanceTimers: ((steps?: number) => Promise<void>) | null = null

  async flush(steps = 2000) {
    await this.advanceTimers?.(steps)
  }

  get printedPayload() {
    const raw = this.printed.find((line) => line.startsWith('{'))
    return raw ? JSON.parse(raw) : null
  }
}

describe('the collector script that clicks tracks and prints minified JSON', () => {
  let page: FakePage

  beforeEach(() => {
    vi.useFakeTimers()
    page = new FakePage()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should expose __untitledCollector and print a single-line JSON payload', async () => {
    await page.run()

    const jsonLines = page.printed.filter((line) => line.startsWith('{'))
    expect(jsonLines).toHaveLength(1)
    expect(jsonLines[0]).not.toContain('\n')

    expect(page.printedPayload).toEqual({
      project: 'Demo',
      id: 'abc123',
      collectedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/),
      scriptVersion: SCRIPT_VERSION,
      tracks: [
        { position: 1, id: 'trck_1', title: 'Track 1', file: 'a1.mp3', url: null },
        { position: 2, id: 'trck_2', title: 'Track 2', file: 'a2.mp3', url: null },
        { position: 3, id: 'trck_3', title: 'Track 3', file: 'a3.mp3', url: null },
      ],
    })
    expect(page.collector).toBeDefined()
    expect(page.printed[0]).toBe(GREETING)
  })

  describe('with a player that loads the next track in advance', () => {
    const linksOf = (payload: { tracks: { url: string | null }[] }) =>
      payload.tracks.map(({ url }) => url)

    beforeEach(() => {
      page.plays = true
    })

    it('should link each audio to its own track, and tell what it does', async () => {
      await page.run()

      expect(linksOf(page.printedPayload)).toEqual(
        ['a1.mp3', 'a2.mp3', 'a3.mp3'].map((it) => linkTo(it)),
      )
      expect(page.clicks).toEqual(['trck_1', 'trck_2', 'trck_3'])
      expect(page.printed).toEqual([
        GREETING,
        'Clicando em 3 faixas. Para parar, digite __stopCollection() e aperte Enter.',
        '3 de 3',
        'Com link: 3 de 3',
        COPY,
        expect.stringMatching(/^\{.*\}$/),
      ])
      expect(page.warned).toEqual([])
    })

    it.each([1, 2, 3])(
      'should wait for the audio of track %i when it is slow, in a single run',
      async (number) => {
        page.slow = { [`a${number}.mp3`]: 12_000 }
        await page.run()

        expect(linksOf(page.printedPayload)).not.toContain(null)
        expect(page.printed).toContain('Com link: 3 de 3')
      },
    )

    it('should tell the progress at each 10 tracks, and name only what is missing', async () => {
      page = new FakePage(Array.from({ length: 25 }, (_, i) => trackOf(i + 1)))
      page.plays = true
      page.slow = { 'a24.mp3': Infinity }
      await page.run()

      expect(page.printed.slice(1, -1)).toEqual([
        'Clicando em 25 faixas. Para parar, digite __stopCollection() e aperte Enter.',
        '10 de 25',
        '20 de 25',
        '25 de 25',
        'Tentando de novo: 1 faixa.',
        '1 de 1',
        'Com link: 24 de 25. Sem link: 24 - Track 24',
        COPY,
      ])
    })

    it('should not go to the next track before the clicked one has loaded', async () => {
      page.slow = { 'a1.mp3': 5_000 }
      await page.run()

      expect(page.clicks).toEqual(['trck_1', 'trck_2', 'trck_3'])
      expect(page.clickedAt[1] - page.clickedAt[0]).toBeGreaterThanOrEqual(5_000)
    })

    it('should not wait forever for an audio that never loads', async () => {
      page.slow = { 'a2.mp3': Infinity }
      await page.run()

      expect(linksOf(page.printedPayload)).toEqual([linkTo('a1.mp3'), null, linkTo('a3.mp3')])
      expect(page.now).toBeLessThan(120_000)
    })

    it('should pause between two clicks', async () => {
      await page.run()
      const pauses = page.clickedAt.slice(1).map((at, index) => at - page.clickedAt[index])
      expect(Math.min(...pauses)).toBeGreaterThanOrEqual(900)
    })

    it('should make no request and read no cookie', async () => {
      await page.run()
      expect(page.forbidden).toEqual([])
    })

    it('should keep every link after more than 250 loads', async () => {
      const runPromise = page.run()
      page.load(...Array.from({ length: 300 }, (_, i) => `https://untitled.stream/${i}.js`))
      await runPromise

      expect(page.loads.length).toBeGreaterThan(300)
      expect(linksOf(page.printedPayload)).not.toContain(null)
    })

    it('should print the links it has when it is stopped', async () => {
      page = new FakePage(Array.from({ length: 10 }, (_, i) => trackOf(i + 1)))
      page.plays = true
      const runPromise = page.run()
      page.window.__stopCollection()
      await runPromise

      expect(page.clicks).toEqual(['trck_1'])
      expect(linksOf(page.printedPayload)).toEqual([
        linkTo('a1.mp3'),
        linkTo('a2.mp3'),
        ...Array(8).fill(null),
      ])
    })
  })

  it('should keep the list valid when a track has no MP3 or no title', async () => {
    page = new FakePage([
      trackOf(1, { audio_fallback_url: 'https://cdn.example/a1.wav' }),
      trackOf(2, { title: null }),
      trackOf(3, { audio_fallback_url: null }),
    ])
    page.load(linkTo('a1.wav'), linkTo('a2.mp3'))
    await page.run()

    expect(page.printedPayload.tracks).toMatchObject([
      { file: null, url: null },
      { title: '', file: 'a2.mp3', url: linkTo('a2.mp3') },
      { file: null, url: null },
    ])
    expect(readPastedList(JSON.stringify(page.printedPayload), null)).toMatchObject({
      list: { id: 'abc123' },
      isFromOldScript: false,
    })
  })

  it('should match audio links case-insensitively and keep them in cache', async () => {
    page.load(linkTo('A1.MP3'), linkTo('a3.mp3'))
    await page.run()

    const urls = page.printedPayload.tracks.map((t: { url: string | null }) => t.url)
    expect(urls).toEqual([linkTo('A1.MP3'), null, linkTo('a3.mp3')])
  })

  it('should ignore non-untitled or non-audio resources', async () => {
    page.load(
      'https://evil.example/storage/v1/object/sign/private-transcoded-audio/owner/a1.mp3?token=x',
      'https://sb.untitled.stream/app.js',
      'not-a-valid-url',
    )
    await page.run()

    const urls = page.printedPayload.tracks.map((t: { url: string | null }) => t.url)
    expect(urls).toEqual([null, null, null])
  })

  it('should click tracks in order and skip already-cached ones when onlyMissing is true', async () => {
    page.load(linkTo('a1.mp3'))
    await page.run()

    expect(page.clicks).not.toContain('trck_1')
    expect(page.clicks).toContain('trck_2')
    expect(page.clicks).toContain('trck_3')
  })

  it('should perform the safety check on the last track if it is still missing', async () => {
    await page.run()

    const lastClicks = page.clicks.filter((id) => id === 'trck_3').length
    expect(lastClicks).toBeGreaterThanOrEqual(2)
  })

  it('should stop collection when __stopCollection() is called', async () => {
    page = new FakePage(Array.from({ length: 10 }, (_, i) => trackOf(i + 1)))
    const runPromise = page.run()
    page.window.__stopCollection()
    await runPromise

    expect(page.warned).toContain('Parando. A lista sai com os links que já chegaram.')
    expect(page.clicks.length).toBeLessThan(10)
  })

  // The site fills the data only when the page loads, not when the user moves to the project.
  it.each([
    ['no context', undefined],
    ['the data of another route', { state: { loaderData: { 'routes/library': {} } } }],
    [
      'a project without its tracks',
      { state: { loaderData: { [ROUTE]: { project: { project: { slug: 'abc123' } } } } } },
    ],
  ])('should click nothing and ask for a reload when the page has %s', async (_, context) => {
    page.window.__remixContext = context
    await page.run()

    expect(page.warned).toEqual([NO_PROJECT])
    expect(page.clicks).toEqual([])
    expect(page.printed).toEqual([GREETING])
  })

  it('should ask to open the project when its cover still hides the tracks', async () => {
    page = new FakePage([trackOf(1), trackOf(2)], {}, [])
    await page.run()

    expect(page.warned).toEqual([
      'Clique na capa do projeto (“click anywhere to open”), espere as faixas aparecerem e cole o script de novo.',
    ])
    expect(page.printed).toEqual([GREETING])
  })

  it('should click and print nothing when the data is of another project', async () => {
    page.load(linkTo('a1.mp3'))
    page.location.pathname = '/library/project/other456'
    await page.run()

    expect(page.warned).toEqual([OTHER_PROJECT])
    expect(page.clicks).toEqual([])
    expect(page.printed).toEqual([GREETING])
  })

  it('should print no list when the user goes to another project during the run', async () => {
    const runPromise = page.run()
    page.location.pathname = '/library/project/other456'
    await runPromise

    expect(page.warned).toEqual([OTHER_PROJECT])
    expect(page.clicks).toEqual(['trck_1'])
    expect(page.printedPayload).toBeNull()
  })

  it('should name the missing tracks, even the ones with no title', async () => {
    page = new FakePage([trackOf(1), trackOf(2, { title: null })])
    await page.run()

    expect(page.printed).toContain('Com link: 0 de 2. Sem link: 1 - Track 1, 2 - Faixa 2')
    expect(page.warned).toEqual([])
  })

  it('should name only the first 10 when many are missing', async () => {
    page = new FakePage(Array.from({ length: 14 }, (_, i) => trackOf(i + 1)))
    page.plays = true
    const runPromise = page.run()
    page.window.__stopCollection()
    await runPromise

    expect(page.printed.at(-3)).toMatch(
      /^Com link: 2 de 14\. Sem link: 3 - Track 3, .*12 - Track 12 e mais 2$/,
    )
  })
})
