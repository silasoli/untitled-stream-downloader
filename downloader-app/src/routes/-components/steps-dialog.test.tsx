import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ListSteps } from './list-steps'

const TITLES = [
  'Recarregue a página do projeto',
  'Clique na capa do projeto',
  'Cole o script no console',
  'Espere o script terminar',
  'Copie a lista do console',
  'Cole a lista aqui',
]

describe('the steps in a dialog', () => {
  const dialog = () => screen.queryByRole('dialog', { name: 'Como conseguir a lista do projeto' })
  const inside = () => within(dialog()!)
  const title = () => inside().getByRole('heading', { level: 3 }).textContent
  const click = (name: string | RegExp) => fireEvent.click(inside().getByRole('button', { name }))
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Saber mais' }))

  beforeEach(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      this.dispatchEvent(new Event('close'))
    }
  })
  afterEach(cleanup)

  it.each([true, false])('should open from the section (short: %s)', (isCompact) => {
    render(<ListSteps isOpen isCompact={isCompact} />)
    expect(dialog()).toBeNull()

    open()
    expect(title()).toBe(TITLES[0])
  })

  it('should go through every step, each with its picture, and close at the end', () => {
    render(<ListSteps isOpen />)
    open()

    TITLES.forEach((expected, index) => {
      expect(title()).toBe(expected)
      expect(dialog()!.querySelector('figure img, figure svg')).not.toBeNull()
      const current = dialog()!.querySelector('[aria-current="step"]')
      expect(current?.textContent).toContain(String(index + 1))
      if (index < 5) click(index % 2 ? 'Próximo passo' : `Avançar (${index + 1}/6)`)
    })
    click('Concluir')
    expect(dialog()).toBeNull()

    open()
    expect(title()).toBe(TITLES[0])
  })

  it('should stay out of the section, which hides what it holds when it collapses', () => {
    render(<ListSteps isOpen />)
    open()
    expect(dialog()!.closest('details')).toBeNull()
  })

  it('should go back, except from the first step', () => {
    render(<ListSteps isOpen />)
    open()
    expect(inside().getByRole<HTMLButtonElement>('button', { name: 'Voltar' }).disabled).toBe(true)

    click('Próximo passo')
    click('Voltar')
    expect(title()).toBe(TITLES[0])
  })

  it('should go straight to a step', () => {
    render(<ListSteps isOpen />)
    open()
    click(/Copiar JSON/)
    expect(title()).toBe(TITLES[4])
  })

  it.each(['Cancelar', 'Fechar'])('should close with "%s" and open again where it was', (name) => {
    render(<ListSteps isOpen />)
    open()
    click('Próximo passo')
    click(name)
    expect(dialog()).toBeNull()

    open()
    expect(title()).toBe(TITLES[1])
  })

  it('should offer the script until it is pasted, with the warning in that step', () => {
    render(<ListSteps isOpen />)
    open()
    expect(inside().getByRole('button', { name: 'Copiar script' })).toBeTruthy()

    click(/Colar script/)
    expect(inside().getByRole('button', { name: 'Copiar script' })).toBeTruthy()
    expect(inside().getByRole('note').textContent).toContain('o uso dele é responsabilidade sua')

    click(/Capturar/)
    expect(inside().queryByRole('button', { name: 'Copiar script' })).toBeNull()
    expect(inside().getByRole('note').textContent).toContain('__stopCollection()')
  })
})
