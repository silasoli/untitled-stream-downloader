import { parseProjectUrl } from '../../../../src/untitled/utils/project-url';

const URL = 'https://untitled.stream/library/project/aB3_x-9';

describe('parseProjectUrl', () => {
  it.each([
    ['as is', URL],
    ['with spaces around it', `  \t${URL}\n`],
    ['with one trailing slash', `${URL}/`],
    ['with a query string', `${URL}?tab=tracks&next=/a/b`],
    ['with a fragment', `${URL}#track-1`],
    ['with all of them', ` ${URL}/?a=1#b `],
  ])('should accept and normalize a URL %s', (_, text) => {
    expect(parseProjectUrl(text)).toEqual({ id: 'aB3_x-9', url: URL });
  });

  it.each([
    ['an empty text', ''],
    ['only spaces', '   '],
    ['a text that is not a URL', 'my project'],
    ['a URL with no scheme', 'untitled.stream/library/project/abc'],
    ['http', 'http://untitled.stream/library/project/abc'],
    ['another site', 'https://example.com/library/project/abc'],
    ['a subdomain', 'https://www.untitled.stream/library/project/abc'],
    ['a look-alike', 'https://untitled.stream.evil.com/library/project/abc'],
    [
      'a host with any character as dot',
      'https://untitledxstream/library/project/abc',
    ],
    ['a port', 'https://untitled.stream:8443/library/project/abc'],
    ['credentials', 'https://untitled.stream@evil.com/library/project/abc'],
    ['another page', 'https://untitled.stream/library/track/abc'],
    ['no id', 'https://untitled.stream/library/project/'],
    [
      'a query in place of the id',
      'https://untitled.stream/library/project/?a=b',
    ],
    ['two trailing slashes', `${URL}//`],
    ['a segment after the id', `${URL}/edit`],
    ['a path that climbs', 'https://untitled.stream/library/project/../abc'],
    ['an encoded character in the id', `${URL}%2Fabc`],
    ['an accent in the id', `${URL}é`],
    ['a space in the id', `${URL} abc`],
    ['two URLs', `${URL}\n${URL}`],
  ])('should refuse %s', (_, text) => {
    expect(parseProjectUrl(text)).toBeNull();
  });
});
