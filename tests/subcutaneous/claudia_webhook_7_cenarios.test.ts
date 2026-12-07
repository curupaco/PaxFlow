import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CLAUDIA_CONFIG_PADRAO, ClaudiaConfigService } from '../../src/services/claudiaConfigService';
import { ClaudiaHandoffService } from '../../src/services/claudiaHandoffService';
import {
  classificarEventoDigisac,
  filtrarUsuariosOnlineDigisac,
  selecionarConsultorOnlineDigisac,
  telefoneEstaNaWhitelist
} from '../../src/utils/claudiaWebhookHelper';
import { supabase } from '../../src/services/supabase';

vi.mock('../../src/services/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: {
      invoke: vi.fn()
    }
  }
}));

describe('Claudia™ Fase 3 — Bateria Subcutânea dos 7 Cenários', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Cenário 1: Novo orçamento completo deve qualificar, rotear apenas para consultor ONLINE e criar card no Kanban com Cheat Sheet', async () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, modo_operacao: 'homologacao_whitelist' as const, whitelist_telefones: ['5511999998888'] };
    const digisacUsers = [
      { id: 'dig-off', name: 'Rafael Sousa', email: 'rafael@agaxtur.com.br', status: 'offline', departments: [{ id: 'dep-vendas' }] },
      { id: 'dig-on', name: 'Guto Brassaroto', email: 'guto@agaxtur.com.br', status: 'online', departments: [{ id: 'dep-vendas' }] }
    ];
    const perfisPaxflow = [
      { id: 'pax-off', nome: 'Rafael Sousa', email: 'rafael@agaxtur.com.br', role: 'consultor', participa_escala: true },
      { id: 'pax-on', nome: 'Guto Brassaroto', email: 'guto@agaxtur.com.br', role: 'consultor', participa_escala: true }
    ];
    const orcamentosInseridos: any[] = [];
    (supabase.from as any) = vi.fn().mockImplementation((tabela: string) => {
      if (tabela === 'orcamentos') {
        return {
          insert: vi.fn().mockImplementation((p: any) => {
            orcamentosInseridos.push(p);
            return { select: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'orc-1' }, error: null }) }) };
          })
        };
      }
      if (tabela === 'claudia_atendimentos') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }
      return {};
    });

    // Action
    const autorizado = telefoneEstaNaWhitelist('5511999998888', config.whitelist_telefones);
    const online = filtrarUsuariosOnlineDigisac(digisacUsers, 'dep-vendas');
    const roteamento = selecionarConsultorOnlineDigisac({
      digisacOnline: online,
      perfisPaxflow,
      nomesEscaladosHoje: new Set(['guto brassaroto', 'rafael sousa']),
      contagemCarga: {},
      regraDistribuicao: 'roleta_escala'
    });
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(config);
    const estadoQualificado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Oi, me chamo Mariana! Quero cotar Cancun em julho para 2 adultos, lua de mel.',
      config,
      estadoAtual: estado0,
      nomeConsultorEscala: roteamento.nomeConsultor
    });
    const handoff = await ClaudiaConfigService.simularHandoffNoKanban({
      estado: estadoQualificado,
      config,
      consultorId: roteamento.consultorId || 'pax-on'
    });

    // Assert
    expect(autorizado).toBe(true);
    expect(roteamento.consultorId).toBe('pax-on');
    expect(roteamento.digisacUserId).toBe('dig-on');
    expect(estadoQualificado.status).toBe('qualificado');
    expect(handoff.sucesso).toBe(true);
    expect(orcamentosInseridos[0].destino).toBe('Cancun');
    expect(orcamentosInseridos[0].contato).toBeTruthy();
    expect(orcamentosInseridos[0].notas_negociacao).toContain('Risk Score™:');
  });

  it('Cenário 2: Múltiplos destinos devem ser desmembrados em cards separados no Kanban', async () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, guardrail_desmembrar_multiplos_destinos: true };
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(config);
    const destinosCriados: string[] = [];
    (supabase.from as any) = vi.fn().mockImplementation((tabela: string) => {
      if (tabela === 'orcamentos') {
        return {
          insert: vi.fn().mockImplementation((p: any) => {
            destinosCriados.push(p.destino);
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: `orc-${destinosCriados.length}` }, error: null })
              })
            };
          })
        };
      }
      if (tabela === 'claudia_atendimentos') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }
      return {};
    });

    // Action
    const estado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Oi, sou o Rafael! Quero comparar Cancun ou Maceió em outubro, 2 adultos.',
      config,
      estadoAtual: estado0
    });
    const res = await ClaudiaConfigService.simularHandoffNoKanban({
      estado,
      config,
      consultorId: 'cons-1'
    });

    // Assert
    expect(estado.dados_coletados.destinos_multiplos).toEqual(['Cancun', 'Maceió']);
    expect(res.orcamentosCriadosIds).toHaveLength(2);
    expect(destinosCriados).toEqual(['Cancun', 'Maceió']);
  });

  it('Cenário 3: Mensagem de áudio WhatsApp (ptt/ogg) deve ser reconhecida para processamento multimodal', () => {
    // Setup
    const payloadDigisacAudio = {
      event: 'message.created',
      data: {
        contactId: 'c-1',
        ticketId: 't-1',
        isFromMe: false,
        type: 'ptt',
        file: { url: 'https://agaxturibirapuera.digisac.app/media/voz.ogg', mimetype: 'audio/ogg' },
        contact: { name: 'Mariana', data: { number: '5511999998888' } }
      }
    };

    // Action
    const evento = classificarEventoDigisac(payloadDigisacAudio);

    // Assert
    expect(evento.tipo).toBe('mensagem_cliente');
    expect(evento.isAudio).toBe(true);
    expect(evento.mediaUrl).toContain('voz.ogg');
    expect(evento.mediaMimeType).toBe('audio/ogg');
  });

  it('Cenário 4: Guardrail de preço deve proibir estimativa e registrar alerta documental de Visto Americano', () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, guardrail_proibir_estimar_precos: true, guardrail_checagem_documental_risk_score: true };
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(config);

    // Action
    const estado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Quanto custa um pacote para Orlando em dezembro?',
      config,
      estadoAtual: estado0
    });
    const resposta = estado.historico_mensagens.at(-1)?.texto || '';

    // Assert
    expect(estado.ultimo_guardrail_acionado).toContain('Preços');
    expect(resposta).not.toMatch(/R\$\s*\d+/);
    expect(estado.dados_coletados.cheat_sheet?.alerta_documental).toContain('Visto Americano');
  });

  it('Cenário 5: Pedido de pós-venda (check-in / voucher) deve transferir imediatamente para Operacional', () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, guardrail_detectar_pos_venda: true };
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(config);

    // Action
    const estado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Preciso fazer o check-in e pegar meu voucher do voo de amanhã',
      config,
      estadoAtual: estado0
    });

    // Assert
    expect(estado.status).toBe('transferido_pos_venda');
    expect(estado.dados_coletados.intencao_detectada).toBe('pos_venda');
  });

  it('Cenário 6: Cliente com viagem ativa deve bloquear a IA e encaminhar para o consultor titular / Operacional', async () => {
    // Setup
    (supabase.from as any) = vi.fn().mockImplementation((tabela: string) => {
      if (tabela === 'clientes') {
        return {
          select: vi.fn().mockReturnValue({
            ilike: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data: [{ id: 'cli-ativo', nome: 'Carlos', telefone: '5511988887777', consultor_responsavel_id: 'cons-titular' }],
                error: null
              })
            })
          })
        };
      }
      if (tabela === 'viagens') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: 'viag-1', destino: 'Paris', status: 'em_viagem', consultor_id: 'cons-titular', created_at: '2026-12-01' }],
                  error: null
                })
              })
            })
          })
        };
      }
      return {};
    });

    // Action
    const diag = await ClaudiaHandoffService.verificarClientePorTelefone('5511988887777');

    // Assert
    expect(diag.tipo).toBe('viagem_ativa');
    expect(diag.deveBloquearIA).toBe(true);
    expect(diag.consultorSugeridoId).toBe('cons-titular');
  });

  it('Cenário 7: Intervenção humana manual no Digisac e botão Assumir devem pausar a Claudia sem gerar loop', async () => {
    // Setup
    const msgBot = { event: 'message.created', data: { contactId: 'c1', ticketId: 't1', isFromMe: true, origin: 'bot', text: 'Olá!' } };
    const msgHumanoDigisac = { event: 'message.created', data: { contactId: 'c1', ticketId: 't1', isFromMe: true, origin: 'user', text: 'Oi, assumi por aqui!' } };
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    (supabase.from as any) = vi.fn().mockReturnValue({ update: updateMock });

    // Action
    const resBot = classificarEventoDigisac(msgBot);
    const resHumano = classificarEventoDigisac(msgHumanoDigisac);
    const resKanban = await ClaudiaHandoffService.assumirAtendimentoHumano({
      atendimentoId: 'atend-1',
      usuarioId: 'user-1',
      usuarioNome: 'Guto'
    });

    // Assert
    expect(resBot.tipo).toBe('ignorar');
    expect(resHumano.tipo).toBe('intervencao_humana');
    expect(resKanban.sucesso).toBe(true);
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: 'humano_assumiu' }));
  });
});
