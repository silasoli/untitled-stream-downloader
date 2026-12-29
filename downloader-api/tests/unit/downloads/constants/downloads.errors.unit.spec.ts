import { incompleteListError } from '../../../../src/downloads/constants/downloads.errors';

describe('incompleteListError', () => {
  const END =
    'digite listar() de novo e cole a nova lista. Se você fechou ou recarregou a página do projeto, ou se os links venceram, recarregue e rode o script antes.';

  it('should name every missing track, in order', () => {
    expect(incompleteListError(['Paypal (Remix)', 'Auge'])).toEqual({
      id: 'DWN-005',
      message: `Faltam 2 faixas: Paypal (Remix), Auge. Toque essas faixas no site, ${END}`,
      status: 422,
    });
  });

  it('should tell a single track in the singular', () => {
    expect(incompleteListError(['Auge']).message).toBe(
      `Falta 1 faixa: Auge. Toque essa faixa no site, ${END}`,
    );
  });
});
