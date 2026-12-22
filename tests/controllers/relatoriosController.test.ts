import { describe, it, expect } from 'vitest';
import {
  calcularTaxaConversao,
  calcularTicketMedioPax,
  agruparVendasPorCategoriaProduto,
  gerarRankingConsultores,
  processarExtratoRecebimentos,
  calcularFaturamentoLucratividade,
  calcularOrigensLeads
} from '../../src/controllers/relatoriosController';
import { ViagensDivisoesService } from '../../src/services/viagensDivisoesService';
import { RelatoriosInteligenciaView } from '../../src/components/relatorios/inteligencia/RelatoriosInteligenciaView';

describe('RelatoriosController - Métricas Comerciais e Desempenho da Agência', () => {
  it('deve calcular taxa de conversão do funil de vendas com proteção contra divisão por zero', () => {
    // Setup & Action & Assert
    expect(calcularTaxaConversao(10, 4)).toBe(40.0);
    expect(calcularTaxaConversao(25, 8)).toBe(32.0);
    expect(calcularTaxaConversao(7, 3)).toBe(42.9); // Arredondamento com 1 casa decimal
    expect(calcularTaxaConversao(0, 0)).toBe(0);
    expect(calcularTaxaConversao(-5, 2)).toBe(0);
  });

  it('deve calcular ticket médio por viagem e por passageiro (PAX)', () => {
    // Setup
    const viagens = [
      { valor_total: 10000, passageiros: [{ nome: 'Pax 1' }, { nome: 'Pax 2' }] }, // 2 pax
      { valor_total: 6000, passageiros: [] }, // fallback 1 pax
      { valor_total: 8000, passageiros: [{ nome: 'Pax A' }] }, // 1 pax
    ];

    // Action
    const resultado = calcularTicketMedioPax(viagens);

    // Assert
    // Total Valor = 24.000 / 3 viagens = 8.000
    // Total Pax = 2 + 1 + 1 = 4 pax -> 24.000 / 4 = 6.000
    expect(resultado.ticketMedioViagem).toBe(8000);
    expect(resultado.ticketMedioPax).toBe(6000);
  });

  it('deve retornar ticket médio zerado para lista vazia de viagens', () => {
    // Setup & Action
    const res = calcularTicketMedioPax([]);

    // Assert
    expect(res.ticketMedioViagem).toBe(0);
    expect(res.ticketMedioPax).toBe(0);
  });

  it('deve agrupar faturamento por categoria de produto ignorando itens cancelados', () => {
    // Setup
    const produtos = [
      { tipo: 'Aéreo Internacional', valor_venda: 5000, status: 'emitido' },
      { tipo: 'Hotel Resort', valor_venda: 4000, status: 'emitido' },
      { tipo: 'Seguro Viagem', valor_venda: 500, status: 'emitido' },
      { tipo: 'Cruzeiro MSC', valor_venda: 6000, status: 'emitido' },
      { tipo: 'Passeio Ingresso', valor_venda: 800, status: 'emitido' }, // Outros
      { tipo: 'Aéreo Cancelado', valor_venda: 3000, status: 'cancelado' }, // Não deve somar
    ];

    // Action
    const categorias = agruparVendasPorCategoriaProduto(produtos);

    // Assert
    expect(categorias.Aereo.totalValor).toBe(5000);
    expect(categorias.Hospedagem.totalValor).toBe(4000);
    expect(categorias.Seguro.totalValor).toBe(500);
    expect(categorias.Cruzeiro.totalValor).toBe(6000);
    expect(categorias.Outros.totalValor).toBe(800);
    expect(categorias.Aereo.quantidade).toBe(1);
  });

  it('deve lidar com produtos nulos ou vazios no agrupamento de vendas por categoria', () => {
    // Setup & Action
    const categorias = agruparVendasPorCategoriaProduto(null as any);

    // Assert
    expect(categorias.Aereo.totalValor).toBe(0);
    expect(categorias.Hospedagem.totalValor).toBe(0);
    expect(categorias.Cruzeiro.totalValor).toBe(0);
    expect(categorias.Seguro.totalValor).toBe(0);
    expect(categorias.Outros.totalValor).toBe(0);
  });

  it('deve gerar ranking de consultores ordenado decrescentemente por faturamento total', () => {
    // Setup
    const viagens = [
      { consultor_id: 'c1', consultor_nome: 'Marinna Morena', valor_total: 50000, status: 'fechado' },
      { consultor_id: 'c2', consultor_nome: 'Guto Brassaroto', valor_total: 80000, status: 'fechado' },
      { consultor_id: 'c1', consultor_nome: 'Marinna Morena', valor_total: 40000, status: 'fechado' },
      { consultor_id: 'c3', consultor_nome: 'Maria Carvalho', valor_total: 20000, status: 'cancelado' }, // Não deve contar
    ];

    // Action
    const ranking = gerarRankingConsultores(viagens);

    // Assert
    expect(ranking).toHaveLength(2);
    // 1º lugar: Marinna (50k + 40k = 90k)
    expect(ranking[0].consultorNome).toBe('Marinna Morena');
    expect(ranking[0].totalVendas).toBe(90000);
    expect(ranking[0].totalViagens).toBe(2);

    // 2º lugar: Guto (80k)
    expect(ranking[1].consultorNome).toBe('Guto Brassaroto');
    expect(ranking[1].totalVendas).toBe(80000);
  });

  it('deve agrupar vendas sem consultor atribuído sob a agência geral', () => {
    // Setup - Vendas sem consultor
    const vendasAgencia = [
      { valor_total: 15000, status: 'fechado' } // consultor_id omitido
    ];

    // Action
    const ranking = gerarRankingConsultores(vendasAgencia);

    // Assert
    expect(ranking).toHaveLength(1);
    expect(ranking[0].consultorId).toBe('agencia');
    expect(ranking[0].consultorNome).toBe('Consultor Não Identificado');
    expect(ranking[0].totalVendas).toBe(15000);
  });

  it('deve processar extrato de recebimentos correlacionando produtos vinculados ao localizador (LOC)', () => {
    // Setup
    const viagens = [
      {
        id: 'v-100',
        codigo_ref: 'VIA-0100',
        destino: 'Paris',
        cliente: { nome: 'Carlos Drummond' },
        consultor_id: 'c-1',
        status: 'fechado',
        produtos: [
          { id: 'p-1', tipo: 'AÉREO', fornecedor: 'Air France', descricao: 'Voo GRU-CDG', codigo_reserva: 'AF9988', valor_venda: 5000 },
          { id: 'p-2', tipo: 'HOTEL', fornecedor: 'Accor', descricao: 'Hotel Paris', codigo_reserva: 'AF9988', valor_venda: 3500 },
          { id: 'p-3', tipo: 'TRANSFER', fornecedor: 'Receptivo VIP', descricao: 'Transfer CDG', codigo_reserva: 'TRF123', valor_venda: 600 }
        ]
      },
      {
        id: 'v-cancel',
        destino: 'Miami',
        status: 'cancelada',
        produtos: []
      }
    ];

    const locPagamentos = [
      {
        id: 'pag-1',
        viagem_id: 'v-100',
        codigo_localizador: 'AF9988',
        valor: 8500,
        created_at: '2026-09-12T10:00:00.000Z',
        formas_recebimento: { nome: 'Pix', icone: '⚡' }
      },
      {
        id: 'pag-2',
        viagem_id: 'v-100',
        codigo_localizador: 'TRF123',
        valor: 600,
        created_at: '2026-09-12T11:00:00.000Z',
        formas_recebimento: { nome: 'Cartão de Crédito', icone: '💳' }
      },
      {
        id: 'pag-cancel',
        viagem_id: 'v-cancel',
        codigo_localizador: 'LOC-CANC',
        valor: 2000
      }
    ];

    const consultores = [{ id: 'c-1', nome: 'Amanda Silva' }];

    // Action
    const extrato = processarExtratoRecebimentos(viagens, locPagamentos, consultores);

    // Assert
    // Deve ignorar viagem cancelada
    expect(extrato).toHaveLength(2);

    // Item 2 (pag-2): TRF123
    const itemTrf = extrato.find(i => i.codigoLocalizador === 'TRF123');
    expect(itemTrf).toBeDefined();
    expect(itemTrf?.clienteNome).toBe('Carlos Drummond');
    expect(itemTrf?.formaRecebimentoNome).toBe('Cartão de Crédito');
    expect(itemTrf?.valor).toBe(600);
    expect(itemTrf?.produtosVinculados).toHaveLength(1);
    expect(itemTrf?.produtosVinculados[0].fornecedor).toBe('Receptivo VIP');

    // Item 1 (pag-1): AF9988 com 2 produtos vinculados
    const itemAf = extrato.find(i => i.codigoLocalizador === 'AF9988');
    expect(itemAf).toBeDefined();
    expect(itemAf?.formaRecebimentoNome).toBe('Pix');
    expect(itemAf?.valor).toBe(8500);
    expect(itemAf?.produtosVinculados).toHaveLength(2);
    expect(itemAf?.produtosVinculados[0].tipo).toBe('AÉREO');
    expect(itemAf?.produtosVinculados[1].tipo).toBe('HOTEL');
    expect(itemAf?.dataFormatada).toBe('12/09/2026');
  });
});

