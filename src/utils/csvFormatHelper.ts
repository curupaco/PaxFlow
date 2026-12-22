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
