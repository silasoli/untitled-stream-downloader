import {
  folderName,
  nameTracks,
} from '../../../../src/downloads/utils/file-names';

const tracksOf = (...titles: string[]) =>
  titles.map((title, index) => ({
    id: `t${index + 1}`,
    title,
    position: index + 1,
  }));

const namesOf = (...titles: string[]) => [
  ...nameTracks(tracksOf(...titles)).values(),
];

describe('folderName', () => {
  it('should keep a name that is already valid', () => {
    expect(folderName('Meu Álbum (demo) #1')).toBe('Meu Álbum (demo) #1');
  });

  it.each([
    ['a<b>c:d"e/f\\g|h?i*j', 'a b c d e f g h i j'],
    ['a\u0000b\nc\td\u007fe', 'a b c d e'],
    ['a \u00a0  b', 'a b'],
    ['  ?name', 'name'],
    ['name. . .', 'name'],
    ['../../etc', '.. .. etc'],
    ['a\ud800b', 'a b'],
  ])('should make %j valid on Windows', (name, expected) => {
    expect(folderName(name)).toBe(expected);
  });

  it('should compose accents, so equal names are equal on disk', () => {
    expect(folderName('Cafe\u0301')).toBe('Caf\u00e9');
  });

  it.each([
    ['CON', 'CON_'],
    ['nul', 'nul_'],
    ['Com1', 'Com1_'],
    ['LPT\u00b9', 'LPT\u00b9_'],
    ['CON.demo', 'CON_.demo'],
    ['AUX .demo', 'AUX_ .demo'],
  ])('should escape the reserved name %j', (name, expected) => {
    expect(folderName(name)).toBe(expected);
  });

  it.each(['Console', 'COM10', 'My CON'])(
    'should not touch %j, which only looks reserved',
    (name) => {
      expect(folderName(name)).toBe(name);
    },
  );

  it.each(['', '   ', '.', '..', '???', '\u0000'])(
    'should fall back when nothing is left of %j',
    (name) => {
      expect(folderName(name)).toBe('Projeto sem nome');
    },
  );

  it('should cut at 120 characters', () => {
    expect(folderName('a'.repeat(121))).toBe('a'.repeat(120));
  });

  it('should not split a character when cutting', () => {
    expect(folderName('a'.repeat(119) + '🎵🎵')).toBe('a'.repeat(119) + '🎵');
  });

  it('should not end in a dot or a space after cutting', () => {
    expect(folderName('a'.repeat(118) + '. b')).toBe('a'.repeat(118));
  });

  it('should number the copies', () => {
    expect(folderName('Demo', 1)).toBe('Demo');
    expect(folderName('Demo', 2)).toBe('Demo (2)');
    expect(folderName('???', 3)).toBe('Projeto sem nome (3)');
  });

  it('should count the number in the 120 characters', () => {
    expect(folderName('a'.repeat(200), 10)).toBe('a'.repeat(115) + ' (10)');
  });
});

describe('nameTracks', () => {
  it('should name each file after its track, by track id', () => {
    expect(nameTracks(tracksOf('Intro', 'Outro'))).toEqual(
      new Map([
        ['t1', 'Intro.mp3'],
        ['t2', 'Outro.mp3'],
      ]),
    );
  });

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
    expect(namesOf(title)).toEqual([expected]);
  });

  it('should use the position when nothing is left of the title', () => {
    expect(namesOf('Intro', '???', '.mp3')).toEqual([
      'Intro.mp3',
      'Faixa 2.mp3',
      'Faixa 3.mp3',
    ]);
  });

  it('should number equal titles in the order of the project', () => {
    expect(namesOf('Intro', 'Intro', 'Intro')).toEqual([
      'Intro.mp3',
      'Intro (2).mp3',
      'Intro (3).mp3',
    ]);
  });

  it('should number again a title that looks like a taken copy', () => {
    expect(namesOf('Intro', 'Intro', 'Intro (2)')).toEqual([
      'Intro.mp3',
      'Intro (2).mp3',
      'Intro (2) (2).mp3',
    ]);
  });

  it('should skip a number that another title already took', () => {
    expect(namesOf('Intro (2)', 'Intro', 'Intro')).toEqual([
      'Intro (2).mp3',
      'Intro.mp3',
      'Intro (3).mp3',
    ]);
  });

  it('should treat titles as equal by case and once made valid', () => {
    expect(namesOf('Intro', 'INTRO', 'Intro?')).toEqual([
      'Intro.mp3',
      'INTRO (2).mp3',
      'Intro (3).mp3',
    ]);
  });

  it('should keep long equal titles unique within 120 characters', () => {
    expect(namesOf('a'.repeat(130), 'a'.repeat(140))).toEqual([
      'a'.repeat(120) + '.mp3',
      'a'.repeat(116) + ' (2).mp3',
    ]);
  });

  describe('with the names of an earlier run', () => {
    it('should keep them when equal titles change places', () => {
      const saved = new Map([
        ['t2', 'Intro.mp3'],
        ['t1', 'Intro (2).mp3'],
      ]);

      expect(nameTracks(tracksOf('Intro', 'Intro'), saved)).toEqual(saved);
    });

    it('should keep the file of a track renamed on the site', () => {
      const saved = new Map([['t1', 'Old.mp3']]);

      expect(nameTracks(tracksOf('New'), saved)).toEqual(saved);
    });

    it('should not give a new track a name that a later one holds', () => {
      const saved = new Map([['t2', 'intro.mp3']]);

      expect(nameTracks(tracksOf('Intro', 'Intro'), saved)).toEqual(
        new Map([
          ['t2', 'intro.mp3'],
          ['t1', 'Intro (2).mp3'],
        ]),
      );
    });

    it('should keep the entry of a track that left the project', () => {
      const saved = new Map([['gone', 'Intro.mp3']]);

      expect(nameTracks(tracksOf('Intro'), saved)).toEqual(
        new Map([
          ['gone', 'Intro.mp3'],
          ['t1', 'Intro (2).mp3'],
        ]),
      );
    });

    it('should give back every name it creates', () => {
      const tracks = tracksOf(
        'Intro',
        'intro',
        'CON.demo',
        '???',
        'x.mp3',
        'a'.repeat(130),
        'a'.repeat(130),
      );
      const saved = nameTracks(tracks);

      expect(nameTracks([...tracks].reverse(), saved)).toEqual(saved);
    });

    it.each([
      '../Intro.mp3',
      '..\\Intro.mp3',
      'C:\\Intro.mp3',
      'a/b.mp3',
      'CON.mp3',
      'Intro .mp3',
      'Intro.exe',
      '.mp3',
      '',
      'a'.repeat(121) + '.mp3',
    ])('should ignore the invalid name %j', (name) => {
      expect(nameTracks(tracksOf('Safe'), new Map([['t1', name]]))).toEqual(
        new Map([['t1', 'Safe.mp3']]),
      );
    });

    it('should not let two tracks share a name', () => {
      const saved = new Map([
        ['t1', 'Intro.mp3'],
        ['t2', 'INTRO.mp3'],
      ]);

      expect(nameTracks(tracksOf('Intro', 'Outro'), saved)).toEqual(
        new Map([
          ['t1', 'Intro.mp3'],
          ['t2', 'Outro.mp3'],
        ]),
      );
    });

    it('should not change the names it received', () => {
      const saved = new Map([['t1', 'Intro.mp3']]);

      nameTracks(tracksOf('Intro', 'Outro'), saved);

      expect(saved).toEqual(new Map([['t1', 'Intro.mp3']]));
    });
  });
});
