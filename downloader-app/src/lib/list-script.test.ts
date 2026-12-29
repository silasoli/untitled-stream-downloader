import { beforeEach, describe, expect, it } from 'vitest'
import source from './list-script.js?raw'
import { readPastedList } from './project-list'

const READY = 'Pronto. Toque as faixas e depois digite listar().'
const NOT_COPIED = 'Não consegui copiar a lista. Clique no console e digite listar() de novo.'
const NO_PROJECT =
  'Não encontrei um projeto nesta página. Abra o projeto no untitled.stream, recarregue e tente de novo.'
const ROUTE = 'routes/library.project.$projectSlug'
const FOLDER = 'private-transcoded-audio/owner'
const TOKEN = 'secret-token'

const linkTo = (file: string, version = 1) =>
  `https://sb.untitled.stream/storage/v1/object/sign/${FOLDER}/${file}?token=${TOKEN}${version}`
const trackOf = (number: number, overrides: object = {}) => ({
  id: `trck_${number}`,
  title: `Track ${number}`,
  audio_fallback_url: `https://cdn.example/${FOLDER}/a${number}.mp3`,
  ...overrides,
})

/** The part of the project's page that the script may use, and nothing else. */
class FakePage {
  readonly printed: string[] = []
  readonly copied: string[] = []
  isCopyBlocked = false
  location = { pathname: '/library/project/abc123' }
  loads: string[] = []
  limit = 250
  readonly window: Record<string, any>

  constructor(tracks: unknown = [trackOf(1), trackOf(2), trackOf(3)], project: object = {}) {
    const data = { project: { title: 'Demo', slug: 'abc123', ...project }, tracks }
    this.window = { __remixContext: { state: { loaderData: { [ROUTE]: { project: data } } } } }
  }

  get data() {
    return this.window.__remixContext.state.loaderData[ROUTE].project
  }

  /** The browser drops what is loaded beyond the limit. */
  load(...addresses: string[]) {
    for (const address of addresses) if (this.loads.length < this.limit) this.loads.push(address)
  }

  run() {
    const forbidden = (name: string) =>
      new Proxy(function () {}, {
        get: () => {
          throw new Error(`The script used ${name}`)
        },
        apply: () => {
          throw new Error(`The script called ${name}`)
        },
      })
    const globals: Record<string, unknown> = {
      window: this.window,
      location: this.location,
      performance: {
        getEntriesByType: (type: string) =>
          type === 'resource' ? this.loads.map((name) => ({ name })) : [],
        setResourceTimingBufferSize: (limit: number) => (this.limit = limit),
      },
      console: { log: (...values: unknown[]) => void this.printed.push(values.join(' ')) },
      copy: (text: string) => {
        if (this.isCopyBlocked) throw new Error(`blocked ${text}`)
        this.copied.push(text)
      },
    }
    for (const name of ['document', 'navigator', 'fetch', 'XMLHttpRequest', 'localStorage']) {
      globals[name] = forbidden(name)
    }
    return new Function(...Object.keys(globals), source)(...Object.values(globals))
  }

  list() {
    return this.window.listar()
  }

  get copiedList() {
    return JSON.parse(this.copied.at(-1)!)
  }
}

