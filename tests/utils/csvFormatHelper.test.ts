import { describe, it, expect } from 'vitest';
import { formatarNumeroCsvPtBr, gerarCsvContasPagar } from '../../src/utils/csvFormatHelper';
import { RelatoriosFinanceiroView } from '../../src/components/relatorios/financeiro/RelatoriosFinanceiroView';
import { RelatoriosComercialView } from '../../src/components/relatorios/comercial/RelatoriosComercialView';
import { RelatoriosInteligenciaView } from '../../src/components/relatorios/inteligencia/RelatoriosInteligenciaView';
import { CampanhasService } from '../../src/services/campanhasService';

describe('Padronização CSV PT-BR (1234,56)', () => {
  it('deve formatar números no padrão brasileiro sem separador de milhar e com vírgula decimal', () => {
    // Setup & Action & Assert
    expect(formatarNumeroCsvPtBr(1234.56)).toBe('1234,56');
    expect(formatarNumeroCsvPtBr(1234.5)).toBe('1234,50');
    expect(formatarNumeroCsvPtBr(1000)).toBe('1000,00');
    expect(formatarNumeroCsvPtBr(-987.65)).toBe('-987,65');
    expect(formatarNumeroCsvPtBr(0)).toBe('0,00');
    expect(formatarNumeroCsvPtBr(null)).toBe('0,00');
    expect(formatarNumeroCsvPtBr(undefined)).toBe('0,00');
    expect(formatarNumeroCsvPtBr(Number.NaN)).toBe('0,00');
  });

  it('deve exportar Contas a Pagar com valores nominais e pagos usando vírgula decimal (nunca ponto)', () => {
    // Setup
    const contas: any[] = [
      {
        id: 'cp-1',
        data_vencimento: '2026-12-10',
        data_vencimento_operacional: '2026-12-10',
        data_pagamento: '2026-12-10',
        favorecido: 'Fornecedor Teste',
        descricao: 'Hospedagem Grupo',
        tipo_custo: { nome: 'Custo Operacional' },
        categoria: { nome: 'Hotelaria' },
        valor_nominal: 1234.56,
        valor_pago: 1200.5,
        status: 'pago'
      },
      {
        id: 'cp-2',
        data_vencimento: '2026-12-15',
        favorecido: 'Cia Aérea',
        descricao: 'Emissão',
        valor_nominal: 500,
        valor_pago: undefined,
        status: 'pendente'
      }
    ];

    // Action
    const csv = gerarCsvContasPagar(contas);

    // Assert
    expect(csv).toContain(';1234,56;1200,50;pago');
    expect(csv).toContain(';500,00;0,00;pendente');
    expect(csv).not.toContain('1234.56');
    expect(csv).not.toContain('1200.5');
  });

  it('deve exportar abas financeiras (faturamento, perdas, auditoria) com vírgula decimal', () => {
    // Setup
    const data: any = {
      viagens: [
        {
          id: 'v1',
          valor_total: 1234.56,
          status: 'fechado',
          processo_conferido: true,
          cliente: { nome: 'Ana' },
          destino: 'Paris',
          produtos: [
            { tipo: 'Hotel', valor_venda: 1234.56, taxa: 34.56, comissao: 123.45, markup: 50.1, rav: 10.25 }
          ]
        }
      ],
      locPagamentos: [
        { viagem_id: 'v1', valor: 1000.5, formas_recebimento: { nome: 'PIX' } }
      ],
      locConferencias: [],
      orcamentos: [
        { nome_cliente: 'Bruno', destino: 'Roma', subStatus: 'DESISTENCIA', valorProposta: 4321.98, tags: [] }
      ]
    };
    const ctx: any = { filtroFaturamentoProduto: 'todos', filtroFaturamentoRav: 'todos', consultorIdFilter: 'todos' };

    // Action
    const csvFat = RelatoriosFinanceiroView.appendCsvContent('faturamento', data, ctx) || '';
    const csvPerdas = RelatoriosFinanceiroView.appendCsvContent('perdas', data, ctx) || '';
    const csvAud = RelatoriosFinanceiroView.appendCsvContent('auditoria', data, ctx) || '';

    // Assert
    expect(csvFat).toContain(';1234,56;34,56;123,45;50,10;9,02;182,57;');
    expect(csvFat).not.toContain('1234.56');
    expect(csvPerdas).toContain(';"Roma";4321,98;');
    expect(csvPerdas).not.toContain('4321.98');
    expect(csvAud).toContain('"Faturamento Comercial";"Consolidado";"-";1234,56');
    expect(csvAud).toContain('"Total Recebido";"Consolidado";"-";1000,50');
    expect(csvAud).toContain('"Saldo Pendente";"Consolidado";"-";234,06');
  });

  it('deve exportar desempenho comercial, previsões/origens e campanhas com vírgula decimal', () => {
    // Setup
    const data: any = {
      orcamentos: [
        { id: 'o1', consultor_id: 'c1', origem: 'Instagram', status: 'SOLICITADO', subStatus: 'ACEITO', valorProposta: 1234.56, valorViagem: 1234.56, rentabilidade: 234.56 }
      ],
      viagens: [
        {
          id: 'v1',
          consultor_id: 'c1',
          valor_total: 1234.56,
          status: 'fechado',
          divisoes: [],
          produtos: [{ rav: 98.76 }]
        }
      ],
      locPagamentos: []
    };
    const ctxComercial: any = {
      consultores: [{ id: 'c1', nome: 'Carlos' }],
      consultorIdFilter: 'todos'
    };
    const ctxInteligencia: any = {
      perfil: { role: 'admin' },
      consultorIdFilter: 'todos'
    };

    // Action
    const csvDesemp = RelatoriosComercialView.appendCsvContent('desempenho', data, ctxComercial) || '';
    const csvPrev = RelatoriosInteligenciaView.appendCsvContent('previsoes', data, ctxInteligencia) || '';
    const csvCamp = CampanhasService.gerarCsv([
      {
        registroId: 'v1',
        tipo: 'viagem',
        origemLead: 'Instagram',
        clienteNome: 'Maria',
        clienteTelefone: '11999999999',
        destino: 'Lisboa',
        tipoDestino: 'internacional',
        dataReferencia: '2026-12-01',
        valor: 2345.67,
        consultorNome: 'Carlos',
        statusOuEtapa: 'fechado',
        fornecedores: []
      }
    ]);

    // Assert
    expect(csvDesemp).toContain(';1234,56;98,76');
    expect(csvPrev).toContain('Solicitado;1234,56;15%;185,18');
    expect(csvCamp).toContain(';"2345,67";');
    expect(csvCamp).not.toContain('2345.67');
  });
});
