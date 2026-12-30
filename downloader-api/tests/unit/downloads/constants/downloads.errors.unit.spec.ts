import { incompleteListError } from '../../../../src/downloads/constants/downloads.errors';

describe('incompleteListError', () => {
  const END =
    'Rode o script de novo na página do projeto e cole a nova lista. Se os links venceram, recarregue a página antes.';

  it('should name every missing track, in order', () => {
    expect(incompleteListError(['Paypal (Remix)', 'Auge'])).toEqual({
      id: 'DWN-005',
      message: `Faltam 2 faixas: Paypal (Remix), Auge. ${END} Se preferir, desmarque essas faixas e baixe as outras.`,
      status: 422,
    });
  });

  it('should tell a single track in the singular', () => {
    expect(incompleteListError(['Auge']).message).toBe(
      `Falta 1 faixa: Auge. ${END} Se preferir, desmarque essa faixa e baixe as outras.`,
    );
  });
});
