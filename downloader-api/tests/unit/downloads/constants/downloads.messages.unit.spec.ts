import {
  LOG_TEXTS,
  summaryText,
} from '../../../../src/downloads/constants/downloads.messages';

const summaryOf = (downloaded: number, skipped: number, failed: number) =>
  summaryText({ downloaded, skipped, failed });

describe('summaryText', () => {
  it.each([
    [9, 2, 1, '9 baixadas, 2 já existiam, 1 falhou'],
    [1, 1, 0, '1 baixada, 1 já existia, 0 falharam'],
    [0, 12, 0, '0 baixadas, 12 já existiam, 0 falharam'],
    [0, 0, 2, '0 baixadas, 0 já existiam, 2 falharam'],
  ])('should tell %i, %i and %i as "%s"', (done, skipped, failed, text) => {
    expect(summaryOf(done, skipped, failed)).toBe(text);
  });
});

describe('LOG_TEXTS', () => {
  it('should use the texts of the spec', () => {
    expect(LOG_TEXTS.opening()).toBe('Abrindo o projeto...');
    expect(LOG_TEXTS.opened('Demo', 12)).toBe(
      'Projeto Demo aberto: 12 faixas.',
    );
    expect(LOG_TEXTS.waiting()).toBe(
      'O site pediu uma verificação. Esperando você resolver.',
    );
    expect(LOG_TEXTS.resumed()).toBe('Verificação resolvida. Continuando...');
    expect(LOG_TEXTS.downloading('Intro')).toBe('Baixando: Intro');
    expect(LOG_TEXTS.downloaded('Intro')).toBe('Baixada: Intro');
    expect(LOG_TEXTS.skipped('Intro')).toBe('Já existia: Intro');
    expect(LOG_TEXTS.failed('Intro', 'Motivo.')).toBe('Falhou: Intro. Motivo.');
  });

  it('should tell a single track in the singular', () => {
    expect(LOG_TEXTS.opened('Demo', 1)).toBe('Projeto Demo aberto: 1 faixa.');
  });
});
