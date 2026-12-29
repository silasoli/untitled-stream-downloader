import { RunCounts } from '../dto/run.dto';

export const LOG_TEXTS = {
  opening: () => 'Abrindo o projeto...',
  opened: (project: string, total: number) =>
    `Projeto ${project} aberto: ${counted(total, 'faixa', 'faixas')}.`,
  waiting: () => 'O site pediu uma verificação. Esperando você resolver.',
  resumed: () => 'Verificação resolvida. Continuando...',
  downloading: (track: string) => `Baixando: ${track}`,
  downloaded: (track: string) => `Baixada: ${track}`,
  skipped: (track: string) => `Já existia: ${track}`,
  failed: (track: string, reason: string) => `Falhou: ${track}. ${reason}`,
};

export function summaryText({
  downloaded,
  skipped,
  failed,
}: Pick<RunCounts, 'downloaded' | 'skipped' | 'failed'>): string {
  return [
    counted(downloaded, 'baixada', 'baixadas'),
    counted(skipped, 'já existia', 'já existiam'),
    counted(failed, 'falhou', 'falharam'),
  ].join(', ');
}

function counted(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
