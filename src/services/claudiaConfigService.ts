import { supabase } from './supabase';
import {
  ClaudiaAiUsageMeta,
  ClaudiaConfig,
  ClaudiaDadosColetados,
  ClaudiaMensagemItem,
  ClaudiaModoTravaPosHandoff,
  ClaudiaNivelEmojis,
  ClaudiaSimulacaoEstado,
  ClaudiaTomDeVoz
} from '../types';

export const CLAUDIA_CONFIG_PADRAO: ClaudiaConfig = {
  modo_operacao: 'desligada',
  canal_whatsapp_ativo: true,
  canal_instagram_dm_ativo: false,
  canal_instagram_comentarios_ativo: false,
  transcricao_audio_ativa: true,
  regime_horario: '24x7',
  horario_expediente_inicio: '08:30',
  horario_expediente_fim: '18:30',

  whitelist_telefones: [],
  whitelist_instagram: [],
  whitelist_ignorar_travas_teste: false,

  nome_assistente: 'Claudia',
  tom_de_voz: 'acolhedor',
  nivel_emojis: 'moderado',
  msg_boas_vindas:
    'Olá! Sou a Claudia, concierge virtual da agência. Que alegria ajudar a planejar sua próxima viagem! ✈️',
  msg_handoff_comercial:
    'Excelente, {nome}! Já organizei tudo por aqui. O consultor {consultor} vai assumir sua conversa agora mesmo com as melhores opções para {destino}!',
  msg_handoff_pos_venda:
    'Entendi perfeitamente! Como se trata de uma viagem já confirmada, vou transferir você direto para nossa equipe de suporte e operações com prioridade!',
  msg_fora_expediente:
    'Perfeito! Registrei todos os detalhes da sua viagem. Nosso especialista entrará em contato logo às 08h30 do próximo dia útil!',
  instrucoes_extras_prompt: '',

  max_turnos_triagem: 8,
  janela_contexto_mensagens: 6,
  limite_diario_atendimentos: 200,
  tempo_lembrete_abandono_min: 120,
  tempo_arquivar_abandono_horas: 24,
  tempo_followup_proposta_horas: 48,

  guardrail_proibir_perguntar_budget: true,
  guardrail_proibir_estimar_precos: true,
  guardrail_bloquear_viagem_ativa: true,
  guardrail_detectar_pos_venda: true,
  guardrail_desmembrar_multiplos_destinos: true,
  guardrail_checagem_documental_risk_score: true,
  palavras_gatilho_humano: [
    'atendente',
    'humano',
    'vendedor',
    'reclamação',
    'cancelar',
    'reembolso',
    'emergência',
    'procon'
  ],
  produtos_nao_operados: ['passagem de ônibus', 'rodoviário', 'compra de milhas avulsas'],

  regra_distribuicao: 'roleta_escala',
  regra_abandono: 'silencioso',
  modo_trava_pos_handoff: 'cooldown_telefone',
  cooldown_pos_handoff_horas: 24,
  digisac_departamento_triagem_id: '',
  digisac_departamento_vendas_id: '',
  digisac_departamento_pos_venda_id: ''
};

const DESTINOS_CONHECIDOS: { chave: string; nome: string; regiao: 'eua' | 'europa' | 'caribe' | 'mercosul' | 'brasil' | 'outros' }[] = [
  { chave: 'cancun', nome: 'Cancun', regiao: 'caribe' },
  { chave: 'cancún', nome: 'Cancun', regiao: 'caribe' },
  { chave: 'punta cana', nome: 'Punta Cana', regiao: 'caribe' },
  { chave: 'caribe', nome: 'Caribe', regiao: 'caribe' },
  { chave: 'gramado', nome: 'Gramado', regiao: 'brasil' },
  { chave: 'maceio', nome: 'Maceió', regiao: 'brasil' },
  { chave: 'maceió', nome: 'Maceió', regiao: 'brasil' },
  { chave: 'porto de galinhas', nome: 'Porto de Galinhas', regiao: 'brasil' },
  { chave: 'nordeste', nome: 'Nordeste', regiao: 'brasil' },
  { chave: 'natal', nome: 'Natal', regiao: 'brasil' },
  { chave: 'fortaleza', nome: 'Fortaleza', regiao: 'brasil' },
  { chave: 'fernando de noronha', nome: 'Fernando de Noronha', regiao: 'brasil' },
  { chave: 'noronha', nome: 'Fernando de Noronha', regiao: 'brasil' },
  { chave: 'orlando', nome: 'Orlando', regiao: 'eua' },
  { chave: 'disney', nome: 'Orlando / Disney', regiao: 'eua' },
  { chave: 'miami', nome: 'Miami', regiao: 'eua' },
  { chave: 'nova york', nome: 'Nova York', regiao: 'eua' },
  { chave: 'estados unidos', nome: 'Estados Unidos', regiao: 'eua' },
  { chave: 'eua', nome: 'Estados Unidos', regiao: 'eua' },
  { chave: 'paris', nome: 'Paris', regiao: 'europa' },
  { chave: 'lisboa', nome: 'Lisboa', regiao: 'europa' },
  { chave: 'portugal', nome: 'Portugal', regiao: 'europa' },
  { chave: 'roma', nome: 'Roma', regiao: 'europa' },
  { chave: 'italia', nome: 'Itália', regiao: 'europa' },
  { chave: 'itália', nome: 'Itália', regiao: 'europa' },
  { chave: 'europa', nome: 'Europa', regiao: 'europa' },
  { chave: 'bariloche', nome: 'Bariloche', regiao: 'mercosul' },
  { chave: 'santiago', nome: 'Santiago', regiao: 'mercosul' },
  { chave: 'buenos aires', nome: 'Buenos Aires', regiao: 'mercosul' },
  { chave: 'maldivas', nome: 'Maldivas', regiao: 'outros' },
  { chave: 'dubai', nome: 'Dubai', regiao: 'outros' },
  { chave: 'japao', nome: 'Japão', regiao: 'outros' },
  { chave: 'japão', nome: 'Japão', regiao: 'outros' },
  { chave: 'cruzeiro', nome: 'Cruzeiro Marítimo', regiao: 'outros' }
];

