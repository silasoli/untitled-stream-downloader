import { describe, expect, it } from 'vitest'
import { countLinks, readPastedList, type ProjectList } from './project-list'
import { SCRIPT_VERSION } from './script-version'

const NOT_A_LIST =
  'Isso não parece uma lista do projeto. Copie do console a linha inteira que começa com { e cole aqui.'
const NO_TRACKS = 'Este projeto não tem faixas para baixar.'
const NO_LINKS =
  'Nenhuma faixa desta lista tem link. Recarregue o projeto no site, rode o script de novo e cole a nova lista.'

const track = (position: number, overrides: object = {}) => ({
  position,
  id: `trck_${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: `link-${position}`,
  ...overrides,
})
const list = (overrides: object = {}) => ({
  project: 'Demo',
  id: 'abc123',
  tracks: [track(1), track(2, { url: null })],
  ...overrides,
})
const without = (value: object, field: string) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => key !== field))
const read = (value: unknown, previous: ProjectList | null = null) =>
  readPastedList(JSON.stringify(value), previous)
const listOf = (result: ReturnType<typeof readPastedList>): ProjectList => {
  if ('error' in result) throw new Error(result.error)
  return result.list
}
const urlsOf = (result: ReturnType<typeof readPastedList>) =>
  listOf(result).tracks.map(({ url }) => url)

describe('readPastedList', () => {
  it('should give the list, without the fields it does not know', () => {
    const extra = {
      collectedAt: '2026-12-29T15:00:00.000Z',
      scriptVersion: SCRIPT_VERSION,
      other: 1,
    }

    expect(read({ ...list({ tracks: [track(1, { extra: 1 })] }), ...extra })).toEqual({
      list: list({ tracks: [track(1)] }),
      isFromOldScript: false,
    })
  })

  it.each([
    ['the version before', SCRIPT_VERSION - 1, true],
    // The first version had no number.
    ['no version', undefined, true],
    ['a version that is not a number', String(SCRIPT_VERSION), true],
    // The local app may be older than the online page that gave the script.
    ['a version still unknown here', SCRIPT_VERSION + 1, false],
  ])('should accept a list of %s, and tell if its script is old', (_, scriptVersion, isOld) => {
    expect(read(list({ scriptVersion }))).toEqual({ list: list(), isFromOldScript: isOld })
  })

  it('should read an indented text with spaces around it', () => {
    const text = `\n  ${JSON.stringify(list(), null, 2)}\n\n`
    expect(listOf(readPastedList(text, null)).tracks).toHaveLength(2)
  })

  it.each(['file', 'url'] as const)('should take a missing %s as null', (field) => {
    const tracks = [without(track(1), field), track(2)]
    expect(listOf(read(list({ tracks }))).tracks[0][field]).toBeNull()
  })

  it.each([
    ['no name', { project: null }],
    ['an empty name', { project: '' }],
    ['a track with an empty title', { tracks: [track(1, { title: '' })] }],
    ['a file in upper case', { tracks: [track(1, { file: 'A1.MP3' })] }],
  ])('should accept %s', (_, overrides) => {
    expect(read(list(overrides))).toHaveProperty('list')
  })

  it.each([
    ['an empty text', ''],
    ['any other text', 'https://untitled.stream/library/project/abc123'],
    ['a cut list', JSON.stringify(list()).slice(0, -2)],
    ['a JSON text', '"list"'],
    ['null', 'null'],
    ['an array', '[]'],
  ])('should refuse %s', (_, text) => {
    expect(readPastedList(text, null)).toEqual({ error: NOT_A_LIST })
  })

  it.each(['project', 'id', 'tracks'])('should refuse a list without %s', (field) => {
    expect(read(without(list(), field))).toEqual({ error: NOT_A_LIST })
  })

  it.each([
    ['a name that is not text', { project: 1 }],
    ['an id with a slash', { id: '../abc' }],
    ['an empty id', { id: '' }],
    ['tracks that are not an array', { tracks: {} }],
    ['a track that is null', { tracks: [null] }],
    ['a track with no id', { tracks: [track(1, { id: '' })] }],
    ['a track with no title', { tracks: [track(1, { title: null })] }],
    ['a repeated track', { tracks: [track(1), track(2, { id: 'trck_1' })] }],
    ['a repeated position', { tracks: [track(1), track(1, { id: 'other' })] }],
    ['a position that skips one', { tracks: [track(1), track(3)] }],
    ['a file with a folder', { tracks: [track(1, { file: 'x/a1.mp3' })] }],
    ['a file that is not MP3', { tracks: [track(1, { file: 'a1.wav' })] }],
    ['a link that is not text', { tracks: [track(1, { url: 1 })] }],
  ])('should refuse %s', (_, overrides) => {
    expect(read(list(overrides))).toEqual({ error: NOT_A_LIST })
  })

  it('should tell a project with no tracks', () => {
    expect(read(list({ tracks: [] }))).toEqual({ error: NO_TRACKS })
  })

  it('should tell a list with no links', () => {
    const tracks = [track(1, { url: null }), track(2, { url: null })]
    expect(read(list({ tracks }))).toEqual({ error: NO_LINKS })
  })
})

describe('readPastedList, over a list pasted before', () => {
  const before = listOf(read(list()))

  it('should complete it with only the links that were missing', () => {
    const tracks = [track(1, { url: null }), track(2)]
    expect(urlsOf(read(list({ tracks }), before))).toEqual(['link-1', 'link-2'])
  })

  it('should complete it with a list that repeats every link', () => {
    const tracks = [track(1), track(2)]
    expect(urlsOf(read(list({ tracks }), before))).toEqual(['link-1', 'link-2'])
  })

  it('should prefer the new link of a track', () => {
    const tracks = [track(1, { url: 'newer' }), track(2)]
    expect(urlsOf(read(list({ tracks }), before))).toEqual(['newer', 'link-2'])
  })

  it('should take the tracks and the name from the new list', () => {
    const tracks = [
      track(1, { id: 'trck_3', title: 'New' }),
      track(2, { id: 'trck_1', title: 'Renamed', file: 'A1.mp3', url: null }),
    ]
    const joined = listOf(read(list({ project: 'New name', tracks }), before))

    expect(joined.project).toBe('New name')
    expect(joined.tracks).toEqual([tracks[0], { ...tracks[1], url: 'link-1' }])
  })

  it.each([
    ['changed', { file: 'other.mp3' }],
    ['is gone', { file: null }],
  ])('should not keep the link of a track whose file %s', (_, overrides) => {
    const tracks = [track(1, { ...overrides, url: null }), track(2)]
    expect(urlsOf(read(list({ tracks }), before))).toEqual([null, 'link-2'])
  })

  it('should replace the list of another project', () => {
    const tracks = [track(1, { url: null }), track(2)]
    expect(urlsOf(read(list({ id: 'other', tracks }), before))).toEqual([null, 'link-2'])
  })

  it('should not change the list before', () => {
    const copy = structuredClone(before)
    read(list({ tracks: [track(1, { url: 'newer' }), track(2)] }), before)
    expect(before).toEqual(copy)
  })
})

describe('countLinks', () => {
  it('should count the tracks that have a link', () => {
    expect(countLinks(listOf(read(list())))).toBe(1)
  })
})
