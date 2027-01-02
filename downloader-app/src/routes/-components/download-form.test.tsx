import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Run } from '@/lib/run'
import { SCRIPT_VERSION } from '@/lib/script-version'
import { useLocalDownloader } from '../useLocalDownloader'
import { DestinationFields } from './destination-fields'
import { DownloadForm } from './download-form'

const api = vi.hoisted(() => ({ run: null as Run | null, defaultPlace: '' }))
vi.mock('../useDownloadRun', () => ({ useDownloadRun: () => ({ run: api.run, isOffline: false }) }))
vi.mock('../useDefaultPlace', () => ({ useDefaultPlace: () => api.defaultPlace }))

const PLACEHOLDER = 'Cole aqui a lista do projeto'
const NOT_A_LIST =
  'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.'
const MISSING = 'Falta 1 faixa: Fim. Rode o script de novo.'
const OLD_SCRIPT =
  'Esta lista veio de uma versão antiga do script. Ela ainda serve, mas copie o script de novo na próxima vez.'
const SECRET = 'secret-token'

const textOf = (urls: (string | null)[], overrides: object = {}) =>
  JSON.stringify({
    project: 'TETO',
    id: 'abc123',
    tracks: urls.map((url, index) => ({
      position: index + 1,
      id: `trck_${index + 1}`,
      title: `Track ${index + 1}`,
      file: `a${index + 1}.mp3`,
      url,
    })),
    ...overrides,
  })
const LINK_1 = `one?${SECRET}`
const LINK_2 = `two?${SECRET}`

interface LocalFormProps {
  isRunning: boolean
  hasRun?: boolean
  defaultPlace?: string
}

/** The form with the local downloader, joined as the page does. */
function LocalForm({ isRunning, hasRun = isRunning, defaultPlace = '' }: LocalFormProps) {
  api.run = hasRun ? ({ state: isRunning ? 'downloading' : 'finished' } as Run) : null
  api.defaultPlace = defaultPlace
  const { start, clear, place } = useLocalDownloader()
  return (
    <DownloadForm
      isRunning={isRunning}
      hasRun={hasRun}
      start={start}
      clear={clear}
      describeTarget={place.folderOf}
      renderTarget={(name) => (
        <DestinationFields
          place={place.value}
          defaultPlace={place.defaultValue}
          onPlaceChange={place.change}
          {...name}
        />
      )}
    />
  )
}

