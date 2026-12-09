import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import {
  calcularMedidorConciliacao,
  calcularResumoMedidoresViagem,
  calcularStatusEntrada,
  gerarHashesDeduplicacaoLote,
  inferirOrigemEPagador,
  validarAlocacoesEntrada
} from '../../src/utils/conciliacaoVendasHelper';
import { parseXLSXBufferExtrato } from '../../src/services/xlsxExtratoParser';
import { parseCSVExtrato } from '../../src/services/csvExtratoParser';
import { podeMovimentarConciliacao } from '../../src/utils/permissaoFinanceiro';
import { ConciliacaoService } from '../../src/services/conciliacaoService';
import { supabase, getSessaoAtual } from '../../src/services/supabase';

vi.mock('../../src/services/supabase', () => ({
  supabase: {
    from: vi.fn(),
    storage: {
      from: vi.fn().mockReturnValue({
        upload: vi.fn().mockResolvedValue({ data: { path: 'extratos/test.xlsx' }, error: null })
      })
    }
  },
  getSessaoAtual: vi.fn()
}));

function buildSimpleXlsxBuffer(rows: string[][]): ArrayBuffer {
  const xmlRows = rows
    .map((cols, rIdx) => {
      const cells = cols
        .map((val, cIdx) => {
          const colLetter = String.fromCharCode(65 + cIdx);
          const ref = `${colLetter}${rIdx + 1}`;
          const num = Number(val);
          if (val !== '' && !Number.isNaN(num) && /^-?\d+(\.\d+)?$/.test(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          const esc = val
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          return `<c r="${ref}" t="inlineStr"><is><t>${esc}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <sheetData>${xmlRows}</sheetData>
  </worksheet>`;

  const fileNameBytes = Buffer.from('xl/worksheets/sheet1.xml', 'utf8');
  const rawBytes = Buffer.from(sheetXml, 'utf8');
  const compBytes = deflateRawSync(rawBytes);

  // Local file header
  const lfh = Buffer.alloc(30 + fileNameBytes.length);
  lfh.writeUInt32LE(0x04034b50, 0);
  lfh.writeUInt16LE(20, 4);
  lfh.writeUInt16LE(0, 6);
  lfh.writeUInt16LE(8, 8); // deflate-raw
  lfh.writeUInt32LE(0, 14);
  lfh.writeUInt32LE(compBytes.length, 18);
  lfh.writeUInt32LE(rawBytes.length, 22);
  lfh.writeUInt16LE(fileNameBytes.length, 26);
  lfh.writeUInt16LE(0, 28);
  fileNameBytes.copy(lfh, 30);

  // Central directory header
  const cdOffset = lfh.length + compBytes.length;
  const cdh = Buffer.alloc(46 + fileNameBytes.length);
  cdh.writeUInt32LE(0x02014b50, 0);
  cdh.writeUInt16LE(20, 4);
  cdh.writeUInt16LE(20, 6);
  cdh.writeUInt16LE(8, 10);
  cdh.writeUInt32LE(compBytes.length, 20);
  cdh.writeUInt32LE(rawBytes.length, 24);
  cdh.writeUInt16LE(fileNameBytes.length, 28);
  cdh.writeUInt32LE(0, 42);
  fileNameBytes.copy(cdh, 46);

  // EOCD
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cdh.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);

  const full = Buffer.concat([lfh, compBytes, cdh, eocd]);
  return full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);
}

describe('Conciliação Bancária N:N (Entradas x Vendas) — Testes Subcutâneos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-thiago' },
      perfil: { id: 'user-thiago', nome: 'Thiago', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
  });

  it('1. deve conciliar 1:1 exato fechando entrada e medidor em 100%', () => {
    // Setup
    const validacao = validarAlocacoesEntrada(5000, 0, [{ valorAlocado: 5000, valorTaxaRetencao: 0 }]);

    // Action
    const statusEntrada = calcularStatusEntrada(5000, 5000);
    const medidor = calcularMedidorConciliacao(5000, 5000, 0);

    // Assert
    expect(validacao.valido).toBe(true);
    expect(validacao.saldoApos).toBe(0);
    expect(statusEntrada).toBe('conciliado');
    expect(medidor.status).toBe('conciliado');
    expect(medidor.saldoPendente).toBe(0);
  });

  it('2. deve conciliar 1 Venda : N Entradas (sem_entrada -> parcial -> conciliado)', () => {
    // Setup
    const esperado = 10000;

    // Action
    const m0 = calcularMedidorConciliacao(esperado, 0, 0);
    const m1 = calcularMedidorConciliacao(esperado, 3000, 0);
    const m2 = calcularMedidorConciliacao(esperado, 6000, 0);
    const m3 = calcularMedidorConciliacao(esperado, 10000, 0);

    // Assert
    expect(m0.status).toBe('sem_entrada');
    expect(m1.status).toBe('parcial');
    expect(m1.saldoPendente).toBe(7000);
    expect(m2.status).toBe('parcial');
    expect(m2.saldoPendente).toBe(4000);
    expect(m3.status).toBe('conciliado');
    expect(m3.saldoPendente).toBe(0);
  });

  it('3. deve ratear N Vendas : 1 Entrada (lote) zerando o saldo da entrada', () => {
    // Setup
    const entradaTotal = 15000;
    const alocacoes = [
      { valorAlocado: 6000, valorTaxaRetencao: 0 },
      { valorAlocado: 5000, valorTaxaRetencao: 0 },
      { valorAlocado: 4000, valorTaxaRetencao: 0 }
    ];

    // Action
    const validacao = validarAlocacoesEntrada(entradaTotal, 0, alocacoes);
    const status = calcularStatusEntrada(entradaTotal, 15000);

    // Assert
    expect(validacao.valido).toBe(true);
    expect(validacao.saldoApos).toBe(0);
    expect(status).toBe('conciliado');
  });

  it('4. deve suportar cenário N:N misto com saldos parciais dos dois lados', () => {
    // Setup: Entrada A (12.000) -> Venda 1 (10.000) + Venda 2 (2.000); Entrada B (5.000) -> Venda 2 (5.000)
    const valA = validarAlocacoesEntrada(12000, 0, [
      { valorAlocado: 10000 },
      { valorAlocado: 2000 }
    ]);
    const valB = validarAlocacoesEntrada(5000, 0, [{ valorAlocado: 5000 }]);

    // Action
    const mVenda1 = calcularMedidorConciliacao(10000, 10000, 0);
    const mVenda2 = calcularMedidorConciliacao(7000, 2000 + 5000, 0);

    // Assert
    expect(valA.valido).toBe(true);
    expect(valA.saldoApos).toBe(0);
    expect(valB.valido).toBe(true);
    expect(mVenda1.status).toBe('conciliado');
    expect(mVenda2.status).toBe('conciliado');
  });

  it('5. deve bloquear alocação que ultrapasse o saldo disponível da entrada', () => {
    // Setup
    const entradaTotal = 10000;
    const jaAlocado = 6000;

    // Action
    const validacao = validarAlocacoesEntrada(entradaTotal, jaAlocado, [{ valorAlocado: 4001 }]);

    // Assert
    expect(validacao.valido).toBe(false);
    expect(validacao.erro).toContain('excede o saldo disponível');
  });

  it('6. deve diferenciar sinal parcial de quitação com Taxa / Retenção', () => {
    // Setup & Action
    const sinalParcial = calcularMedidorConciliacao(10000, 9680, 0);
    const quitacaoComTaxa = calcularMedidorConciliacao(10000, 9680, 320);

    // Assert
    expect(sinalParcial.status).toBe('parcial');
    expect(sinalParcial.saldoPendente).toBe(320);
    expect(quitacaoComTaxa.status).toBe('conciliado');
    expect(quitacaoComTaxa.valorLiquidado).toBe(10000);
    expect(quitacaoComTaxa.valorTaxasRetencoes).toBe(320);
    expect(quitacaoComTaxa.saldoPendente).toBe(0);
  });

  it('7. deve calcular os dois medidores apartados (Cliente vs. Comissão) em venda mista', () => {
    // Setup & Action
    const resumo = calcularResumoMedidoresViagem({
      locPagamentos: [
        { valor: 5000, entraNoBanco: true },
        { valor: 8000, entraNoBanco: false } // pago direto na operadora
      ],
      produtos: [
        { status: 'emitido', comissao: 700, rav: 100, markup: 200 },
        { status: 'cancelado', comissao: 500, rav: 0, markup: 0 } // ignorado
      ],
      vinculos: [
        { natureza_alocacao: 'recebimento_cliente', valor_alocado: 5000, valor_taxa_retencao: 0 },
        { natureza_alocacao: 'repasse_comissao', valor_alocado: 950, valor_taxa_retencao: 50 }
      ]
    });

    // Assert
    expect(resumo.medidorCliente.valorEsperado).toBe(5000);
    expect(resumo.medidorCliente.status).toBe('conciliado');
    expect(resumo.medidorComissao.valorEsperado).toBe(1000);
    expect(resumo.medidorComissao.valorRecebidoLiquido).toBe(950);
    expect(resumo.medidorComissao.valorTaxasRetencoes).toBe(50);
    expect(resumo.medidorComissao.status).toBe('conciliado');
  });

  it('8. deve ignorar formas com entra_no_banco = false no Medidor 1 (nao_aplicavel quando 100% operadora)', () => {
    // Setup & Action
    const resumo = calcularResumoMedidoresViagem({
      locPagamentos: [
        { valor: 12000, entraNoBanco: false },
        { valor: 500, entraNoBanco: false }
      ],
      produtos: [{ status: 'emitido', comissao: 1200, rav: 0, markup: 0 }],
      vinculos: []
    });

    // Assert
    expect(resumo.medidorCliente.valorEsperado).toBe(0);
    expect(resumo.medidorCliente.status).toBe('nao_aplicavel');
    expect(resumo.medidorComissao.valorEsperado).toBe(1200);
    expect(resumo.medidorComissao.status).toBe('sem_entrada');
  });

  it('9. deve parsear extratos reais Santander (.xlsx), XP (.csv) e Getnet (.csv)', async () => {
    // Setup Santander .xlsx
    const xlsxBuf = buildSimpleXlsxBuffer([
      ['AGENCIA', '0435', 'CONTA', '130061089'],
      ['', '', '', ''],
      ['Data', 'Histórico', 'Documento', 'Valor (R$)', 'Saldo (R$)'],
      ['31/08/2026', 'PIX RECEBIDO  06374602000195', '', '13609.16', '90833.32'],
      ['03/06/2026', 'ANTECIPACAO GETNET', '5307204353', '930.8', '16933.17'],
      ['31/08/2026', 'PIX ENVIADO  EDSON', '', '-300', '70928.02']
    ]);

    // Setup XP .csv
    const xpCsv = [
      'Saldo; Periodo;',
      'R$ 4.344,16; 01/06/2026 at 31/08/2026',
      'Descrição; Data da transação; Status da transação; Valor;',
      'Pix recebido de Malta Viagens e Turismo Ltda;03/08/2026;Efetivada;R$ 10.000,00',
      'Pix enviado para Agaxtur;03/08/2026;Efetivada;-R$ 4.614,01',
      'Pix estornado;03/08/2026;Cancelada;R$ 500,00'
    ].join('\n');

    // Setup Getnet .csv
    const getnetCsv = [
      'Data;Bandeira;NSU;Valor Bruto;Taxa MDR;Valor Líquido;Status',
      '10/08/2026;VISA CREDITO;998877;R$ 2.000,00;R$ 64,00;R$ 1.936,00;Pago'
    ].join('\n');

    // Action
    const resXlsx = await parseXLSXBufferExtrato(xlsxBuf);
    const resXp = parseCSVExtrato(xpCsv);
    const resGetnet = parseCSVExtrato(getnetCsv);
    const infGetnet = inferirOrigemEPagador('ANTECIPACAO GETNET', 'Santander');

    // Assert
    expect(resXlsx.agencia).toBe('0435');
    expect(resXlsx.conta).toBe('130061089');
    expect(resXlsx.transacoes).toHaveLength(3);
    expect(resXlsx.transacoes[0].tipo).toBe('CREDITO');
    expect(resXlsx.transacoes[0].valor).toBe(13609.16);
    expect(resXlsx.transacoes[2].tipo).toBe('DEBITO');
    expect(resXlsx.transacoes[2].valor).toBe(300);

    expect(resXp.transacoes).toHaveLength(2); // ignorou Cancelada
    expect(resXp.transacoes[0].valor).toBe(10000);
    expect(resXp.transacoes[0].tipo).toBe('CREDITO');

    expect(resGetnet.transacoes).toHaveLength(1);
    expect(resGetnet.transacoes[0].valor).toBe(1936);
    expect(resGetnet.transacoes[0].valorTaxaOrigem).toBe(64);
    expect(infGetnet.alertaRepasseGetnet).toBe(true);
  });

  it('10. deve gerar hashes de deduplicação preservando 2 lançamentos iguais no mesmo dia e bloqueando reimportação', () => {
    // Setup
    const itens = [
      { data: '2026-08-10', tipo: 'CREDITO', valor: 500, descricao: 'PIX RECEBIDO JOAO' },
      { data: '2026-08-10', tipo: 'CREDITO', valor: 500, descricao: 'PIX RECEBIDO JOAO' }
    ];

    // Action
    const h1 = gerarHashesDeduplicacaoLote('conta-1', itens);
    const h2 = gerarHashesDeduplicacaoLote('conta-1', itens);

    // Assert
    expect(h1[0]).not.toBe(h1[1]); // 2 depósitos idênticos no mesmo dia mantidos
    expect(h1).toEqual(h2); // reimportação produz exatamente os mesmos hashes
  });

  it('11. deve lançar entrada manual e permitir vincular após estar como aguardando venda', async () => {
    // Setup
    const insertTxMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: 'tx-manual-1', data_transacao: '2026-08-15', valor: 2500, status: 'pendente' },
          error: null
        })
      })
    });
    const compMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
        })
      })
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'competencias_financeiras_fechadas') return { select: compMock().select };
      if (table === 'extratos_bancarios_transacoes') return { insert: insertTxMock };
      return {};
    });

    // Action
    const criada = await ConciliacaoService.lancarEntradaManual({
      dataTransacao: '2026-08-15',
      valor: 2500,
      contaBancariaId: 'conta-xp',
      contaNome: 'XP Empresas',
      origemTipo: 'cliente_direto',
      pagadorNome: 'Maria Oliveira',
      descricao: 'PIX sinal viagem Paris'
    });

    // Assert
    expect(criada.id).toBe('tx-manual-1');
    expect(insertTxMock).toHaveBeenCalledWith(expect.objectContaining({
      origem_lancamento: 'manual',
      origem_tipo: 'cliente_direto',
      pagador_nome: 'Maria Oliveira',
      valor: 2500
    }));
  });

  it('12. deve executar estorno cirúrgico de 1 vínculo devolvendo saldo para parcial', async () => {
    // Setup
    const deleteEqMock = vi.fn().mockResolvedValue({ error: null });
    const updateTxEqMock = vi.fn().mockResolvedValue({ error: null });
    const updateTxMock = vi.fn().mockReturnValue({ eq: updateTxEqMock });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockImplementation((cols: string) => {
            if (cols.includes('extrato_transacao_id')) {
              return {
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'vinc-1', extrato_transacao_id: 'tx-lote' },
                    error: null
                  })
                })
              };
            }
            return {
              eq: vi.fn().mockResolvedValue({
                data: [{ valor_alocado: 5000 }, { valor_alocado: 4000 }], // sobrou 9.000 de 15.000
                error: null
              })
            };
          }),
          delete: vi.fn().mockReturnValue({ eq: deleteEqMock })
        };
      }
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: 'tx-lote', data_transacao: '2026-08-15', valor: 15000 },
                error: null
              })
            })
          }),
          update: updateTxMock
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          })
        };
      }
      return {};
    });

    // Action
    await ConciliacaoService.removerVinculoVenda('vinc-1');

    // Assert
    expect(deleteEqMock).toHaveBeenCalledWith('id', 'vinc-1');
    expect(updateTxMock).toHaveBeenCalledWith(expect.objectContaining({
      status: 'parcial'
    }));
  });

  it('13. deve restringir movimentação na Conciliação apenas a perfis autorizados (Fernanda e Thiago)', () => {
    // Setup
    const thiago = { role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true };
    const fernanda = { role: 'financeiro', acesso_financeiro: true, acesso_conciliacao_movimentar: true };
    const outroFinanceiro = { role: 'financeiro', acesso_financeiro: true, acesso_conciliacao_movimentar: false };
    const adminSemFlag = { role: 'admin', acesso_financeiro: true };

    // Action & Assert
    expect(podeMovimentarConciliacao(thiago)).toBe(true);
    expect(podeMovimentarConciliacao(fernanda)).toBe(true);
    expect(podeMovimentarConciliacao(outroFinanceiro)).toBe(false);
    expect(podeMovimentarConciliacao(adminSemFlag)).toBe(false);
  });

  it('14. deve bloquear alterações em mês fechado e voltar a liberar após reabrirCompetencia', async () => {
    // Setup: primeiro fechado, depois reaberto
    let statusMes: 'fechado' | 'reaberto' = 'fechado';
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockImplementation(async () => ({
                data: { id: 'comp-1', ano_mes: '2026-08', status: statusMes },
                error: null
              }))
            })
          }),
          update: vi.fn().mockImplementation((payload: any) => ({
            eq: vi.fn().mockImplementation(async () => {
              statusMes = payload.status;
              return { error: null };
            })
          }))
        };
      }
      return {};
    });

    // Action & Assert 1: bloqueado enquanto fechado
    await expect(ConciliacaoService.verificarCompetenciaAberta('2026-08-15')).rejects.toThrow('está fechada');

    // Action & Assert 2: reabre e libera
    await ConciliacaoService.reabrirCompetencia('2026-08', 'Ajuste de comissão');
    await expect(ConciliacaoService.verificarCompetenciaAberta('2026-08-15')).resolves.toBeUndefined();
  });

  it('15. deve fatiar consultas .in(...) em blocos de até 45 itens ao importar 120+ transações e listar vínculos', async () => {
    // Setup
    const chamadasInImport: number[] = [];
    const chamadasInVinculos: number[] = [];
    const lote120 = Array.from({ length: 120 }, (_, idx) => ({
      id: `tx-${idx}`,
      data: '2026-08-10',
      descricao: `PIX RECEBIDO CLIENTE ${idx}`,
      tipo: 'CREDITO' as const,
      valor: 100 + idx
    }));

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          })
        };
      }
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockImplementation((_col: string, arr: string[]) => {
              chamadasInImport.push(arr.length);
              return Promise.resolve({ data: [], error: null });
            })
          }),
          insert: vi.fn().mockResolvedValue({ error: null })
        };
      }
      if (table === 'extratos_bancarios_lotes') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: 'lote-120' }, error: null })
            })
          })
        };
      }
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockImplementation((_col: string, arr: string[]) => {
              chamadasInVinculos.push(arr.length);
              return {
                order: vi.fn().mockResolvedValue({ data: [], error: null })
              };
            })
          })
        };
      }
      return {};
    });

    // Action
    const res = await ConciliacaoService.importarLoteExtrato('santander.xlsx', 'Santander', lote120, undefined, {
      contaBancariaId: 'conta-santander',
      contaNome: 'Santander'
    });
    await ConciliacaoService.listarVinculosVendas({ transacaoIds: lote120.map(t => t.id) });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.totalInserido).toBe(120);
    expect(chamadasInImport).toEqual([40, 40, 40]);
    expect(chamadasInVinculos).toEqual([45, 45, 30]);
  });

  it('16. deve bloquear importar, fechar mês, reverter e excluir entrada manual para usuários sem permissão', async () => {
    // Setup
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-leitura' },
      perfil: { id: 'user-leitura', nome: 'Somente Leitura', role: 'financeiro', acesso_financeiro: true, acesso_conciliacao_movimentar: false }
    });

    // Action & Assert
    const resImport = await ConciliacaoService.importarLoteExtrato('a.csv', 'XP', []);
    expect(resImport.sucesso).toBe(false);
    expect(resImport.erro).toContain('Permissão negada');
    await expect(ConciliacaoService.fecharCompetencia('2026-08', 'Teste')).rejects.toThrow('Permissão negada');
    await expect(ConciliacaoService.reverterConciliacao('tx-1')).rejects.toThrow('Permissão negada');
    await expect(ConciliacaoService.excluirEntradaManual('tx-1')).rejects.toThrow('Permissão negada');
  });

  it('17. deve permitir excluir entrada manual sem vínculos e bloquear exclusão de extrato importado ou com vínculos', async () => {
    // Setup
    const deleteEqMock = vi.fn().mockResolvedValue({ error: null });
    let origemAtual: 'manual' | 'extrato_importado' = 'manual';
    let temVinculo = false;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockImplementation(async () => ({
                data: { id: 'tx-m1', data_transacao: '2026-08-15', origem_lancamento: origemAtual },
                error: null
              }))
            })
          }),
          delete: vi.fn().mockReturnValue({ eq: deleteEqMock })
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          })
        };
      }
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              limit: vi.fn().mockImplementation(async () => ({
                data: temVinculo ? [{ id: 'v-1' }] : [],
                error: null
              }))
            })
          })
        };
      }
      return {};
    });

    // Action & Assert 1: exclui manual sem vínculos
    await ConciliacaoService.excluirEntradaManual('tx-m1');
    expect(deleteEqMock).toHaveBeenCalledWith('id', 'tx-m1');

    // Action & Assert 2: bloqueia manual com vínculo
    temVinculo = true;
    await expect(ConciliacaoService.excluirEntradaManual('tx-m1')).rejects.toThrow('Estorne os vínculos');

    // Action & Assert 3: bloqueia extrato importado
    temVinculo = false;
    origemAtual = 'extrato_importado';
    await expect(ConciliacaoService.excluirEntradaManual('tx-m1')).rejects.toThrow('Apenas entradas lançadas manualmente');
  });

  it('18. deve exportar CSV enriquecido com Origem, Pagador, Alocado, Saldo Livre e Vendas Vinculadas', () => {
    // Setup
    const lista: any[] = [
      {
        id: 'tx-csv-1',
        data_transacao: '2026-08-15',
        banco_origem: 'Santander',
        origem_lancamento: 'manual',
        origem_tipo: 'cliente_direto',
        pagador_nome: 'Carlos Silva',
        descricao: 'PIX entrada Orlando',
        documento: 'E2E99',
        valor: 5000,
        total_alocado: 3000,
        saldo_disponivel: 2000,
        status: 'parcial',
        vinculos_vendas: [
          {
            id: 'v1',
            extrato_transacao_id: 'tx-csv-1',
            viagem_id: 'viag-1',
            natureza_alocacao: 'recebimento_cliente',
            valor_alocado: 3000,
            valor_taxa_retencao: 0,
            viagem: { id: 'viag-1', codigo_ref: 'VIA-0101' }
          }
        ]
      }
    ];

    // Action
    const csv = ConciliacaoService.exportarRelatorioConciliacaoCSV(lista);

    // Assert
    expect(csv).toContain('Tipo de Origem;Pagador');
    expect(csv).toContain('Valor Alocado (R$);Saldo Livre (R$);Vendas Vinculadas');
    expect(csv).toContain('Manual');
    expect(csv).toContain('cliente_direto');
    expect(csv).toContain('Carlos Silva');
    expect(csv).toContain('3000,00');
    expect(csv).toContain('2000,00');
    expect(csv).toContain('VIA-0101 (Cliente: R$ 3000,00)');
  });

  it('19. deve bloquear justificarEntradaComCategoria quando a entrada já possui vínculo N:N', async () => {
    // Setup
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
    const updateMock = vi.fn();

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: 'tx-parcial', data_transacao: '2026-08-15' },
                error: null
              })
            })
          }),
          update: updateMock
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          })
        };
      }
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: [{ id: 'vinc-1' }], error: null })
            })
          })
        };
      }
      return {};
    });

    // Action & Assert
    await expect(
      ConciliacaoService.justificarEntradaComCategoria({
        transacaoId: 'tx-parcial',
        categoriaId: 'cat-1',
        categoriaNome: 'Transferência Entre Contas',
        observacao: 'Tentativa indevida'
      })
    ).rejects.toThrow('já possui vínculos com vendas');
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('20. deve pré-validar todas as entradas em vincularVendaAEntradas de forma atômica antes de inserir', async () => {
    // Setup: 1ª entrada válida, 2ª entrada em mês fechado -> nenhuma inserção deve ocorrer
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
    const insertMock = vi.fn().mockResolvedValue({ error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockImplementation((_col: string, id: string) => ({
              single: vi.fn().mockResolvedValue({
                data: id === 'tx-ok'
                  ? { id: 'tx-ok', data_transacao: '2026-09-10', valor: 1000, status: 'pendente', tipo: 'CREDITO' }
                  : { id: 'tx-fechada', data_transacao: '2026-08-10', valor: 1000, status: 'pendente', tipo: 'CREDITO' },
                error: null
              })
            }))
          })
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockImplementation((_col: string, anoMes: string) => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: anoMes === '2026-08' ? { id: 'comp-1', ano_mes: '2026-08', status: 'fechado' } : null,
                error: null
              })
            }))
          })
        };
      }
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: [], error: null })
          }),
          insert: insertMock
        };
      }
      return {};
    });

    // Action & Assert
    await expect(
      ConciliacaoService.vincularVendaAEntradas({
        viagemId: 'viag-1',
        naturezaAlocacao: 'recebimento_cliente',
        alocacoes: [
          { transacaoId: 'tx-ok', valorAlocado: 500 },
          { transacaoId: 'tx-fechada', valorAlocado: 500 }
        ]
      })
    ).rejects.toThrow('está fechada');
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('21. deve bloquear vínculo de transação DEBITO ou justificada como não-venda em vincularEntradaAVendas e vincularVendaAEntradas', async () => {
    // Setup
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
    let txMock: any = { id: 'tx-deb', data_transacao: '2026-09-10', valor: -500, status: 'pendente', tipo: 'DEBITO' };

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockImplementation(async () => ({ data: txMock, error: null }))
            })
          })
        };
      }
      if (table === 'fin_categorias_entrada_conciliacao') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { aguardando_venda: false }, error: null })
            })
          })
        };
      }
      return {};
    });

    // Action & Assert 1: DEBITO bloqueado em ambos os fluxos
    await expect(
      ConciliacaoService.vincularEntradaAVendas({
        transacaoId: 'tx-deb',
        alocacoes: [{ viagemId: 'viag-1', naturezaAlocacao: 'recebimento_cliente', valorAlocado: 500 }]
      })
    ).rejects.toThrow('Apenas entradas (créditos)');

    await expect(
      ConciliacaoService.vincularVendaAEntradas({
        viagemId: 'viag-1',
        naturezaAlocacao: 'recebimento_cliente',
        alocacoes: [{ transacaoId: 'tx-deb', valorAlocado: 500 }]
      })
    ).rejects.toThrow('Apenas entradas (créditos)');

    // Action & Assert 2: justificado não-venda (aguardando_venda = false) bloqueado
    txMock = {
      id: 'tx-just',
      data_transacao: '2026-09-10',
      valor: 500,
      status: 'justificado',
      tipo: 'CREDITO',
      categoria_entrada_id: 'cat-nao-venda',
      categoria_nao_venda: 'Repasse / Transferência Getnet'
    };

    await expect(
      ConciliacaoService.vincularEntradaAVendas({
        transacaoId: 'tx-just',
        alocacoes: [{ viagemId: 'viag-1', naturezaAlocacao: 'recebimento_cliente', valorAlocado: 500 }]
      })
    ).rejects.toThrow('classificada como não-venda');
  });

  it('22. deve bloquear conciliarComContaPagar em competência fechada', async () => {
    // Setup
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'tx-deb-1', data_transacao: '2026-08-20', valor: -800 },
                error: null
              })
            })
          })
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'comp-1', ano_mes: '2026-08', status: 'fechado' },
                error: null
              })
            })
          })
        };
      }
      return {};
    });

    // Action
    const res = await ConciliacaoService.conciliarComContaPagar({
      transacaoExtratoId: 'tx-deb-1',
      contaPagarId: 'cp-1'
    });

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.erro).toContain('está fechada');
  });

  it('23. deve exigir permissão e competência aberta nos métodos legados conciliarTransacao e justificarNaoVenda', async () => {
    // Setup 1: usuário sem permissão
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-leitura' },
      perfil: { id: 'user-leitura', role: 'financeiro', acesso_financeiro: true, acesso_conciliacao_movimentar: false }
    });

    // Action & Assert 1
    await expect(
      ConciliacaoService.conciliarTransacao({ transacaoId: 'tx-1', locPagamentoIds: ['loc-1'] })
    ).rejects.toThrow('Permissão negada');
    await expect(
      ConciliacaoService.justificarNaoVenda('tx-1', 'Outros', 'Obs')
    ).rejects.toThrow('Permissão negada');

    // Setup 2: usuário autorizado, mas competência fechada
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'tx-1', data_transacao: '2026-08-10' }, error: null })
            })
          })
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'c1', ano_mes: '2026-08', status: 'fechado' }, error: null })
            })
          })
        };
      }
      return {};
    });

    // Action & Assert 2
    await expect(
      ConciliacaoService.conciliarTransacao({ transacaoId: 'tx-1', locPagamentoIds: ['loc-1'] })
    ).rejects.toThrow('está fechada');
    await expect(
      ConciliacaoService.justificarNaoVenda('tx-1', 'Outros', 'Obs')
    ).rejects.toThrow('está fechada');
  });

  it('24. deve isolar totalPendenteEntradas sem somar débitos pendentes em calcularResumo', () => {
    // Setup
    const transacoes: any[] = [
      { id: 'c1', valor: 5000, tipo: 'CREDITO', status: 'pendente', total_alocado: 0 },
      { id: 'c2', valor: 3000, tipo: 'CREDITO', status: 'parcial', total_alocado: 1000 },
      { id: 'd1', valor: -2500, tipo: 'DEBITO', status: 'pendente', total_alocado: 0 }
    ];

    // Action
    const resumo = ConciliacaoService.calcularResumo(transacoes, []);

    // Assert
    expect(resumo.totalPendenteEntradas).toBe(7000); // 5000 + (3000 - 1000), sem os 2500 de débito
    expect(resumo.qtdPendenteEntradas).toBe(2);
    expect(resumo.totalPendenteExtrato).toBe(9500);
  });

  it('25. deve calcular e persistir total_conciliado e total_diferenca reais ao fecharCompetencia', async () => {
    // Setup
    (getSessaoAtual as any).mockResolvedValue({
      user: { id: 'user-admin' },
      perfil: { id: 'user-admin', role: 'admin', acesso_financeiro: true, acesso_conciliacao_movimentar: true }
    });
    const upsertMock = vi.fn().mockResolvedValue({ error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'extratos_bancarios_transacoes') {
        const res = {
          data: [
            { id: 't1', data_transacao: '2026-08-05', valor: 4000, tipo: 'CREDITO', status: 'conciliado' },
            { id: 't2', data_transacao: '2026-08-12', valor: 3000, tipo: 'CREDITO', status: 'parcial' },
            { id: 't3', data_transacao: '2026-08-18', valor: 1000, tipo: 'CREDITO', status: 'pendente' }
          ],
          error: null
        };
        const chain: any = {
          order: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          lte: vi.fn().mockResolvedValue(res)
        };
        return { select: vi.fn().mockReturnValue(chain) };
      }
      if (table === 'extratos_conciliacoes_vendas') {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockResolvedValue({
              data: [
                { extrato_transacao_id: 't1', valor_alocado: 4000, valor_taxa_retencao: 45 },
                { extrato_transacao_id: 't2', valor_alocado: 1200, valor_taxa_retencao: 15 }
              ],
              error: null
            })
          })
        };
      }
      if (table === 'competencias_financeiras_fechadas') {
        return { upsert: upsertMock };
      }
      return {};
    });

    // Action
    await ConciliacaoService.fecharCompetencia('2026-08', 'Fechamento completo');

    // Assert
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ano_mes: '2026-08',
        status: 'fechado',
        total_conciliado: 5200, // 4000 (conciliado) + 1200 (parcial alocado)
        total_diferenca: 60,    // 45 + 15 de taxas/retenções
        observacoes: 'Fechamento completo'
      }),
      { onConflict: 'ano_mes' }
    );
  });
});
