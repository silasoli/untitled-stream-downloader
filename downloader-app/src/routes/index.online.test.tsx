import { Blob as NodeBlob } from 'node:buffer'
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAudioHandler } from '@/lib/online/audio-handler'
import { FakeAudioServer } from '@/lib/online/fake-audio-server'
import { readZip } from '@/lib/online/read-zip'
import type { ListedTrack } from '@/lib/project-list'
import { routeTree } from '@/routeTree.gen'

const site = vi.hoisted(() => ({ audioOrigin: '' }))
vi.mock('@/lib/version', () => ({ IS_ONLINE: true }))
vi.mock('@/lib/online/online-run', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/online/online-run')>()
  return {
    ...original,
    OnlineRun: class extends original.OnlineRun {
      constructor() {
        super({ audioOrigin: site.audioOrigin, pauseMs: 0 })
      }
    },
  }
})

const PAGE = 'https://online.example'
const NOT_IDENTIFIED = 'Não foi possível identificar o áudio desta faixa.'

let server: FakeAudioServer
let asked: string[]
let saved: { name: string; zip: Blob }[]

const track = (position: number, overrides: Partial<ListedTrack> = {}): ListedTrack => ({
  position,
  id: `t${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: server.linkTo(`a${position}.mp3`),
  ...overrides,
})
const tracksUpTo = (count: number) => Array.from({ length: count }, (_, index) => track(index + 1))

const openPage = async () => {
  const history = createMemoryHistory({ initialEntries: ['/'] })
  render(<RouterProvider router={createRouter({ routeTree, history })} />)
  await screen.findByRole('heading', { level: 1, name: 'Untitled stream download' })
}
const listField = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Cole aqui a lista do projeto ou JSON...' })
const nameField = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Nome do arquivo' })
const writeName = (value: string) => fireEvent.change(nameField(), { target: { value } })
const paste = (tracks: ListedTrack[], project: string | null = 'TETO') => {
  const text = JSON.stringify({ project, id: 'abc123', tracks })
  fireEvent(listField(), createEvent.paste(listField(), { clipboardData: { getData: () => text } }))
}
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name })))
const savedFile = async () => {
  await vi.waitFor(() => expect(saved).toHaveLength(1), { timeout: 5_000 })
  return { name: saved[0].name, files: await readZip(saved[0].zip) }
}

beforeEach(async () => {
  server = await FakeAudioServer.start()
  site.audioOrigin = server.origin
  asked = []
  saved = []
  const realFetch = globalThis.fetch
  const handler = createAudioHandler(server.origin)
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    if (input.startsWith('http')) return realFetch(input, init)
    asked.push(input)
    const { method, body } = init
    return handler(new Request(`${PAGE}${input}`, { method, body, headers: { origin: PAGE } }))
  })
  // What fetch gives back is not a Blob of jsdom, and client-zip looks at the type.
  vi.stubGlobal('Blob', NodeBlob)
  vi.stubGlobal('scrollTo', () => undefined)
  vi.stubGlobal('EventSource', function () {
    throw new Error('The online version has no API to follow')
  })

  const files = new Map<string, Blob>()
  URL.createObjectURL = (zip) => {
    const address = `blob:${files.size}`
    files.set(address, zip as Blob)
    return address
  }
  URL.revokeObjectURL = () => undefined
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, zip: files.get(this.href)! })
  })
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await server.close()
})

describe('the online page', () => {
  it('should save the whole project in a .zip, asking only the function', async () => {
    await openPage()
    paste(tracksUpTo(12))
    await press('Baixar projeto')

    const { name, files } = await savedFile()
    expect(name).toBe('TETO.zip')
    expect(files.map(({ name }) => name)).toEqual(
      Array.from({ length: 12 }, (_, index) => `Track ${index + 1}.mp3`),
    )
    files.forEach(({ content }, index) =>
      expect(content.equals(server.audioOf(`a${index + 1}.mp3`))).toBe(true),
    )
    expect(await screen.findByText(/12 de 12/)).toBeTruthy()
    expect(new Set(asked)).toEqual(new Set(['/api/audio']))
    // The list is dropped with its links once the run is accepted.
    expect(listField().value).toBe('')
  })

  it('should save only the chosen tracks', async () => {
    await openPage()
    paste(tracksUpTo(5))
    fireEvent.click(screen.getByRole('checkbox', { name: /Track 2/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Track 4/ }))
    await press('Baixar 3 faixas')

    const { files } = await savedFile()
    expect(files.map(({ name }) => name)).toEqual(['Track 1.mp3', 'Track 3.mp3', 'Track 5.mp3'])
    expect(await screen.findByText(/3 de 3/)).toBeTruthy()
  })

  it('should ask for the name of the file, and for no folder', async () => {
    await openPage()
    paste(tracksUpTo(1))

    expect(nameField().value).toBe('TETO')
    expect(screen.queryByLabelText('Salvar em')).toBeNull()
    expect(screen.queryByLabelText('Nome da pasta')).toBeNull()
    expect(screen.getByText('TETO.zip')).toBeTruthy()
  })

  it('should name the file as written', async () => {
    await openPage()
    paste(tracksUpTo(1))
    writeName('Verão')
    expect(screen.getByText('Verão.zip')).toBeTruthy()
    await press('Baixar projeto')

    expect((await savedFile()).name).toBe('Verão.zip')
  })

  it.each([
    ['emptied', ' ', 'TETO.zip'],
    ['ending in .zip', 'Verão.zip', 'Verão.zip'],
    ['not valid on Windows', 'a/b?', 'a b.zip'],
  ])('should show the name that the file will have when it is %s', async (_, written, shown) => {
    await openPage()
    paste(tracksUpTo(1))
    writeName(written)
    expect(nameField().value).toBe(written)
    expect(screen.getByText(shown)).toBeTruthy()
    await press('Baixar projeto')

    expect((await savedFile()).name).toBe(shown)
  })

  it('should refuse a list with missing links, and take it once they are left out', async () => {
    await openPage()
    paste([...tracksUpTo(10), track(11, { url: null }), track(12, { url: null })])
    await press('Baixar projeto')

    expect(screen.getByRole('alert').textContent).toMatch(
      /^Faltam 2 faixas: Track 11, Track 12\. Rode o script de novo/,
    )
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(asked).toEqual([])
    expect(nameField().value).toBe('TETO')

    fireEvent.click(screen.getByRole('checkbox', { name: /Track 11/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Track 12/ }))
    await press('Baixar 10 faixas')
    expect((await savedFile()).files).toHaveLength(10)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should fail a track whose link is not of the audio server, with no request', async () => {
    const foreign = server.linkTo('a2.mp3').replace(server.origin, 'https://other.example')
    await openPage()
    paste([track(1), track(2, { url: foreign })])
    await press('Baixar projeto')

    await screen.findAllByText('1 baixada, 1 falhou')
    expect(screen.getAllByText(NOT_IDENTIFIED, { exact: false }).length).toBeGreaterThan(0)
    expect(server.requests.map(({ file }) => file)).toEqual(['a1.mp3'])
    expect(asked).toHaveLength(1)
    expect(saved).toEqual([])
  })
})
