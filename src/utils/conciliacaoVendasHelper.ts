import {
  ConciliacaoVendaVinculo,
  MedidorConciliacaoVenda,
  NaturezaAlocacaoVenda,
  OrigemTipoEntradaBancaria,
  ResumoConciliacaoVenda,
  StatusMedidorConciliacao
} from '../types';

export interface ItemExtratoHashInput {
  data: string;
  tipo: string;
  valor: number;
  descricao: string;
  documento?: string;
  fitid?: string;
}

export interface InferenciaOrigemEntrada {
  origemTipo: OrigemTipoEntradaBancaria;
  pagadorNome: string;
  alertaRepasseGetnet: boolean;
}

export interface SugestaoEntradaVenda {
  viagemId: string;
  codigoRef: string;
  clienteNome: string;
  naturezaSugerida: NaturezaAlocacaoVenda;
  valorSugerido: number;
  score: number;
  motivo: string;
}

/**
 * Normaliza texto removendo acentos, pontuação redundante e espaços extras.
 */
export function normalizarTextoChave(texto: string): string {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Gera hashes determinísticos de deduplicação por lote e conta bancária.
 * Usa sufixo de ocorrência (#1, #2...) para preservar transações idênticas legítimas
 * no mesmo dia, bloqueando duplicatas quando o mesmo arquivo é reimportado.
 */
export function gerarHashesDeduplicacaoLote(
  contaKey: string,
  itens: ItemExtratoHashInput[]
): string[] {
  const contaLimpa = normalizarTextoChave(contaKey || 'sem-conta');
  const ocorrencias = new Map<string, number>();

  return itens.map(item => {
    const tipoNorm = String(item.tipo || '').toUpperCase().startsWith('CRED') ? 'CREDITO' : 'DEBITO';
    const valorNorm = Math.abs(Number(item.valor) || 0).toFixed(2);
    const idDoc = normalizarTextoChave(item.fitid || item.documento || '');
    const descNorm = normalizarTextoChave(item.descricao).slice(0, 120);
    const chaveBase = `${contaLimpa}|${item.data}|${tipoNorm}|${valorNorm}|${idDoc}|${descNorm}`;

    const count = (ocorrencias.get(chaveBase) || 0) + 1;
    ocorrencias.set(chaveBase, count);
    return `${chaveBase}#${count}`;
  });
}

/**
 * Infere o tipo de origem, o nome do pagador e sinaliza possíveis repasses consolidados da Getnet
 * quando importados em contas correntes (Santander / XP).
 */
export function inferirOrigemEPagador(descricao: string, contaNome?: string): InferenciaOrigemEntrada {
  const desc = String(descricao || '').trim();
  const descNorm = normalizarTextoChave(desc);
  const contaNorm = normalizarTextoChave(contaNome || '');
  const ehCarteiraGetnet = contaNorm.includes('getnet');

  if (descNorm.includes('getnet')) {
    return {
      origemTipo: 'maquininha_cartao',
      pagadorNome: 'Getnet',
      alertaRepasseGetnet: !ehCarteiraGetnet
    };
  }

  if (
    descNorm.includes('cielo') ||
    descNorm.includes('rede ') ||
    descNorm.includes('stone') ||
    descNorm.includes('pagseguro') ||
    descNorm.includes('cartao')
  ) {
    return {
      origemTipo: 'maquininha_cartao',
      pagadorNome: desc.slice(0, 80),
      alertaRepasseGetnet: false
    };
  }

  if (descNorm.includes('rendimento') || descNorm.includes('contamax') || descNorm.includes('juros')) {
    return {
      origemTipo: 'outros',
      pagadorNome: 'Rendimento Bancário',
      alertaRepasseGetnet: false
    };
  }

  const matchPix = desc.match(/pix\s+recebido(?:\s+de)?\s+(.+)/i);
  if (matchPix && matchPix[1]) {
    return {
      origemTipo: 'cliente_direto',
      pagadorNome: matchPix[1].trim().slice(0, 80),
      alertaRepasseGetnet: false
    };
  }

  const matchTed = desc.match(/(?:ted|doc)\s+recebid[oa](?:\s+de)?\s+(.+)/i);
  if (matchTed && matchTed[1]) {
    return {
      origemTipo: 'cliente_direto',
      pagadorNome: matchTed[1].trim().slice(0, 80),
      alertaRepasseGetnet: false
    };
  }

  return {
    origemTipo: 'outros',
    pagadorNome: desc.slice(0, 80),
    alertaRepasseGetnet: false
  };
}

/**
 * Calcula o status automático de uma entrada bancária com base no valor alocado.
 */
export function calcularStatusEntrada(
  valorEntrada: number,
  totalAlocado: number,
  statusAtual?: string
): 'pendente' | 'parcial' | 'conciliado' | 'justificado' {
  const totalAbs = Math.abs(Number(valorEntrada) || 0);
  const alocado = Math.max(0, Number(totalAlocado) || 0);

  if (alocado <= 0.009) {
    return statusAtual === 'justificado' ? 'justificado' : 'pendente';
  }
  if (alocado >= totalAbs - 0.01) {
    return 'conciliado';
  }
  return 'parcial';
}

/**
 * Valida a invariante N:N do lado da entrada bancária:
 * a soma dos valores alocados nunca pode ultrapassar o valor total da entrada.
 */
export function validarAlocacoesEntrada(
  valorEntrada: number,
  jaAlocado: number,
  novasAlocacoes: Array<{ valorAlocado: number; valorTaxaRetencao?: number }>
): { valido: boolean; erro?: string; saldoApos: number } {
  const totalEntrada = Math.abs(Number(valorEntrada) || 0);
  const alocadoAtual = Math.max(0, Number(jaAlocado) || 0);

  if (!Array.isArray(novasAlocacoes) || novasAlocacoes.length === 0) {
    return { valido: false, erro: 'Selecione ao menos uma venda para conciliar.', saldoApos: Math.max(0, totalEntrada - alocadoAtual) };
  }

  let somaNovas = 0;
  for (const item of novasAlocacoes) {
    const val = Number(item.valorAlocado) || 0;
    const taxa = Number(item.valorTaxaRetencao) || 0;
    if (val <= 0) {
      return { valido: false, erro: 'Todo vínculo deve ter valor alocado maior que R$ 0,00.', saldoApos: Math.max(0, totalEntrada - alocadoAtual) };
    }
    if (taxa < 0) {
      return { valido: false, erro: 'Taxa / Retenção não pode ser negativa.', saldoApos: Math.max(0, totalEntrada - alocadoAtual) };
    }
    somaNovas += val;
  }

  const totalFinal = alocadoAtual + somaNovas;
  if (totalFinal > totalEntrada + 0.01) {
    const disponivel = Math.max(0, totalEntrada - alocadoAtual);
    return {
      valido: false,
      erro: `Soma alocada (R$ ${somaNovas.toFixed(2)}) excede o saldo disponível da entrada (R$ ${disponivel.toFixed(2)}).`,
      saldoApos: disponivel
    };
  }

  return {
    valido: true,
    saldoApos: Math.max(0, Number((totalEntrada - totalFinal).toFixed(2)))
  };
}

/**
 * Calcula o medidor individual (Cliente ou Comissão) com distinção entre
 * valor líquido recebido no banco e taxas/retenções absorvidas.
 */
export function calcularMedidorConciliacao(
  valorEsperado: number,
  valorRecebidoLiquido: number,
  valorTaxasRetencoes: number
): MedidorConciliacaoVenda {
  const esperado = Math.max(0, Number(valorEsperado) || 0);
  const liquido = Math.max(0, Number(valorRecebidoLiquido) || 0);
  const taxas = Math.max(0, Number(valorTaxasRetencoes) || 0);
  const liquidado = Number((liquido + taxas).toFixed(2));
  const saldoPendente = Math.max(0, Number((esperado - liquidado).toFixed(2)));

  let status: StatusMedidorConciliacao = 'sem_entrada';
  if (esperado <= 0.01 && liquidado <= 0.01) {
    status = 'nao_aplicavel';
  } else if (liquidado <= 0.01) {
    status = 'sem_entrada';
  } else if (liquidado > esperado + 0.01) {
    status = 'excedente';
  } else if (Math.abs(esperado - liquidado) <= 0.01) {
    status = 'conciliado';
  } else {
    status = 'parcial';
  }

  const percentual = esperado > 0.01
    ? Math.min(100, Math.round((liquidado / esperado) * 1000) / 10)
    : liquidado > 0.01
    ? 100
    : 0;

  return {
    valorEsperado: Number(esperado.toFixed(2)),
    valorRecebidoLiquido: Number(liquido.toFixed(2)),
    valorTaxasRetencoes: Number(taxas.toFixed(2)),
    valorLiquidado: liquidado,
    saldoPendente,
    percentual,
    status
  };
}

/**
 * Calcula os dois medidores apartados de uma viagem:
 * - Medidor 1 (Cliente): apenas formas de recebimento com `entraNoBanco = true`
 * - Medidor 2 (Comissão): soma de comissão + rav + markup de produtos ativos
 */
export function calcularResumoMedidoresViagem(params: {
  locPagamentos: Array<{ valor: number; entraNoBanco: boolean }>;
  produtos: Array<{ status?: string; comissao?: number; rav?: number; markup?: number }>;
  vinculos: Array<Pick<ConciliacaoVendaVinculo, 'natureza_alocacao' | 'valor_alocado' | 'valor_taxa_retencao'>>;
}): {
  medidorCliente: MedidorConciliacaoVenda;
  medidorComissao: MedidorConciliacaoVenda;
} {
  const esperadoCliente = (params.locPagamentos || [])
    .filter(lp => lp.entraNoBanco !== false)
    .reduce((acc, lp) => acc + (Number(lp.valor) || 0), 0);

  const esperadoComissao = (params.produtos || [])
    .filter(p => !['cancelado', 'reembolsado'].includes(String(p.status || '').toLowerCase()))
    .reduce(
      (acc, p) => acc + (Number(p.comissao) || 0) + (Number(p.rav) || 0) + (Number(p.markup) || 0),
      0
    );

  let liqCliente = 0;
  let taxaCliente = 0;
  let liqComissao = 0;
  let taxaComissao = 0;

  for (const v of params.vinculos || []) {
    const val = Number(v.valor_alocado) || 0;
    const taxa = Number(v.valor_taxa_retencao) || 0;
    if (v.natureza_alocacao === 'repasse_comissao') {
      liqComissao += val;
      taxaComissao += taxa;
    } else {
      liqCliente += val;
      taxaCliente += taxa;
    }
  }

  return {
    medidorCliente: calcularMedidorConciliacao(esperadoCliente, liqCliente, taxaCliente),
    medidorComissao: calcularMedidorConciliacao(esperadoComissao, liqComissao, taxaComissao)
  };
}

/**
 * Sugere as vendas mais prováveis para uma entrada bancária considerando saldo livre,
 * os dois medidores apartados, proximidade de data, nome do cliente e localizador.
 */
export function calcularSugestoesEntradaParaVendas(
  entrada: {
    data_transacao: string;
    descricao: string;
    pagador_nome?: string | null;
    saldoDisponivel: number;
    origem_tipo?: OrigemTipoEntradaBancaria | null;
  },
  vendas: ResumoConciliacaoVenda[]
): SugestaoEntradaVenda[] {
  const saldo = Math.max(0, Number(entrada.saldoDisponivel) || 0);
  if (saldo <= 0.01) return [];

  const textoBusca = normalizarTextoChave(`${entrada.descricao} ${entrada.pagador_nome || ''}`);
  const dtEntrada = entrada.data_transacao ? new Date(entrada.data_transacao + 'T12:00:00').getTime() : NaN;
  const sugestoes: SugestaoEntradaVenda[] = [];

  for (const v of vendas) {
    const alvos: Array<{ natureza: NaturezaAlocacaoVenda; pendente: number }> = [];
    if (v.medidorCliente.saldoPendente > 0.01) {
      alvos.push({ natureza: 'recebimento_cliente', pendente: v.medidorCliente.saldoPendente });
    }
    if (v.medidorComissao.saldoPendente > 0.01) {
      alvos.push({ natureza: 'repasse_comissao', pendente: v.medidorComissao.saldoPendente });
    }

    for (const alvo of alvos) {
      let score = 0;
      const motivos: string[] = [];

      const diff = Math.abs(saldo - alvo.pendente);
      if (diff <= 0.01) {
        score += 55;
        motivos.push('Valor exato');
      } else if (alvo.pendente > saldo && alvo.pendente - saldo <= alvo.pendente * 0.06) {
        score += 38;
        motivos.push('Possível desconto de taxa');
      } else if (saldo > alvo.pendente && entrada.origem_tipo === 'operadora_comissao') {
        score += 18;
        motivos.push('Lote compatível');
      }

      if (v.clienteNome) {
        const palavras = normalizarTextoChave(v.clienteNome)
          .split(' ')
          .filter(p => p.length >= 4);
        if (palavras.some(p => textoBusca.includes(p))) {
          score += 25;
          motivos.push('Cliente coincide');
        }
      }

      if (v.codigoRef && textoBusca.includes(normalizarTextoChave(v.codigoRef))) {
        score += 25;
        motivos.push('Código VIA coincide');
      }
      if (v.localizadores.some(loc => loc.length >= 4 && textoBusca.includes(normalizarTextoChave(loc)))) {
        score += 25;
        motivos.push('LOC coincide');
      }

      if (!Number.isNaN(dtEntrada) && v.dataIda) {
        const dtVenda = new Date(v.dataIda + 'T12:00:00').getTime();
        const diffDias = Math.abs(dtEntrada - dtVenda) / 86400000;
        if (diffDias <= 5) {
          score += 15;
          motivos.push('Data próxima');
        }
      }

      if (entrada.origem_tipo === 'operadora_comissao' && alvo.natureza === 'repasse_comissao') {
        score += 15;
      }

      if (score >= 40) {
        sugestoes.push({
          viagemId: v.viagemId,
          codigoRef: v.codigoRef,
          clienteNome: v.clienteNome,
          naturezaSugerida: alvo.natureza,
          valorSugerido: Number(Math.min(saldo, alvo.pendente).toFixed(2)),
          score: Math.min(100, score),
          motivo: motivos.join(' + ')
        });
      }
    }
  }

  return sugestoes.sort((a, b) => b.score - a.score);
}
