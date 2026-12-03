import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClaudiaHandoffService } from '../../src/services/claudiaHandoffService';
import { supabase } from '../../src/services/supabase';
import { ClaudiaAtendimentoRecord, ClaudiaConfig } from '../../src/types';

vi.mock('../../src/services/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: {
      invoke: vi.fn()
    }
  }
}));

const BASE_CONFIG: ClaudiaConfig = {
  ativa: false,
  modo_piloto: true,
  telefones_piloto: ['5511999999999'],
  nome_assistente: 'Claudia',
  tom_voz: 'equilibrado',
  regra_distribuicao: 'roleta_escala',
  bloquear_viagem_ativa: true,
  fidelizar_cliente_vip: true,
  max_perguntas_triagem: 5,
  tempo_inatividade_min: 15,
  mensagem_transbordo: 'Transferindo para um especialista.',
  mensagem_fora_horario: 'Retornaremos em breve.',
  horario_atendimento_inicio: '08:00',
  horario_atendimento_fim: '18:00',
  modelo_llm: 'gpt-4o-mini',
  digisac_depto_triagem: 'dep-triagem',
  digisac_depto_comercial: 'dep-comercial',
  digisac_depto_pos_venda: 'dep-posvenda'
};

describe('ClaudiaHandoffService (Testes Subcutâneos)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('verificarClientePorTelefone', () => {
    it('deve bloquear IA e sugerir consultor titular quando cliente possui viagem ativa', async () => {
      // Setup
      const mockFrom = vi.fn().mockImplementation((table: string) => {
        if (table === 'clientes') {
          return {
            select: vi.fn().mockReturnValue({
              ilike: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: 'cli-1', nome: 'Carlos Silva', telefone: '11988887777', consultor_responsavel_id: 'cons-1' }],
                  error: null
                })
              })
            })
          };
        }
        if (table === 'viagens') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [{ id: 'viag-1', destino: 'Paris', status: 'em_viagem', consultor_id: 'cons-2', created_at: '2026-12-01' }],
                    error: null
                  })
                })
              })
            })
          };
        }
        return {};
      });
      (supabase.from as any) = mockFrom;

      // Action
      const diag = await ClaudiaHandoffService.verificarClientePorTelefone('(11) 98888-7777');

      // Assert
      expect(diag.tipo).toBe('viagem_ativa');
      expect(diag.deveBloquearIA).toBe(true);
      expect(diag.consultorSugeridoId).toBe('cons-2');
      expect(diag.viagemAtiva?.id).toBe('viag-1');
    });

    it('deve classificar como VIP / Recorrente sem bloquear IA quando cliente só tem viagens concluídas', async () => {
      // Setup
      const mockFrom = vi.fn().mockImplementation((table: string) => {
        if (table === 'clientes') {
          return {
            select: vi.fn().mockReturnValue({
              ilike: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: 'cli-2', nome: 'Ana Paula', telefone: '11977776666', consultor_responsavel_id: 'cons-1' }],
                  error: null
                })
              })
            })
          };
        }
        if (table === 'viagens') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [{ id: 'viag-2', destino: 'Orlando', status: 'concluida', consultor_id: 'cons-3', created_at: '2025-05-10' }],
                    error: null
                  })
                })
              })
            })
          };
        }
        return {};
      });
      (supabase.from as any) = mockFrom;

      // Action
      const diag = await ClaudiaHandoffService.verificarClientePorTelefone('5511977776666');

      // Assert
      expect(diag.tipo).toBe('vip_recorrente');
      expect(diag.deveBloquearIA).toBe(false);
      expect(diag.consultorSugeridoId).toBe('cons-3');
      expect(diag.tagSugerida).toBe('VIP / Recorrente');
    });

    it('deve retornar novo_lead quando telefone não é encontrado no banco', async () => {
      // Setup
      (supabase.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          ilike: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue({ data: [], error: null })
          })
        })
      });

      // Action
      const diag = await ClaudiaHandoffService.verificarClientePorTelefone('11912345678');

      // Assert
      expect(diag.tipo).toBe('novo_lead');
      expect(diag.deveBloquearIA).toBe(false);
    });
  });

  describe('selecionarConsultorDistribuicao', () => {
    it('deve priorizar fidelização VIP quando consultorHistoricoId está ativo', async () => {
      // Setup
      (supabase.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'cons-vip', nome: 'Mariana', ativo: true },
              error: null
            })
          })
        })
      });

      // Action
      const res = await ClaudiaHandoffService.selecionarConsultorDistribuicao({
        config: BASE_CONFIG,
        consultorHistoricoId: 'cons-vip'
      });

      // Assert
      expect(res.consultorId).toBe('cons-vip');
      expect(res.nomeConsultor).toBe('Mariana');
      expect(res.motivo).toContain('Fidelização VIP');
    });

    it('deve distribuir via roleta balanceada considerando escala_diaria e menor carga recente', async () => {
      // Setup
      (supabase.from as any) = vi.fn().mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({
                data: [
                  { id: 'c1', nome: 'Bruno', role: 'consultor', ativo: true, participa_escala: true },
                  { id: 'c2', nome: 'Camila', role: 'consultor', ativo: true, participa_escala: true },
                  { id: 'c3', nome: 'Diego', role: 'consultor', ativo: true, participa_escala: true }
                ],
                error: null
              })
            })
          };
        }
        if (table === 'escala_diaria') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({
                data: [
                  { consultor_nome: 'Bruno', turno_codigo: 'M1', observacao_custom: '' },
                  { consultor_nome: 'Camila', turno_codigo: 'M1', observacao_custom: '' },
                  { consultor_nome: 'Diego', turno_codigo: 'FOLGA', observacao_custom: '' }
                ],
                error: null
              })
            })
          };
        }
        if (table === 'claudia_atendimentos') {
          return {
            select: vi.fn().mockReturnValue({
              not: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [
                    { consultor_atribuido_id: 'c1' },
                    { consultor_atribuido_id: 'c1' },
                    { consultor_atribuido_id: 'c2' }
                  ],
                  error: null
                })
              })
            })
          };
        }
        return {};
      });

      // Action
      const res = await ClaudiaHandoffService.selecionarConsultorDistribuicao({
        config: BASE_CONFIG,
        dataIso: '2026-12-02'
      });

      // Assert
      expect(res.consultorId).toBe('c2');
      expect(res.nomeConsultor).toBe('Camila');
      expect(res.motivo).toBe('Roleta Balanceada (Escala do Dia)');
    });
  });

  describe('assumirAtendimentoHumano', () => {
    it('deve atualizar status para humano_assumiu e vincular consultor', async () => {
      // Setup
      const eqMock = vi.fn().mockResolvedValue({ error: null });
      const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
      (supabase.from as any) = vi.fn().mockReturnValue({ update: updateMock });

      // Action
      const res = await ClaudiaHandoffService.assumirAtendimentoHumano({
        atendimentoId: 'atend-1',
        usuarioId: 'user-1',
        usuarioNome: 'Fernanda'
      });

      // Assert
      expect(res.sucesso).toBe(true);
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'humano_assumiu',
          consultor_atribuido_id: 'user-1'
        })
      );
      expect(eqMock).toHaveBeenCalledWith('id', 'atend-1');
    });
  });

  describe('listarDepartamentosDigisac', () => {
    it('deve retornar departamentos ordenados via Edge Function digisac-proxy', async () => {
      // Setup
      (supabase.functions.invoke as any) = vi.fn().mockResolvedValue({
        data: {
          success: true,
          data: [
            { id: 'd2', name: 'Pós-Venda' },
            { id: 'd1', name: 'Comercial' }
          ]
        },
        error: null
      });

      // Action
      const res = await ClaudiaHandoffService.listarDepartamentosDigisac({
        domain: 'agencia.digisac.com.br',
        token: 'tok-123'
      });

      // Assert
      expect(res.sucesso).toBe(true);
      expect(res.departamentos).toEqual([
        { id: 'd1', name: 'Comercial' },
        { id: 'd2', name: 'Pós-Venda' }
      ]);
    });
  });

  describe('calcularMetricasExecutivas', () => {
    it('deve calcular KPIs executivos, filtrar testes quando solicitado e somar receita de vendas fechadas', () => {
      // Setup
      const atendimentos: ClaudiaAtendimentoRecord[] = [
        {
          id: 'a1',
          telefone: '5511911111111',
          status: 'qualificado',
          orcamento_id: 'orc-1',
          is_teste: false,
          created_at: '2026-12-01T10:00:00Z'
        },
        {
          id: 'a2',
          telefone: '5511922222222',
          status: 'arquivado',
          is_teste: false,
          created_at: '2026-12-01T11:00:00Z'
        },
        {
          id: 'a3',
          telefone: '5511933333333',
          status: 'qualificado',
          orcamento_id: 'orc-2',
          is_teste: true,
          created_at: '2026-12-01T12:00:00Z'
        }
      ];
      const orcamentos = [
        { id: 'orc-1', status: 'CONCLUIDO', subStatus: 'ACEITO', valorProposta: 18500 },
        { id: 'orc-2', status: 'EM_ABERTO', valorProposta: 9000 }
      ];
      const viagens = [{ id: 'v1', orcamento_id: 'orc-1', status: 'confirmada', valor_total: 19000 }];

      // Action
      const metricasSemTeste = ClaudiaHandoffService.calcularMetricasExecutivas({
        atendimentos,
        orcamentos,
        viagens,
        incluirTestes: false
      });

      // Assert
      expect(metricasSemTeste.totalContatos).toBe(2);
      expect(metricasSemTeste.totalQualificados).toBe(1);
      expect(metricasSemTeste.taxaConversaoPct).toBe(50);
      expect(metricasSemTeste.curiososOuAbandonos).toBe(1);
      expect(metricasSemTeste.vendasFechadasCount).toBe(1);
      expect(metricasSemTeste.receitaFaturada).toBe(19000);
    });
  });
});
