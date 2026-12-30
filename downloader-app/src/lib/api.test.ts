import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearRun, readDefaultPlace, retryTracks, startDownload } from './api'
import type { ProjectList } from './project-list'

const LIST: ProjectList = {
  project: 'Demo',
  id: 'abc123',
  tracks: [{ position: 1, id: 'trck_1', title: 'Intro', file: 'a.mp3', url: 'secret-link' }],
}
const NO_CONTACT =
  'Não foi possível falar com o aplicativo. Confira se ele está aberto e tente de novo.'

const answer = (response: Response | Error) => {
  const request = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', request)
  return request
}

afterEach(() => vi.unstubAllGlobals())

describe('clearRun', () => {
  it('should ask the API to forget the last run', async () => {
    const request = answer(new Response(null, { status: 204 }))

    await expect(clearRun()).resolves.toBeUndefined()
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads', { method: 'DELETE' })
  })

  it('should fail with the message of the API', async () => {
    answer(Response.json({ id: 'DWN-002', message: 'Já existe um download.' }, { status: 409 }))
    await expect(clearRun()).rejects.toThrow(/^Já existe um download\.$/)
  })

  it('should say that it has no contact when the app is closed', async () => {
    answer(new TypeError('Failed to fetch'))
    await expect(clearRun()).rejects.toThrow(NO_CONTACT)
  })
})

describe('readDefaultPlace', () => {
  it('should read it from the API', async () => {
    const request = answer(Response.json({ place: 'C:\\downloads' }))
    await expect(readDefaultPlace()).resolves.toBe('C:\\downloads')
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads/place')
  })

  it.each([
    ['the app is closed', new TypeError('Failed to fetch')],
    ['the answer is not from the API', new Response('<html>', { status: 502 })],
    ['the answer has no place', Response.json({})],
  ])('should be empty when %s', async (_, response) => {
    answer(response)
    await expect(readDefaultPlace()).resolves.toBe('')
  })
})

describe('retryTracks', () => {
  const sentBody = (request: ReturnType<typeof answer>) => {
    const [address, options] = request.mock.calls[0] as unknown as [string, RequestInit]
    expect(address).toBe('/api/downloads/retry')
    expect(options.method).toBe('POST')
    return JSON.parse(options.body as string)
  }

  it('should ask for one track by its position', async () => {
    const request = answer(Response.json({ state: 'downloading' }, { status: 202 }))
    await expect(retryTracks(3)).resolves.toBeUndefined()
    expect(sentBody(request)).toEqual({ position: 3 })
  })

  it('should ask for every track without a position', async () => {
    const request = answer(Response.json({ state: 'downloading' }, { status: 202 }))
    await retryTracks()
    expect(sentBody(request)).toEqual({})
  })

  it('should fail with the message of the API, or that it has no contact', async () => {
    answer(Response.json({ id: 'DWN-006', message: 'Não há faixa.' }, { status: 422 }))
    await expect(retryTracks()).rejects.toThrow(/^Não há faixa\.$/)
    answer(new TypeError('Failed to fetch'))
    await expect(retryTracks()).rejects.toThrow(NO_CONTACT)
  })
})

describe('startDownload', () => {
  it('should send the list and the chosen tracks in the body, never in the address', async () => {
    const request = answer(Response.json({ state: 'downloading' }, { status: 202 }))

    await expect(startDownload(LIST, ['trck_1'])).resolves.toEqual({ state: 'downloading' })
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...LIST, selected: ['trck_1'] }),
    })
  })

  it('should send where to save when it was chosen', async () => {
    const request = answer(Response.json({}, { status: 202 }))
    await startDownload(LIST, ['trck_1'], { place: 'D:\\Músicas', folderName: 'Verão' })

    const [, options] = request.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(options.body as string)).toMatchObject({
      place: 'D:\\Músicas',
      folderName: 'Verão',
    })
  })

  it('should fail with the message of the API', async () => {
    answer(Response.json({ id: 'DWN-005', message: 'Falta 1 faixa: Auge.' }, { status: 422 }))
    await expect(startDownload(LIST, ['trck_1'])).rejects.toThrow(/^Falta 1 faixa: Auge\.$/)
  })

  it.each([
    ['the app is closed', new TypeError('Failed to fetch secret-link')],
    ['the answer is not from the API', new Response('<html>', { status: 502 })],
    ['the answer has no message', Response.json({}, { status: 500 })],
    ['the answer is null', Response.json(null, { status: 500 })],
    ['the run cannot be read', new Response('', { status: 202 })],
  ])('should say that it has no contact when %s', async (_, response) => {
    answer(response)
    const error = await startDownload(LIST, ['trck_1']).catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(NO_CONTACT)
    expect((error as Error).cause).toBeUndefined()
  })
})
