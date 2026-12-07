import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CLAUDIA_CONFIG_PADRAO, ClaudiaConfigService } from '../../src/services/claudiaConfigService';
import { supabase } from '../../src/services/supabase';

vi.mock('../../src/services/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: {
      invoke: vi.fn()
    }
  }
}));

describe('ClaudiaConfigService - Testes Subcutâneos (Fase 1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('obterConfiguracao deve falhar de forma transparente (Fail-Fast) quando a tabela não existir', async () => {
    // Setup
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: null,
            error: { code: '42P01', message: 'relation public.claudia_config does not exist' }
          })
        })
      })
    } as any);

    // Action & Assert
    await expect(ClaudiaConfigService.obterConfiguracao()).rejects.toMatchObject({
      code: '42P01'
    });
  });

  it('salvarConfiguracao deve atualizar registro existente normalizando telefones e @instagram da whitelist', async () => {
    // Setup
    let payloadCapturado: any = null;
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockImplementation((payload: any) => {
        payloadCapturado = payload;
        return {
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: 'cfg-1', ...payload },
                error: null
              })
            })
          })
        };
      })
    } as any);

    // Action
    const res = await ClaudiaConfigService.salvarConfiguracao(
      {
        ...CLAUDIA_CONFIG_PADRAO,
        id: 'cfg-1',
        modo_operacao: 'homologacao_whitelist',
        modo_trava_pos_handoff: 'trava_departamento',
        cooldown_pos_handoff_horas: 12,
        whitelist_ignorar_travas_teste: true,
        whitelist_telefones: ['(11) 99999-8888'],
        whitelist_instagram: ['MeuPerfilTeste']
      },
      'admin-uuid-1'
    );

    // Assert
    expect(res.sucesso).toBe(true);
    expect(payloadCapturado.modo_operacao).toBe('homologacao_whitelist');
    expect(payloadCapturado.modo_trava_pos_handoff).toBe('trava_departamento');
    expect(payloadCapturado.cooldown_pos_handoff_horas).toBe(12);
    expect(payloadCapturado.whitelist_ignorar_travas_teste).toBe(true);
    expect(payloadCapturado.whitelist_telefones).toEqual(['5511999998888']);
    expect(payloadCapturado.whitelist_instagram).toEqual(['@meuperfilteste']);
    expect(payloadCapturado.updated_by).toBe('admin-uuid-1');
  });

  it('deveAtenderContato deve bloquear tudo quando desligada e isolar clientes reais em homologacao_whitelist', () => {
    // Setup
    const cfgDesligada = { ...CLAUDIA_CONFIG_PADRAO, modo_operacao: 'desligada' as const };
    const cfgWhitelist = {
      ...CLAUDIA_CONFIG_PADRAO,
      modo_operacao: 'homologacao_whitelist' as const,
      whitelist_telefones: ['5511999998888'],
      whitelist_instagram: ['@socio_teste'],
      canal_instagram_dm_ativo: true
    };

    // Action
    const resDesligada = ClaudiaConfigService.deveAtenderContato({
      config: cfgDesligada,
      canal: 'whatsapp',
      identificador: '5511999998888'
    });
    const resClienteReal = ClaudiaConfigService.deveAtenderContato({
      config: cfgWhitelist,
      canal: 'whatsapp',
      identificador: '5511911112222'
    });
    const resTelefoneTeste = ClaudiaConfigService.deveAtenderContato({
      config: cfgWhitelist,
      canal: 'whatsapp',
      identificador: '(11) 99999-8888'
    });
    const resInstaTeste = ClaudiaConfigService.deveAtenderContato({
      config: cfgWhitelist,
      canal: 'instagram_dm',
      identificador: 'Socio_Teste'
    });

    // Assert
    expect(resDesligada.atender).toBe(false);
    expect(resClienteReal.atender).toBe(false);
    expect(resClienteReal.motivo).toContain('Whitelist');
    expect(resTelefoneTeste.atender).toBe(true);
    expect(resInstaTeste.atender).toBe(true);
  });

  it('deveAtenderContato deve respeitar o regime apenas_fora_expediente durante o horário comercial', () => {
    // Setup
    const cfgPlantao = {
      ...CLAUDIA_CONFIG_PADRAO,
      modo_operacao: 'producao' as const,
      regime_horario: 'apenas_fora_expediente' as const,
      horario_expediente_inicio: '08:30',
      horario_expediente_fim: '18:30'
    };

    // Action
    const emExpediente = ClaudiaConfigService.deveAtenderContato({
      config: cfgPlantao,
      canal: 'whatsapp',
      identificador: '5511911112222',
      horaAtualHHMM: '14:00'
    });
    const foraExpediente = ClaudiaConfigService.deveAtenderContato({
      config: cfgPlantao,
      canal: 'whatsapp',
      identificador: '5511911112222',
      horaAtualHHMM: '21:15'
    });

    // Assert
    expect(emExpediente.atender).toBe(false);
    expect(foraExpediente.atender).toBe(true);
  });

  it('processarMensagemSimulador deve acionar guardrails de palavra-gatilho, pós-venda, produto não operado, preço e limite de turnos', () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, max_turnos_triagem: 2 };
    const estadoBase = ClaudiaConfigService.criarEstadoInicialSimulacao(config);

    // Action
    const stGatilho = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Quero falar com um atendente humano',
      config,
      estadoAtual: estadoBase
    });
    const stPosVenda = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Preciso do meu voucher e fazer check-in',
      config,
      estadoAtual: estadoBase
    });
    const stNaoOperado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Vocês vendem passagem de ônibus?',
      config,
      estadoAtual: estadoBase
    });
    const stPreco = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Quanto custa ir para Orlando?',
      config,
      estadoAtual: estadoBase
    });
    const stLimite = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Ainda não decidi o mês',
      config,
      estadoAtual: stPreco
    });

    // Assert
    expect(stGatilho.status).toBe('humano_assumiu');
    expect(stGatilho.dados_coletados.gatilho_humano_acionado).toBe(true);
    expect(stPosVenda.status).toBe('transferido_pos_venda');
    expect(stNaoOperado.dados_coletados.intencao_detectada).toBe('produto_nao_operado');
    expect(stPreco.ultimo_guardrail_acionado).toContain('Preços');
    expect(stPreco.dados_coletados.cheat_sheet?.alerta_documental).toContain('Visto Americano');
    expect(stLimite.status).toBe('limite_turnos_atingido');
  });

  it('processarMensagemSimulador deve qualificar o lead completo sem perguntar budget e simularHandoffNoKanban deve desmembrar múltiplos destinos', async () => {
    // Setup
    const config = { ...CLAUDIA_CONFIG_PADRAO, guardrail_desmembrar_multiplos_destinos: true };
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(config);

    const insertsOrcamentos: any[] = [];
    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'orcamentos') {
        return {
          insert: vi.fn().mockImplementation((payload: any) => {
            insertsOrcamentos.push(payload);
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: `orc-sim-${insertsOrcamentos.length}` },
                  error: null
                })
              })
            };
          })
        } as any;
      }
      if (tabela === 'claudia_atendimentos') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action
    const estadoQualificado = ClaudiaConfigService.processarMensagemSimulador({
      mensagem: 'Oi, me chamo Mariana! Quero cotação de casal para Cancun ou Maceió em julho com voos diretos.',
      config,
      estadoAtual: estado0,
      nomeConsultorEscala: 'Lucas Mendes'
    });
    const handoffRes = await ClaudiaConfigService.simularHandoffNoKanban({
      estado: estadoQualificado,
      config,
      consultorId: 'cons-1'
    });

    // Assert
    expect(estadoQualificado.status).toBe('qualificado');
    expect(estadoQualificado.dados_coletados.dados_faltantes).toEqual([]);
    expect(estadoQualificado.dados_coletados.destinos_multiplos).toEqual(['Cancun', 'Maceió']);
    expect(estadoQualificado.historico_mensagens.at(-1)?.texto).toContain('Lucas Mendes');
    expect(handoffRes.sucesso).toBe(true);
    expect(handoffRes.orcamentosCriadosIds).toEqual(['orc-sim-1', 'orc-sim-2']);
    expect(insertsOrcamentos.map(o => o.destino)).toEqual(['Cancun', 'Maceió']);
    expect(insertsOrcamentos[0].contato).toBeTruthy();
    expect(insertsOrcamentos[0].notas_negociacao).toContain('Simulação PaxFlow Claudia™');
    expect(insertsOrcamentos[0].observacoes).toBeUndefined();
  });

  it('processarMensagemComIA deve invocar a Edge Function claudia-ai e retornar novo estado com telemetria de tokens e custo', async () => {
    // Setup
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(CLAUDIA_CONFIG_PADRAO);
    const estadoRetornado = {
      ...estado0,
      turnos_ia_count: 1,
      dados_coletados: {
        ...estado0.dados_coletados,
        destino: 'Cancun',
        dados_faltantes: ['periodo_estimado', 'quantidade_adultos', 'nome']
      },
      historico_mensagens: [
        ...estado0.historico_mensagens,
        { autor: 'cliente' as const, texto: 'Quero ir para Cancun', timestamp: '2026-12-03T00:00:00Z' },
        { autor: 'claudia' as const, texto: 'Que ótimo destino! Para qual mês você planeja?', timestamp: '2026-12-03T00:00:01Z' }
      ]
    };
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: {
        success: true,
        estado: estadoRetornado,
        meta: {
          model: 'gemini-2.5-flash-lite',
          promptTokens: 210,
          candidatesTokens: 45,
          totalTokens: 255,
          custoEstimadoUsd: 0.000039
        }
      },
      error: null
    } as any);

    // Action
    const res = await ClaudiaConfigService.processarMensagemComIA({
      mensagem: 'Quero ir para Cancun',
      config: CLAUDIA_CONFIG_PADRAO,
      estadoAtual: estado0,
      nomeConsultorEscala: 'Ana'
    });

    // Assert
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      'claudia-ai',
      expect.objectContaining({
        body: expect.objectContaining({
          action: 'chat',
          mensagem: 'Quero ir para Cancun',
          nomeConsultorEscala: 'Ana'
        })
      })
    );
    expect(res.sucesso).toBe(true);
    expect(res.estado?.dados_coletados.destino).toBe('Cancun');
    expect(res.meta?.totalTokens).toBe(255);
    expect(res.meta?.model).toBe('gemini-2.5-flash-lite');
  });

  it('processarMensagemComIA deve operar em Fail-Fast transparente quando a Edge Function retornar erro ou Secret ausente', async () => {
    // Setup
    const estado0 = ClaudiaConfigService.criarEstadoInicialSimulacao(CLAUDIA_CONFIG_PADRAO);
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: {
        success: false,
        error: 'Secret GEMINI_API_KEY não configurado nas Edge Functions do Supabase.'
      },
      error: null
    } as any);

    // Action
    const res = await ClaudiaConfigService.processarMensagemComIA({
      mensagem: 'Olá',
      config: CLAUDIA_CONFIG_PADRAO,
      estadoAtual: estado0
    });

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.estado).toBeUndefined();
    expect(res.erro).toContain('GEMINI_API_KEY');
  });

  it('liberarSessoesTesteWhitelist deve arquivar sessões is_teste ativas e retornar a contagem liberada', async () => {
    // Setup
    const selectMock = vi.fn().mockResolvedValue({
      data: [{ id: 't1' }, { id: 't2' }],
      error: null
    });
    const orMock = vi.fn().mockReturnValue({ select: selectMock });
    const eqMock = vi.fn().mockReturnValue({ or: orMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    vi.mocked(supabase.from).mockReturnValue({ update: updateMock } as any);

    // Action
    const res = await ClaudiaConfigService.liberarSessoesTesteWhitelist();

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.registrosLiberados).toBe(2);
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: 'arquivado', digisac_ticket_id: null }));
    expect(eqMock).toHaveBeenCalledWith('is_teste', true);
    expect(orMock).toHaveBeenCalledWith('status.neq.arquivado,digisac_ticket_id.not.is.null');
  });
});
