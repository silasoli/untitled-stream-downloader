import { isMp3 } from '../../../../src/untitled/utils/mp3';

describe('isMp3', () => {
  it.each([
    ['an ID3 tag', Buffer.from('ID3\x04\0\0', 'latin1')],
    ['an MPEG 1 frame', Buffer.from([0xff, 0xfb, 0x90, 0x00])],
    ['an MPEG 2.5 frame', Buffer.from([0xff, 0xe3, 0x90, 0x00])],
  ])('should accept a body that starts with %s', (_, body) => {
    expect(isMp3(body)).toBe(true);
  });

  it.each([
    ['is empty', Buffer.alloc(0)],
    ['has a single byte', Buffer.from([0xff])],
    ['has a cut tag', Buffer.from('ID')],
    ['is M4A', Buffer.from('\0\0\0\x20ftypM4A ', 'latin1')],
    ['is a page', Buffer.from('<!doctype html>')],
    ['has an incomplete frame sync', Buffer.from([0xff, 0xdf, 0x90, 0x00])],
    ['has the tag later on', Buffer.from('\0ID3', 'latin1')],
  ])('should refuse a body that %s', (_, body) => {
    expect(isMp3(body)).toBe(false);
  });
});
