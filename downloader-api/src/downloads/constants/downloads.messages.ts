import { RunCounts } from '../dto/run.dto';

export const LOG_TEXTS = {
  started: (project: string, total: number, linked: number) =>
    `Projeto ${project}: ${counted(total, 'faixa', 'faixas')}, ${linked} com link.`,
  downloading: (track: string) => `Baixando: ${track}`,
  downloaded: (track: string) => `Baixada: ${track}`,
  skipped: (track: string) => `Já existia: ${track}`,
  noLink: (track: string) => `Sem link: ${track}`,
  failed: (track: string, reason: string) => `Falhou: ${track}. ${reason}`,
};

export function summaryText({
  downloaded,
  skipped,
  failed,
  noLink,
}: Omit<RunCounts, 'total' | 'finished'>): string {
  return [
    counted(downloaded, 'baixada', 'baixadas'),
    counted(skipped, 'já existia', 'já existiam'),
    counted(failed, 'falhou', 'falharam'),
    `${noLink} sem link`,
  ].join(', ');
}

function counted(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
