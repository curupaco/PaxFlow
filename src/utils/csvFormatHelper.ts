import { FinContaPagar } from '../types';

/**
 * Formata um número para CSV no padrão brasileiro (sem separador de milhar, vírgula decimal),
 * compatível com Excel PT-BR usando delimitador ';'.
 */
export function formatarNumeroCsvPtBr(
  valor: number | string | null | undefined,
  casasDecimais: number = 2
): string {
  const num = Number(valor);
  if (!Number.isFinite(num)) {
    return (0).toFixed(casasDecimais).replace('.', ',');
  }
  return num.toFixed(casasDecimais).replace('.', ',');
}

/**
 * Gera o conteúdo CSV do módulo Contas a Pagar formatado para Excel PT-BR.
 */
export function gerarCsvContasPagar(contas: FinContaPagar[]): string {
  const headers = [
    'Vencimento Nominal',
    'Vencimento Operacional',
    'Data Pagamento',
    'Favorecido',
    'Descrição',
    'Tipo Custo',
    'Categoria',
    'Valor Nominal',
    'Valor Pago',
    'Status'
  ];

  const escapeCsv = (val: any): string => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = contas.map(c => [
    c.data_vencimento || '',
    c.data_vencimento_operacional || c.data_vencimento || '',
    c.data_pagamento || '',
    escapeCsv(c.favorecido || ''),
    escapeCsv(c.descricao || ''),
    escapeCsv(c.tipo_custo?.nome || ''),
    escapeCsv(c.categoria?.nome || ''),
    formatarNumeroCsvPtBr(c.valor_nominal),
    formatarNumeroCsvPtBr(c.valor_pago || 0),
    c.status || ''
  ]);

  return [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
}

export interface DreGrupoCsvItem {
  nome: string;
  previsto: number;
  atrasado: number;
  realizado: number;
  variacao: number;
  percentualExecutado: number;
}

/**
 * Gera o conteúdo CSV consolidado do Demonstrativo DRE (Fluxo de Caixa) no padrão Excel PT-BR.
 */
export function gerarCsvDreConsolidado(
  grupos: DreGrupoCsvItem[],
  periodoLabel?: string
): string {
  const escapeCsv = (val: any): string => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Macro Grupo de Custo',
    'Previsto / Orçado (R$)',
    'Em Atraso (R$)',
    'Realizado / Pago (R$)',
    'Diferença / Saldo (R$)',
    'Executado (%)'
  ];

  const linhas: string[] = [];
  if (periodoLabel) {
    linhas.push(`"Demonstrativo de Resultado (DRE)";${escapeCsv(periodoLabel)}`);
  }
  linhas.push(headers.join(';'));

  let totPrev = 0;
  let totAtr = 0;
  let totReal = 0;

  for (const g of grupos) {
    totPrev += Number(g.previsto) || 0;
    totAtr += Number(g.atrasado) || 0;
    totReal += Number(g.realizado) || 0;
    linhas.push([
      escapeCsv(g.nome),
      formatarNumeroCsvPtBr(g.previsto),
      formatarNumeroCsvPtBr(g.atrasado),
      formatarNumeroCsvPtBr(g.realizado),
      formatarNumeroCsvPtBr(g.variacao),
      `"${formatarNumeroCsvPtBr(g.percentualExecutado, 1)}%"`
    ].join(';'));
  }

  const totVar = totPrev - totReal;
  const totPerc = totPrev > 0 ? (totReal / totPrev) * 100 : 0;
  linhas.push([
    escapeCsv('CONSOLIDADO TOTAL'),
    formatarNumeroCsvPtBr(totPrev),
    formatarNumeroCsvPtBr(totAtr),
    formatarNumeroCsvPtBr(totReal),
    formatarNumeroCsvPtBr(totVar),
    `"${formatarNumeroCsvPtBr(totPerc, 1)}%"`
  ].join(';'));

  return linhas.join('\n');
}
