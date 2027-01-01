import { describe, expect, it } from 'vitest'
import { isMp3 } from './mp3'

const textOf = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0))

describe('isMp3', () => {
  it.each([
    ['an ID3 tag', textOf('ID3\x04\0\0')],
    ['an MPEG 1 frame', Uint8Array.of(0xff, 0xfb, 0x90, 0x00)],
    ['an MPEG 2.5 frame', Uint8Array.of(0xff, 0xe3, 0x90, 0x00)],
  ])('should accept a body that starts with %s', (_, body) => {
    expect(isMp3(body)).toBe(true)
  })

  it.each([
    ['is empty', new Uint8Array()],
    ['has a single byte', Uint8Array.of(0xff)],
    ['has a cut tag', textOf('ID')],
    ['is M4A', textOf('\0\0\0\x20ftypM4A ')],
    ['is a page', textOf('<!doctype html>')],
    ['has an incomplete frame sync', Uint8Array.of(0xff, 0xdf, 0x90, 0x00)],
    ['is raw AAC of MPEG 4', Uint8Array.of(0xff, 0xf1, 0x50, 0x80)],
    ['is raw AAC of MPEG 2', Uint8Array.of(0xff, 0xf9, 0x50, 0x80)],
    ['has the tag later on', textOf('\0ID3')],
  ])('should refuse a body that %s', (_, body) => {
    expect(isMp3(body)).toBe(false)
  })
})
