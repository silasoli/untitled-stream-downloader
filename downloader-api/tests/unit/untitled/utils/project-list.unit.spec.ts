import { parseProjectList } from '../../../../src/untitled/utils/project-list';

const LINK = 'https://sb.untitled.stream/a1.mp3?token=fake';

const track = (position: number, overrides: object = {}) => ({
  position,
  id: `trck_${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: LINK,
  ...overrides,
});

const list = (overrides: object = {}) => ({
  project: 'Demo',
  id: 'abc123',
  collectedAt: '2026-12-29T15:00:00.000Z',
  tracks: [track(1), track(2, { url: null })],
  ...overrides,
});

const without = (value: object, field: string) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => key !== field));

describe('parseProjectList', () => {
  describe('accepted', () => {
    it('should keep the project and its tracks, in order', () => {
      expect(parseProjectList(list())).toEqual({
        id: 'abc123',
        name: 'Demo',
        tracks: [
          { id: 'trck_1', title: 'Track 1', file: 'a1.mp3', url: LINK },
          { id: 'trck_2', title: 'Track 2', file: 'a2.mp3', url: null },
        ],
        selectedIds: new Set(['trck_1', 'trck_2']),
      });
    });

    it('should ignore unknown fields', () => {
      const parsed = parseProjectList({
        ...list({ tracks: [track(1, { extra: 1 })] }),
        extra: 'x',
      });

      expect(Object.keys(parsed!)).toEqual([
        'id',
        'name',
        'tracks',
        'selectedIds',
      ]);
      expect(Object.keys(parsed!.tracks[0])).toEqual([
        'id',
        'title',
        'file',
        'url',
      ]);
    });

    it('should keep the chosen tracks apart, without cutting the list', () => {
      const parsed = parseProjectList(list({ selected: ['trck_2'] }));

      expect(parsed?.selectedIds).toEqual(new Set(['trck_2']));
      expect(parsed?.tracks).toHaveLength(2);
    });

    it.each([
      ['empty', ''],
      ['null', null],
    ])('should take a project whose name is %s as unnamed', (_, project) => {
      expect(parseProjectList(list({ project }))?.name).toBe('');
    });

    it('should take a list with no tracks, which has its own error', () => {
      expect(parseProjectList(list({ tracks: [] }))?.tracks).toEqual([]);
    });

    it.each(['file', 'url'])(
      'should take a missing %s as null',
      (field: 'file' | 'url') => {
        const parsed = parseProjectList(
          list({ tracks: [without(track(1), field)] }),
        );
        expect(parsed?.tracks[0][field]).toBeNull();
      },
    );

    it.each([
      ['an empty title', { title: '' }],
      ['no file', { file: null }],
      ['a file in upper case', { file: 'A1.MP3' }],
      ['a link that is not one, which fails only its track', { url: 'x' }],
    ])('should take a track with %s', (_, overrides) => {
      const parsed = parseProjectList(list({ tracks: [track(1, overrides)] }));
      expect(parsed?.tracks[0]).toMatchObject(overrides);
    });

    it('should take tracks that share a title or a file', () => {
      const same = { title: 'Intro', file: 'a.mp3' };
      const tracks = [track(1, same), track(2, same)];
      expect(parseProjectList(list({ tracks }))?.tracks).toHaveLength(2);
    });

    it.each(['a', 'Y9QG7ngs_-2'])('should take the project id %s', (id) => {
      expect(parseProjectList(list({ id }))?.id).toBe(id);
    });
  });

  describe('refused', () => {
    it.each([
      ['undefined', undefined],
      ['null', null],
      ['a text', 'list'],
      ['a number', 1],
      ['an array', [list()]],
      ['an empty object', {}],
    ])('should refuse %s', (_, value) => {
      expect(parseProjectList(value)).toBeNull();
    });

    it.each(['project', 'id', 'tracks'])(
      'should refuse a list without %s',
      (field) => {
        expect(parseProjectList(without(list(), field))).toBeNull();
      },
    );

    it.each([
      ['a name that is not text', { project: 1 }],
      ['an empty id', { id: '' }],
      ['an id that is not text', { id: 123 }],
      ['an id with a slash', { id: 'a/b' }],
      ['an id that goes up a folder', { id: '..' }],
      ['an id with a space', { id: 'a b' }],
      ['an id with a line break at the end', { id: 'abc\n' }],
      ['an id with an accent', { id: 'ação' }],
      ['tracks that are not an array', { tracks: { 0: track(1), length: 1 } }],
      ['no chosen track', { selected: [] }],
      ['chosen tracks that are null', { selected: null }],
      ['chosen tracks that are not an array', { selected: 'trck_1' }],
      ['a chosen track that is not in the list', { selected: ['trck_3'] }],
      ['a chosen track that is not text', { selected: [1] }],
      ['a track chosen twice', { selected: ['trck_1', 'trck_1'] }],
      ['a track that is null', { tracks: [null] }],
      ['a track that is a text', { tracks: ['Intro'] }],
    ])('should refuse %s', (_, overrides) => {
      expect(parseProjectList(list(overrides))).toBeNull();
    });

    it.each(['position', 'id', 'title'])(
      'should refuse a track without %s',
      (field) => {
        const tracks = [without(track(1), field)];
        expect(parseProjectList(list({ tracks }))).toBeNull();
      },
    );

    it.each([
      ['a position in text', { position: '2' }],
      ['a repeated position', { position: 1 }],
      ['a position that skips one', { position: 3 }],
      ['an empty id', { id: '' }],
      ['an id that is not text', { id: 2 }],
      ['the id of another track', { id: 'trck_1' }],
      ['a title that is not text', { title: null }],
      ['an empty file', { file: '' }],
      ['a file that is not MP3', { file: 'a2.wav' }],
      ['a file with only the extension', { file: '.mp3' }],
      ['a file with a slash', { file: 'owner/a2.mp3' }],
      ['a file with a backslash', { file: 'owner\\a2.mp3' }],
      ['a file that is not text', { file: 2 }],
      ['a link that is not text', { url: 2 }],
    ])('should refuse the whole list for %s', (_, overrides) => {
      const tracks = [track(1), track(2, overrides)];
      expect(parseProjectList(list({ tracks }))).toBeNull();
    });

    it('should refuse positions that start at zero', () => {
      const tracks = [track(0), track(1)];
      expect(parseProjectList(list({ tracks }))).toBeNull();
    });
  });
});
