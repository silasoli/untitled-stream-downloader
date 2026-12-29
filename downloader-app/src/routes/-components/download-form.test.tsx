import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DownloadForm } from './download-form'

const PLACEHOLDER = 'Cole aqui a lista do projeto'
const NOT_A_LIST =
  'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.'
const MISSING = 'Falta 1 faixa: Fim. Rode o script de novo.'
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

describe('DownloadForm', () => {
  let request: ReturnType<typeof vi.fn>

  const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Lista do projeto' })
  const button = () => screen.getByRole<HTMLButtonElement>('button')
  const alert = () => screen.queryByRole('alert')?.textContent ?? null
  const paste = (text: string) => {
    const event = createEvent.paste(field(), { clipboardData: { getData: () => text } })
    fireEvent(field(), event)
    return event
  }
  const submit = () => act(async () => void fireEvent.click(button()))
  const sentUrls = (call: number) =>
    JSON.parse(request.mock.calls[call][1].body).tracks.map((track: { url: string }) => track.url)

  beforeEach(() => {
    request = vi.fn(async () => Response.json({ state: 'downloading' }, { status: 202 }))
    vi.stubGlobal('fetch', request)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('should start empty, with the button disabled', () => {
    render(<DownloadForm isRunning={false} />)

    expect(field().value).toBe('')
    expect(field().placeholder).toBe(PLACEHOLDER)
    expect(button().textContent).toBe('Baixar projeto')
    expect(button().disabled).toBe(true)
    expect(alert()).toBeNull()
  })

  it('should show the count of a pasted list, and never its text', () => {
    const { container } = render(<DownloadForm isRunning={false} />)
    const event = paste(textOf([LINK_1, null]))

    expect(event.defaultPrevented).toBe(true)
    expect(field().value).toBe('TETO: 1 de 2 faixas com link')
    expect(button().disabled).toBe(false)
    expect(container.innerHTML).not.toContain(SECRET)
  })

  it('should tell a single track in the singular, and a project with no name', () => {
    render(<DownloadForm isRunning={false} />)
    paste(textOf([LINK_1], { project: null }))
    expect(field().value).toBe('Projeto sem nome: 1 de 1 faixa com link')
  })

  it('should read a dropped text like a pasted one', () => {
    render(<DownloadForm isRunning={false} />)
    const event = createEvent.drop(field())
    Object.defineProperty(event, 'dataTransfer', { value: { getData: () => textOf([LINK_1]) } })
    fireEvent(field(), event)

    expect(event.defaultPrevented).toBe(true)
    expect(field().value).toBe('TETO: 1 de 1 faixa com link')
  })

  it('should not take what is typed', () => {
    render(<DownloadForm isRunning={false} />)
    fireEvent.change(field(), { target: { value: 'typed' } })

    expect(field().value).toBe('')
    expect(button().disabled).toBe(true)
  })

  it('should refuse any other text below the field, and stay empty', () => {
    const { container } = render(<DownloadForm isRunning={false} />)
    const event = paste(`${SECRET} {`)

    expect(event.defaultPrevented).toBe(true)
    expect(alert()).toBe(NOT_A_LIST)
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().value).toBe('')
    expect(button().disabled).toBe(true)
    expect(container.innerHTML).not.toContain(SECRET)
    expect(request).not.toHaveBeenCalled()
  })

  it('should keep the list before when the next text is refused', async () => {
    render(<DownloadForm isRunning={false} />)
    paste(textOf([LINK_1]))
    paste('other')

    expect(alert()).toBe(NOT_A_LIST)
    expect(field().value).toBe('TETO: 1 de 1 faixa com link')

    paste(textOf([LINK_1]))
    expect(alert()).toBeNull()
  })

  it('should send the list, then drop it', async () => {
    render(<DownloadForm isRunning={false} />)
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
    render(<DownloadForm isRunning={false} />)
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
    render(<DownloadForm isRunning={false} />)
    paste(textOf([LINK_1, null]))
    paste(textOf([null, LINK_2], { id: 'other', project: 'Outro' }))

    expect(field().value).toBe('Outro: 1 de 2 faixas com link')
    await submit()
    expect(sentUrls(0)).toEqual([null, LINK_2])
  })

  it('should be busy while the request is on its way, and send it once', async () => {
    let respond = (_: Response) => {}
    request.mockReturnValueOnce(new Promise<Response>((resolve) => (respond = resolve)))
    render(<DownloadForm isRunning={false} />)
    paste(textOf([LINK_1]))
    await submit()

    expect(button().textContent).toBe('Baixando...')
    expect(button().disabled).toBe(true)
    expect(field().disabled).toBe(true)
    await act(async () => void fireEvent.submit(field().form!))
    expect(request).toHaveBeenCalledTimes(1)

    await act(async () => respond(Response.json({}, { status: 202 })))
    expect(button().textContent).toBe('Baixar projeto')
  })

  it('should be disabled during a run', () => {
    render(<DownloadForm isRunning />)

    expect(field().disabled).toBe(true)
    expect(button().disabled).toBe(true)
    expect(button().textContent).toBe('Baixando...')
  })
})
