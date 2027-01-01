import { describe, expect, it } from 'vitest'
import { isAudioLink, isLinkExpired, isLinkTo } from './audio-link'

const ORIGIN = 'https://sb.untitled.stream'
const FOLDER = '/storage/v1/object/sign/private-transcoded-audio'
const PATH = `${FOLDER}/owner/a1.mp3`
const TOKEN = '?token=fake'
const NOW = Date.parse('2026-12-29T15:00:00Z')

describe('isAudioLink', () => {
  it.each([
    ['the signed address', `${ORIGIN}${PATH}${TOKEN}`],
    ['the default port', `${ORIGIN}:443${PATH}${TOKEN}`],
    ['a file in upper case', `${ORIGIN}${FOLDER}/owner/A1.MP3${TOKEN}`],
    ['an encoded file name', `${ORIGIN}${FOLDER}/owner/a%201.mp3${TOKEN}`],
  ])('should accept %s', (_, link) => {
    expect(isAudioLink(link, ORIGIN)).toBe(true)
  })

  it('should follow the origin it is given', () => {
    const local = 'http://127.0.0.1:4000'
    expect(isAudioLink(`${local}${PATH}${TOKEN}`, local)).toBe(true)
    expect(isAudioLink(`${ORIGIN}${PATH}${TOKEN}`, local)).toBe(false)
  })

  it.each([
    ['an empty text', ''],
    ['a text that is not an address', 'a1.mp3'],
    ['an address without the origin', `${PATH}${TOKEN}`],
    ['HTTP', `http://sb.untitled.stream${PATH}${TOKEN}`],
    ['another port', `${ORIGIN}:8443${PATH}${TOKEN}`],
    ['credentials', `https://user:pass@sb.untitled.stream${PATH}${TOKEN}`],
    ['a user name', `https://user@sb.untitled.stream${PATH}${TOKEN}`],
    ['the host as credentials', `${ORIGIN}@evil.example${PATH}${TOKEN}`],
    ['a host that starts like it', `${ORIGIN}.evil.example${PATH}${TOKEN}`],
    ['a host that ends like it', `https://evil-sb.untitled.stream${PATH}${TOKEN}`],
    ['the main site', `https://untitled.stream${PATH}${TOKEN}`],
    ['the local network', `https://192.168.0.1${PATH}${TOKEN}`],
    ['the right address in the query', `https://evil.example/?u=${ORIGIN}${PATH}${TOKEN}`],
    ['a path that is not signed', `${ORIGIN}${PATH.replace('/sign/', '/')}${TOKEN}`],
    ['another bucket', `${ORIGIN}${PATH.replace('transcoded', 'raw')}${TOKEN}`],
    ['a prefix before the path', `${ORIGIN}/x${PATH}${TOKEN}`],
    ['no owner', `${ORIGIN}${FOLDER}/a1.mp3${TOKEN}`],
    ['no file', `${ORIGIN}${FOLDER}/owner/${TOKEN}`],
    ['a folder more', `${ORIGIN}${FOLDER}/owner/other/a1.mp3${TOKEN}`],
    ['a way out with ..', `${ORIGIN}${FOLDER}/../other/owner/a1.mp3${TOKEN}`],
    ['a way out with encoded ..', `${ORIGIN}${FOLDER}/%2e%2e/owner/a1.mp3${TOKEN}`],
    ['an encoded slash before the file', `${ORIGIN}${FOLDER}/owner%2Fa1.mp3${TOKEN}`],
    ['an encoded slash in the owner', `${ORIGIN}${FOLDER}/a%2F..%2Fb/a1.mp3${TOKEN}`],
    ['an encoded character in the owner', `${ORIGIN}${FOLDER}/own%65r/a1.mp3${TOKEN}`],
    ['an encoded slash in the file', `${ORIGIN}${FOLDER}/owner/x%2Fa1.mp3${TOKEN}`],
    ['an encoded backslash in the file', `${ORIGIN}${FOLDER}/owner/x%5Ca1.mp3${TOKEN}`],
    ['a broken encoding', `${ORIGIN}${FOLDER}/owner/%zz.mp3${TOKEN}`],
    ['no token', `${ORIGIN}${PATH}`],
    ['an empty token', `${ORIGIN}${PATH}?token=`],
  ])('should refuse %s', (_, link) => {
    expect(isAudioLink(link, ORIGIN)).toBe(false)
  })
})

