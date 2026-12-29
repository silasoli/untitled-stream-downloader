import {
  LOG_TEXTS,
  summaryText,
} from '../../../../src/downloads/constants/downloads.messages';

describe('summaryText', () => {
  it.each([
    [8, 2, 1, 1, '8 baixadas, 2 já existiam, 1 falhou, 1 sem link'],
    [1, 1, 0, 0, '1 baixada, 1 já existia, 0 falharam, 0 sem link'],
    [0, 12, 0, 0, '0 baixadas, 12 já existiam, 0 falharam, 0 sem link'],
    [0, 0, 2, 3, '0 baixadas, 0 já existiam, 2 falharam, 3 sem link'],
  ])(
    'should tell %i, %i, %i and %i as "%s"',
    (downloaded, skipped, failed, noLink, text) => {
      expect(summaryText({ downloaded, skipped, failed, noLink })).toBe(text);
    },
  );
});

describe('LOG_TEXTS', () => {
  it('should use the texts of the spec', () => {
    expect(LOG_TEXTS.started('Demo', 38, 36)).toBe(
      'Projeto Demo: 38 faixas, 36 com link.',
    );
    expect(LOG_TEXTS.downloading('Intro')).toBe('Baixando: Intro');
    expect(LOG_TEXTS.downloaded('Intro')).toBe('Baixada: Intro');
    expect(LOG_TEXTS.skipped('Intro')).toBe('Já existia: Intro');
    expect(LOG_TEXTS.noLink('Intro')).toBe('Sem link: Intro');
    expect(LOG_TEXTS.failed('Intro', 'Motivo.')).toBe('Falhou: Intro. Motivo.');
  });

  it('should tell a single track in the singular', () => {
    expect(LOG_TEXTS.started('Demo', 1, 1)).toBe(
      'Projeto Demo: 1 faixa, 1 com link.',
    );
  });
});
