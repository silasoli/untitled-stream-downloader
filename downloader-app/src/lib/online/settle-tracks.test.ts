import { describe, expect, it } from 'vitest'
import type { ListedTrack } from '@/lib/project-list'
import { settleTracks } from './settle-tracks'

const ORIGIN = 'https://sb.untitled.stream'
const FOLDER = `${ORIGIN}/storage/v1/object/sign/private-transcoded-audio/owner`
const SECRET = 'fake-secret'
const NOW = Date.parse('2026-12-29T15:00:00Z')
const NOT_IDENTIFIED = 'Não foi possível identificar o áudio desta faixa.'
const ADVICE =
  'Rode o script de novo na página do projeto e cole a nova lista. Se os links venceram, recarregue a página antes.'

const linkTo = (file: string, expiresInSeconds = 60) => {
  const payload = JSON.stringify({ exp: NOW / 1000 + expiresInSeconds })
  return `${FOLDER}/${file}?token=${SECRET}.${Buffer.from(payload).toString('base64url')}.s`
}
const track = (position: number, overrides: Partial<ListedTrack> = {}): ListedTrack => ({
  position,
  id: `t${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: linkTo(`a${position}.mp3`),
  ...overrides,
})
const settle = (tracks: ListedTrack[], selected = tracks.map(({ id }) => id)) =>
  settleTracks({ project: 'TETO', id: 'abc123', tracks }, selected, ORIGIN, NOW)
const statesOf = (result: ReturnType<typeof settle>) =>
  'tracks' in result ? result.tracks.map(({ source, state }) => [source.id, state]) : result
const refusalOf = (result: ReturnType<typeof settle>) =>
  'refusal' in result ? result.refusal : null

describe('settleTracks', () => {
  it('should queue the chosen tracks, in the order of the project', () => {
    const tracks = [track(1), track(2), track(3)]
    const result = settle(tracks, ['t3', 't1'])

    expect(result).toEqual({
      tracks: [
        { source: tracks[0], state: 'queued', reason: null },
        { source: tracks[2], state: 'queued', reason: null },
      ],
    })
  })

  describe('a track whose audio is not identified', () => {
    it.each([
      ['no file', { file: null }],
      ['no file and no link', { file: null, url: null }],
      ["another track's link", { url: linkTo('b9.mp3') }],
      ['a link to another address', { url: 'https://evil.example/a2.mp3?token=x' }],
      ['an expired link to another file', { url: linkTo('b9.mp3', -1) }],
      ['a link that is not one', { url: 'x' }],
    ])('should fail with %s, and let the others go', (_, overrides) => {
      const result = settle([track(1), track(2, overrides)])

      expect(statesOf(result)).toEqual([
        ['t1', 'queued'],
        ['t2', 'failed'],
      ])
      expect('tracks' in result && result.tracks[1].reason).toBe(NOT_IDENTIFIED)
    })

    it('should fail the second one with the same file, whatever the case', () => {
      const result = settle([track(1), track(2, { file: 'A1.MP3', url: linkTo('a1.mp3') })])
      expect(statesOf(result)).toEqual([
        ['t1', 'queued'],
        ['t2', 'failed'],
      ])
    })

    it('should count the file of a track that was not chosen', () => {
      const same = { file: 'a1.mp3', url: linkTo('a1.mp3') }
      expect(statesOf(settle([track(1), track(2, same)], ['t2']))).toEqual([['t2', 'failed']])
    })
  })

  describe('refusals', () => {
    it('should refuse a project with no tracks', () => {
      expect(refusalOf(settle([]))).toEqual({
        id: 'UNT-002',
        message: 'Este projeto não tem faixas para baixar.',
      })
    })

    it('should refuse a list with no link', () => {
      expect(refusalOf(settle([track(1, { url: null }), track(2, { url: null })]))).toEqual({
        id: 'DWN-004',
        message:
          'Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista.',
      })
    })

    it('should name every chosen track with no link or an expired one, in order', () => {
      const result = settle([
        track(1, { title: 'Auge', url: linkTo('a1.mp3', 0) }),
        track(2),
        track(3, { title: 'Fim', url: null }),
      ])

      expect(refusalOf(result)).toEqual({
        id: 'DWN-005',
        message: `Faltam 2 faixas: Auge, Fim. ${ADVICE} Se preferir, desmarque essas faixas e baixe as outras.`,
      })
      expect(JSON.stringify(result)).not.toContain(SECRET)
    })

    it('should tell a single track in the singular, by its position without a title', () => {
      expect(refusalOf(settle([track(1), track(2, { title: ' ', url: null })]))?.message).toBe(
        `Falta 1 faixa: Faixa 2. ${ADVICE} Se preferir, desmarque essa faixa e baixe as outras.`,
      )
    })

    it('should not ask for a track that was not chosen, nor for one not identified', () => {
      const tracks = [track(1), track(2, { url: null }), track(3, { file: null, url: null })]
      expect(statesOf(settle(tracks, ['t1', 't3']))).toEqual([
        ['t1', 'queued'],
        ['t3', 'failed'],
      ])
    })
  })
})
