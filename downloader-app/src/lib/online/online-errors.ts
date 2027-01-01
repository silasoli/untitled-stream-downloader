import { NO_LINKS, NO_TRACKS } from '@/lib/project-list'

/** The message is ready to be shown, and never holds a link. */
export interface OnlineError {
  id: string
  message: string
}

// The ids and texts of the API's catalogs, for the same failures. Only ONL is new.
export const ONLINE_ERRORS = {
  NO_TRACKS: { id: 'UNT-002', message: NO_TRACKS },
  NO_LINKS: { id: 'DWN-004', message: NO_LINKS },
  AUDIO_NOT_IDENTIFIED: {
    id: 'UNT-004',
    message: 'Não foi possível identificar o áudio desta faixa.',
  },
  DOWNLOAD_INCOMPLETE: {
    id: 'UNT-006',
    message: 'O download desta faixa não foi concluído.',
  },
  NOT_MP3: {
    id: 'UNT-007',
    message: 'O áudio desta faixa não está em MP3.',
  },
  LINK_EXPIRED: {
    id: 'UNT-008',
    message:
      'O link desta faixa venceu. Recarregue o projeto no site, rode o script e cole a nova lista.',
  },
  VERIFICATION_ASKED: {
    id: 'UNT-009',
    message: 'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.',
  },
  NO_ANSWER: {
    id: 'ONL-003',
    message:
      'Não foi possível falar com o servidor. Confira sua internet e tente de novo. Se continuar, a versão online pode estar indisponível: tente mais tarde ou instale o app no computador.',
  },
} satisfies Record<string, OnlineError>

export function incompleteListError(titles: readonly string[]): OnlineError {
  const [missing, these] =
    titles.length === 1
      ? ['Falta 1 faixa', 'essa faixa']
      : [`Faltam ${titles.length} faixas`, 'essas faixas']
  return {
    id: 'DWN-005',
    message:
      `${missing}: ${titles.join(', ')}. Rode o script de novo na página do projeto e cole a nova lista. ` +
      `Se os links venceram, recarregue a página antes. Se preferir, desmarque ${these} e baixe as outras.`,
  }
}
