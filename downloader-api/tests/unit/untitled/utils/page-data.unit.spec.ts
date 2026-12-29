import { parsePageTracks } from '../../../../src/untitled/utils/page-data';

const AUDIO =
  'https://sb.untitled.stream/storage/v1/object/private-transcoded-audio/owner';

const contextOf = (tracks: unknown) => ({
  state: {
    loaderData: {
      'routes/library.project.$projectSlug': {
        project: { project: { title: 'Project' }, tracks },
      },
    },
  },
});

const fileOf = (audio_fallback_url: unknown) =>
  parsePageTracks(
    contextOf([{ id: 't1', title: 'One', audio_fallback_url }]),
  )?.[0].file;

describe('parsePageTracks', () => {
  it("should give each track its audio's file name, in the page's order", () => {
    const context = contextOf([
      { id: 't2', title: 'Two', audio_fallback_url: `${AUDIO}/b.mp3` },
      { id: 't1', title: 'One', audio_fallback_url: `${AUDIO}/a.mp3` },
    ]);

    expect(parsePageTracks(context)).toEqual([
      { id: 't2', title: 'Two', file: 'b.mp3' },
      { id: 't1', title: 'One', file: 'a.mp3' },
    ]);
  });

  it('should keep both tracks when they have the same file', () => {
    const context = contextOf([
      { id: 't1', title: 'One', audio_fallback_url: `${AUDIO}/a.mp3` },
      { id: 't2', title: 'Two', audio_fallback_url: `${AUDIO}/a.mp3` },
    ]);

    expect(parsePageTracks(context)?.map(({ file }) => file)).toEqual([
      'a.mp3',
      'a.mp3',
    ]);
  });

  it('should decode the file name', () => {
    expect(fileOf(`${AUDIO}/my%20song.mp3`)).toBe('my song.mp3');
  });

  it.each([
    ['is missing', undefined],
    ['is null', null],
    ['is not a text', 42],
    ['is empty', ''],
    ['is in another bucket', 'https://sb.untitled.stream/other/owner/a.mp3'],
    [
      'has no owner',
      'https://sb.untitled.stream/private-transcoded-audio/a.mp3',
    ],
    ['has one more folder', `${AUDIO}/folder/a.mp3`],
    ['has no file name', `${AUDIO}/.mp3`],
    ['has another extension', `${AUDIO}/a.m4a`],
    ['is badly encoded', `${AUDIO}/%E0%A4%A.mp3`],
  ])('should give no file when the address %s', (_, address) => {
    expect(fileOf(address)).toBeNull();
  });

  it('should keep a track with no title', () => {
    const context = contextOf([
      { id: 't1', audio_fallback_url: `${AUDIO}/a.mp3` },
    ]);

    expect(parsePageTracks(context)).toEqual([
      { id: 't1', title: '', file: 'a.mp3' },
    ]);
  });

  it('should leave out items that no row can be found for', () => {
    const context = contextOf([
      null,
      'text',
      { title: 'No id' },
      { id: '', title: 'Empty id' },
      { id: 't1', title: 'One', audio_fallback_url: `${AUDIO}/a.mp3` },
    ]);

    expect(parsePageTracks(context)).toEqual([
      { id: 't1', title: 'One', file: 'a.mp3' },
    ]);
  });

  it('should tell a project with no tracks from missing data', () => {
    expect(parsePageTracks(contextOf([]))).toEqual([]);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a text', 'context'],
    ['no state', {}],
    ['a null state', { state: null }],
    ['no route', { state: { loaderData: {} } }],
    ['no tracks', contextOf(undefined)],
    ['tracks that are not a list', contextOf({ length: 1 })],
  ])('should give null when the page has %s', (_, context) => {
    expect(parsePageTracks(context)).toBeNull();
  });
});
