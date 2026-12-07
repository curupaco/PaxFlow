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
  ticketUserId?: string;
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
    ticketUserId: String(data.userId || data.ticket?.userId || '').trim() || undefined,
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

export interface DigisacUserOnline {
  id: string;
  name: string;
  email: string;
  status: string;
  departmentIds: string[];
}

export function normalizarTextoComparacao(valor: string): string {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Filtra os usuários retornados por GET /api/v1/users do Digisac mantendo apenas
 * operadores ativos que estão ONLINE no momento e pertencem ao departamento alvo.
 */
export function filtrarUsuariosOnlineDigisac(users: any[], departmentId?: string): DigisacUserOnline[] {
  if (!Array.isArray(users)) return [];
  const deptAlvo = String(departmentId || '').trim();

  return users
    .filter((u: any) => {
      if (!u || u.archivedAt || u.deletedAt) return false;
      const ehOnline =
        String(u.status || '').toLowerCase() === 'online' ||
        u.clientsStatus?.web === 'online' ||
        u.clientsStatus?.app === 'online';
      if (!ehOnline) return false;

      if (deptAlvo && Array.isArray(u.departments)) {
        return u.departments.some((d: any) => String(d?.id || '') === deptAlvo);
      }
      return true;
    })
    .map((u: any) => ({
      id: String(u.id || ''),
      name: String(u.name || u.email || 'Consultor').trim(),
      email: String(u.email || '').trim().toLowerCase(),
      status: String(u.status || 'online').toLowerCase(),
      departmentIds: Array.isArray(u.departments) ? u.departments.map((d: any) => String(d?.id || '')).filter(Boolean) : []
    }))
    .filter(u => Boolean(u.id));
}

function parearDigisacComPaxflow(digisacUser: DigisacUserOnline, perfisPaxflow: any[]): any | null {
  if (!Array.isArray(perfisPaxflow) || perfisPaxflow.length === 0) return null;

  if (digisacUser.email) {
    const porEmail = perfisPaxflow.find(
      p => String(p.email || '').trim().toLowerCase() === digisacUser.email
    );
    if (porEmail) return porEmail;
  }

  const nomeDigisac = normalizarTextoComparacao(digisacUser.name);
  if (nomeDigisac) {
    const porNomeExato = perfisPaxflow.find(
      p => normalizarTextoComparacao(p.nome) === nomeDigisac
    );
    if (porNomeExato) return porNomeExato;

    const primeiroNomeDigisac = nomeDigisac.split(/\s+/)[0];
    if (primeiroNomeDigisac) {
      const porPrimeiroNome = perfisPaxflow.filter(
        p => normalizarTextoComparacao(p.nome).split(/\s+/)[0] === primeiroNomeDigisac
      );
      if (porPrimeiroNome.length === 1) return porPrimeiroNome[0];
    }
  }

  return null;
}

/**
 * Seleciona o consultor responsável garantindo que esteja ONLINE no Digisac no momento.
 */
export function selecionarConsultorOnlineDigisac(params: {
  digisacOnline: DigisacUserOnline[];
  perfisPaxflow: any[];
  nomesEscaladosHoje: Set<string>;
  contagemCarga: Record<string, number>;
  consultorHistoricoId?: string | null;
  regraDistribuicao: string;
}): {
  consultorId: string | null;
  digisacUserId: string | null;
  nomeConsultor: string;
  temOnline: boolean;
  motivo: string;
} {
  const { digisacOnline, perfisPaxflow, nomesEscaladosHoje, contagemCarga, consultorHistoricoId, regraDistribuicao } = params;

  if (!Array.isArray(digisacOnline) || digisacOnline.length === 0) {
    return {
      consultorId: null,
      digisacUserId: null,
      nomeConsultor: 'Equipe Comercial',
      temOnline: false,
      motivo: 'Nenhum consultor online no Digisac no momento'
    };
  }

  if (regraDistribuicao === 'mesa_unica') {
    return {
      consultorId: null,
      digisacUserId: null,
      nomeConsultor: 'Mesa Única (Consultores Online)',
      temOnline: true,
      motivo: 'Regra: Mesa Única (há consultores online)'
    };
  }

  const pareados = digisacOnline.map(du => ({
    digisacUser: du,
    perfil: parearDigisacComPaxflow(du, perfisPaxflow)
  }));

  if (consultorHistoricoId) {
    const vipOnline = pareados.find(item => item.perfil && item.perfil.id === consultorHistoricoId);
    if (vipOnline) {
      return {
        consultorId: vipOnline.perfil.id,
        digisacUserId: vipOnline.digisacUser.id,
        nomeConsultor: vipOnline.perfil.nome || vipOnline.digisacUser.name,
        temOnline: true,
        motivo: 'Fidelização VIP / Recorrente (Online no Digisac)'
      };
    }
  }

  if (regraDistribuicao === 'fila_gestor') {
    const adminOnline = pareados.find(item => item.perfil?.role === 'admin') || pareados[0];
    return {
      consultorId: adminOnline.perfil?.id || null,
      digisacUserId: adminOnline.digisacUser.id,
      nomeConsultor: adminOnline.perfil?.nome || adminOnline.digisacUser.name,
      temOnline: true,
      motivo: 'Regra: Fila do Gestor (Online no Digisac)'
    };
  }

  const elegiveisEscala = pareados.filter(item => {
    const nomePerfil = normalizarTextoComparacao(item.perfil?.nome || '');
    const nomeDigisac = normalizarTextoComparacao(item.digisacUser.name);
    const participa = item.perfil ? item.perfil.participa_escala !== false : true;
    return participa && (nomesEscaladosHoje.has(nomePerfil) || nomesEscaladosHoje.has(nomeDigisac));
  });

  const pool = elegiveisEscala.length > 0 ? elegiveisEscala : pareados;

  const ordenados = [...pool].sort((a, b) => {
    const keyA = a.perfil?.id || a.digisacUser.id;
    const keyB = b.perfil?.id || b.digisacUser.id;
    const diff = (contagemCarga[keyA] || 0) - (contagemCarga[keyB] || 0);
    if (diff !== 0) return diff;
    const nomeA = a.perfil?.nome || a.digisacUser.name;
    const nomeB = b.perfil?.nome || b.digisacUser.name;
    return String(nomeA).localeCompare(String(nomeB), 'pt-BR');
  });

  const escolhido = ordenados[0];
  return {
    consultorId: escolhido.perfil?.id || null,
    digisacUserId: escolhido.digisacUser.id,
    nomeConsultor: escolhido.perfil?.nome || escolhido.digisacUser.name,
    temOnline: true,
    motivo:
      elegiveisEscala.length > 0
        ? 'Roleta Balanceada (Online no Digisac + Escala do Dia)'
        : 'Roleta Balanceada (Online no Digisac)'
  };
}

/**
 * Extrai metadados de anúncio Meta Ads / Click-to-WhatsApp / Instagram Ads do payload do Digisac.
 */
export function extrairMetaReferralDigisac(body: any): {
  origemCampanha: string | null;
  metaReferral: Record<string, any> | null;
} {
  if (!body || typeof body !== 'object') {
    return { origemCampanha: null, metaReferral: null };
  }
  const data = body.data || body;
  const rawRef =
    data.referral ||
    data.context?.referral ||
    data.contextInfo?.externalAdReply ||
    data.externalAdReply ||
    data.adReply ||
    data.ctwa ||
    data.metadata?.referral ||
    null;

  if (!rawRef || typeof rawRef !== 'object') {
    return { origemCampanha: null, metaReferral: null };
  }

  const sourceUrl = String(rawRef.sourceUrl || rawRef.source_url || rawRef.mediaUrl || '').toLowerCase();
  const sourceType = String(rawRef.sourceType || rawRef.source_type || '').toLowerCase();
  const ehInstagram = sourceUrl.includes('instagram') || sourceUrl.includes('ig.me') || sourceType.includes('instagram');
  const canalAnuncio = ehInstagram ? 'Instagram Ads' : 'Meta Ads';

  const headline = String(rawRef.headline || rawRef.title || rawRef.adTitle || '').trim();
  const sourceId = String(rawRef.sourceId || rawRef.source_id || rawRef.adId || '').trim();
  const ctwaClid = String(rawRef.ctwaClid || rawRef.ctwa_clid || '').trim();

  if (!headline && !sourceId && !ctwaClid && !sourceUrl && !sourceType) {
    return { origemCampanha: null, metaReferral: null };
  }

  let origemCampanha = `${canalAnuncio} (Click-to-WhatsApp)`;
  if (headline) {
    const tituloLimpo = headline.length > 62 ? `${headline.slice(0, 62)}...` : headline;
    origemCampanha = `${canalAnuncio}: ${tituloLimpo}`;
  } else if (sourceId) {
    origemCampanha = `${canalAnuncio} (ID: ${sourceId})`;
  }

  return {
    origemCampanha: origemCampanha.slice(0, 80),
    metaReferral: {
      canal: canalAnuncio,
      headline: headline || null,
      body: String(rawRef.body || '').trim() || null,
      sourceId: sourceId || null,
      sourceType: sourceType || null,
      sourceUrl: String(rawRef.sourceUrl || rawRef.source_url || '').trim() || null,
      ctwaClid: ctwaClid || null
    }
  };
}

const STATUS_POS_HANDOFF = new Set([
  'qualificado',
  'humano_assumiu',
  'transferido_pos_venda',
  'limite_turnos_atingido'
]);

/**
 * Avalia se a Claudia deve permanecer em silêncio após uma transferência para humano/departamento,
 * de acordo com o modo configurado: desligado, cooldown_telefone ou trava_departamento.
 */
export function avaliarTravaPosHandoff(params: {
  modo: 'desligado' | 'cooldown_telefone' | 'trava_departamento';
  cooldownHoras: number;
  ultimoAtendimentoTelefone?: {
    status?: string | null;
    updated_at?: string | null;
    created_at?: string | null;
  } | null;
  departamentoTicketAtual?: string | null;
  departamentoTriagemId?: string | null;
  departamentosBloqueados: string[];
  agoraMs?: number;
}): { bloquear: boolean; motivo?: string } {
  const {
    modo,
    cooldownHoras,
    ultimoAtendimentoTelefone,
    departamentoTicketAtual,
    departamentoTriagemId,
    departamentosBloqueados,
    agoraMs = Date.now()
  } = params;

  if (modo === 'desligado') {
    return { bloquear: false };
  }

  if (modo === 'cooldown_telefone') {
    if (!ultimoAtendimentoTelefone || !STATUS_POS_HANDOFF.has(String(ultimoAtendimentoTelefone.status || ''))) {
      return { bloquear: false };
    }
    const refStr = ultimoAtendimentoTelefone.updated_at || ultimoAtendimentoTelefone.created_at;
    const refMs = refStr ? Date.parse(refStr) : NaN;
    if (Number.isNaN(refMs)) return { bloquear: false };

    const horasDecorridas = Math.max(0, (agoraMs - refMs) / 3600000);
    const limite = Math.max(1, Number(cooldownHoras) || 24);
    if (horasDecorridas < limite) {
      return { bloquear: true, motivo: 'cooldown_pos_handoff_ativo' };
    }
    return { bloquear: false };
  }

  if (modo === 'trava_departamento') {
    const deptAtual = String(departamentoTicketAtual || '').trim();
    if (!deptAtual) return { bloquear: false };

    const bloqueados = (departamentosBloqueados || []).map(d => String(d || '').trim()).filter(Boolean);
    const triagemId = String(departamentoTriagemId || '').trim();
    if (bloqueados.includes(deptAtual) || (triagemId && deptAtual !== triagemId)) {
      return { bloquear: true, motivo: 'trava_departamento_ativo' };
    }
    return { bloquear: false };
  }

  return { bloquear: false };
}

/**
 * Impede que a Claudia responda quando o ticket no Digisac já está atribuído a um
 * atendente humano (`ticketUserId` preenchido), exceto se o modo de liberação da Whitelist estiver ativo.
 */
export function deveIgnorarPorAtendenteAtribuido(params: {
  ticketUserId?: string | null;
  ehLiberadoTesteWhitelist: boolean;
}): { ignorar: boolean; motivo?: string } {
  if (params.ehLiberadoTesteWhitelist) {
    return { ignorar: false };
  }
  const uid = String(params.ticketUserId || '').trim();
  if (uid) {
    return { ignorar: true, motivo: 'ticket_ja_atribuido_a_humano' };
  }
  return { ignorar: false };
}
