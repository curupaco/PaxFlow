import { ClaudiaAtendimentoRecord, ClaudiaConfig } from '../types';

export interface ResultadoAvaliacaoAbandono {
  acao: 'nenhuma' | 'enviar_lembrete' | 'arquivar_abandono';
  motivo: string;
  mensagem?: string;
}

export interface ResultadoAvaliacaoFollowupProposta {
  acao: 'nenhuma' | 'enviar_followup';
  motivo: string;
  mensagem?: string;
}

const STATUS_ORCAMENTO_ENCERRADO = new Set([
  'CONCLUIDO',
  'ACEITO',
  'DESISTIDO',
  'CANCELADO',
  'PERDIDO'
]);

function obterTimestampReferenciaMs(atendimento: ClaudiaAtendimentoRecord, agoraMs: number): number {
  const ref = atendimento.updated_at || atendimento.created_at;
  if (ref) {
    const parsed = Date.parse(ref);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const ultimaMsg = atendimento.historico_mensagens?.[atendimento.historico_mensagens.length - 1];
  if (ultimaMsg?.timestamp) {
    const parsedMsg = Date.parse(ultimaMsg.timestamp);
    if (!Number.isNaN(parsedMsg)) return parsedMsg;
  }
  return agoraMs;
}

/**
 * Avalia se um atendimento em triagem parou de responder e deve receber lembrete (ex: 120 min)
 * ou ser arquivado por abandono (ex: 24h). Zero chamadas de LLM.
 */
export function avaliarAcaoAbandonoTriagem(params: {
  atendimento: ClaudiaAtendimentoRecord;
  config: Pick<
    ClaudiaConfig,
    'tempo_lembrete_abandono_min' | 'tempo_arquivar_abandono_horas' | 'nome_assistente'
  >;
  agoraMs?: number;
}): ResultadoAvaliacaoAbandono {
  const { atendimento, config, agoraMs = Date.now() } = params;

  if (atendimento.status !== 'em_triagem' || atendimento.canal !== 'whatsapp') {
    return { acao: 'nenhuma', motivo: 'Atendimento não elegível para abandono de triagem' };
  }

  const refMs = obterTimestampReferenciaMs(atendimento, agoraMs);
  const minutosInativo = Math.max(0, (agoraMs - refMs) / 60000);

  const limiteArquivarMin = Math.max(60, (Number(config.tempo_arquivar_abandono_horas) || 24) * 60);
  if (minutosInativo >= limiteArquivarMin) {
    return {
      acao: 'arquivar_abandono',
      motivo: `Inativo há ${Math.round(minutosInativo / 60)}h (limite ${config.tempo_arquivar_abandono_horas || 24}h)`
    };
  }

  const limiteLembreteMin = Math.max(15, Number(config.tempo_lembrete_abandono_min) || 120);
  if (!atendimento.lembrete_abandono_enviado_em && minutosInativo >= limiteLembreteMin) {
    const nome = atendimento.dados_coletados?.nome || atendimento.nome_identificado || '';
    const destino = atendimento.dados_coletados?.destino || '';
    const saudacao = nome ? `Oi, ${nome}!` : 'Oi!';
    const trechoDestino = destino ? ` sua viagem para ${destino}` : ' o seu roteiro de viagem';

    return {
      acao: 'enviar_lembrete',
      motivo: `Inativo há ${Math.round(minutosInativo)} min (limite ${limiteLembreteMin} min)`,
      mensagem: `${saudacao} Passando só para saber se você ainda gostaria que eu encaminhasse${trechoDestino} para um de nossos consultores montar uma cotação especial para você. 😊`
    };
  }

  return { acao: 'nenhuma', motivo: 'Dentro da janela ativa' };
}

/**
 * Avalia se um atendimento já qualificado e com orçamento aberto deve receber 1 follow-up
 * automático (ex: 48h após qualificação), sem chamar LLM.
 */
export function avaliarAcaoFollowupProposta(params: {
  atendimento: ClaudiaAtendimentoRecord;
  orcamento?: { id?: string; status?: string | null } | null;
  config: Pick<ClaudiaConfig, 'tempo_followup_proposta_horas'>;
  agoraMs?: number;
}): ResultadoAvaliacaoFollowupProposta {
  const { atendimento, orcamento, config, agoraMs = Date.now() } = params;

  if (atendimento.status !== 'qualificado' || atendimento.canal !== 'whatsapp') {
    return { acao: 'nenhuma', motivo: 'Atendimento não está em status qualificado no WhatsApp' };
  }
  if (atendimento.followup_proposta_enviado_em) {
    return { acao: 'nenhuma', motivo: 'Follow-up da proposta já enviado anteriormente' };
  }
  if (!atendimento.orcamento_id || !orcamento) {
    return { acao: 'nenhuma', motivo: 'Orçamento vinculado não encontrado' };
  }

  const statusOrc = String(orcamento.status || '').trim().toUpperCase();
  if (STATUS_ORCAMENTO_ENCERRADO.has(statusOrc)) {
    return { acao: 'nenhuma', motivo: `Orçamento já encerrado (${statusOrc})` };
  }

  const refMs = obterTimestampReferenciaMs(atendimento, agoraMs);
  const horasDecorridas = Math.max(0, (agoraMs - refMs) / 3600000);
  const limiteHoras = Math.max(1, Number(config.tempo_followup_proposta_horas) || 48);

  if (horasDecorridas < limiteHoras) {
    return { acao: 'nenhuma', motivo: 'Ainda dentro do prazo antes do follow-up' };
  }

  const nome = atendimento.dados_coletados?.nome || atendimento.nome_identificado || '';
  const destino = atendimento.dados_coletados?.destino || '';
  const saudacao = nome ? `Olá, ${nome}!` : 'Olá!';
  const trechoDestino = destino ? ` para ${destino}` : '';

  return {
    acao: 'enviar_followup',
    motivo: `Orçamento em aberto há ${Math.round(horasDecorridas)}h (limite ${limiteHoras}h)`,
    mensagem: `${saudacao} Tudo bem? Passando para saber se você conseguiu conversar com nosso especialista sobre a sua viagem${trechoDestino} ou se precisa de algum ajuste nas opções! ✈️`
  };
}

/**
 * Deduplica atendimentos pelo telefone (últimos 8 dígitos), mantendo o mais recente
 * em `principais` e separando os mais antigos do mesmo número em `duplicados` para evitar spam.
 */
export function deduplicarAtendimentosPorTelefone<
  T extends { id: string; identificador_cliente: string; updated_at?: string | null; created_at?: string | null }
>(atendimentos: T[]): { principais: T[]; duplicados: T[] } {
  const ordenados = [...(atendimentos || [])].sort((a, b) => {
    const tA = Date.parse(a.updated_at || a.created_at || '') || 0;
    const tB = Date.parse(b.updated_at || b.created_at || '') || 0;
    return tB - tA;
  });

  const vistos = new Set<string>();
  const principais: T[] = [];
  const duplicados: T[] = [];

  for (const item of ordenados) {
    const digitos = String(item.identificador_cliente || '').replace(/\D/g, '');
    const chave = digitos.length >= 8 ? digitos.slice(-8) : digitos || item.id;
    if (vistos.has(chave)) {
      duplicados.push(item);
    } else {
      vistos.add(chave);
      principais.push(item);
    }
  }

  return { principais, duplicados };
}