describe('the script that copies the list', () => {
  let page: FakePage
  const urls = () => page.copiedList.tracks.map((track: { url: string | null }) => track.url)

  beforeEach(() => {
    page = new FakePage()
  })

  it('should say that it is ready, and copy nothing yet', () => {
    page.run()
    expect(page.printed).toEqual([READY])
    expect(page.copied).toEqual([])
  })

  it('should copy every track in order, with the links the player loaded', () => {
    page.run()
    page.load('https://untitled.stream/app.js', linkTo('a3.mp3'), linkTo('a1.mp3'))
    page.list()

    expect(page.copiedList).toEqual({
      project: 'Demo',
      id: 'abc123',
      collectedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/),
      tracks: [
        { position: 1, id: 'trck_1', title: 'Track 1', file: 'a1.mp3', url: linkTo('a1.mp3') },
        { position: 2, id: 'trck_2', title: 'Track 2', file: 'a2.mp3', url: null },
        { position: 3, id: 'trck_3', title: 'Track 3', file: 'a3.mp3', url: linkTo('a3.mp3') },
      ],
    })
    expect(readPastedList(page.copied[0], null)).toHaveProperty('list')
    expect(page.printed.slice(1)).toEqual([
      'Lista copiada: 2 de 3 faixas com link.',
      'Faltam tocar:\nTrack 2',
    ])
  })

  it('should link a track loaded in advance to itself', () => {
    page.run()
    page.load(linkTo('a1.mp3'), linkTo('a2.mp3'))
    page.list()
    expect(urls()).toEqual([linkTo('a1.mp3'), linkTo('a2.mp3'), null])
  })

  it('should include what was loaded before it ran, and after the last list', () => {
    page.load(linkTo('a1.mp3'))
    page.run()
    page.list()
    page.load(linkTo('a2.mp3'))
    page.list()

    expect(urls()).toEqual([linkTo('a1.mp3'), linkTo('a2.mp3'), null])
  })

  it('should keep the newest link of a track', () => {
    page.run()
    page.load(linkTo('a1.mp3', 1), linkTo('a1.mp3', 2))
    page.list()
    expect(urls()[0]).toBe(linkTo('a1.mp3', 2))
  })

  it('should compare file names without regard to case', () => {
    page.run()
    page.load(linkTo('A1.MP3'))
    page.list()
    expect(urls()[0]).toBe(linkTo('A1.MP3'))
  })

  it.each([
    'https://evil.example/storage/v1/object/sign/private-transcoded-audio/owner/a1.mp3?token=x',
    'https://sb.untitled.stream/storage/v1/object/sign/images/owner/a1.mp3?token=x',
    'https://sb.untitled.stream/other/a1.mp3',
    'not an address',
  ])('should not take "%s" for a link', (address) => {
    page.run()
    page.load(address)
    page.list()
    expect(urls()).toEqual([null, null, null])
  })

  it('should still have every link after more than 250 loads', () => {
    page.run()
    page.load(linkTo('a1.mp3'))
    page.load(...Array.from({ length: 400 }, (_, index) => `https://untitled.stream/${index}.js`))
    page.load(linkTo('a3.mp3'))
    page.list()
    expect(urls()).toEqual([linkTo('a1.mp3'), null, linkTo('a3.mp3')])
  })

  it('should print only the count when nothing is missing', () => {
    page = new FakePage([trackOf(1)])
    page.load(linkTo('a1.mp3'))
    page.run()
    page.list()
    expect(page.printed).toEqual([READY, 'Lista copiada: 1 de 1 faixa com link.'])
  })

  it('should tell apart the tracks that playing would not help', () => {
    page = new FakePage([
      trackOf(1),
      trackOf(2, { audio_fallback_url: null }),
      trackOf(3, { audio_fallback_url: `https://cdn.example/${FOLDER}/a3.wav` }),
      trackOf(4, { audio_fallback_url: `https://cdn.example/${FOLDER}/A1.mp3` }),
      trackOf(5, { audio_fallback_url: '%E0%A4%A' }),
      trackOf(6, { title: null }),
    ])
    page.run()
    page.list()

    expect(page.printed.slice(1)).toEqual([
      'Lista copiada: 0 de 6 faixas com link.',
      'Faltam tocar:\nTrack 1\nFaixa 6',
      'Sem áudio identificado:\nTrack 2\nTrack 3\nTrack 4\nTrack 5',
    ])
    expect(page.copiedList.tracks.map(({ file }: { file: string | null }) => file)).toEqual([
      'a1.mp3',
      null,
      null,
      'A1.mp3',
      null,
      'a6.mp3',
    ])
    expect(page.copiedList.tracks[5].title).toBe('')
  })

  it('should take a project with no name', () => {
    page = new FakePage([trackOf(1)], { title: undefined })
    page.run()
    page.list()
    expect(page.copiedList.project).toBeNull()
  })

  describe('on a page that it does not recognize', () => {
    const expectNoProject = () => {
      expect(page.printed.at(-1)).toBe(NO_PROJECT)
      expect(page.copied).toEqual([])
    }

    it.each<[string, () => void]>([
      ['has no data', () => delete page.window.__remixContext],
      ['is of another kind', () => (page.window.__remixContext.state.loaderData = {})],
      ['has no tracks', () => delete page.data.tracks],
      ['has a track with no id', () => delete page.data.tracks[0].id],
      ['repeats a track', () => (page.data.tracks[1].id = 'trck_1')],
      ['has a null track', () => (page.data.tracks[1] = null)],
      ['is not at a project address', () => (page.location.pathname = '/library')],
      ['has the data of another project', () => (page.location.pathname = '/library/project/new')],
      ['has no slug', () => delete page.data.project.slug],
    ])('should say so when it %s', (_, change) => {
      change()
      page.run()
      expectNoProject()
      expect(page.window.listar).toBeUndefined()
    })

    it('should say so when the user went to another project after running it', () => {
      page.run()
      page.location.pathname = '/library/project/new'
      page.list()
      expectNoProject()
    })

    it('should accept a slash at the end of the address', () => {
      page.location.pathname = '/library/project/abc123/'
      page.run()
      expect(page.printed).toEqual([READY])
    })
  })

  it('should say that it could not copy, and take another try', () => {
    page.run()
    page.isCopyBlocked = true
    page.list()
    expect(page.printed.slice(1)).toEqual([NOT_COPIED])

    page.isCopyBlocked = false
    page.list()
    expect(page.copied).toHaveLength(1)
  })

  it('should be able to run twice', () => {
    page.run()
    page.run()
    page.list()
    expect(page.copied).toHaveLength(1)
  })

  // The site wraps console.log, so what is printed may leave the browser.
  it('should never print nor return a link', () => {
    const results = [page.run()]
    page.load(linkTo('a1.mp3'), linkTo('a2.mp3'))
    results.push(page.list())
    page.isCopyBlocked = true
    results.push(page.list())

    expect(results).toEqual([undefined, undefined, undefined])
    expect(page.printed.join()).not.toContain(TOKEN)
    expect(page.printed.join()).not.toContain('://')
  })

  it('should have nothing that acts on the page, asks for data or reads the session', () => {
    expect(source).not.toMatch(
      /fetch|XMLHttp|Beacon|WebSocket|EventSource|import|document|navigator|cookie|localStorage|sessionStorage|indexedDB|click|scroll|play\(|select|dispatch|clearResource|eval/i,
    )
  })
})
