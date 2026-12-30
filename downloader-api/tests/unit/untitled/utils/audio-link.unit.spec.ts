import {
  isLinkExpired,
  isLinkTo,
} from '../../../../src/untitled/utils/audio-link';

const ORIGIN = 'https://sb.untitled.stream';
const FOLDER = '/storage/v1/object/sign/private-transcoded-audio';
const PATH = `${FOLDER}/owner/a1.mp3`;
const NOW = Date.parse('2026-12-29T15:00:00Z');
const NOW_IN_SECONDS = NOW / 1000;

const isOwnLink = (url: string, file = 'a1.mp3') => isLinkTo(url, file, ORIGIN);

describe('isLinkTo', () => {
  it.each([
    ['the signed address', `${ORIGIN}${PATH}?token=fake`, 'a1.mp3'],
    ['the default port', `${ORIGIN}:443${PATH}?token=fake`, 'a1.mp3'],
    ['a link in upper case', `${ORIGIN}${FOLDER}/owner/A1.MP3`, 'a1.mp3'],
    ['a list in upper case', `${ORIGIN}${PATH}`, 'A1.MP3'],
    ['an encoded name', `${ORIGIN}${FOLDER}/owner/a%201.mp3`, 'a 1.mp3'],
  ])('should accept %s', (_, url, file) => {
    expect(isOwnLink(url, file)).toBe(true);
  });

  it('should follow the origin it is given', () => {
    const local = 'http://127.0.0.1:4000';
    expect(isLinkTo(`${local}${PATH}`, 'a1.mp3', local)).toBe(true);
    expect(isLinkTo(`${ORIGIN}${PATH}`, 'a1.mp3', local)).toBe(false);
  });

  it.each([
    ['an empty text', ''],
    ['a text that is not an address', 'a1.mp3'],
    ['an address without the origin', PATH],
    ['HTTP', `http://sb.untitled.stream${PATH}`],
    ['another port', `${ORIGIN}:8443${PATH}`],
    ['credentials', `https://user:pass@sb.untitled.stream${PATH}`],
    ['a user name', `https://user@sb.untitled.stream${PATH}`],
    ['the host as credentials', `${ORIGIN}@evil.example${PATH}`],
    ['a host that starts like it', `${ORIGIN}.evil.example${PATH}`],
    ['a host that ends like it', `https://evil-sb.untitled.stream${PATH}`],
    ['the main site', `https://untitled.stream${PATH}`],
    ['the local network', `https://192.168.0.1${PATH}`],
    [
      'the right address in the query',
      `https://evil.example/?u=${ORIGIN}${PATH}`,
    ],
    ['a path that is not signed', `${ORIGIN}${PATH.replace('/sign/', '/')}`],
    ['another bucket', `${ORIGIN}${PATH.replace('transcoded', 'raw')}`],
    ['a prefix before the path', `${ORIGIN}/x${PATH}`],
    ['no owner', `${ORIGIN}${FOLDER}/a1.mp3`],
    ['a folder more', `${ORIGIN}${FOLDER}/owner/other/a1.mp3`],
    ['something after the file', `${ORIGIN}${PATH}/other`],
    ['a way out with ..', `${ORIGIN}${FOLDER}/../other/owner/a1.mp3`],
    ['a way out with encoded ..', `${ORIGIN}${FOLDER}/%2e%2e/owner/a1.mp3`],
    ['an encoded slash before the file', `${ORIGIN}${FOLDER}/owner%2Fa1.mp3`],
    ['an encoded slash in the owner', `${ORIGIN}${FOLDER}/a%2F..%2Fb/a1.mp3`],
    ['an encoded slash in the file', `${ORIGIN}${FOLDER}/owner/x%2Fa1.mp3`],
    ['a broken encoding', `${ORIGIN}${FOLDER}/owner/%zz.mp3`],
    ['the file only in the query', `${ORIGIN}${FOLDER}/owner/b2.mp3?f=a1.mp3`],
    ["another track's file", `${ORIGIN}${FOLDER}/owner/b2.mp3`],
    ['a file that ends like it', `${ORIGIN}${FOLDER}/owner/xa1.mp3`],
    ['a file that starts like it', `${ORIGIN}${FOLDER}/owner/a1.mp3.exe`],
  ])('should refuse %s', (_, url) => {
    expect(isOwnLink(url)).toBe(false);
  });
});

describe('isLinkExpired', () => {
  const linkWith = (token: string) =>
    `${ORIGIN}${PATH}?token=${encodeURIComponent(token)}`;
  const tokenWith = (payload: unknown) =>
    `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;
  const isExpired = (url: string) => isLinkExpired(url, NOW);

  it.each([
    ['one second ago', -1, true],
    ['right now', 0, true],
    ['in one second', 1, false],
    ['in 3 hours', 3 * 60 * 60, false],
  ])('should read a token that expires %s', (_, seconds, expected) => {
    const token = tokenWith({ exp: NOW_IN_SECONDS + seconds });
    expect(isExpired(linkWith(token))).toBe(expected);
  });

  it('should read a payload with characters that only base64url has', () => {
    const token = tokenWith({ url: '~~~???>>>ação', exp: NOW_IN_SECONDS - 1 });
    expect(token).toMatch(/[-_]/);
    expect(isExpired(linkWith(token))).toBe(true);
  });

  it.each([
    ['no token', `${ORIGIN}${PATH}`],
    ['an empty token', linkWith('')],
    ['a token with one part', linkWith('fake')],
    ['a payload that is not JSON', linkWith('h.!!!.s')],
    ['a payload that is null', linkWith(tokenWith(null))],
    ['no expiry', linkWith(tokenWith({}))],
    ['an expiry in text', linkWith(tokenWith({ exp: '1' }))],
  ])('should leave it to the request with %s', (_, url) => {
    expect(isExpired(url)).toBe(false);
  });
});
