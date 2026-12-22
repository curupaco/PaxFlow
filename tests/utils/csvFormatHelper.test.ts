import { describe, it, expect } from 'vitest';
import { formatarNumeroCsvPtBr, gerarCsvContasPagar, gerarCsvDreConsolidado } from '../../src/utils/csvFormatHelper';
import { RelatoriosFinanceiroView } from '../../src/components/relatorios/financeiro/RelatoriosFinanceiroView';
import { RelatoriosComercialView } from '../../src/components/relatorios/comercial/RelatoriosComercialView';
import { RelatoriosInteligenciaView } from '../../src/components/relatorios/inteligencia/RelatoriosInteligenciaView';
import { RelatoriosOperacoesView } from '../../src/components/relatorios/operacoes/RelatoriosOperacoesView';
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

  it('deve exportar DRE consolidado no padrão PT-BR com ponto e vírgula, vírgula decimal e totalização', () => {
    // Setup
    const grupos = [
      {
        nome: 'Despesas "Fixas"; Sede',
        previsto: 1500.5,
        atrasado: 100.25,
        realizado: 1000.25,
        variacao: 500.25,
        percentualExecutado: 66.7
      },
      {
        nome: 'Custos Operacionais',
        previsto: 500.0,
        atrasado: 0,
        realizado: 500.0,
        variacao: 0,
        percentualExecutado: 100.0
      }
    ];

    // Action
    const csv = gerarCsvDreConsolidado(grupos, 'Dezembro/2026');

    // Assert
    expect(csv).toContain('"Demonstrativo de Resultado (DRE)";"Dezembro/2026"');
    expect(csv).toContain('Macro Grupo de Custo;Previsto / Orçado (R$);Em Atraso (R$);Realizado / Pago (R$);Diferença / Saldo (R$);Executado (%)');
    expect(csv).toContain('"Despesas ""Fixas""; Sede";1500,50;100,25;1000,25;500,25;"66,7%"');
    expect(csv).toContain('"Custos Operacionais";500,00;0,00;500,00;0,00;"100,0%"');
    expect(csv).toContain('"CONSOLIDADO TOTAL";2000,50;100,25;1500,25;500,25;"75,0%"');
    expect(csv).not.toContain('1500.5');
  });

  it('deve exportar embarques e satisfação com filtros ativos e escape de aspas duplas', () => {
    // Setup
    const data: any = {
      viagens: [
        {
          id: 'v1',
          consultor_id: 'c1',
          destino: 'Orlando "Disney"',
          localizador: 'LOC"1"',
          status: 'fechado',
          data_ida: '2026-12-20',
          cliente: { id: 'cli1', nome: 'João "Silva"', telefone: '11999999999' },
          produtos: [{ tipo: 'Aéreo "VIP"', localizador: 'ABC"123"', data_embarque: '2026-12-20' }]
        }
      ]
    };
    const ctxEmb: any = {
      dataInicio: '2026-12-01',
      dataFim: '2026-12-31',
      consultorIdFilter: 'c1',
      consultores: [{ id: 'c1', nome: 'Ana "Consultora"' }],
      clientes: [],
      viagens: data.viagens,
      lembretes: [],
      tiposProduto: [],
      contatosEmbarque: [],
      filtroContatoEmbarque: 'todos',
      feedbacksNps: []
    };
    const ctxSat: any = {
      ...ctxEmb,
      satisfacaoFiltroCategoria: 'promotores',
      satisfacaoBuscaTexto: 'Disney',
      feedbacksNps: [
        {
          id: 'nps1',
          viagem_id: 'v1',
          cliente_id: 'cli1',
          consultor_id: 'c1',
          nps_rating: 10,
          comentarios: 'Viagem "excelente"!',
          created_at: '2026-12-21T10:00:00Z'
        },
        {
          id: 'nps2',
          viagem_id: 'v1',
          cliente_id: 'cli1',
          consultor_id: 'c1',
          nps_rating: 4,
          comentarios: 'Detrator fora do filtro',
          created_at: '2026-12-21T10:00:00Z'
        }
      ]
    };

    // Action
    const csvEmb = RelatoriosOperacoesView.appendCsvContent('embarques', data, ctxEmb) || '';
    const csvSat = RelatoriosOperacoesView.appendCsvContent('satisfacao', data, ctxSat) || '';

    // Assert
    expect(csvEmb).toContain('"20/12/2026";"João ""Silva""";"11999999999";"Orlando ""Disney""";"✈️ Voo (Ida)";"S/ LOC";"Ana ""Consultora""";"Não";"Pendente"');
    expect(csvSat).toContain('10;"PROMOTOR";"João ""Silva""";"11999999999";"Orlando ""Disney""";"Ana ""Consultora""";"Viagem ""excelente""!";"21/12/2026"');
    expect(csvSat).not.toContain('Detrator fora do filtro');
  });
});
