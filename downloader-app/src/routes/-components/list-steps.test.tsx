import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import script from '@/lib/list-script.js?raw'
import { ListSteps } from './list-steps'

const NOT_COPIED = 'Não foi possível copiar o script. Tente de novo.'

describe('ListSteps', () => {
  let writeText: ReturnType<typeof vi.fn>

  const details = () => screen.getByText('Como conseguir a lista').closest('details')!
  const button = () => screen.getByRole('button', { name: /^Copia/, hidden: true })
  const steps = () => screen.getAllByRole('listitem')
  const click = () => act(async () => void fireEvent.click(button()))

  beforeEach(() => {
    vi.useFakeTimers()
    writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('should show the steps in order, and the warning', () => {
    render(<ListSteps isOpen />)

    expect(steps().map((step) => step.querySelector('p')!.textContent)).toEqual([
      'Abra o projeto no seu navegador e recarregue a página.',
      'Clique na capa do projeto, onde diz “click anywhere to open”, e espere a lista de faixas aparecer.',
      'Abra o console (F12), cole o script e aperte Enter. Se o navegador bloquear a colagem, siga o aviso que ele mostrar no console.',
      'Espere o script clicar em todas as faixas, sem recarregar nem sair da página. Para parar antes, digite __stopCollection() no console e aperte Enter.',
      'No fim, o console mostra a lista: uma linha que começa com {. Copie essa linha inteira. Se ela aparecer cortada, use o botão de copiar no fim dela.',
      'Cole a lista no campo acima. Os links valem por cerca de 3 horas.',
    ])
    expect(
      screen.getByText(
        'Use só listas que você mesmo copiou. A lista dá acesso às faixas até os links vencerem: não a envie para ninguém.',
      ),
    ).toBeTruthy()
  })

  it('should have a picture in every step, left out for who hears the page', () => {
    render(<ListSteps isOpen />)

    for (const step of steps()) {
      expect(step.querySelectorAll('svg[aria-hidden="true"], img[alt=""]')).toHaveLength(1)
    }
    const names = steps().map((step) => step.querySelector('img')?.src.match(/\w+(?=\.webp)/)?.[0])
    expect(names).toEqual([undefined, 'cover', 'console', undefined, undefined, 'paste'])
  })

  it('should warn that the script clicks for the user, before the button', () => {
    render(<ListSteps isOpen />)

    const warning = screen.getByRole('note')
    expect(warning.textContent).toBe(
      'O script clica nas faixas do site por você, e o uso dele é responsabilidade sua. Se o site pedir uma verificação, pare o script.',
    )
    expect(
      warning.compareDocumentPosition(button()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('should be shorter beside the tracks, with the warning still before the button', () => {
    render(<ListSteps isOpen isCompact />)

    expect(steps().map(({ textContent }) => textContent)).toEqual([
      'Abra o projeto no navegador e recarregue a página.',
      'Clique na capa do projeto ("click anywhere to open").',
      'Abra o console (F12), cole o script e aperte Enter.',
      'Espere o script clicar em todas as faixas.',
      'Copie a linha final gerada no console (JSON).',
      'Cole no campo acima.',
    ])
    expect(details().querySelector('img')).toBeNull()
    const warning = screen.getByRole('note')
    expect(warning.textContent).toBe(
      'O script clica nas faixas por você. O uso é de sua responsabilidade.',
    )
    expect(
      warning.compareDocumentPosition(button()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      screen.getByText('Use apenas listas que você copiou. Os links expiram em ~3 horas.'),
    ).toBeTruthy()
  })

  it('should ask to open or close when its title is clicked', () => {
    const onToggle = vi.fn()
    render(<ListSteps isOpen onToggle={onToggle} />)
    fireEvent.click(screen.getByText('Como conseguir a lista'))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('should be open until something runs, and collapsed after', () => {
    const { rerender } = render(<ListSteps isOpen />)
    expect(details().open).toBe(true)

    rerender(<ListSteps isOpen={false} />)
    expect(details().open).toBe(false)
  })

  it('should stay as the user left it while the run changes', () => {
    const { rerender } = render(<ListSteps isOpen={false} />)
    details().open = true
    rerender(<ListSteps isOpen={false} />)
    expect(details().open).toBe(true)
  })

  it('should copy the script, and say so for a moment', async () => {
    render(<ListSteps isOpen />)
    expect(button().textContent).toBe('Copiar script')

    await click()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(script)
    expect(button().textContent).toBe('Copiado')

    act(() => void vi.advanceTimersByTime(2_000))
    expect(button().textContent).toBe('Copiar script')
  })

  it('should count the moment again after another click', async () => {
    render(<ListSteps isOpen />)
    await click()
    act(() => void vi.advanceTimersByTime(1_500))
    await click()
    act(() => void vi.advanceTimersByTime(1_500))
    expect(button().textContent).toBe('Copiado')
  })

  it('should say that it could not copy, until it can', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'))
    render(<ListSteps isOpen />)
    await click()
    expect(screen.getByRole('alert').textContent).toBe(NOT_COPIED)
    expect(button().textContent).toBe('Copiar script')

    await click()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(button().textContent).toBe('Copiado')
  })
})
