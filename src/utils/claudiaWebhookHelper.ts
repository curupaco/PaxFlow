export interface EventoDigisacClassificado {
  tipo: 'ignorar' | 'mensagem_cliente' | 'intervencao_humana';
  motivo?: string;
  contactId?: string;
  ticketId?: string;
  text?: string;
  isAudio?: boolean;
  mediaUrl?: string;
  mediaMimeType?: string;
  departmentId?: string;
  telefonePayload?: string;
  nomePayload?: string;
}

/**
 * Normaliza um número de telefone para comparação/armazenamento (somente dígitos, com prefixo 55 quando BR).
 */
export function normalizarTelefoneDigisac(raw: string): string {
  const digitos = String(raw || '').replace(/\D/g, '');
  if (!digitos) return '';
  if ((digitos.length === 10 || digitos.length === 11) && !digitos.startsWith('55')) {
    return `55${digitos}`;
  }
  return digitos;
}

/**
 * Verifica se o telefone recebido corresponde a algum número cadastrado na Whitelist de Homologação.
 */
export function telefoneEstaNaWhitelist(telefone: string, whitelist: string[]): boolean {
  const normAlvo = normalizarTelefoneDigisac(telefone);
  if (!normAlvo || !Array.isArray(whitelist) || whitelist.length === 0) return false;
  const sufixoAlvo = normAlvo.slice(-8);

  return whitelist.some(item => {
    const normItem = normalizarTelefoneDigisac(item);
    if (!normItem) return false;
    return normItem === normAlvo || (sufixoAlvo.length === 8 && normItem.slice(-8) === sufixoAlvo);
  });
}

/**
 * Classifica um evento recebido pelo Webhook do Digisac, protegendo contra loops quando
 * o token é compartilhado com um usuário humano.
 */
export function classificarEventoDigisac(body: any): EventoDigisacClassificado {
  if (!body || typeof body !== 'object') {
    return { tipo: 'ignorar', motivo: 'payload_vazio' };
  }

  const eventName = String(body.event || body.type || '').toLowerCase();
  const data = body.data || body;

  if (eventName && eventName !== 'message.created' && !eventName.includes('message')) {
    return { tipo: 'ignorar', motivo: `evento_nao_suportado:${eventName}` };
  }

  if (data.isGroup === true || data.contact?.isGroup === true) {
    return { tipo: 'ignorar', motivo: 'mensagem_de_grupo' };
  }

  const contactId = String(data.contactId || data.contact?.id || '');
  const ticketId = String(data.ticketId || data.ticket?.id || '');
  const text = String(data.text || data.body || data.message || '').trim();
  const origin = String(data.origin || '').toLowerCase();
  const isFromMe = data.isFromMe === true || data.fromMe === true;

  if (isFromMe) {
    if (origin === 'bot') {
      return { tipo: 'ignorar', motivo: 'bot_message', contactId, ticketId, text };
    }
    return {
      tipo: 'intervencao_humana',
      motivo: 'atendente_respondeu_manualmente',
      contactId,
      ticketId,
      text
    };
  }

  const msgType = String(data.type || '').toLowerCase();
  const fileObj = data.file || (Array.isArray(data.files) ? data.files[0] : null);
  const mediaUrl = String(fileObj?.url || data.fileUrl || data.mediaUrl || '').trim();
  const mediaMimeType = String(fileObj?.mimetype || fileObj?.mimeType || data.mimetype || '').trim();
  const isAudio =
    msgType === 'ptt' ||
    msgType === 'audio' ||
    msgType === 'voice' ||
    mediaMimeType.startsWith('audio/');

  if (!text && !isAudio) {
    return { tipo: 'ignorar', motivo: 'mensagem_sem_texto_ou_audio', contactId, ticketId };
  }

  if (!contactId) {
    return { tipo: 'ignorar', motivo: 'contact_id_ausente' };
  }

  return {
    tipo: 'mensagem_cliente',
    contactId,
    ticketId: ticketId || undefined,
    text,
    isAudio,
    mediaUrl: mediaUrl || undefined,
    mediaMimeType: mediaMimeType || undefined,
    departmentId: String(data.departmentId || data.ticket?.departmentId || '') || undefined,
    telefonePayload: String(
      data.contact?.data?.number || data.contact?.number || data.number || data.from || ''
    ).trim() || undefined,
    nomePayload: String(data.contact?.name || data.contactName || '').trim() || undefined
  };
}

/**
 * Verifica se o instante informado (UTC) está dentro do expediente comercial no fuso de Brasília (UTC-3).
 * Considera segunda a sexta entre `inicioHHMM` e `fimHHMM`.
 */
export function estaDentroDoExpedienteBr(
  agoraUtc: Date,
  inicioHHMM: string = '08:30',
  fimHHMM: string = '18:30'
): boolean {
  const brMs = agoraUtc.getTime() - 3 * 60 * 60 * 1000;
  const brDate = new Date(brMs);
  const diaSemana = brDate.getUTCDay(); // 0 = dom, 6 = sáb
  if (diaSemana === 0 || diaSemana === 6) {
    return false;
  }

  const [iniH, iniM] = String(inicioHHMM || '08:30').split(':').map(n => Number(n) || 0);
  const [fimH, fimM] = String(fimHHMM || '18:30').split(':').map(n => Number(n) || 0);
  const minutosAtual = brDate.getUTCHours() * 60 + brDate.getUTCMinutes();
  const minutosInicio = iniH * 60 + iniM;
  const minutosFim = fimH * 60 + fimM;

  return minutosAtual >= minutosInicio && minutosAtual <= minutosFim;
}
