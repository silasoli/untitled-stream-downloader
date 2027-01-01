import { describe, expect, it } from 'vitest'
import { isAudioLink } from './audio-link'

const ORIGIN = 'https://sb.untitled.stream'
const FOLDER = '/storage/v1/object/sign/private-transcoded-audio'
const PATH = `${FOLDER}/owner/a1.mp3`
const TOKEN = '?token=fake'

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
