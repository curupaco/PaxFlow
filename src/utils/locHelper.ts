/**
 * Utilitário centralizado para extração e resolução de Localizadores (LOC)
 * entre cabeçalho de viagem, produtos_viagem e dados_adicionais.
 */

const PLACEHOLDERS_LOC = new Set([
  '',
  'S/ LOC',
  'S/LOC',
  'SEM LOC',
  'SEM LOCALIZADOR',
  '-',
  '—',
  'N/A',
  'NAO INFORMADO',
  'NÃO INFORMADO'
]);

/**
 * Normaliza uma string de localizador e descarta placeholders vazios.
 */
export function limparPlaceholderLoc(valor: any): string {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor).trim().toUpperCase();
  if (!texto || PLACEHOLDERS_LOC.has(texto)) return '';
  return texto;
}

/**
 * Extrai todos os localizadores válidos de um produto (campo direto ou dados_adicionais).
 */
export function extrairLocsDeProduto(produto: any): string[] {
  if (!produto || typeof produto !== 'object') return [];
  const encontrados = new Set<string>();

  const candidatosDiretos = [
    produto.codigo_reserva,
    produto.codigoReserva,
    produto.localizador,
    produto.codigo_localizador,
    produto.codigoLoc,
    produto.loc
  ];
  candidatosDiretos.forEach((c) => {
    const limpo = limparPlaceholderLoc(c);
    if (limpo) encontrados.add(limpo);
  });

  const extra = produto.dados_adicionais;
  if (extra && typeof extra === 'object') {
    [extra.localizador, extra.loc, extra.codigo_reserva, extra.codigoReserva].forEach((c) => {
      const limpo = limparPlaceholderLoc(c);
      if (limpo) encontrados.add(limpo);
    });

    if (Array.isArray(extra.trechos)) {
      extra.trechos.forEach((t: any) => {
        const limpo = limparPlaceholderLoc(t?.loc || t?.localizador || t?.codigo_reserva);
        if (limpo) encontrados.add(limpo);
      });
    }
  }

  return Array.from(encontrados);
}

/**
 * Retorna o localizador principal de um único produto (ou string vazia se não houver).
 */
export function extrairLocProduto(produto: any): string {
  return extrairLocsDeProduto(produto).join(', ');
}

/**
 * Consolida os localizadores de uma viagem (cabeçalho + produtos vinculados), sem duplicatas.
 */
export function resolverLocsViagem(viagem: any): string {
  if (!viagem || typeof viagem !== 'object') return '';
  const encontrados = new Set<string>();

  const locCabecalho = limparPlaceholderLoc(viagem.codigo_localizador || viagem.codigoLocalizador);
  if (locCabecalho) encontrados.add(locCabecalho);

  const produtos = Array.isArray(viagem.produtos) ? viagem.produtos : [];
  produtos.forEach((p: any) => {
    extrairLocsDeProduto(p).forEach((loc) => encontrados.add(loc));
  });

  return Array.from(encontrados).join(', ');
}

/**
 * Resolve o localizador para exibição na Central de Reembolsos:
 * 1) Localizador do produto reembolsado;
 * 2) Localizador do cabeçalho da viagem;
 * 3) Localizadores dos demais produtos da viagem.
 */
export function resolverLocReembolso(reembolso: any): string {
  const locProduto = extrairLocProduto(reembolso?.produto);
  if (locProduto) return locProduto;

  const locViagem = limparPlaceholderLoc(reembolso?.viagem?.codigo_localizador);
  if (locViagem) return locViagem;

  return resolverLocsViagem(reembolso?.viagem);
}