describe('RelatoriosController - Faturamento e Lucratividade com Filtro de Produto e RAV', () => {
  // Setup padrão para os testes
  const mockViagens = [
    {
      id: 'v-1',
      valor_total: 10000,
      produtos: [
        {
          id: 'p-1',
          tipo: 'AÉREO',
          valor_venda: 6000,
          taxa: 200,
          comissao: 400,
          markup: 100,
          rav: 500, // 500 * 0.88 = 440
          status: 'emitido'
        },
        {
          id: 'p-2',
          tipo: 'HOTEL',
          valor_venda: 4000,
          taxa: 50,
          comissao: 300,
          markup: 150,
          rav: 0,
          status: 'emitido'
        }
      ]
    },
    {
      id: 'v-2',
      valor_total: 8000,
      produtos: [
        {
          id: 'p-3',
          tipo: 'CRUZEIRO',
          valor_venda: 8000,
          taxa: 300,
          comissao: 800,
          markup: 200,
          rav: 1000, // 1000 * 0.88 = 880
          status: 'emitido'
        },
        {
          id: 'p-cancel',
          tipo: 'SEGURO',
          valor_venda: 500,
          taxa: 10,
          comissao: 100,
          markup: 0,
          rav: 0,
          status: 'cancelado' // Deve ser ignorado
        }
      ]
    }
  ];

  const mockLocPagamentos = [
    {
      viagem_id: 'v-1',
      valor: 200,
      formas_recebimento: { nome: 'DESCONTO' }
    },
    {
      viagem_id: 'v-2',
      valor: 100,
      formas_recebimento: { nome: 'PREJUÍZO' }
    }
  ];

  it('deve consolidar faturamento e lucro total sem filtros (todos os produtos e RAV = todos)', () => {
    // Setup
    const filtros = { tipoProduto: 'todos', filtroRav: 'todos' as const };

    // Action
    const resultado = calcularFaturamentoLucratividade(mockViagens, mockLocPagamentos, filtros);

    // Assert
    // Faturamento Bruto: (10000 + 8000) - (200 + 100) = 17700
    expect(resultado.faturamentoBruto).toBe(17700);
    // Taxas: 200 + 50 + 300 = 550
    expect(resultado.taxasTotal).toBe(550);
    // Comissão: 400 + 300 + 800 = 1500
    expect(resultado.comissaoTotal).toBe(1500);
    // Markup: 100 + 150 + 200 = 450
    expect(resultado.markupTotal).toBe(450);
    // RAV: 440 + 0 + 880 = 1320
    expect(resultado.ravTotal).toBe(1320);
    // Rentabilidade Total: (1500 + 450 + 1320) - 300 = 2970
    expect(resultado.lucroLiquidoReal).toBe(2970);
    // Margem Média: round((2970 / 17700) * 100) = round(16.7796%) = 17%
    expect(resultado.margemMedia).toBe(17);
    // Categorias: AÉREO, HOTEL, CRUZEIRO
    expect(resultado.categorias).toHaveLength(3);
    const catAereo = resultado.categorias.find(c => c.tipo === 'AÉREO');
    expect(catAereo).toBeDefined();
    expect(catAereo?.faturamento).toBe(6000);
    expect(catAereo?.rav).toBe(440);
    expect(catAereo?.lucro).toBe(400 + 100 + 440); // 940
  });

  it('deve filtrar faturamento e lucratividade por tipo de produto específico', () => {
    // Setup
    const filtros = { tipoProduto: 'HOTEL', filtroRav: 'todos' as const };

    // Action
    const resultado = calcularFaturamentoLucratividade(mockViagens, mockLocPagamentos, filtros);

    // Assert
    // Apenas produto HOTEL: valor_venda = 4000
    expect(resultado.faturamentoBruto).toBe(4000);
    expect(resultado.taxasTotal).toBe(50);
    expect(resultado.comissaoTotal).toBe(300);
    expect(resultado.markupTotal).toBe(150);
    expect(resultado.ravTotal).toBe(0);
    // Lucro: 300 + 150 = 450
    expect(resultado.lucroLiquidoReal).toBe(450);
    expect(resultado.categorias).toHaveLength(1);
    expect(resultado.categorias[0].tipo).toBe('HOTEL');
  });

  it('deve filtrar faturamento e lucratividade por RAV <> 0 (apenas com RAV)', () => {
    // Setup
    const filtros = { tipoProduto: 'todos', filtroRav: 'com_rav' as const };

    // Action
    const resultado = calcularFaturamentoLucratividade(mockViagens, mockLocPagamentos, filtros);

    // Assert
    // Produtos com RAV: AÉREO (6000) e CRUZEIRO (8000) -> total venda = 14000
    expect(resultado.faturamentoBruto).toBe(14000);
    expect(resultado.taxasTotal).toBe(200 + 300); // 500
    expect(resultado.comissaoTotal).toBe(400 + 800); // 1200
    expect(resultado.markupTotal).toBe(100 + 200); // 300
    expect(resultado.ravTotal).toBe(440 + 880); // 1320
    expect(resultado.lucroLiquidoReal).toBe(1200 + 300 + 1320); // 2820
    expect(resultado.categorias).toHaveLength(2);
    expect(resultado.categorias.map(c => c.tipo).sort()).toEqual(['AÉREO', 'CRUZEIRO'].sort());
  });

  it('deve filtrar faturamento e lucratividade por RAV = 0 (sem RAV)', () => {
    // Setup
    const filtros = { tipoProduto: 'todos', filtroRav: 'sem_rav' as const };

    // Action
    const resultado = calcularFaturamentoLucratividade(mockViagens, mockLocPagamentos, filtros);

    // Assert
    // Produtos sem RAV: apenas HOTEL (4000)
    expect(resultado.faturamentoBruto).toBe(4000);
    expect(resultado.ravTotal).toBe(0);
    expect(resultado.categorias).toHaveLength(1);
    expect(resultado.categorias[0].tipo).toBe('HOTEL');
  });

  it('deve combinar filtro de produto e filtro de RAV com precisão', () => {
    // Setup - Filtro de AÉREO com sem_rav (não existe no mock, pois AÉREO tem RAV=500)
    const filtros = { tipoProduto: 'AÉREO', filtroRav: 'sem_rav' as const };

    // Action
    const resultado = calcularFaturamentoLucratividade(mockViagens, mockLocPagamentos, filtros);

    // Assert
    expect(resultado.faturamentoBruto).toBe(0);
    expect(resultado.lucroLiquidoReal).toBe(0);
    expect(resultado.categorias).toHaveLength(0);
  });

  it('deve retornar zeros com segurança para listas vazias ou nulas', () => {
    // Setup & Action
    const resultado = calcularFaturamentoLucratividade([], [], { tipoProduto: 'todos', filtroRav: 'todos' });

    // Assert
    expect(resultado.faturamentoBruto).toBe(0);
    expect(resultado.taxasTotal).toBe(0);
    expect(resultado.comissaoTotal).toBe(0);
    expect(resultado.markupTotal).toBe(0);
    expect(resultado.ravTotal).toBe(0);
    expect(resultado.lucroLiquidoReal).toBe(0);
    expect(resultado.margemMedia).toBe(0);
    expect(resultado.categorias).toHaveLength(0);
  });

  it('deve ponderar corretamente venda e RAV nas fatias de parcerias entre consultores', () => {
    // Setup
    const viagemDividida = {
      id: 'via-split-99',
      consultor_id: 'c-titular',
      valor_total: 10000,
      divisoes: [
        { consultor_id: 'c-titular', percentual: 60, percentual_rav: 40, is_titular: true },
        { consultor_id: 'c-parceiro', percentual: 40, percentual_rav: 60, is_titular: false }
      ],
      produtos: [
        { tipo: 'Aéreo', valor_venda: 6000, rav: 1000 },
        { tipo: 'Hotel', valor_venda: 4000, rav: 500 }
      ]
    };
    const totalRav = 1500;

    // Action
    const fatiaVendaTitular = ViagensDivisoesService.calcularParticipacaoConsultor(viagemDividida, 'c-titular');
    const fatiaVendaParceiro = ViagensDivisoesService.calcularParticipacaoConsultor(viagemDividida, 'c-parceiro');
    const fatiaRavTitular = ViagensDivisoesService.calcularParticipacaoRavConsultor(viagemDividida, 'c-titular');
    const fatiaRavParceiro = ViagensDivisoesService.calcularParticipacaoRavConsultor(viagemDividida, 'c-parceiro');

    const vendaTitular = viagemDividida.valor_total * fatiaVendaTitular;
    const vendaParceiro = viagemDividida.valor_total * fatiaVendaParceiro;
    const ravTitular = totalRav * fatiaRavTitular;
    const ravParceiro = totalRav * fatiaRavParceiro;

    // Assert
    expect(vendaTitular).toBe(6000);
    expect(vendaParceiro).toBe(4000);
    expect(ravTitular).toBe(600);
    expect(ravParceiro).toBe(900);
    expect(vendaTitular + vendaParceiro).toBe(viagemDividida.valor_total);
    expect(ravTitular + ravParceiro).toBe(totalRav);
  });

  it('deve calcular métricas de origem de leads incluindo faturamento, rentabilidade e conversão', () => {
    // Setup
    const orcamentos = [
      { id: 'o-1', origem: 'Instagram', subStatus: 'ACEITO', valorViagem: 12000, destino: 'Orlando' },
      { id: 'o-2', origem: 'Instagram', subStatus: 'DESISTENCIA', valorProposta: 8000, destino: 'Paris' },
      { id: 'o-3', origem: 'WhatsApp', subStatus: 'ACEITO', valorViagem: 5000, rentabilidade: 950, destino: 'Fortaleza' },
      { id: 'o-4', origem: 'Google', subStatus: 'EM_ANDAMENTO', valorProposta: 15000, destino: 'Nova York' },
      { id: 'o-5', origem: 'Canal Novo', subStatus: 'ACEITO', valorViagem: 4000, rentabilidade: 600, destino: 'Lisboa' } // cai em Outros
    ];

    const viagens = [
      {
        id: 'via-1',
        orcamento_id: 'o-1',
        origem: 'Instagram',
        destino: 'Orlando',
        status: 'fechado',
        produtos: [
          { tipo: 'Aéreo', comissao: 400, markup: 200, rav: 0 },
          { tipo: 'Hotel', comissao: 600, markup: 800, rav: 0 }
        ]
      }
    ];

    // Action
    const stats = calcularOrigensLeads(orcamentos, viagens);

    // Assert
    // Instagram: 2 leads (1 ganho, 1 perda) -> 50% conversão. Faturamento: 12.000. Rentabilidade: 400 + 200 + 600 + 800 = 2.000
    expect(stats['Instagram'].count).toBe(2);
    expect(stats['Instagram'].won).toBe(1);
    expect(stats['Instagram'].lost).toBe(1);
    expect(stats['Instagram'].conversao).toBe(50);
    expect(stats['Instagram'].revenue).toBe(12000);
    expect(stats['Instagram'].rentabilidade).toBe(2000);
    expect(stats['Instagram'].ticketMedio).toBe(12000);

    // WhatsApp: 1 lead ganho com rentabilidade direta no orçamento de 950
    expect(stats['WhatsApp'].count).toBe(1);
    expect(stats['WhatsApp'].won).toBe(1);
    expect(stats['WhatsApp'].revenue).toBe(5000);
    expect(stats['WhatsApp'].rentabilidade).toBe(950);
    expect(stats['WhatsApp'].conversao).toBe(100);

    // Outros (Canal Novo): 1 lead ganho com rentabilidade direta de 600
    expect(stats['Outros'].count).toBe(1);
    expect(stats['Outros'].won).toBe(1);
    expect(stats['Outros'].rentabilidade).toBe(600);
  });

  it('deve conter a coluna Rentabilidade posicionada entre Faturamento Realizado e Tíquete Médio no HTML e no CSV', () => {
    // Setup
    const data = {
      orcamentos: [
        { id: 'orc-1', origem: 'Instagram', subStatus: 'ACEITO', valorViagem: 10000, rentabilidade: 1800 }
      ],
      viagens: []
    };

    // Action
    const html = RelatoriosInteligenciaView.renderOrigens(data);
    const csv = RelatoriosInteligenciaView.appendCsvContent('origens', data, {} as any);

    // Assert
    // No HTML da tabela: Faturamento Realizado antes de Rentabilidade, e Rentabilidade antes de Tíquete Médio
    expect(html).toContain('<th class="p-3">Faturamento Realizado</th>');
    expect(html).toContain('<th class="p-3">Rentabilidade</th>');
    expect(html).toContain('<th class="p-3">Tíquete Médio</th>');
    const idxFatTh = html.indexOf('<th class="p-3">Faturamento Realizado</th>');
    const idxRentTh = html.indexOf('<th class="p-3">Rentabilidade</th>');
    const idxTiqTh = html.indexOf('<th class="p-3">Tíquete Médio</th>');
    expect(idxFatTh).toBeLessThan(idxRentTh);
    expect(idxRentTh).toBeLessThan(idxTiqTh);

    // No CSV: cabeçalho com coluna Rentabilidade (R$) entre Receita e Tíquete Médio
    expect(csv).toContain('Receita Realizada (R$);Rentabilidade (R$);Tiquete Medio (R$)');
    expect(csv).toContain('"Instagram";1;1;"100%";10000,00;1800,00;10000,00');
  });

  it('deve ratear faturamento e comissão proporcionalmente para consultor com participação em viagens divididas', () => {
    // Setup
    const viagens = [
      {
        id: 'via-individual',
        consultor_id: 'c-guto',
        valor_total: 10000,
        status: 'fechado',
        divisoes: [],
        produtos: [
          { tipo: 'Hotel', valor_venda: 10000, taxa: 0, comissao: 1000, markup: 0, rav: 0 }
        ]
      },
      {
        id: 'via-dividida',
        consultor_id: 'c-marinna',
        valor_total: 20000,
        status: 'fechado',
        divisoes: [
          { consultor_id: 'c-marinna', percentual: 50, percentual_rav: 50 },
          { consultor_id: 'c-guto', percentual: 50, percentual_rav: 50 }
        ],
        produtos: [
          { tipo: 'Pacote', valor_venda: 20000, taxa: 0, comissao: 2000, markup: 500, rav: 0 }
        ]
      }
    ];

    // Action - Guto filtrado
    const resGuto = calcularFaturamentoLucratividade(viagens, [], { consultorId: 'c-guto' });

    // Assert
    // Guto deve receber 100% da viagem individual (10.000 venda, 1.000 comissao)
    // + 50% da viagem dividida (10.000 venda, 1.000 comissao, 250 markup)
    // Total Venda = 20.000 | Total Comissão = 2.000 | Total Markup = 250 | Rentabilidade = 2.250
    expect(resGuto.faturamentoBruto).toBe(20000);
    expect(resGuto.comissaoTotal).toBe(2000);
    expect(resGuto.markupTotal).toBe(250);
    expect(resGuto.lucroLiquidoReal).toBe(2250);
  });
});