describe('isLinkTo', () => {
  const isOwnLink = (link: string, file = 'a1.mp3') => isLinkTo(link, file, ORIGIN)

  it.each([
    ['the signed address', `${ORIGIN}${PATH}${TOKEN}`, 'a1.mp3'],
    ['a link in upper case', `${ORIGIN}${FOLDER}/owner/A1.MP3${TOKEN}`, 'a1.mp3'],
    ['a list in upper case', `${ORIGIN}${PATH}${TOKEN}`, 'A1.MP3'],
    ['an encoded name', `${ORIGIN}${FOLDER}/owner/a%201.mp3${TOKEN}`, 'a 1.mp3'],
  ])('should accept %s', (_, link, file) => {
    expect(isOwnLink(link, file)).toBe(true)
  })

  it.each([
    ['an address that is not an audio link', `https://evil.example${PATH}${TOKEN}`],
    ['a link without a token', `${ORIGIN}${PATH}`],
    ['something after the file', `${ORIGIN}${PATH}/other${TOKEN}`],
    ['the file only in the query', `${ORIGIN}${FOLDER}/owner/b2.mp3${TOKEN}&f=a1.mp3`],
    ["another track's file", `${ORIGIN}${FOLDER}/owner/b2.mp3${TOKEN}`],
    ['a file that ends like it', `${ORIGIN}${FOLDER}/owner/xa1.mp3${TOKEN}`],
    ['a file that starts like it', `${ORIGIN}${FOLDER}/owner/a1.mp3.exe${TOKEN}`],
  ])('should refuse %s', (_, link) => {
    expect(isOwnLink(link)).toBe(false)
  })

  it('should refuse an encoded slash, even when the list has the same name', () => {
    expect(isOwnLink(`${ORIGIN}${FOLDER}/owner/x%2Fa1.mp3${TOKEN}`, 'x/a1.mp3')).toBe(false)
  })
})

describe('isLinkExpired', () => {
  const linkWith = (token: string) => `${ORIGIN}${PATH}?token=${encodeURIComponent(token)}`
  const tokenWith = (payload: unknown) =>
    `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`
  const isExpired = (link: string) => isLinkExpired(link, NOW)

  it.each([
    ['one second ago', -1, true],
    ['right now', 0, true],
    ['in one second', 1, false],
    ['in 3 hours', 3 * 60 * 60, false],
  ])('should read a token that expires %s', (_, seconds, expected) => {
    const token = tokenWith({ exp: NOW / 1000 + seconds })
    expect(isExpired(linkWith(token))).toBe(expected)
  })

  it('should read a payload with characters that only base64url has', () => {
    const token = tokenWith({ url: '~~~???>>>ação', exp: NOW / 1000 - 1 })
    expect(token).toMatch(/[-_]/)
    expect(isExpired(linkWith(token))).toBe(true)
  })

  it.each([
    ['a text that is not an address', 'a1.mp3'],
    ['no token', `${ORIGIN}${PATH}`],
    ['an empty token', linkWith('')],
    ['a token with one part', linkWith('fake')],
    ['a payload that is not JSON', linkWith('h.!!!.s')],
    ['a payload that is null', linkWith(tokenWith(null))],
    ['no expiry', linkWith(tokenWith({}))],
    ['an expiry in text', linkWith(tokenWith({ exp: '1' }))],
  ])('should leave it to the request with %s', (_, link) => {
    expect(isExpired(link)).toBe(false)
  })
})