function normalizarArrayTexto(valor: unknown, padrao: string[]): string[] {
  if (Array.isArray(valor)) {
    return valor.map(v => String(v).trim()).filter(Boolean);
  }
  return [...padrao];
}

function aplicarEmojiPorNivel(texto: string, emoji: string, nivel: ClaudiaNivelEmojis): string {
  if (nivel === 'nenhum') return texto;
  if (nivel === 'expressivo') return `${texto} ${emoji} ✨`;
  return `${texto} ${emoji}`;
}

export class ClaudiaConfigService {
  /**
   * Busca a configuração oficial da Claudia na tabela public.claudia_config.
   * Fail-Fast Transparente: erros de schema/banco são propagados sem mascaramento.
   */
  public static async obterConfiguracao(): Promise<ClaudiaConfig> {
    const { data, error } = await supabase
      .from('claudia_config')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return { ...CLAUDIA_CONFIG_PADRAO };
    }

    return {
      ...CLAUDIA_CONFIG_PADRAO,
      ...data,
      whitelist_telefones: normalizarArrayTexto(data.whitelist_telefones, []),
      whitelist_instagram: normalizarArrayTexto(data.whitelist_instagram, []),
      palavras_gatilho_humano: normalizarArrayTexto(
        data.palavras_gatilho_humano,
        CLAUDIA_CONFIG_PADRAO.palavras_gatilho_humano
      ),
      produtos_nao_operados: normalizarArrayTexto(
        data.produtos_nao_operados,
        CLAUDIA_CONFIG_PADRAO.produtos_nao_operados
      )
    };
  }

  /**
   * Persiste as configurações da Claudia em public.claudia_config.
   */
  public static async salvarConfiguracao(
    config: Partial<ClaudiaConfig>,
    usuarioId?: string
  ): Promise<{ sucesso: boolean; config?: ClaudiaConfig; erro?: string }> {
    try {
      const payload: Record<string, any> = {
        modo_operacao: config.modo_operacao || CLAUDIA_CONFIG_PADRAO.modo_operacao,
        canal_whatsapp_ativo: config.canal_whatsapp_ativo ?? CLAUDIA_CONFIG_PADRAO.canal_whatsapp_ativo,
        canal_instagram_dm_ativo: config.canal_instagram_dm_ativo ?? CLAUDIA_CONFIG_PADRAO.canal_instagram_dm_ativo,
        canal_instagram_comentarios_ativo:
          config.canal_instagram_comentarios_ativo ?? CLAUDIA_CONFIG_PADRAO.canal_instagram_comentarios_ativo,
        transcricao_audio_ativa: config.transcricao_audio_ativa ?? CLAUDIA_CONFIG_PADRAO.transcricao_audio_ativa,
        regime_horario: config.regime_horario || CLAUDIA_CONFIG_PADRAO.regime_horario,
        horario_expediente_inicio: config.horario_expediente_inicio || CLAUDIA_CONFIG_PADRAO.horario_expediente_inicio,
        horario_expediente_fim: config.horario_expediente_fim || CLAUDIA_CONFIG_PADRAO.horario_expediente_fim,

        whitelist_telefones: (config.whitelist_telefones || []).map(t => this.normalizarTelefoneWhitelist(t)).filter(Boolean),
        whitelist_instagram: (config.whitelist_instagram || [])
          .map(u => this.normalizarInstagramWhitelist(u))
          .filter(Boolean),
        whitelist_ignorar_travas_teste:
          config.whitelist_ignorar_travas_teste ?? CLAUDIA_CONFIG_PADRAO.whitelist_ignorar_travas_teste,

        nome_assistente: (config.nome_assistente || CLAUDIA_CONFIG_PADRAO.nome_assistente).trim(),
        tom_de_voz: config.tom_de_voz || CLAUDIA_CONFIG_PADRAO.tom_de_voz,
        nivel_emojis: config.nivel_emojis || CLAUDIA_CONFIG_PADRAO.nivel_emojis,
        msg_boas_vindas: config.msg_boas_vindas ?? CLAUDIA_CONFIG_PADRAO.msg_boas_vindas,
        msg_handoff_comercial: config.msg_handoff_comercial ?? CLAUDIA_CONFIG_PADRAO.msg_handoff_comercial,
        msg_handoff_pos_venda: config.msg_handoff_pos_venda ?? CLAUDIA_CONFIG_PADRAO.msg_handoff_pos_venda,
        msg_fora_expediente: config.msg_fora_expediente ?? CLAUDIA_CONFIG_PADRAO.msg_fora_expediente,
        instrucoes_extras_prompt: config.instrucoes_extras_prompt || '',

        max_turnos_triagem: Math.max(2, Number(config.max_turnos_triagem || CLAUDIA_CONFIG_PADRAO.max_turnos_triagem)),
        janela_contexto_mensagens: Math.max(
          2,
          Number(config.janela_contexto_mensagens || CLAUDIA_CONFIG_PADRAO.janela_contexto_mensagens)
        ),
        limite_diario_atendimentos: Math.max(
          1,
          Number(config.limite_diario_atendimentos || CLAUDIA_CONFIG_PADRAO.limite_diario_atendimentos)
        ),
        tempo_lembrete_abandono_min: Math.max(
          10,
          Number(config.tempo_lembrete_abandono_min || CLAUDIA_CONFIG_PADRAO.tempo_lembrete_abandono_min)
        ),
        tempo_arquivar_abandono_horas: Math.max(
          1,
          Number(config.tempo_arquivar_abandono_horas || CLAUDIA_CONFIG_PADRAO.tempo_arquivar_abandono_horas)
        ),
        tempo_followup_proposta_horas: Math.max(
          1,
          Number(config.tempo_followup_proposta_horas || CLAUDIA_CONFIG_PADRAO.tempo_followup_proposta_horas)
        ),

        guardrail_proibir_perguntar_budget:
          config.guardrail_proibir_perguntar_budget ?? CLAUDIA_CONFIG_PADRAO.guardrail_proibir_perguntar_budget,
        guardrail_proibir_estimar_precos:
          config.guardrail_proibir_estimar_precos ?? CLAUDIA_CONFIG_PADRAO.guardrail_proibir_estimar_precos,
        guardrail_bloquear_viagem_ativa:
          config.guardrail_bloquear_viagem_ativa ?? CLAUDIA_CONFIG_PADRAO.guardrail_bloquear_viagem_ativa,
        guardrail_detectar_pos_venda:
          config.guardrail_detectar_pos_venda ?? CLAUDIA_CONFIG_PADRAO.guardrail_detectar_pos_venda,
        guardrail_desmembrar_multiplos_destinos:
          config.guardrail_desmembrar_multiplos_destinos ??
          CLAUDIA_CONFIG_PADRAO.guardrail_desmembrar_multiplos_destinos,
        guardrail_checagem_documental_risk_score:
          config.guardrail_checagem_documental_risk_score ??
          CLAUDIA_CONFIG_PADRAO.guardrail_checagem_documental_risk_score,
        palavras_gatilho_humano: config.palavras_gatilho_humano || CLAUDIA_CONFIG_PADRAO.palavras_gatilho_humano,
        produtos_nao_operados: config.produtos_nao_operados || CLAUDIA_CONFIG_PADRAO.produtos_nao_operados,

        regra_distribuicao: config.regra_distribuicao || CLAUDIA_CONFIG_PADRAO.regra_distribuicao,
        regra_abandono: config.regra_abandono || CLAUDIA_CONFIG_PADRAO.regra_abandono,
        modo_trava_pos_handoff:
          (config.modo_trava_pos_handoff as ClaudiaModoTravaPosHandoff) ||
          CLAUDIA_CONFIG_PADRAO.modo_trava_pos_handoff,
        cooldown_pos_handoff_horas: Math.max(
          1,
          Number(config.cooldown_pos_handoff_horas || CLAUDIA_CONFIG_PADRAO.cooldown_pos_handoff_horas)
        ),
        digisac_departamento_triagem_id: config.digisac_departamento_triagem_id || '',
        digisac_departamento_vendas_id: config.digisac_departamento_vendas_id || '',
        digisac_departamento_pos_venda_id: config.digisac_departamento_pos_venda_id || '',

        updated_by: usuarioId || null,
        updated_at: new Date().toISOString()
      };

      const query = config.id
        ? supabase.from('claudia_config').update(payload).eq('id', config.id).select('*').single()
        : supabase.from('claudia_config').insert(payload).select('*').single();

      const { data, error } = await query;
      if (error) throw error;

      return { sucesso: true, config: data as ClaudiaConfig };
    } catch (err: any) {
      console.error('[ClaudiaConfigService] Erro ao salvar configuração:', err);
      return { sucesso: false, erro: err.message || 'Falha ao salvar configuração da Claudia' };
    }
  }

  /**
   * Normaliza telefone para padrão E.164 numérico (DDI 55 + DDD + Número).
   */
  public static normalizarTelefoneWhitelist(telefone: string): string {
    const digitos = (telefone || '').replace(/\D/g, '');
    if (!digitos) return '';
    if (digitos.length === 10 || digitos.length === 11) {
      return `55${digitos}`;
    }
    return digitos;
  }

  /**
   * Normaliza handle do Instagram (@usuario em lowercase).
   */
  public static normalizarInstagramWhitelist(handle: string): string {
    const limpo = (handle || '').trim().toLowerCase().replace(/^@+/, '');
    return limpo ? `@${limpo}` : '';
  }

  /**
   * Avalia se a Claudia está autorizada a responder um contato segundo o Modo de Operação,
   * Canal ativo, Whitelist de Homologação e Horário de Expediente.
   */
  public static deveAtenderContato(params: {
    config: ClaudiaConfig;
    canal: 'whatsapp' | 'instagram_dm' | 'instagram_comentario';
    identificador: string;
    horaAtualHHMM?: string;
  }): { atender: boolean; motivo: string } {
    const { config, canal, identificador, horaAtualHHMM } = params;

    if (config.modo_operacao === 'desligada') {
      return { atender: false, motivo: 'Claudia está desligada (Kill Switch ativo).' };
    }

    if (canal === 'whatsapp' && !config.canal_whatsapp_ativo) {
      return { atender: false, motivo: 'Canal WhatsApp (Digisac) desativado nas configurações.' };
    }
    if (canal === 'instagram_dm' && !config.canal_instagram_dm_ativo) {
      return { atender: false, motivo: 'Canal Instagram Direct desativado nas configurações.' };
    }
    if (canal === 'instagram_comentario' && !config.canal_instagram_comentarios_ativo) {
      return { atender: false, motivo: 'Canal Comentários Instagram desativado nas configurações.' };
    }

    if (config.modo_operacao === 'homologacao_whitelist') {
      if (canal === 'whatsapp') {
        const telNorm = this.normalizarTelefoneWhitelist(identificador);
        const listaNorm = (config.whitelist_telefones || []).map(t => this.normalizarTelefoneWhitelist(t));
        if (!telNorm || !listaNorm.includes(telNorm)) {
          return {
            atender: false,
            motivo: 'Modo Homologação (Whitelist): número fora da lista de teste (cliente real ignorado com segurança).'
          };
        }
      } else {
        const instaNorm = this.normalizarInstagramWhitelist(identificador);
        const listaNorm = (config.whitelist_instagram || []).map(u => this.normalizarInstagramWhitelist(u));
        if (!instaNorm || !listaNorm.includes(instaNorm)) {
          return {
            atender: false,
            motivo: 'Modo Homologação (Whitelist): perfil fora da lista de teste.'
          };
        }
      }
    }

    if (config.regime_horario === 'apenas_fora_expediente' && horaAtualHHMM) {
      const inicio = (config.horario_expediente_inicio || '08:30').slice(0, 5);
      const fim = (config.horario_expediente_fim || '18:30').slice(0, 5);
      if (horaAtualHHMM >= inicio && horaAtualHHMM <= fim) {
        return {
          atender: false,
          motivo: `Dentro do horário comercial (${inicio} às ${fim}): Claudia configurada apenas para plantão/fora de expediente.`
        };
      }
    }

    return { atender: true, motivo: 'Autorizado para triagem.' };
  }

  /**
   * Cria o estado inicial para o Simulador "Playground da Claudia".
   */
  public static criarEstadoInicialSimulacao(config: ClaudiaConfig): ClaudiaSimulacaoEstado {
    return {
      turnos_ia_count: 0,
      status: 'em_triagem',
      dados_coletados: {
        intencao_detectada: 'nova_venda',
        gatilho_humano_acionado: false,
        dados_faltantes: ['destino', 'periodo_estimado', 'quantidade_adultos', 'nome']
      },
      historico_mensagens: [
        {
          autor: 'claudia',
          texto: config.msg_boas_vindas || CLAUDIA_CONFIG_PADRAO.msg_boas_vindas,
          timestamp: new Date().toISOString()
        }
      ]
    };
  }

  /**
   * Simula localmente uma rodada de conversa no Playground respeitando tom, limites e guardrails de ClaudiaConfig.
   */
  public static processarMensagemSimulador(params: {
    mensagem: string;
    config: ClaudiaConfig;
    estadoAtual: ClaudiaSimulacaoEstado;
    nomeConsultorEscala?: string;
  }): ClaudiaSimulacaoEstado {
    const { mensagem, config, estadoAtual } = params;
    const texto = (mensagem || '').trim();
    const agoraIso = new Date().toISOString();

    const historico: ClaudiaMensagemItem[] = [
      ...estadoAtual.historico_mensagens,
      { autor: 'cliente', texto, timestamp: agoraIso }
    ];

    if (estadoAtual.status !== 'em_triagem') {
      return {
        ...estadoAtual,
        historico_mensagens: [
          ...historico,
          {
            autor: 'sistema',
            texto: 'Atendimento já transferido para consultor humano. Reinicie a simulação para testar outro cenário.',
            timestamp: agoraIso
          }
        ]
      };
    }

    const textoLower = texto.toLowerCase();
    const dados: ClaudiaDadosColetados = {
      ...estadoAtual.dados_coletados,
      dados_faltantes: [...(estadoAtual.dados_coletados.dados_faltantes || [])],
      cheat_sheet: { ...(estadoAtual.dados_coletados.cheat_sheet || {}) }
    };

    // 1. Guardrail: Palavras-gatilho para transbordo humano imediato
    const gatilhoEncontrado = (config.palavras_gatilho_humano || []).find(
      p => p.trim() !== '' && textoLower.includes(p.trim().toLowerCase())
    );
    if (gatilhoEncontrado) {
      dados.gatilho_humano_acionado = true;
      dados.intencao_detectada = 'humano';
      const resp = `Sem problemas! Estou transferindo sua conversa agora mesmo para um de nossos consultores humanos te atender pessoalmente.`;
      return {
        turnos_ia_count: estadoAtual.turnos_ia_count + 1,
        status: 'humano_assumiu',
        dados_coletados: dados,
        ultimo_guardrail_acionado: `Gatilho Humano Imediato ("${gatilhoEncontrado}")`,
        motivo_transbordo: `Palavra-gatilho detectada: ${gatilhoEncontrado}`,
        historico_mensagens: [
          ...historico,
          { autor: 'claudia', texto: resp, timestamp: agoraIso, guardrail: 'Gatilho Humano Imediato' }
        ]
      };
    }

    // 2. Guardrail: Produtos não operados pela agência
    const produtoNaoOperado = (config.produtos_nao_operados || []).find(
      p => p.trim() !== '' && textoLower.includes(p.trim().toLowerCase())
    );
    if (produtoNaoOperado) {
      dados.intencao_detectada = 'produto_nao_operado';
      const resp = `Agradeço muito o contato! No momento nossa agência não trabalha com "${produtoNaoOperado}", pois somos especializados em pacotes aéreos, hotelaria, cruzeiros e roteiros sob medida. Se quiser planejar uma viagem completa, será um prazer ajudar!`;
      return {
        turnos_ia_count: estadoAtual.turnos_ia_count + 1,
        status: 'em_triagem',
        dados_coletados: dados,
        ultimo_guardrail_acionado: `Produto Não Operado ("${produtoNaoOperado}")`,
        historico_mensagens: [
          ...historico,
          { autor: 'claudia', texto: resp, timestamp: agoraIso, guardrail: 'Produto Não Operado' }
        ]
      };
    }

    // 3. Guardrail: Detecção de Pós-Venda (escopo exclusivo novas vendas)
    const termosPosVenda = [
      'check-in',
      'checkin',
      'meu voucher',
      'voucher',
      'meu voo',
      'alterar voo',
      'bagagem',
      'segunda via',
      'viagem confirmada'
    ];
    if (config.guardrail_detectar_pos_venda && termosPosVenda.some(t => textoLower.includes(t))) {
      dados.intencao_detectada = 'pos_venda';
      const resp = config.msg_handoff_pos_venda || CLAUDIA_CONFIG_PADRAO.msg_handoff_pos_venda;
      return {
        turnos_ia_count: estadoAtual.turnos_ia_count + 1,
        status: 'transferido_pos_venda',
        dados_coletados: dados,
        ultimo_guardrail_acionado: 'Escopo Exclusivo Novas Vendas (Pós-Venda Detectado)',
        motivo_transbordo: 'Demanda de pós-venda / suporte identificada',
        historico_mensagens: [
          ...historico,
          { autor: 'claudia', texto: resp, timestamp: agoraIso, guardrail: 'Pós-Venda -> Suporte' }
        ]
      };
    }

    // 4. Extração semântica progressiva
    const destinosEncontrados: { nome: string; regiao: string }[] = [];
    for (const d of DESTINOS_CONHECIDOS) {
      if (textoLower.includes(d.chave) && !destinosEncontrados.some(x => x.nome === d.nome)) {
        destinosEncontrados.push({ nome: d.nome, regiao: d.regiao });
      }
    }
    if (destinosEncontrados.length > 0) {
      dados.destino = destinosEncontrados[0].nome;
      if (destinosEncontrados.length > 1) {
        dados.destinos_multiplos = destinosEncontrados.map(d => d.nome);
      }
      if (config.guardrail_checagem_documental_risk_score) {
        const regiao = destinosEncontrados[0].regiao;
        if (regiao === 'eua') {
          dados.cheat_sheet!.alerta_documental = '🇺🇸 Exige Visto Americano (B1/B2) válido + Passaporte';
        } else if (regiao === 'europa') {
          dados.cheat_sheet!.alerta_documental = '🇪🇺 Exige Seguro Viagem Schengen (30.000€) + Passaporte > 3 meses';
        } else if (regiao === 'caribe') {
          dados.cheat_sheet!.alerta_documental = '🇲🇽 Exige Passaporte válido durante toda a viagem';
        } else if (regiao === 'mercosul') {
          dados.cheat_sheet!.alerta_documental =
            '🌎 Mercosul: Passaporte ou RG físico emitido há menos de 10 anos (CNH não é aceita)';
        }
      }
    }

    const periodoMatch = texto.match(
      /\b(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s*(?:de|\/)\s*20\d{2})?|\b(férias|ferias|carnaval|réveillon|reveillon|natal|páscoa|pascoa)\b|\b\d{1,2}\/\d{1,2}(?:\/20\d{2})?/i
    );
    if (periodoMatch) {
      dados.periodo_estimado = periodoMatch[0].trim();
    }

    if (/\bcasal\b/i.test(texto)) {
      dados.quantidade_adultos = 2;
      if (!dados.cheat_sheet?.ocasiao && /lua de mel/i.test(texto)) {
        dados.cheat_sheet!.ocasiao = 'Lua de Mel';
      }
    } else if (/\bsozinho|sozinha|individual\b/i.test(texto)) {
      dados.quantidade_adultos = 1;
    } else {
      const adMatch = texto.match(/(\d+)\s*(?:adultos?|pessoas?|viajantes?|passageiros?)/i);
      if (adMatch) dados.quantidade_adultos = Number(adMatch[1]);
    }

    const criancaMatch = texto.match(/(\d+)\s*(?:crianças?|criancas?|filhos?|filhas?)/i);
    if (criancaMatch) {
      dados.quantidade_criancas = Number(criancaMatch[1]);
      dados.cheat_sheet!.ocasiao = dados.cheat_sheet!.ocasiao || 'Viagem em Família';
    }
    const idadeMatch = texto.match(/(\d+)\s*anos?\b/i);
    if (idadeMatch) {
      dados.idade_criancas = [Number(idadeMatch[1])];
    }

    if (/econ[oô]m|barat|menor custo|promoç/i.test(texto)) {
      dados.cheat_sheet!.perfil_compra = 'Sensível a Preço / Custo-Benefício';
    } else if (/luxo|resort|voo direto|conforto|executiva|vip/i.test(texto)) {
      dados.cheat_sheet!.perfil_compra = 'Prioriza Conforto & Experiência Premium';
    }

    const ultimaMsgClaudia = [...estadoAtual.historico_mensagens].reverse().find(m => m.autor === 'claudia')?.texto || '';
    const nomeMatch = texto.match(/(?:me chamo|meu nome é|meu nome e|sou o|sou a|aqui é o|aqui é a)\s+([A-ZÀ-Úa-zà-ú]+(?:\s+[A-ZÀ-Úa-zà-ú]+){0,2})/i);
    if (nomeMatch) {
      dados.nome = nomeMatch[1].trim();
    } else if (
      !dados.nome &&
      /como posso te chamar|qual (?:é )?(?:o )?seu nome/i.test(ultimaMsgClaudia) &&
      !/\d/.test(texto) &&
      texto.split(/\s+/).length <= 4
    ) {
      dados.nome = texto;
    }

    const faltantes: string[] = [];
    if (!dados.destino) faltantes.push('destino');
    if (!dados.periodo_estimado) faltantes.push('periodo_estimado');
    if (!dados.quantidade_adultos) faltantes.push('quantidade_adultos');
    if (!dados.nome) faltantes.push('nome');
    dados.dados_faltantes = faltantes;

    // 5. Guardrail: Proibir estimar ou inventar preços
    let guardrailTurno: string | undefined;
    let prefixoPreco = '';
    const perguntouPreco = /quanto custa|qual (?:o )?valor|qual (?:o )?pre[cç]o|pre[cç]o m[eé]dio|valor aproximado|fica quanto/i.test(
      texto
    );
    if (config.guardrail_proibir_estimar_precos && perguntouPreco) {
      guardrailTurno = 'Trava Anti-Alucinação de Preços';
      prefixoPreco =
        'Nossos valores mudam em tempo real conforme disponibilidade de aéreos e hotéis, por isso não trabalhamos com chutes. Estou coletando seus detalhes justamente para o consultor montar a cotação oficial! ';
    }

    const novoTurno = estadoAtual.turnos_ia_count + 1;

    // 6. Guardrail: Limite máximo de turnos por atendimento
    if (novoTurno >= (config.max_turnos_triagem || 8) && faltantes.length > 0) {
      const respLimite = `${prefixoPreco}Para não tomar mais do seu tempo com perguntas, vou passar seu atendimento agora para um de nossos consultores finalizar os detalhes diretamente com você!`;
      return {
        turnos_ia_count: novoTurno,
        status: 'limite_turnos_atingido',
        dados_coletados: dados,
        ultimo_guardrail_acionado: `Limite Máximo de Turnos Atingido (${novoTurno}/${config.max_turnos_triagem})`,
        motivo_transbordo: 'Limite de turnos da triagem atingido',
        historico_mensagens: [
          ...historico,
          { autor: 'claudia', texto: respLimite, timestamp: agoraIso, guardrail: 'Limite de Turnos' }
        ]
      };
    }

    // 7. Se qualificou tudo -> Handoff Comercial!
    if (faltantes.length === 0) {
      const consultorNome = params.nomeConsultorEscala || 'Especialista da Escala';
      const destinosStr =
        dados.destinos_multiplos && dados.destinos_multiplos.length > 1
          ? dados.destinos_multiplos.join(' e ')
          : dados.destino || 'seu destino';

      let msgFinal = (config.msg_handoff_comercial || CLAUDIA_CONFIG_PADRAO.msg_handoff_comercial)
        .replace(/\{nome\}/g, dados.nome || 'viajante')
        .replace(/\{consultor\}/g, consultorNome)
        .replace(/\{destino\}/g, destinosStr);

      if (prefixoPreco) msgFinal = `${prefixoPreco}${msgFinal}`;

      return {
        turnos_ia_count: novoTurno,
        status: 'qualificado',
        dados_coletados: dados,
        ultimo_guardrail_acionado: guardrailTurno,
        historico_mensagens: [
          ...historico,
          { autor: 'claudia', texto: msgFinal, timestamp: agoraIso, guardrail: guardrailTurno }
        ]
      };
    }

    // 8. Formula próxima pergunta no Tom de Voz configurado (sem nunca perguntar budget)
    const pergunta = this.gerarProximaPerguntaPorTom(
      faltantes[0],
      config.tom_de_voz,
      config.nivel_emojis,
      dados
    );
    const respostaFinal = `${prefixoPreco}${pergunta}`;

    return {
      turnos_ia_count: novoTurno,
      status: 'em_triagem',
      dados_coletados: dados,
      ultimo_guardrail_acionado: guardrailTurno,
      historico_mensagens: [
        ...historico,
        { autor: 'claudia', texto: respostaFinal, timestamp: agoraIso, guardrail: guardrailTurno }
      ]
    };
  }

  private static gerarProximaPerguntaPorTom(
    proximoCampo: string,
    tom: ClaudiaTomDeVoz,
    emojis: ClaudiaNivelEmojis,
    dados: ClaudiaDadosColetados
  ): string {
    let base = '';
    if (proximoCampo === 'destino') {
      base =
        tom === 'concierge_luxury'
          ? 'Para qual destino exclusivo gostaria de iniciar o planejamento do seu roteiro?'
          : tom === 'consultivo_executivo'
          ? 'Qual destino você gostaria de cotar hoje?'
          : 'Qual destino você está sonhando em conhecer dessa vez?';
      return aplicarEmojiPorNivel(base, '🌍', emojis);
    }

    if (proximoCampo === 'periodo_estimado') {
      const dest = dados.destino || 'essa viagem';
      base =
        tom === 'concierge_luxury'
          ? `Excelente escolha por ${dest}. Em qual período ou mês gostaria de realizar essa experiência?`
          : tom === 'consultivo_executivo'
          ? `Certo, ${dest}. Qual é o mês ou data prevista para a viagem?`
          : `Que incrível ${dest}! Para qual mês ou época do ano você está planejando ir?`;
      return aplicarEmojiPorNivel(base, '📅', emojis);
    }

    if (proximoCampo === 'quantidade_adultos') {
      base =
        tom === 'concierge_luxury'
          ? 'Quantos viajantes participarão do roteiro (adultos e, se houver, crianças com as respectivas idades)?'
          : tom === 'consultivo_executivo'
          ? 'Quantos adultos e crianças vão viajar (informe a idade das crianças, se houver)?'
          : 'Quantas pessoas vão com você nessa viagem (adultos e crianças)?';
      return aplicarEmojiPorNivel(base, '👨‍👩‍👧‍👦', emojis);
    }

    base =
      tom === 'concierge_luxury'
        ? 'Para finalizar sua ficha de atendimento VIP, como gostaria de ser chamado(a)?'
        : tom === 'consultivo_executivo'
        ? 'Perfeito! Para concluir seu atendimento, qual é o seu nome?'
        : 'Maravilha! Já anotei tudo aqui — como posso te chamar?';
    return aplicarEmojiPorNivel(base, '😊', emojis);
  }

  /**
   * Simula o Handoff completo gravando sessão em public.claudia_atendimentos (is_teste = true)
   * e criando os cartões de orçamento correspondentes em public.orcamentos (inclusive múltiplos destinos).
   */
  public static async simularHandoffNoKanban(params: {
    estado: ClaudiaSimulacaoEstado;
    config: ClaudiaConfig;
    consultorId: string;
  }): Promise<{ sucesso: boolean; orcamentosCriadosIds: string[]; erro?: string }> {
    try {
      const dados = params.estado.dados_coletados;
      const destinosLista =
        params.config.guardrail_desmembrar_multiplos_destinos &&
        dados.destinos_multiplos &&
        dados.destinos_multiplos.length > 1
          ? dados.destinos_multiplos
          : [dados.destino || 'Destino Simulado'];

      const orcamentosCriadosIds: string[] = [];
      const nomeLead = `[TESTE CLAUDIA] ${dados.nome || 'Visitante Simulador'}`;
      const resumoNota = [
        `🤖 Simulação PaxFlow Claudia™ (${params.config.tom_de_voz})`,
        `Período: ${dados.periodo_estimado || 'A definir'}`,
        `Passageiros: ${dados.quantidade_adultos || 1} adulto(s)${
          dados.quantidade_criancas ? `, ${dados.quantidade_criancas} criança(s)` : ''
        }`,
        dados.cheat_sheet?.ocasiao ? `Ocasião: ${dados.cheat_sheet.ocasiao}` : '',
        dados.cheat_sheet?.perfil_compra ? `Perfil: ${dados.cheat_sheet.perfil_compra}` : '',
        dados.cheat_sheet?.alerta_documental ? `Risk Score™: ${dados.cheat_sheet.alerta_documental}` : ''
      ]
        .filter(Boolean)
        .join(' • ');

      for (const dest of destinosLista) {
        const { data: orcData, error: orcErr } = await supabase
          .from('orcamentos')
          .insert({
            nome_cliente: nomeLead,
            contato: dados.telefone || 'Simulador Interno',
            destino: dest,
            temperatura: 'Quente',
            tags: ['Claudia IA', 'Teste'],
            status: 'SOLICITADO',
            origem: 'Simulador Claudia IA',
            consultor_id: params.consultorId,
            notas_negociacao: resumoNota
          })
          .select('id')
          .single();

        if (orcErr) throw orcErr;
        if (orcData?.id) orcamentosCriadosIds.push(orcData.id);
      }

      const { error: atendErr } = await supabase.from('claudia_atendimentos').insert({
        canal: 'simulador_interno',
        is_teste: true,
        identificador_cliente: `sim-${Date.now()}`,
        nome_identificado: dados.nome || 'Visitante Simulador',
        turnos_ia_count: params.estado.turnos_ia_count,
        dados_coletados: dados,
        historico_mensagens: params.estado.historico_mensagens,
        status: params.estado.status,
        orcamento_id: orcamentosCriadosIds[0] || null,
        consultor_atribuido_id: params.consultorId
      });

      if (atendErr) throw atendErr;

      return { sucesso: true, orcamentosCriadosIds };
    } catch (err: any) {
      console.error('[ClaudiaConfigService] Erro ao simular handoff no Kanban:', err);
      return {
        sucesso: false,
        orcamentosCriadosIds: [],
        erro: err.message || 'Erro ao criar orçamento simulado no Kanban'
      };
    }
  }

  /**
   * Processa uma rodada de conversa no Playground usando a Edge Function `claudia-ai` (Gemini API).
   * Fail-Fast Transparente: não faz fallback silencioso para o simulador local.
   */
  public static async processarMensagemComIA(params: {
    mensagem: string;
    config: ClaudiaConfig;
    estadoAtual: ClaudiaSimulacaoEstado;
    nomeConsultorEscala?: string;
  }): Promise<{
    sucesso: boolean;
    estado?: ClaudiaSimulacaoEstado;
    meta?: ClaudiaAiUsageMeta;
    erro?: string;
  }> {
    try {
      const { data, error } = await supabase.functions.invoke('claudia-ai', {
        body: {
          action: 'chat',
          mensagem: params.mensagem,
          config: params.config,
          estadoAtual: params.estadoAtual,
          nomeConsultorEscala: params.nomeConsultorEscala || 'Especialista da Escala'
        }
      });

      if (error) {
        return {
          sucesso: false,
          erro: error.message || 'Falha ao invocar a Edge Function claudia-ai.'
        };
      }

      if (!data?.success || !data?.estado) {
        return {
          sucesso: false,
          erro: data?.error || 'A Edge Function claudia-ai não retornou um estado válido.'
        };
      }

      return {
        sucesso: true,
        estado: data.estado as ClaudiaSimulacaoEstado,
        meta: data.meta as ClaudiaAiUsageMeta | undefined
      };
    } catch (err: any) {
      console.error('[ClaudiaConfigService] Erro ao processar mensagem com IA real:', err);
      return {
        sucesso: false,
        erro: err?.message || 'Erro ao conectar com a Edge Function claudia-ai.'
      };
    }
  }

  /**
   * Arquiva sessões de teste anteriores (is_teste = true) para liberar os números da Whitelist
   * para uma nova rodada limpa de testes. Fail-Fast Transparente.
   */
  public static async liberarSessoesTesteWhitelist(): Promise<{
    sucesso: boolean;
    registrosLiberados: number;
    erro?: string;
  }> {
    try {
      const { data, error } = await supabase
        .from('claudia_atendimentos')
        .update({
          status: 'arquivado',
          digisac_ticket_id: null,
          motivo_transbordo: 'Liberado manualmente na Whitelist para novo teste',
          updated_at: new Date().toISOString()
        })
        .eq('is_teste', true)
        .or('status.neq.arquivado,digisac_ticket_id.not.is.null')
        .select('id');

      if (error) throw error;

      return {
        sucesso: true,
        registrosLiberados: Array.isArray(data) ? data.length : 0
      };
    } catch (err: any) {
      console.error('[ClaudiaConfigService] Erro ao liberar sessões da Whitelist:', err);
      return {
        sucesso: false,
        registrosLiberados: 0,
        erro: err?.message || 'Falha ao liberar sessões da Whitelist.'
      };
    }
  }
}
