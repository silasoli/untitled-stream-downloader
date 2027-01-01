import { describe, expect, it } from 'vitest'
import { nameTracks, nameZip } from './file-names'

const tracksOf = (...titles: string[]) =>
  titles.map((title, index) => ({ id: `t${index + 1}`, title, position: index + 1 }))

const namesOf = (...titles: string[]) => [...nameTracks(tracksOf(...titles)).values()]

describe('nameZip', () => {
  it('should take what the visitor wrote, without the extension', () => {
    expect(nameZip('Verão', 'TETO')).toBe('Verão')
  })

  it.each([undefined, '', '   ', '???', '.zip'])(
    'should take the name of the project when %j leaves nothing',
    (written) => {
      expect(nameZip(written, 'TETO')).toBe('TETO')
    },
  )

  it.each([null, '', '   ', '.', '..', '???', '\u0000', '.zip'])(
    'should fall back when nothing is left of the project %j either',
    (project) => {
      expect(nameZip('', project)).toBe('Projeto sem nome')
    },
  )

  it.each([
    ['Verão.zip', 'Verão'],
    ['Verão.ZIP', 'Verão'],
    ['Verão.zip.zip', 'Verão'],
    ['Verão.zip ?', 'Verão'],
    ['Verão .zip', 'Verão'],
    ['CON.zip', 'CON_'],
    ['zip', 'zip'],
    ['Verão.mp3', 'Verão.mp3'],
  ])('should not repeat the extension of %j', (name, expected) => {
    expect(nameZip(name, 'TETO')).toBe(expected)
    expect(nameZip('', name)).toBe(expected)
  })

  it('should keep a name that is already valid', () => {
    expect(nameZip('', 'Meu Álbum (demo) #1')).toBe('Meu Álbum (demo) #1')
  })

  it.each([
    ['a<b>c:d"e/f\\g|h?i*j', 'a b c d e f g h i j'],
    ['a\u0000b\nc\td\u007fe', 'a b c d e'],
    ['a \u00a0  b', 'a b'],
    ['  ?name', 'name'],
    ['name. . .', 'name'],
    ['../../etc', '.. .. etc'],
    ['a\ud800b', 'a b'],
  ])('should make %j valid on Windows', (name, expected) => {
    expect(nameZip(name, null)).toBe(expected)
  })

  it('should compose accents, so equal names are equal on disk', () => {
    expect(nameZip('Cafe\u0301', null)).toBe('Caf\u00e9')
  })

  it.each([
    ['CON', 'CON_'],
    ['nul', 'nul_'],
    ['Com1', 'Com1_'],
    ['LPT\u00b9', 'LPT\u00b9_'],
    ['CON.demo', 'CON_.demo'],
    ['AUX .demo', 'AUX_ .demo'],
  ])('should escape the reserved name %j', (name, expected) => {
    expect(nameZip(name, null)).toBe(expected)
  })

  it.each(['Console', 'COM10', 'My CON'])(
    'should not touch %j, which only looks reserved',
    (name) => {
      expect(nameZip(name, null)).toBe(name)
    },
  )

  it('should cut at 120 characters', () => {
    expect(nameZip('a'.repeat(121), null)).toBe('a'.repeat(120))
  })

  it('should not split a character when cutting', () => {
    expect(nameZip('a'.repeat(119) + '🎵🎵', null)).toBe('a'.repeat(119) + '🎵')
  })

  it('should not end in a dot or a space after cutting', () => {
    expect(nameZip('a'.repeat(118) + '. b', null)).toBe('a'.repeat(118))
  })
})

describe('nameTracks', () => {
  it('should name each file after its track, by track id', () => {
    expect(nameTracks(tracksOf('Intro', 'Outro'))).toEqual(
      new Map([
        ['t1', 'Intro.mp3'],
        ['t2', 'Outro.mp3'],
      ]),
    )
  })

  it.each([
    ['Intro.mp3', 'Intro.mp3'],
    ['Intro.MP3', 'Intro.mp3'],
    ['Intro.mp3.mp3', 'Intro.mp3'],
    ['Intro.mp3 ?', 'Intro.mp3'],
    ['Intro .mp3', 'Intro.mp3'],
    ['CON.mp3', 'CON_.mp3'],
    ['mp3', 'mp3.mp3'],
    ['a'.repeat(118) + '.mp3', 'a'.repeat(118) + '.mp3'],
  ])('should not repeat the extension of %j', (title, expected) => {
    expect(namesOf(title)).toEqual([expected])
  })

  it('should make a title valid on Windows', () => {
    expect(namesOf('../a:b?', 'nul.demo')).toEqual(['.. a b.mp3', 'nul_.demo.mp3'])
  })

  it('should use the position when nothing is left of the title', () => {
    expect(namesOf('Intro', '???', '.mp3')).toEqual(['Intro.mp3', 'Faixa 2.mp3', 'Faixa 3.mp3'])
  })

  it('should number equal titles in the order of the project', () => {
    expect(namesOf('Intro', 'Intro', 'Intro')).toEqual([
      'Intro.mp3',
      'Intro (2).mp3',
      'Intro (3).mp3',
    ])
  })

  it('should number again a title that looks like a taken copy', () => {
    expect(namesOf('Intro', 'Intro', 'Intro (2)')).toEqual([
      'Intro.mp3',
      'Intro (2).mp3',
      'Intro (2) (2).mp3',
    ])
  })

  it('should skip a number that another title already took', () => {
    expect(namesOf('Intro (2)', 'Intro', 'Intro')).toEqual([
      'Intro (2).mp3',
      'Intro.mp3',
      'Intro (3).mp3',
    ])
  })

  it('should treat titles as equal by case and once made valid', () => {
    expect(namesOf('Intro', 'INTRO', 'Intro?')).toEqual([
      'Intro.mp3',
      'INTRO (2).mp3',
      'Intro (3).mp3',
    ])
  })

  it('should keep long equal titles unique within 120 characters', () => {
    expect(namesOf('a'.repeat(130), 'a'.repeat(140))).toEqual([
      'a'.repeat(120) + '.mp3',
      'a'.repeat(116) + ' (2).mp3',
    ])
  })
})