describe('DownloadForm', () => {
  let request: ReturnType<typeof vi.fn>

  const field = () =>
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Cole aqui a lista do projeto ou JSON...',
    })
  const button = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Baix/ })
  const clearButton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Limpar' })
  const clear = () => act(async () => void fireEvent.click(clearButton()!))
  const alert = () => screen.queryByRole('alert')?.textContent ?? null
  const paste = (text: string) => {
    const event = createEvent.paste(field(), { clipboardData: { getData: () => text } })
    fireEvent(field(), event)
    return event
  }
  const submit = () => act(async () => void fireEvent.click(button()))
  const sentUrls = (call: number) =>
    JSON.parse(request.mock.calls[call][1].body).tracks.map((track: { url: string }) => track.url)

  const sentIds = (call: number) => JSON.parse(request.mock.calls[call][1].body).selected
  const picker = () => screen.queryByRole('group', { name: 'Escolha as faixas' })
  const toggle = (name: RegExp | string) =>
    fireEvent.click(within(picker()!).getByRole('checkbox', { name }))
  const chosen = () =>
    within(picker()!)
      .getAllByRole<HTMLInputElement>('checkbox')
      .slice(1)
      .map(({ checked }) => checked)

  beforeEach(() => {
    request = vi.fn(async () => Response.json({ state: 'downloading' }, { status: 202 }))
    vi.stubGlobal('fetch', request)
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('should start empty, with the button disabled', () => {
    render(<LocalForm isRunning={false} />)

    expect(field().value).toBe('')
    expect(field().placeholder).toBe(PLACEHOLDER)
    expect(button().textContent).toBe('Baixar projeto')
    expect(button().disabled).toBe(true)
    expect(alert()).toBeNull()
  })

  it('should show the count of a pasted list, and never its text', () => {
    const { container } = render(<LocalForm isRunning={false} />)
    const event = paste(textOf([LINK_1, null]))

    expect(event.defaultPrevented).toBe(true)
    expect(field().value).toBe('TETO: 1 de 2 faixas com link')
    expect(button().disabled).toBe(false)
    expect(container.innerHTML).not.toContain(SECRET)
  })

  it('should tell a single track in the singular, and a project with no name', () => {
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1], { project: null }))
    expect(field().value).toBe('Projeto sem nome: 1 de 1 faixa com link')
  })

  it('should read a dropped text like a pasted one', () => {
    render(<LocalForm isRunning={false} />)
    const event = createEvent.drop(field())
    Object.defineProperty(event, 'dataTransfer', { value: { getData: () => textOf([LINK_1]) } })
    fireEvent(field(), event)

    expect(event.defaultPrevented).toBe(true)
    expect(field().value).toBe('TETO: 1 de 1 faixa com link')
  })

  it('should not take what is typed', () => {
    render(<LocalForm isRunning={false} />)
    fireEvent.change(field(), { target: { value: 'typed' } })

    expect(field().value).toBe('')
    expect(button().disabled).toBe(true)
  })

  it('should refuse any other text below the field, and stay empty', () => {
    const { container } = render(<LocalForm isRunning={false} />)
    const event = paste(`${SECRET} {`)

    expect(event.defaultPrevented).toBe(true)
    expect(alert()).toBe(NOT_A_LIST)
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().value).toBe('')
    expect(button().disabled).toBe(true)
    expect(container.innerHTML).not.toContain(SECRET)
    expect(request).not.toHaveBeenCalled()
  })

  it('should bring an error into view, since the button may be far from it', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    render(<LocalForm isRunning={false} />)
    expect(scrollIntoView).not.toHaveBeenCalled()

    paste('anything')
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' })
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('should tell the missing tracks inside the box of the tracks', async () => {
    request.mockImplementation(async () =>
      Response.json({ id: 'DWN-005', message: MISSING }, { status: 422 }),
    )
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1, null]))
    await submit()
    expect(within(picker()!).getByRole('alert').textContent).toBe(MISSING)
    expect(field().getAttribute('aria-invalid')).toBe('false')

    request.mockImplementation(async () =>
      Response.json({ id: 'DWN-007', message: 'Outro.' }, { status: 422 }),
    )
    await submit()
    expect(alert()).toBe('Outro.')
    expect(within(picker()!).queryByRole('alert')).toBeNull()
  })

  it('should sum up what is ready and where it goes', () => {
    render(<LocalForm isRunning={false} defaultPlace={'C:\\Músicas\\'} />)
    paste(textOf([LINK_1, LINK_2, null]))
    const summary = () => within(picker()!).getByText(/para download/).textContent

    expect(summary()).toBe('2 faixas prontas para download')
    expect(within(picker()!).getByText('C:\\Músicas\\TETO')).toBeTruthy()

    toggle(/Track 1/)
    expect(summary()).toBe('1 faixa pronta para download')
  })

  it('should keep the list before when the next text is refused', async () => {
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1]))
    paste('other')

    expect(alert()).toBe(NOT_A_LIST)
    expect(field().value).toBe('TETO: 1 de 1 faixa com link')

    paste(textOf([LINK_1]))
    expect(alert()).toBeNull()
  })

  it('should tell that the script of the list is old, and download it all the same', async () => {
    const current = { scriptVersion: SCRIPT_VERSION }
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1]))
    expect(screen.getByRole('status').textContent).toBe(OLD_SCRIPT)
    paste(textOf([LINK_1], current))
    expect(screen.queryByRole('status')).toBeNull()

    paste(textOf([LINK_1]))
    await submit()
    expect(sentUrls(0)).toEqual([LINK_1])
    expect(request.mock.calls[0][1].body).not.toContain('Script')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('should send the list, then drop it', async () => {
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1, LINK_2]))
    await submit()

    expect(request).toHaveBeenCalledTimes(1)
    expect(sentUrls(0)).toEqual([LINK_1, LINK_2])
    expect(field().value).toBe('')
    expect(button().disabled).toBe(true)

    paste(textOf([LINK_1, null]))
    expect(field().value).toBe('TETO: 1 de 2 faixas com link')
  })

  it('should keep an incomplete list, and complete it with the next one', async () => {
    request.mockResolvedValueOnce(
      Response.json({ id: 'DWN-005', message: MISSING }, { status: 422 }),
    )
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1, null]))
    await submit()

    expect(alert()).toBe(MISSING)
    expect(field().value).toBe('TETO: 1 de 2 faixas com link')
    expect(button().disabled).toBe(false)

    paste(textOf([null, LINK_2]))
    expect(alert()).toBeNull()
    expect(field().value).toBe('TETO: 2 de 2 faixas com link')

    await submit()
    expect(sentUrls(1)).toEqual([LINK_1, LINK_2])
  })

  it('should replace the list with one of another project', async () => {
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1, null]))
    paste(textOf([null, LINK_2], { id: 'other', project: 'Outro' }))

    expect(field().value).toBe('Outro: 1 de 2 faixas com link')
    await submit()
    expect(sentUrls(0)).toEqual([null, LINK_2])
  })

  describe('choosing the tracks', () => {
    it('should list them only while there is a list, all chosen', async () => {
      render(<LocalForm isRunning={false} />)
      expect(picker()).toBeNull()

      paste(textOf([LINK_1, LINK_2]))
      expect(chosen()).toEqual([true, true])
      expect(button().textContent).toBe('Baixar projeto')
      expect(request).not.toHaveBeenCalled()

      await submit()
      expect(sentIds(0)).toEqual(['trck_1', 'trck_2'])
      expect(picker()).toBeNull()
    })

    it('should send the chosen ones with the whole list, in its order', async () => {
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, null, LINK_2]))
      toggle(/Track 1/)
      toggle(/Track 2/)
      expect(button().textContent).toBe('Baixar 1 faixa')

      toggle(/Track 1/)
      expect(button().textContent).toBe('Baixar 2 faixas')

      await submit()
      expect(sentIds(0)).toEqual(['trck_1', 'trck_3'])
      expect(sentUrls(0)).toEqual([LINK_1, null, LINK_2])
    })

    it('should not start with none chosen', async () => {
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, LINK_2]))
      toggle('Todas as faixas')

      expect(button().disabled).toBe(true)
      await act(async () => void fireEvent.submit(field().form!))
      expect(request).not.toHaveBeenCalled()
    })

    it('should keep the choice and the reason after a refusal', async () => {
      request.mockResolvedValueOnce(
        Response.json({ id: 'DWN-005', message: MISSING }, { status: 422 }),
      )
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, null, LINK_2]))
      toggle(/Track 1/)
      await submit()
      expect(chosen()).toEqual([false, true, true])

      // Still there while the user looks for the track it names.
      toggle(/Track 2/)
      expect(alert()).toBe(MISSING)

      await submit()
      expect(sentIds(1)).toEqual(['trck_3'])
    })

    it('should keep the choice in a new list of the project, with its new tracks chosen', () => {
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, null]))
      toggle(/Track 1/)
      paste(textOf([LINK_1, LINK_2, null]))

      expect(chosen()).toEqual([false, true, true])
    })

    it('should choose all the tracks of another project', () => {
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, LINK_2]))
      toggle(/Track 1/)
      paste(textOf([LINK_1, LINK_2], { id: 'other' }))

      expect(chosen()).toEqual([true, true])
    })
  })

  describe('where to save', () => {
    const DEFAULT = 'C:\\app\\downloads'
    const place = () => screen.queryByRole<HTMLInputElement>('textbox', { name: 'Salvar em' })
    const name = () => screen.queryByRole<HTMLInputElement>('textbox', { name: 'Nome da pasta' })
    const write = (input: HTMLInputElement | null, value: string) =>
      fireEvent.change(input!, { target: { value } })
    const sent = (call = 0) => JSON.parse(request.mock.calls[call][1].body)
    const show = () => render(<LocalForm isRunning={false} defaultPlace={DEFAULT} />)

    it('should be asked only while there is a list, already filled in', () => {
      show()
      expect(place()).toBeNull()
      expect(name()).toBeNull()

      paste(textOf([LINK_1]))
      expect(place()!.value).toBe(DEFAULT)
      expect(name()!.value).toBe('TETO')
    })

    it('should send what the user wrote', async () => {
      show()
      paste(textOf([LINK_1]))
      write(place(), 'D:\\Músicas')
      write(name(), 'Verão')
      await submit()

      expect(sent()).toMatchObject({ place: 'D:\\Músicas', folderName: 'Verão' })
    })

    it.each(['', '  '])('should leave the default to the API when they are %j', async (empty) => {
      show()
      paste(textOf([LINK_1]))
      write(place(), empty)
      write(name(), empty)
      expect(place()!.value).toBe(empty)
      await submit()

      expect(sent()).not.toHaveProperty('place')
      expect(sent()).not.toHaveProperty('folderName')
    })

    it('should remember the place of an accepted run, and not the name', async () => {
      const { unmount } = show()
      paste(textOf([LINK_1]))
      write(place(), 'D:\\Músicas')
      write(name(), 'Verão')
      await submit()
      paste(textOf([LINK_1], { id: 'other', project: 'Outro' }))
      expect(place()!.value).toBe('D:\\Músicas')
      expect(name()!.value).toBe('Outro')

      unmount()
      show()
      paste(textOf([LINK_1]))
      expect(place()!.value).toBe('D:\\Músicas')
    })

    it('should go back to the default once the field is emptied', async () => {
      localStorage.setItem('place', 'D:\\Músicas')
      show()
      paste(textOf([LINK_1]))
      write(place(), '')
      await submit()
      paste(textOf([LINK_1]))

      expect(place()!.value).toBe(DEFAULT)
    })

    it('should keep what was written, and not remember it, after a refusal', async () => {
      request.mockResolvedValueOnce(
        Response.json({ id: 'DWN-007', message: 'Escreva o caminho.' }, { status: 422 }),
      )
      show()
      paste(textOf([LINK_1]))
      write(place(), 'Músicas')
      write(name(), 'Verão')
      await submit()

      expect(alert()).toBe('Escreva o caminho.')
      expect(place()!.value).toBe('Músicas')
      expect(name()!.value).toBe('Verão')
      expect(localStorage.length).toBe(0)
    })

    it('should keep the name for a list of the same project, and not for another', () => {
      show()
      paste(textOf([LINK_1, null]))
      write(name(), 'Verão')
      paste(textOf([null, LINK_2]))
      expect(name()!.value).toBe('Verão')

      paste(textOf([LINK_1], { id: 'other', project: 'Outro' }))
      expect(name()!.value).toBe('Outro')
    })

    it('should forget what was written once cleared', async () => {
      show()
      paste(textOf([LINK_1]))
      write(place(), 'D:\\Músicas')
      write(name(), 'Verão')
      await clear()
      paste(textOf([LINK_1]))

      expect(place()!.value).toBe(DEFAULT)
      expect(name()!.value).toBe('TETO')
    })

    it('should still work when the browser stores nothing', async () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      show()
      paste(textOf([LINK_1]))
      write(place(), 'D:\\Músicas')
      await submit()
      vi.restoreAllMocks()

      expect(alert()).toBeNull()
      expect(field().value).toBe('')
    })
  })

  describe('cancelling', () => {
    const cancelButton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Cancelar' })
    const cancel = () => act(async () => void fireEvent.click(cancelButton()!))

    it('should be offered only during a run', () => {
      const { rerender } = render(<LocalForm isRunning={false} hasRun />)
      expect(cancelButton()).toBeNull()

      rerender(<LocalForm isRunning hasRun />)
      expect(cancelButton()!.disabled).toBe(false)
    })

    it('should ask the API once, and wait for the answer', async () => {
      let respond = (_: Response) => {}
      request.mockReturnValueOnce(new Promise<Response>((resolve) => (respond = resolve)))
      render(<LocalForm isRunning hasRun />)
      await cancel()

      expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads', { method: 'DELETE' })
      expect(cancelButton()!.disabled).toBe(true)
      await act(async () => respond(new Response(null, { status: 204 })))
      expect(alert()).toBeNull()
    })

    it('should leave the empty field ready for another list', async () => {
      request.mockResolvedValueOnce(new Response(null, { status: 204 }))
      const { rerender } = render(<LocalForm isRunning hasRun />)
      await cancel()
      rerender(<LocalForm isRunning={false} />)

      expect(field().value).toBe('')
      expect(field().disabled).toBe(false)
      paste(textOf([LINK_1]))
      expect(field().value).toBe('TETO: 1 de 1 faixa com link')
    })

    it('should say why it could not cancel', async () => {
      request.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      render(<LocalForm isRunning hasRun />)
      await cancel()
      expect(alert()).toMatch(/^Não foi possível falar com o aplicativo/)
    })
  })

  describe('clearing', () => {
    it('should be offered only when there is something to clear', () => {
      const { rerender } = render(<LocalForm isRunning={false} />)
      expect(clearButton()).toBeNull()

      rerender(<LocalForm isRunning={false} hasRun />)
      expect(clearButton()).not.toBeNull()

      rerender(<LocalForm isRunning hasRun />)
      expect(clearButton()).toBeNull()

      rerender(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1]))
      expect(clearButton()).not.toBeNull()
    })

    it('should drop the list, the choice and the error, without a request', async () => {
      render(<LocalForm isRunning={false} />)
      paste(textOf([LINK_1, LINK_2]))
      toggle(/Track 1/)
      paste('other')
      await clear()

      expect(field().value).toBe('')
      expect(picker()).toBeNull()
      expect(alert()).toBeNull()
      expect(clearButton()).toBeNull()
      expect(request).not.toHaveBeenCalled()

      // No link of the list before is left to join.
      paste(textOf([null, LINK_2]))
      expect(field().value).toBe('TETO: 1 de 2 faixas com link')
      expect(chosen()).toEqual([true, true])
    })

    it('should also forget the last run', async () => {
      request.mockResolvedValueOnce(new Response(null, { status: 204 }))
      render(<LocalForm isRunning={false} hasRun />)
      paste(textOf([LINK_1]))
      await clear()

      expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads', { method: 'DELETE' })
      expect(field().value).toBe('')
    })

    it('should say why the last run could not be forgotten, until it can', async () => {
      request.mockResolvedValueOnce(
        Response.json({ id: 'DWN-002', message: 'Espere ele terminar.' }, { status: 409 }),
      )
      render(<LocalForm isRunning={false} hasRun />)
      await clear()
      expect(alert()).toBe('Espere ele terminar.')

      request.mockResolvedValueOnce(new Response(null, { status: 204 }))
      await clear()
      expect(alert()).toBeNull()
    })
  })

  it('should be busy while the request is on its way, and send it once', async () => {
    let respond = (_: Response) => {}
    request.mockReturnValueOnce(new Promise<Response>((resolve) => (respond = resolve)))
    render(<LocalForm isRunning={false} />)
    paste(textOf([LINK_1]))
    await submit()

    expect(button().textContent).toBe('Baixando...')
    expect(button().disabled).toBe(true)
    expect(field().disabled).toBe(true)
    expect(picker()!.matches(':disabled')).toBe(true)
    await act(async () => void fireEvent.submit(field().form!))
    expect(request).toHaveBeenCalledTimes(1)

    await act(async () => respond(Response.json({}, { status: 202 })))
    expect(button().textContent).toBe('Baixar projeto')
  })

  it('should be disabled during a run', () => {
    render(<LocalForm isRunning />)

    expect(field().disabled).toBe(true)
    expect(button().disabled).toBe(true)
    expect(button().textContent).toBe('Baixando...')
  })
})
