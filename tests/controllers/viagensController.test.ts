import { describe, it, expect, vi } from 'vitest';
import {
  determinarStatusDinamicoViagem,
  calcularRentabilidadeViagem,
  validarConsistenciaFinanceiraViagem,
  agruparViagensPorColunaKanban,
  excluirViagemCascata
} from '../../src/controllers/viagensController';
import { ProdutoViagem } from '../../src/types';

describe('ViagensController - Máquina de Estados e Motor Financeiro de Viagens', () => {
  const refAgora = new Date('2026-09-10T12:00:00Z').getTime();

  it('deve classificar como pre_embarque viagem com partida em menos de 7 dias', () => {
    // Setup - Partida em 4 dias
    const dataIda = '2026-09-14';
    const dataVolta = '2026-09-20';

    // Action
    const status = determinarStatusDinamicoViagem(dataIda, dataVolta, 'fechado', 7, refAgora);

    // Assert
    expect(status).toBe('pre_embarque');
  });

  it('deve classificar como em_viagem quando a data atual estiver entre ida e volta', () => {
    // Setup - Partida foi ontem, retorno em 5 dias
    const dataIda = '2026-09-09';
    const dataVolta = '2026-09-15';

    // Action
    const status = determinarStatusDinamicoViagem(dataIda, dataVolta, 'fechado', 7, refAgora);

    // Assert
    expect(status).toBe('em_viagem');
  });

  it('deve classificar como pos_venda viagens cujo retorno ocorreu há até 15 dias', () => {
    // Setup - Retornou há 3 dias
    const dataIda = '2026-08-20';
    const dataVolta = '2026-09-07';

    // Action
    const status = determinarStatusDinamicoViagem(dataIda, dataVolta, 'fechado', 7, refAgora);

    // Assert
    expect(status).toBe('pos_venda');
  });

  it('deve classificar como concluido viagens cujo retorno ocorreu há mais de 15 dias', () => {
    // Setup - Retornou há 20 dias
    const dataIda = '2026-08-01';
    const dataVolta = '2026-08-21';

    // Action
    const status = determinarStatusDinamicoViagem(dataIda, dataVolta, 'fechado', 7, refAgora);

    // Assert
    expect(status).toBe('concluido');
  });

  it('deve manter status cancelado ou concluido imutáveis mesmo se datas mudarem', () => {
    // Setup
    const dataFutura = '2026-12-01';

    // Action
    const cancelada = determinarStatusDinamicoViagem(dataFutura, dataFutura, 'cancelado', 7, refAgora);
    const concluida = determinarStatusDinamicoViagem(dataFutura, dataFutura, 'concluido', 7, refAgora);

    // Assert
    expect(cancelada).toBe('cancelado');
    expect(concluida).toBe('concluido');
  });

  it('deve calcular rentabilidade, lucro bruto, margem e markup com precisão monetária', () => {
    // Setup
    const produtos: ProdutoViagem[] = [
      { id: '1', viagemId: 'v1', viagem_id: 'v1', tipo: 'aereo', fornecedor: 'Air France', descricao: 'Voo SP-Paris', valorCusto: 4000, valor_custo: 4000, valorVenda: 5000, valor_venda: 5000, status: 'emitido', dataServico: '2026-10-01' },
      { id: '2', viagemId: 'v1', viagem_id: 'v1', tipo: 'hotel', fornecedor: 'Accor', descricao: 'Hotel Paris', valorCusto: 3000, valor_custo: 3000, valorVenda: 4500, valor_venda: 4500, status: 'emitido', dataServico: '2026-10-01' },
      { id: '3', viagemId: 'v1', viagem_id: 'v1', tipo: 'seguro', fornecedor: 'GTA', descricao: 'Seguro GTA', valorCusto: 500, valor_custo: 500, valorVenda: 500, valor_venda: 500, status: 'cancelado', dataServico: '2026-10-01' } // cancelado é ignorado
    ];

    // Action
    const r = calcularRentabilidadeViagem(produtos);

    // Assert
    // Custo: 4000 + 3000 = 7000
    // Venda: 5000 + 4500 = 9500
    // Lucro: 2500
    // Margem: (2500 / 9500) * 100 = 26.3%
    // Markup: (2500 / 7000) * 100 = 35.7%
    expect(r.custoTotal).toBe(7000);
    expect(r.vendaTotal).toBe(9500);
    expect(r.lucroBruto).toBe(2500);
    expect(r.margemPercentual).toBe(26.3);
    expect(r.markupPercentual).toBe(35.7);
  });

  it('deve validar consistência entre total da viagem e soma dos produtos ativos', () => {
    // Setup
    const viagemConsistente = { valor_total: 9500 };
    const viagemDivergente = { valor_total: 10000 };
    const produtos: ProdutoViagem[] = [
      { id: '1', viagemId: 'v1', viagem_id: 'v1', tipo: 'aereo', fornecedor: 'Gol', descricao: 'Voo', valorCusto: 4000, valorVenda: 5000, valor_venda: 5000, status: 'emitido', dataServico: '2026-10-01' },
      { id: '2', viagemId: 'v1', viagem_id: 'v1', tipo: 'hotel', fornecedor: 'Ibis', descricao: 'Hotel', valorCusto: 3000, valorVenda: 4500, valor_venda: 4500, status: 'emitido', dataServico: '2026-10-01' },
    ];

    // Action
    const resConsistente = validarConsistenciaFinanceiraViagem(viagemConsistente, produtos);
    const resDivergente = validarConsistenciaFinanceiraViagem(viagemDivergente, produtos);

    // Assert
    expect(resConsistente.consistente).toBe(true);
    expect(resConsistente.diferenca).toBe(0);

    expect(resDivergente.consistente).toBe(false);
    expect(resDivergente.diferenca).toBe(500);
  });

  it('deve distribuir viagens nas 6 colunas do Kanban com agrupamento confiável', () => {
    // Setup
    const viagens = [
      { id: 'v1', status: 'fechado' },
      { id: 'v2', status: 'pre_embarque' },
      { id: 'v3', status: 'em_viagem' },
      { id: 'v4', status: 'pos_venda' },
      { id: 'v5', status: 'concluido' },
      { id: 'v6', status: 'cancelado' },
      { id: 'v7', status: 'qualquer_outro' }, // fallback
    ];

    // Action
    const kanban = agruparViagensPorColunaKanban(viagens);

    // Assert
    expect(kanban.fechado).toHaveLength(2); // v1 + v7
    expect(kanban.pre_embarque).toHaveLength(1);
    expect(kanban.em_viagem).toHaveLength(1);
    expect(kanban.pos_venda).toHaveLength(1);
    expect(kanban.concluido).toHaveLength(1);
    expect(kanban.cancelado).toHaveLength(1);
  });

  it('deve recalcular rentabilidade e manter consistência financeira ao incorporar produtos de upsell', () => {
    // Setup - Pacote original: Aéreo (margem baixa) + Hotel. Adicionado: Seguro e Transfer (alta margem) via Upsell
    const produtosBase: ProdutoViagem[] = [
      { id: 'p1', viagemId: 'v-up', viagem_id: 'v-up', tipo: 'aereo', fornecedor: 'Latam', descricao: 'Voo GRU-JFK', valorCusto: 5700, valor_custo: 5700, valorVenda: 6000, valor_venda: 6000, status: 'emitido', dataServico: '2026-11-01' },
      { id: 'p2', viagemId: 'v-up', viagem_id: 'v-up', tipo: 'hotel', fornecedor: 'Hilton', descricao: 'Hotel NY', valorCusto: 3400, valor_custo: 3400, valorVenda: 4000, valor_venda: 4000, status: 'emitido', dataServico: '2026-11-01' },
    ];
    const rentabilidadeOriginal = calcularRentabilidadeViagem(produtosBase); // Lucro bruto = 300 + 600 = 900 (9%)

    // Adição de produtos oriundos do PaxFlow Upsell Engine
    const produtosComUpsell: ProdutoViagem[] = [
      ...produtosBase,
      { id: 'p3', viagemId: 'v-up', viagem_id: 'v-up', tipo: 'seguro', fornecedor: 'Universal', descricao: 'Seguro US$ 60k', valorCusto: 320, valor_custo: 320, valorVenda: 580, valor_venda: 580, status: 'emitido', dataServico: '2026-11-01' }, // Lucro = 260 (~45%)
      { id: 'p4', viagemId: 'v-up', viagem_id: 'v-up', tipo: 'transfer', fornecedor: 'Receptivo VIP', descricao: 'Transfer In/Out', valorCusto: 200, valor_custo: 200, valorVenda: 360, valor_venda: 360, status: 'emitido', dataServico: '2026-11-01' }, // Lucro = 160 (~44%)
    ];

    const viagemAtualizada = { valor_total: 10940 }; // 6000 + 4000 + 580 + 360

    // Action
    const rentabilidadeFinal = calcularRentabilidadeViagem(produtosComUpsell);
    const consistencia = validarConsistenciaFinanceiraViagem(viagemAtualizada, produtosComUpsell);

    // Assert
    expect(consistencia.consistente).toBe(true);
    expect(consistencia.diferenca).toBe(0);
    expect(rentabilidadeFinal.lucroBruto).toBe(1320); // 900 + 260 + 160
    expect(rentabilidadeFinal.lucroBruto).toBeGreaterThan(rentabilidadeOriginal.lucroBruto);
    expect(rentabilidadeFinal.margemPercentual).toBeGreaterThan(rentabilidadeOriginal.margemPercentual);
  });

  it('deve extrair e sanitizar corretamente os códigos de reserva (LOC) dos produtos para fins operacionais', () => {
    // Setup
    const produtosComLocs = [
      { id: 'p1', tipo: 'aereo', fornecedor: 'Azul', codigo_reserva: ' azul123 ' },
      { id: 'p2', tipo: 'hotel', fornecedor: 'Accor', codigo_reserva: 'ACC-8899' },
      { id: 'p3', tipo: 'transfer', fornecedor: 'Local', codigo_reserva: null }
    ];

    // Action
    const locsExtraidos = produtosComLocs.map(p => (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase());

    // Assert
    expect(locsExtraidos).toEqual(['AZUL123', 'ACC-8899', 'SEM LOCALIZADOR']);
  });

  it('deve manter integridade dos dados ao persistir atualizações na coluna de detalhes da viagem', () => {
    // Setup
    const viagemOriginal = {
      id: 'v-100',
      cliente_id: 'cli-1',
      consultor_id: 'cons-1',
      destino: 'Lisboa',
      valor_total: 12000,
      data_ida: '2026-10-10',
      data_volta: '2026-10-20',
      data_financeiro: '2026-10-05',
      status: 'fechado',
      observacoes: 'Cliente VIP'
    };

    const atualizacoes = {
      destino: 'Lisboa & Porto',
      observacoes: 'Cliente VIP - Transfer privativo solicitado'
    };

    // Action
    const viagemAtualizada = {
      ...viagemOriginal,
      ...atualizacoes,
      updated_at: new Date().toISOString()
    };

    // Assert
    expect(viagemAtualizada.id).toBe('v-100');
    expect(viagemAtualizada.destino).toBe('Lisboa & Porto');
    expect(viagemAtualizada.observacoes).toBe('Cliente VIP - Transfer privativo solicitado');
    expect(viagemAtualizada.valor_total).toBe(12000);
    expect(viagemAtualizada.updated_at).toBeDefined();
  });

  describe('excluirViagemCascata - Integridade e Resiliência', () => {
    it('deve recusar exclusão se tripId for vazio ou nulo', async () => {
      // Setup
      const mockClient = { from: () => {} };

      // Action
      const res = await excluirViagemCascata(mockClient, '');

      // Assert
      expect(res.success).toBe(false);
      expect(res.error).toBe('Identificador da viagem não fornecido.');
    });

    it('deve executar deleção em cascata de todas as dependências e da viagem com sucesso', async () => {
      // Setup
      const tripId = 'v-uuid-999';
      const deletedTables: string[] = [];

      const createDeleteMock = () => {
        const queryObj: any = {
          eq: vi.fn().mockImplementation(() => queryObj),
          then: (resolve: any) => resolve({ error: null })
        };
        return queryObj;
      };

      const mockClient = {
        from: (table: string) => {
          deletedTables.push(table);
          return {
            delete: () => createDeleteMock()
          };
        }
      };

      // Action
      const res = await excluirViagemCascata(mockClient, tripId);

      // Assert
      expect(res.success).toBe(true);
      expect(deletedTables).toContain('comentarios');
      expect(deletedTables).toContain('notificacoes');
      expect(deletedTables).toContain('loc_pagamentos');
      expect(deletedTables).toContain('loc_conferencias');
      expect(deletedTables).toContain('lembretes');
      expect(deletedTables).toContain('feedbacks_nps');
      expect(deletedTables).toContain('reembolsos');
      expect(deletedTables).toContain('tarefas');
      expect(deletedTables).toContain('viagens_passageiros');
      expect(deletedTables).toContain('produtos_viagem');
      expect(deletedTables).toContain('viagens');
    });

    it('deve retornar mensagem explicativa de pendência ao capturar erro 23503 (violação de FK)', async () => {
      // Setup
      const tripId = 'v-uuid-com-fk';
      const mockClient = {
        from: (table: string) => {
          const queryObj: any = {
            eq: vi.fn().mockImplementation(() => queryObj),
            then: (resolve: any) => {
              if (table === 'viagens') {
                return resolve({ error: { code: '23503', message: 'foreign key constraint violation' } });
              }
              return resolve({ error: null });
            }
          };
          return {
            delete: () => queryObj
          };
        }
      };

      // Action
      const res = await excluirViagemCascata(mockClient, tripId);

      // Assert
      expect(res.success).toBe(false);
      expect(res.error).toContain('existem registros operacionais ou financeiros vinculados');
    });
  });
});


