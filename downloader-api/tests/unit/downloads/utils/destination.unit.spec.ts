import {
  isFullPath,
  parseDestination,
} from '../../../../src/downloads/utils/destination';

describe('parseDestination', () => {
  it.each([{}, null, 'text', { place: ' ', folderName: '' }, { place: '""' }])(
    'should leave the default to %j',
    (body) => {
      expect(parseDestination(body)).toEqual({});
    },
  );

  it('should read both, without the spaces around them', () => {
    expect(
      parseDestination({ place: ' D:\\Músicas ', folderName: ' Verão ' }),
    ).toEqual({ place: 'D:\\Músicas', folderName: 'Verão' });
  });

  it('should drop the quotes of a path copied on Windows', () => {
    expect(parseDestination({ place: '"D:\\My Music"' })).toEqual({
      place: 'D:\\My Music',
    });
  });

  it.each([{ place: 1 }, { folderName: [] }, { place: null }])(
    'should refuse %j',
    (body) => {
      expect(parseDestination(body)).toBeNull();
    },
  );
});

describe('isFullPath', () => {
  it.each(['D:\\Músicas', 'C:/', '\\\\nas\\music'])(
    'should take %s on Windows',
    (path) => expect(isFullPath(path, 'win32')).toBe(true),
  );

  // Without a drive, the folder would depend on where the app runs.
  it.each(['Músicas', '..\\Music', 'C:Music', '\\Music', '/music'])(
    'should refuse %s on Windows',
    (path) => expect(isFullPath(path, 'win32')).toBe(false),
  );

  it('should take only a path from the root on other systems', () => {
    expect(isFullPath('/home/me/Music', 'linux')).toBe(true);
    expect(isFullPath('Music', 'linux')).toBe(false);
    expect(isFullPath('C:\\Music', 'linux')).toBe(false);
  });
});
