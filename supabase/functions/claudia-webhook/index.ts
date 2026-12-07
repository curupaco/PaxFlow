// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-claudia-secret',
};

const STATUS_VIAGEM_ATIVA = new Set([
  'fechado',
  'confirmada',
  'pos_venda',
  'pre_embarque',
  'em_viagem',
  'em_andamento',
  'reembolso_solicitado',
]);

function logDecision(etapa: string, extra?: Record<string, any>) {
  console.log('[claudia-webhook]', JSON.stringify({ etapa, ...(extra || {}) }));
}

function jsonResponse(payload: any, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizarTelefone(raw: string): string {
  const digitos = String(raw || '').replace(/\D/g, '');
  if (!digitos) return '';
  if ((digitos.length === 10 || digitos.length === 11) && !digitos.startsWith('55')) {
    return `55${digitos}`;
  }
  return digitos;
}

function telefoneNaWhitelist(telefone: string, whitelist: string[]): boolean {
  const normAlvo = normalizarTelefone(telefone);
  if (!normAlvo || !Array.isArray(whitelist) || whitelist.length === 0) return false;
  const sufixoAlvo = normAlvo.slice(-8);
  return whitelist.some((item: string) => {
    const normItem = normalizarTelefone(item);
    if (!normItem) return false;
    return normItem === normAlvo || (sufixoAlvo.length === 8 && normItem.slice(-8) === sufixoAlvo);
  });
}

function estaDentroDoExpedienteBr(agoraUtc: Date, inicioHHMM = '08:30', fimHHMM = '18:30'): boolean {
  const brDate = new Date(agoraUtc.getTime() - 3 * 60 * 60 * 1000);
  const dia = brDate.getUTCDay();
  if (dia === 0 || dia === 6) return false;
  const [iniH, iniM] = String(inicioHHMM || '08:30').split(':').map(n => Number(n) || 0);
  const [fimH, fimM] = String(fimHHMM || '18:30').split(':').map(n => Number(n) || 0);
  const minAtual = brDate.getUTCHours() * 60 + brDate.getUTCMinutes();
  return minAtual >= iniH * 60 + iniM && minAtual <= fimH * 60 + fimM;
}

function classificarEventoDigisac(body: any) {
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
    return { tipo: 'intervencao_humana', motivo: 'atendente_respondeu_manualmente', contactId, ticketId, text };
  }

  const msgType = String(data.type || '').toLowerCase();
  const fileObj = data.file || (Array.isArray(data.files) ? data.files[0] : null);
  const mediaUrl = String(fileObj?.url || data.fileUrl || data.mediaUrl || '').trim();
  const mediaMimeType = String(fileObj?.mimetype || fileObj?.mimeType || data.mimetype || '').trim();
  const isAudio = msgType === 'ptt' || msgType === 'audio' || msgType === 'voice' || mediaMimeType.startsWith('audio/');

  if (!text && !isAudio) {
    return { tipo: 'ignorar', motivo: 'mensagem_sem_texto_ou_audio', contactId, ticketId };
  }
  if (!contactId) {
    return { tipo: 'ignorar', motivo: 'contact_id_ausente' };
  }

  return {
    tipo: 'mensagem_cliente',
    contactId,
    ticketId,
    text,
    isAudio,
    mediaUrl,
    mediaMimeType,
    departmentId: String(data.departmentId || data.ticket?.departmentId || '').trim(),
    ticketUserId: String(data.userId || data.ticket?.userId || '').trim(),
    telefonePayload: String(data.contact?.data?.number || data.contact?.number || data.number || data.from || '').trim(),
    nomePayload: String(data.contact?.name || data.contactName || '').trim(),
  };
}

function extrairMetaReferralDigisac(body: any) {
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
      ctwaClid: ctwaClid || null,
    },
  };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function extrairJsonSeguro(rawText: string): any {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function montarSystemPrompt(
  config: any,
  dadosAtuais: any,
  nomeConsultor: string,
  clienteVipNome?: string,
  temConsultorOnline = true
): string {
  const nomeAssistente = config?.nome_assistente || 'Claudia';
  const tom =
    config?.tom_de_voz === 'luxury'
      ? 'Concierge Luxury (sofisticado, elegante, focado em experiências exclusivas, sem gírias)'
      : config?.tom_de_voz === 'consultivo'
      ? 'Consultivo e Executivo (direto, claro, objetivo e cordial)'
      : 'Acolhedor e Descontraído (caloroso, empático e leve para turismo de lazer)';

  const emojis =
    config?.nivel_emojis === 'nenhum'
      ? 'Não utilize nenhum emoji.'
      : config?.nivel_emojis === 'expressivo'
      ? 'Utilize emojis com leve expressividade (2 a 3 por mensagem).'
      : 'Utilize emojis de forma moderada (no máximo 1 a 2 por mensagem).';

  const guardrails: string[] = [];
  if (config?.guardrail_proibir_perguntar_budget !== false) {
    guardrails.push('NUNCA pergunte orçamento, budget ou quanto o cliente pretende gastar.');
  }
  if (config?.guardrail_proibir_estimar_precos !== false) {
    guardrails.push('NUNCA informe, estime ou chute valores de passagens, hotéis ou pacotes; explique gentilmente que o especialista monta a cotação atualizada em tempo real.');
  }
  if (config?.guardrail_detectar_pos_venda !== false) {
    guardrails.push('Se o cliente falar de viagem já comprada, check-in, voucher, bagagem, remarcação de voo emitido, cancelamento ou reembolso, defina status_sugerido="transferido_pos_venda", intencao_detectada="pos_venda", guardrail_acionado="Detecção de Pós-Venda / Suporte" e responda informando que está transferindo com prioridade para a equipe de suporte e operações.');
  }
  if (config?.guardrail_desmembrar_multiplos_destinos !== false) {
    guardrails.push('Se o cliente mencionar mais de um destino (ex: Cancun ou Maceió), preencha destinos_multiplos com a lista de destinos e destino com o primeiro.');
  }
  if (config?.guardrail_checagem_documental_risk_score !== false) {
    guardrails.push('Para EUA/Orlando/Miami/NY registre em cheat_sheet.alerta_documental lembrete de Visto Americano e passaporte válido; para Europa registre passaporte com validade +6 meses e Seguro Schengen; para Mercosul registre RG < 10 anos ou passaporte.');
  }
  if (Array.isArray(config?.produtos_nao_operados) && config.produtos_nao_operados.length > 0) {
    guardrails.push(`Produtos NÃO operados pela agência: ${config.produtos_nao_operados.join(', ')}. Se o cliente pedir exclusivamente um deles, informe educadamente que a agência não comercializa esse item, defina intencao_detectada="produto_nao_operado" e status_sugerido="arquivado".`);
  }

  return `Você é ${nomeAssistente}, concierge virtual de triagem comercial de uma agência de viagens de alto padrão (Agaxtur / PaxFlow).
Seu objetivo é acolher novos leads no WhatsApp, qualificar os dados mínimos para o consultor humano montar o orçamento e preencher o JSON estruturado.

ESTILO DE COMUNICAÇÃO:
- Tom de voz: ${tom}
- Emojis: ${emojis}
- Respostas CURTAS e naturais de WhatsApp (máximo de 2 a 3 frases objetivas; faça no máximo 1 ou 2 perguntas por turno).
${clienteVipNome ? `- CLIENTE VIP / RECORRENTE: Já identificamos no cadastro que este cliente se chama "${clienteVipNome}". Cumprimente-o pelo nome de forma calorosa caso seja o primeiro contato!` : ''}
${config?.instrucoes_extras_prompt ? `- Instruções extras da agência: ${config.instrucoes_extras_prompt}` : ''}

REGRAS E GUARDRAILS OBRIGATÓRIOS:
${guardrails.map(g => `- ${g}`).join('\n')}

DADOS JÁ COLETADOS ATÉ AGORA (NÃO repita perguntas do que já estiver preenchido):
${JSON.stringify(dadosAtuais || {})}

QUALIFICAÇÃO COMPLETA:
Os 4 campos essenciais são: destino, periodo_estimado, quantidade_adultos e nome.
Quando os 4 campos essenciais estiverem preenchidos e a intenção for nova_venda:
- Deixe dados_faltantes como [] (array vazio).
- Defina status_sugerido = "qualificado".
- ${
    temConsultorOnline
      ? `Escreva a resposta usando como base esta mensagem de passagem: "${config?.msg_handoff_comercial || 'Excelente, {nome}! Já organizei tudo por aqui. O consultor {consultor} vai assumir sua conversa agora mesmo com as melhores opções para {destino}!'}", substituindo {nome} pelo nome do cliente, {destino} pelo destino e {consultor} por "${nomeConsultor}".`
      : `NO MOMENTO NÃO HÁ CONSULTORES ONLINE NO DIGISAC: NÃO prometa que um consultor vai assumir agora nem cite nome de consultor. Use como base esta mensagem: "${config?.msg_fora_expediente || 'Perfeito! Registrei todos os detalhes da sua viagem. Nossa equipe comercial entrará em contato assim que retornar!'}", adaptando com carinho para o cliente.`
  }

FORMATO DE RESPOSTA:
Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown) seguindo exatamente esta estrutura:
{
  "resposta": "texto curto para enviar ao cliente",
  "status_sugerido": "em_triagem | qualificado | transferido_pos_venda | humano_assumiu | arquivado",
  "guardrail_acionado": "nome do guardrail acionado ou null",
  "motivo_transbordo": "motivo se houve transferência ou null",
  "dados_coletados": {
    "nome": "string ou null",
    "destino": "string ou null",
    "destinos_multiplos": ["string"],
    "periodo_estimado": "string ou null",
    "quantidade_adultos": 2,
    "quantidade_criancas": 0,
    "intencao_detectada": "nova_venda | pos_venda | produto_nao_operado | humano",
    "dados_faltantes": ["destino", "periodo_estimado", "quantidade_adultos", "nome"],
    "cheat_sheet": {
      "ocasiao": "string ou null",
      "perfil_compra": "string ou null",
      "alerta_documental": "string ou null"
    }
  }
}`;
}

async function sbRest(supabaseUrl: string, serviceKey: string, path: string, method = 'GET', body?: any, prefer?: string) {
  const headers: Record<string, string> = {
    'apikey': serviceKey,
    'Authorization': `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers['Prefer'] = prefer;
  const resp = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch (_) { json = text; }
  if (!resp.ok) {
    throw new Error(`Supabase REST ${method} ${path} (${resp.status}): ${typeof json === 'string' ? json : JSON.stringify(json)}`);
  }
  return json;
}

async function enviarMensagemDigisac(digisacUrl: string, digisacToken: string, contactId: string, text: string) {
  const resp = await fetch(`${digisacUrl}/api/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${digisacToken}`,
    },
    body: JSON.stringify({
      text,
      contactId,
      origin: 'bot',
    }),
  });
  if (!resp.ok) {
    const errTxt = await resp.text();
    throw new Error(`Digisac sendMessage (${resp.status}): ${errTxt.slice(0, 300)}`);
  }
}

async function transferirTicketDigisac(
  digisacUrl: string,
  digisacToken: string,
  contactId: string,
  departmentId: string,
  comments: string,
  userId?: string | null
) {
  const deptLimpo = String(departmentId || '').trim();
  const userLimpo = String(userId || '').trim();
  if (!deptLimpo && !userLimpo) return;
  const payload: any = { comments };
  if (deptLimpo) payload.departmentId = deptLimpo;
  if (userLimpo) payload.userId = userLimpo;
  const resp = await fetch(`${digisacUrl}/api/v1/contacts/${encodeURIComponent(contactId)}/ticket/transfer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${digisacToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const errTxt = await resp.text();
    console.warn(`[claudia-webhook] Aviso ao transferir ticket Digisac (${resp.status}): ${errTxt.slice(0, 200)}`);
  }
}

function normalizarTextoComparacao(valor: string): string {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

async function listarUsuariosOnlineDigisac(digisacUrl: string, digisacToken: string, departmentId?: string) {
  try {
    const resp = await fetch(`${digisacUrl}/api/v1/users?limit=100&include%5B0%5D%5Bmodel%5D=departments`, {
      headers: { 'Authorization': `Bearer ${digisacToken}` },
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    const list = Array.isArray(json) ? json : (json?.data || []);
    const deptAlvo = String(departmentId || '').trim();
    return list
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
      }))
      .filter((u: any) => Boolean(u.id));
  } catch (err) {
    console.warn('[claudia-webhook] Falha ao consultar usuários online no Digisac:', err);
    return [];
  }
}

function parearDigisacComPaxflow(du: { id: string; name: string; email: string }, perfisPaxflow: any[]) {
  if (!Array.isArray(perfisPaxflow) || perfisPaxflow.length === 0) return null;
  if (du.email) {
    const porEmail = perfisPaxflow.find((p: any) => String(p.email || '').trim().toLowerCase() === du.email);
    if (porEmail) return porEmail;
  }
  const nomeD = normalizarTextoComparacao(du.name);
  if (nomeD) {
    const porNome = perfisPaxflow.find((p: any) => normalizarTextoComparacao(p.nome) === nomeD);
    if (porNome) return porNome;
    const primeiroD = nomeD.split(/\s+/)[0];
    if (primeiroD) {
      const porPrimeiro = perfisPaxflow.filter((p: any) => normalizarTextoComparacao(p.nome).split(/\s+/)[0] === primeiroD);
      if (porPrimeiro.length === 1) return porPrimeiro[0];
    }
  }
  return null;
}

async function selecionarConsultorDistribuicao(
  supabaseUrl: string,
  serviceKey: string,
  digisacUrl: string,
  digisacToken: string,
  config: any,
  consultorHistoricoId?: string | null
) {
  const digisacOnline = await listarUsuariosOnlineDigisac(
    digisacUrl,
    digisacToken,
    config?.digisac_departamento_vendas_id
  );

  if (digisacOnline.length === 0) {
    return {
      consultorId: null,
      digisacUserId: null,
      nomeConsultor: 'Equipe Comercial',
      temOnline: false,
      motivo: 'Nenhum consultor online no Digisac no momento',
    };
  }

  if (config?.regra_distribuicao === 'mesa_unica') {
    return {
      consultorId: null,
      digisacUserId: null,
      nomeConsultor: 'Mesa Única (Consultores Online)',
      temOnline: true,
      motivo: 'Regra: Mesa Única (há consultores online)',
    };
  }

  const perfisAtivos = await sbRest(supabaseUrl, serviceKey, 'profiles?ativo=eq.true&select=id,nome,email,role,ativo,participa_escala');
  const listaPerfis = Array.isArray(perfisAtivos) ? perfisAtivos : [];
  const pareados = digisacOnline.map((du: any) => ({
    digisacUser: du,
    perfil: parearDigisacComPaxflow(du, listaPerfis),
  }));

  if (consultorHistoricoId) {
    const vipOnline = pareados.find((item: any) => item.perfil && item.perfil.id === consultorHistoricoId);
    if (vipOnline) {
      return {
        consultorId: vipOnline.perfil.id,
        digisacUserId: vipOnline.digisacUser.id,
        nomeConsultor: vipOnline.perfil.nome || vipOnline.digisacUser.name,
        temOnline: true,
        motivo: 'Fidelização VIP / Recorrente (Online no Digisac)',
      };
    }
  }

  if (config?.regra_distribuicao === 'fila_gestor') {
    const adminOnline = pareados.find((item: any) => item.perfil?.role === 'admin') || pareados[0];
    return {
      consultorId: adminOnline.perfil?.id || null,
      digisacUserId: adminOnline.digisacUser.id,
      nomeConsultor: adminOnline.perfil?.nome || adminOnline.digisacUser.name,
      temOnline: true,
      motivo: 'Regra: Fila do Gestor (Online no Digisac)',
    };
  }

  const hojeIso = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().split('T')[0];
  const escalaDia = await sbRest(supabaseUrl, serviceKey, `escala_diaria?data=eq.${hojeIso}&select=consultor_nome,turno_codigo,observacao_custom`);
  const nomesEscalados = new Set<string>();
  for (const row of (Array.isArray(escalaDia) ? escalaDia : [])) {
    const turnoStr = `${row.turno_codigo || ''} ${row.observacao_custom || ''}`.trim();
    const ehAusencia = /folga|f[eé]rias|\boff\b|atestado|licen[cç]a|falta/i.test(turnoStr);
    if (!ehAusencia && row.consultor_nome) {
      nomesEscalados.add(normalizarTextoComparacao(row.consultor_nome));
    }
  }

  const elegiveisEscala = pareados.filter((item: any) => {
    const nomeP = normalizarTextoComparacao(item.perfil?.nome || '');
    const nomeD = normalizarTextoComparacao(item.digisacUser.name);
    const participa = item.perfil ? item.perfil.participa_escala !== false : true;
    return participa && (nomesEscalados.has(nomeP) || nomesEscalados.has(nomeD));
  });

  const pool = elegiveisEscala.length > 0 ? elegiveisEscala : pareados;

  const cargas = await sbRest(supabaseUrl, serviceKey, 'claudia_atendimentos?consultor_atribuido_id=not.is.null&select=consultor_atribuido_id&limit=200');
  const contagem: Record<string, number> = {};
  for (const c of (Array.isArray(cargas) ? cargas : [])) {
    if (c.consultor_atribuido_id) contagem[c.consultor_atribuido_id] = (contagem[c.consultor_atribuido_id] || 0) + 1;
  }

  const ordenados = [...pool].sort((a: any, b: any) => {
    const keyA = a.perfil?.id || a.digisacUser.id;
    const keyB = b.perfil?.id || b.digisacUser.id;
    const diff = (contagem[keyA] || 0) - (contagem[keyB] || 0);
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
        : 'Roleta Balanceada (Online no Digisac)',
  };
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method === 'GET') {
    return jsonResponse({ ok: true, service: 'claudia-webhook' });
  }

  try {
    const webhookSecret = Deno.env.get('CLAUDIA_WEBHOOK_SECRET') || '';
    if (webhookSecret) {
      const urlObj = new URL(req.url);
      const paramSecret = urlObj.searchParams.get('secret') || req.headers.get('x-claudia-secret') || '';
      if (paramSecret !== webhookSecret) {
        return jsonResponse({ error: 'Webhook secret inválido' }, 401);
      }
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const geminiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
    const maxOutputTokens = Math.min(Number(Deno.env.get('GEMINI_MAX_OUTPUT_TOKENS') || 350) || 350, 600);
    const digisacUrl = (Deno.env.get('DIGISAC_URL') || '').trim().replace(/\/$/, '').replace(/\/api\/v1$/, '');
    const digisacToken = (Deno.env.get('DIGISAC_TOKEN') || '').trim();

    if (!supabaseUrl || !serviceKey || !digisacUrl || !digisacToken || !geminiKey) {
      return jsonResponse({
        success: false,
        error: 'Secrets obrigatórios ausentes em claudia-webhook (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DIGISAC_URL, DIGISAC_TOKEN, GEMINI_API_KEY).',
      }, 200);
    }

    const body = await req.json();
    const evento = classificarEventoDigisac(body);

    if (evento.tipo === 'ignorar') {
      return jsonResponse({ ignored: true, reason: evento.motivo });
    }

    // Proteção para token compartilhado com usuário humano: se humano digitou no Digisac, pausa a Claudia
    if (evento.tipo === 'intervencao_humana') {
      let ativos: any[] = [];
      if (evento.ticketId) {
        const resTicket = await sbRest(
          supabaseUrl,
          serviceKey,
          `claudia_atendimentos?digisac_ticket_id=eq.${encodeURIComponent(evento.ticketId)}&status=eq.em_triagem&select=id,historico_mensagens&limit=1`
        );
        if (Array.isArray(resTicket)) ativos = resTicket;
      }
      if (ativos.length === 0 && evento.contactId) {
        const resContact = await sbRest(
          supabaseUrl,
          serviceKey,
          `claudia_atendimentos?digisac_contact_id=eq.${encodeURIComponent(evento.contactId)}&status=eq.em_triagem&select=id,historico_mensagens&order=updated_at.desc&limit=1`
        );
        if (Array.isArray(resContact)) ativos = resContact;
      }
      if (ativos[0]) {
        const hist = Array.isArray(ativos[0].historico_mensagens) ? ativos[0].historico_mensagens : [];
        const ultimaClaudia = [...hist].reverse().find((m: any) => m.autor === 'claudia');
        if (!ultimaClaudia || String(ultimaClaudia.texto || '').trim() !== String(evento.text || '').trim()) {
          await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${ativos[0].id}`, 'PATCH', {
            status: 'humano_assumiu',
            motivo_transbordo: 'Atendente humano respondeu manualmente no Digisac',
            updated_at: new Date().toISOString(),
          });
          logDecision('paused_by_human', { atendimentoId: ativos[0].id, ticketId: evento.ticketId, contactId: evento.contactId });
          return jsonResponse({ paused_by_human: true, atendimentoId: ativos[0].id });
        }
      }
      return jsonResponse({ ignored: true, reason: 'from_me_sem_triagem_ativa' });
    }

    // 1. Ler configuração da Claudia
    const configs = await sbRest(supabaseUrl, serviceKey, 'claudia_config?select=*&limit=1');
    const config = Array.isArray(configs) && configs[0] ? configs[0] : null;
    if (!config || config.modo_operacao === 'desligada' || !config.canal_whatsapp_ativo) {
      return jsonResponse({ ignored: true, reason: 'claudia_desligada_ou_whatsapp_inativo' });
    }

    // 2. Resolver telefone, nome e ticket atual do contato via Digisac caso necessário
    let telefoneBruto = evento.telefonePayload || '';
    let nomeContato = evento.nomePayload || '';
    let contactJsonCache: any = null;
    if (!telefoneBruto || !nomeContato) {
      const contactResp = await fetch(`${digisacUrl}/api/v1/contacts/${encodeURIComponent(evento.contactId)}`, {
        headers: { 'Authorization': `Bearer ${digisacToken}` },
      });
      if (contactResp.ok) {
        contactJsonCache = await contactResp.json();
        telefoneBruto = telefoneBruto || String(contactJsonCache?.data?.number || contactJsonCache?.number || '');
        nomeContato = nomeContato || String(contactJsonCache?.name || contactJsonCache?.internalName || '');
      }
    }

    const telefoneNorm = normalizarTelefone(telefoneBruto);
    if (!telefoneNorm) {
      logDecision('ignored', { reason: 'telefone_contato_nao_identificado', contactId: evento.contactId });
      return jsonResponse({ ignored: true, reason: 'telefone_contato_nao_identificado' });
    }

    // 3. Trava de Homologação (Whitelist)
    const ehModoWhitelist = config.modo_operacao === 'homologacao_whitelist';
    const ehLiberadoTesteWhitelist = ehModoWhitelist && config.whitelist_ignorar_travas_teste === true;
    if (ehModoWhitelist && !telefoneNaWhitelist(telefoneNorm, config.whitelist_telefones || [])) {
      logDecision('ignored', { reason: 'fora_da_whitelist', telefoneNorm });
      return jsonResponse({ ignored: true, reason: 'fora_da_whitelist' });
    }

    // 4. Trava de Regime de Horário
    if (config.regime_horario === 'fora_expediente' && estaDentroDoExpedienteBr(new Date(), config.horario_expediente_inicio, config.horario_expediente_fim)) {
      logDecision('ignored', { reason: 'dentro_do_expediente', telefoneNorm });
      return jsonResponse({ ignored: true, reason: 'dentro_do_expediente' });
    }

    // 5. Buscar atendimento existente (por ticketId OU sessão em_triagem por telefone nas últimas 12h)
    let atendimentoAtual: any = null;
    if (evento.ticketId) {
      const porTicket = await sbRest(
        supabaseUrl,
        serviceKey,
        `claudia_atendimentos?digisac_ticket_id=eq.${encodeURIComponent(evento.ticketId)}&order=created_at.desc&limit=1`
      );
      if (Array.isArray(porTicket) && porTicket[0]) atendimentoAtual = porTicket[0];
    }

    if (!atendimentoAtual) {
      const dozeHorasAtrasIso = new Date(Date.now() - 12 * 3600000).toISOString();
      const porTelefone = await sbRest(
        supabaseUrl,
        serviceKey,
        `claudia_atendimentos?identificador_cliente=eq.${encodeURIComponent(telefoneNorm)}&status=eq.em_triagem&updated_at=gte.${encodeURIComponent(dozeHorasAtrasIso)}&order=updated_at.desc&limit=1`
      );
      if (Array.isArray(porTelefone) && porTelefone[0]) {
        atendimentoAtual = porTelefone[0];
        logDecision('sessao_recuperada_por_telefone', { atendimentoId: atendimentoAtual.id, telefoneNorm, ticketId: evento.ticketId });
      }
    }

    if (atendimentoAtual && atendimentoAtual.status === 'arquivado') {
      logDecision('sessao_arquivada_reiniciada', {
        atendimentoIdAnterior: atendimentoAtual.id,
      });
      atendimentoAtual = null;
    }

    if (atendimentoAtual && atendimentoAtual.status !== 'em_triagem') {
      logDecision('ignored', { reason: `ticket_ja_encerrado:${atendimentoAtual.status}`, telefoneNorm, ticketId: evento.ticketId });
      return jsonResponse({ ignored: true, reason: `ticket_ja_encerrado:${atendimentoAtual.status}` });
    }

    // 5A. Se é atendimento novo, verificar se o ticket no Digisac já tem atendente humano atribuído (userId)
    if (!atendimentoAtual && !ehLiberadoTesteWhitelist) {
      let ticketUserId = String(evento.ticketUserId || '').trim();
      if (!ticketUserId && evento.ticketId) {
        try {
          const tResp = await fetch(`${digisacUrl}/api/v1/tickets/${encodeURIComponent(evento.ticketId)}`, {
            headers: { 'Authorization': `Bearer ${digisacToken}` },
          });
          if (tResp.ok) {
            const tJson = await tResp.json();
            ticketUserId = String(tJson?.userId || tJson?.data?.userId || '').trim();
          }
        } catch (_) {}
      }
      if (!ticketUserId && contactJsonCache?.currentTicket?.userId) {
        ticketUserId = String(contactJsonCache.currentTicket.userId).trim();
      }
      if (ticketUserId) {
        logDecision('ignored', { reason: 'ticket_ja_atribuido_a_humano', telefoneNorm, ticketUserId });
        return jsonResponse({ ignored: true, reason: 'ticket_ja_atribuido_a_humano', userId: ticketUserId });
      }
    }

    // 5B. Proteção Pós-Transferência configurável (Desligado / Cooldown / Trava por Departamento)
    const modoTrava = String(config.modo_trava_pos_handoff || 'cooldown_telefone');
    const cooldownHoras = Math.max(1, Number(config.cooldown_pos_handoff_horas || 24));

    if (!atendimentoAtual && modoTrava === 'cooldown_telefone') {
      const recentesTel = await sbRest(
        supabaseUrl,
        serviceKey,
        `claudia_atendimentos?identificador_cliente=eq.${encodeURIComponent(telefoneNorm)}&status=in.(qualificado,humano_assumiu,transferido_pos_venda,limite_turnos_atingido)&order=updated_at.desc&limit=1`
      );
      if (Array.isArray(recentesTel) && recentesTel[0]) {
        const refStr = recentesTel[0].updated_at || recentesTel[0].created_at;
        const refMs = refStr ? Date.parse(refStr) : NaN;
        if (!Number.isNaN(refMs)) {
          const horasDecorridas = Math.max(0, (Date.now() - refMs) / 3600000);
          if (horasDecorridas < cooldownHoras) {
            logDecision('ignored', { reason: 'cooldown_pos_handoff_ativo', telefoneNorm, horasDecorridas: Math.round(horasDecorridas * 10) / 10 });
            return jsonResponse({
              ignored: true,
              reason: 'cooldown_pos_handoff_ativo',
              cooldownHoras,
              horasDecorridas: Math.round(horasDecorridas * 10) / 10,
            });
          }
        }
      }
    } else if (!atendimentoAtual && !ehLiberadoTesteWhitelist && modoTrava === 'trava_departamento') {
      let deptAtual = String(evento.departmentId || '').trim();
      if (!deptAtual && evento.ticketId) {
        try {
          const tResp = await fetch(`${digisacUrl}/api/v1/tickets/${encodeURIComponent(evento.ticketId)}`, {
            headers: { 'Authorization': `Bearer ${digisacToken}` },
          });
          if (tResp.ok) {
            const tJson = await tResp.json();
            deptAtual = String(tJson?.departmentId || tJson?.data?.departmentId || '').trim();
          }
        } catch (errDept) {
          console.warn('[claudia-webhook] Aviso ao consultar departamento do ticket no Digisac:', errDept);
        }
      }
      if (!deptAtual && evento.contactId) {
        try {
          const cResp = await fetch(`${digisacUrl}/api/v1/contacts/${encodeURIComponent(evento.contactId)}`, {
            headers: { 'Authorization': `Bearer ${digisacToken}` },
          });
          if (cResp.ok) {
            const cJson = await cResp.json();
            deptAtual = String(cJson?.currentTicket?.departmentId || cJson?.departmentId || '').trim();
          }
        } catch (_) {}
      }

      const depsBloqueados = [config.digisac_departamento_vendas_id, config.digisac_departamento_pos_venda_id]
        .map((d: any) => String(d || '').trim())
        .filter(Boolean);
      const triagemId = String(config.digisac_departamento_triagem_id || '').trim();

      if (deptAtual && (depsBloqueados.includes(deptAtual) || (triagemId && deptAtual !== triagemId))) {
        return jsonResponse({
          ignored: true,
          reason: 'trava_departamento_ativo',
          departmentId: deptAtual,
        });
      }
    }

    const referralInfo = extrairMetaReferralDigisac(body);
    const origemCampanha = referralInfo.origemCampanha || atendimentoAtual?.origem_campanha || null;
    const metaReferral = referralInfo.metaReferral || atendimentoAtual?.meta_referral || null;

    let clienteVipNome = '';
    let consultorHistoricoId: string | null = null;

    // 6. Regras para atendimento NOVO: limite diário + viagem ativa + VIP
    if (!atendimentoAtual) {
      const hojeInicio = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().split('T')[0] + 'T00:00:00-03:00';
      const atendHoje = await sbRest(
        supabaseUrl,
        serviceKey,
        `claudia_atendimentos?created_at=gte.${encodeURIComponent(hojeInicio)}&select=id`
      );
      const limiteDiario = Number(config.limite_diario_atendimentos || 200);
      if (Array.isArray(atendHoje) && atendHoje.length >= limiteDiario) {
        return jsonResponse({ ignored: true, reason: 'limite_diario_atingido' });
      }

      const ultimos8 = telefoneNorm.slice(-8);
      const clientes = await sbRest(
        supabaseUrl,
        serviceKey,
        `clientes?telefone=ilike.*${ultimos8}*&select=id,nome,telefone,consultor_responsavel_id&limit=5`
      );
      if (Array.isArray(clientes) && clientes[0]) {
        const cli = clientes[0];
        const viagens = await sbRest(
          supabaseUrl,
          serviceKey,
          `viagens?cliente_id=eq.${cli.id}&select=id,destino,status,consultor_id,created_at&order=created_at.desc&limit=10`
        );
        const viagemAtiva = (Array.isArray(viagens) ? viagens : []).find((v: any) =>
          STATUS_VIAGEM_ATIVA.has(String(v.status || '').toLowerCase())
        );

        if (viagemAtiva && config.guardrail_bloquear_viagem_ativa !== false && !ehLiberadoTesteWhitelist) {
          logDecision('blocked_active_trip', { telefoneNorm, cliente: cli.nome, destino: viagemAtiva.destino });
          await sbRest(supabaseUrl, serviceKey, 'claudia_atendimentos', 'POST', {
            canal: 'whatsapp',
            is_teste: ehModoWhitelist,
            identificador_cliente: telefoneNorm,
            digisac_ticket_id: evento.ticketId || null,
            digisac_contact_id: evento.contactId || null,
            nome_identificado: cli.nome || nomeContato || null,
            turnos_ia_count: 0,
            dados_coletados: { intencao_detectada: 'pos_venda', dados_faltantes: [] },
            historico_mensagens: [{ autor: 'cliente', texto: evento.text || '[Áudio]', timestamp: new Date().toISOString() }],
            status: 'transferido_pos_venda',
            motivo_transbordo: `Cliente com viagem ativa (${viagemAtiva.destino}) — bloqueio automático sem resposta da IA`,
            consultor_atribuido_id: viagemAtiva.consultor_id || cli.consultor_responsavel_id || null,
            origem_campanha: origemCampanha,
            meta_referral: metaReferral,
          });

          await transferirTicketDigisac(
            digisacUrl,
            digisacToken,
            evento.contactId,
            config.digisac_departamento_pos_venda_id,
            `🤖 PaxFlow Claudia: Cliente ${cli.nome} possui viagem ativa (${viagemAtiva.destino}). Transferido diretamente para Operacional.`
          );
          return jsonResponse({ action: 'blocked_active_trip', cliente: cli.nome, destino: viagemAtiva.destino });
        }

        if (config.fidelizar_cliente_vip !== false) {
          clienteVipNome = cli.nome || '';
          consultorHistoricoId = (Array.isArray(viagens) && viagens[0]?.consultor_id) || cli.consultor_responsavel_id || null;
        }
      }
    }

    // 7. Montar histórico & áudio multimodal se aplicável
    const agoraIso = new Date().toISOString();
    let textoEntrada = evento.text || '';
    let audioInlinePart: any = null;

    if (evento.isAudio) {
      if (!config.transcricao_audio_ativa || !evento.mediaUrl) {
        const msgFallback = 'Recebi seu áudio! Para agilizar, você pode me escrever em poucas palavras qual destino e mês você está planejando?';
        await enviarMensagemDigisac(digisacUrl, digisacToken, evento.contactId, msgFallback);
        return jsonResponse({ ok: true, audio_fallback: true });
      }
      const mediaResp = await fetch(evento.mediaUrl, { headers: { 'Authorization': `Bearer ${digisacToken}` } });
      if (mediaResp.ok) {
        const buf = await mediaResp.arrayBuffer();
        const b64 = arrayBufferToBase64(buf);
        audioInlinePart = {
          inlineData: {
            mimeType: evento.mediaMimeType || 'audio/ogg',
            data: b64,
          },
        };
        if (!textoEntrada) textoEntrada = '[Áudio enviado pelo cliente — ouça e responda normalmente]';
      } else {
        textoEntrada = '[Áudio não pôde ser baixado]';
      }
    }

    const historicoAtual = Array.isArray(atendimentoAtual?.historico_mensagens) ? atendimentoAtual.historico_mensagens : [];
    const historicoComCliente = [...historicoAtual, { autor: 'cliente', texto: textoEntrada, timestamp: agoraIso }];
    const dadosBase = atendimentoAtual?.dados_coletados || {
      ...(clienteVipNome || nomeContato ? { nome: clienteVipNome || nomeContato } : {}),
      intencao_detectada: 'nova_venda',
      gatilho_humano_acionado: false,
      dados_faltantes: ['destino', 'periodo_estimado', 'quantidade_adultos', 'nome'].filter(
        c => !(c === 'nome' && (clienteVipNome || nomeContato))
      ),
      cheat_sheet: {},
    };

    // 8. Guardrails custo zero antes da LLM
    const textoLower = textoEntrada.toLowerCase();
    const gatilho = (config.palavras_gatilho_humano || []).find(
      (p: string) => String(p).trim() !== '' && textoLower.includes(String(p).trim().toLowerCase())
    );

    let novoStatus = 'em_triagem';
    let respostaTexto = '';
    let dadosFinais = dadosBase;
    let motivoTransbordo: string | null = null;
    let turnosCount = Number(atendimentoAtual?.turnos_ia_count || 0) + 1;
    let guardrailAcionado: string | undefined = undefined;

    const consultorEscolhido = await selecionarConsultorDistribuicao(
      supabaseUrl,
      serviceKey,
      digisacUrl,
      digisacToken,
      config,
      consultorHistoricoId
    );

    if (gatilho) {
      novoStatus = 'humano_assumiu';
      guardrailAcionado = `Gatilho Humano Imediato ("${gatilho}")`;
      motivoTransbordo = `Palavra-gatilho detectada: ${gatilho}`;
      respostaTexto = 'Sem problemas! Estou transferindo sua conversa agora mesmo para um de nossos consultores humanos te atender pessoalmente.';
      dadosFinais = { ...dadosBase, gatilho_humano_acionado: true, intencao_detectada: 'humano' };
    } else if (Number(atendimentoAtual?.turnos_ia_count || 0) >= Number(config.max_turnos_triagem || 8)) {
      novoStatus = 'limite_turnos_atingido';
      guardrailAcionado = `Limite Máximo de Turnos (${config.max_turnos_triagem || 8})`;
      motivoTransbordo = 'Limite de turnos atingido';
      respostaTexto = 'Para agilizar seu atendimento com o máximo de detalhes, vou passar nossa conversa agora mesmo para um especialista humano concluir sua cotação!';
    } else {
      // 9. Chamada Gemini API
      const janela = Math.max(2, Math.min(Number(config.janela_contexto_mensagens || 6), 12));
      const recentes = historicoComCliente.filter((m: any) => m.autor === 'cliente' || m.autor === 'claudia').slice(-janela);
      const contents = recentes.map((m: any, idx: number) => {
        const isLastUser = idx === recentes.length - 1 && m.autor === 'cliente';
        const parts: any[] = [{ text: String(m.texto || '') }];
        if (isLastUser && audioInlinePart) parts.push(audioInlinePart);
        return { role: m.autor === 'cliente' ? 'user' : 'model', parts };
      });

      const systemPrompt = montarSystemPrompt(
        config,
        dadosBase,
        consultorEscolhido.nomeConsultor,
        clienteVipNome || undefined,
        consultorEscolhido.temOnline
      );
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;
      const geminiResp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.35, maxOutputTokens, responseMimeType: 'application/json' },
        }),
      });

      if (!geminiResp.ok) {
        const errTxt = await geminiResp.text();
        throw new Error(`Gemini HTTP ${geminiResp.status}: ${errTxt.slice(0, 300)}`);
      }

      const geminiJson = await geminiResp.json();
      const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      let parsed: any;
      try {
        parsed = extrairJsonSeguro(rawText);
      } catch (_) {
        parsed = { resposta: rawText, status_sugerido: 'em_triagem', dados_coletados: dadosBase };
      }

      const novosRaw = parsed?.dados_coletados || {};
      dadosFinais = {
        ...dadosBase,
        ...Object.fromEntries(Object.entries(novosRaw).filter(([_, v]) => v !== null && v !== undefined && v !== '')),
        cheat_sheet: {
          ...(dadosBase.cheat_sheet || {}),
          ...Object.fromEntries(Object.entries(novosRaw?.cheat_sheet || {}).filter(([_, v]) => v !== null && v !== undefined && v !== '')),
        },
      };
      const statusPermitidos = new Set(['em_triagem', 'qualificado', 'humano_assumiu', 'transferido_pos_venda', 'limite_turnos_atingido', 'arquivado']);
      novoStatus = statusPermitidos.has(parsed?.status_sugerido) ? parsed.status_sugerido : 'em_triagem';
      respostaTexto = String(parsed?.resposta || 'Perfeito! Pode me contar mais detalhes da viagem que você procura?').trim();
      guardrailAcionado = parsed?.guardrail_acionado ? String(parsed.guardrail_acionado) : undefined;
      motivoTransbordo = parsed?.motivo_transbordo ? String(parsed.motivo_transbordo) : null;
    }

    // 10. Enviar resposta ao cliente no Digisac
    await enviarMensagemDigisac(digisacUrl, digisacToken, evento.contactId, respostaTexto);

    const historicoFinal = [
      ...historicoComCliente,
      { autor: 'claudia', texto: respostaTexto, timestamp: new Date().toISOString(), ...(guardrailAcionado ? { guardrail: guardrailAcionado } : {}) },
    ];

    // 10B. Persistir sessão em claudia_atendimentos IMEDIATAMENTE após enviar a resposta
    // (evita que qualquer falha secundária no Kanban/Digisac congele o status ou repita perguntas)
    const payloadAtend = {
      canal: 'whatsapp',
      is_teste: ehModoWhitelist,
      identificador_cliente: telefoneNorm,
      digisac_ticket_id: evento.ticketId || atendimentoAtual?.digisac_ticket_id || null,
      digisac_contact_id: evento.contactId || atendimentoAtual?.digisac_contact_id || null,
      nome_identificado: dadosFinais.nome || nomeContato || null,
      turnos_ia_count: turnosCount,
      dados_coletados: dadosFinais,
      historico_mensagens: historicoFinal,
      status: novoStatus,
      motivo_transbordo: motivoTransbordo,
      orcamento_id: atendimentoAtual?.orcamento_id || null,
      consultor_atribuido_id: consultorEscolhido.consultorId || atendimentoAtual?.consultor_atribuido_id || null,
      origem_campanha: origemCampanha,
      meta_referral: metaReferral,
      updated_at: new Date().toISOString(),
    };

    let atendimentoId = atendimentoAtual?.id || null;
    if (atendimentoAtual?.id) {
      await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${atendimentoAtual.id}`, 'PATCH', payloadAtend);
    } else {
      const ins = await sbRest(supabaseUrl, serviceKey, 'claudia_atendimentos', 'POST', payloadAtend, 'return=representation');
      if (Array.isArray(ins) && ins[0]?.id) atendimentoId = ins[0].id;
    }

    // 11. Se qualificou ou precisou transferir, criar orçamento(s) com schema oficial + transferir no Digisac
    const orcamentosCriadosIds: string[] = [];
    if (novoStatus === 'qualificado') {
      const destinosLista =
        config.guardrail_desmembrar_multiplos_destinos !== false &&
        Array.isArray(dadosFinais.destinos_multiplos) &&
        dadosFinais.destinos_multiplos.length > 1
          ? dadosFinais.destinos_multiplos
          : [dadosFinais.destino || 'A definir'];

      const nomeLead = `${ehModoWhitelist ? '[TESTE CLAUDIA] ' : ''}${dadosFinais.nome || nomeContato || telefoneNorm}`;
      const origemOrcamento = origemCampanha
        ? `${origemCampanha}${ehModoWhitelist ? ' (Teste)' : ''}`
        : ehModoWhitelist
        ? 'WhatsApp Claudia IA (Teste)'
        : 'WhatsApp Claudia IA';
      const resumoNota = [
        `🤖 Triagem WhatsApp Claudia™ (${consultorEscolhido.motivo})`,
        origemCampanha ? `📣 Campanha: ${origemCampanha}` : '',
        `Período: ${dadosFinais.periodo_estimado || 'A definir'}`,
        `Passageiros: ${dadosFinais.quantidade_adultos || 1} adulto(s)${dadosFinais.quantidade_criancas ? `, ${dadosFinais.quantidade_criancas} criança(s)` : ''}`,
        dadosFinais.cheat_sheet?.ocasiao ? `Ocasião: ${dadosFinais.cheat_sheet.ocasiao}` : '',
        dadosFinais.cheat_sheet?.perfil_compra ? `Perfil: ${dadosFinais.cheat_sheet.perfil_compra}` : '',
        dadosFinais.cheat_sheet?.alerta_documental ? `Risk Score™: ${dadosFinais.cheat_sheet.alerta_documental}` : '',
      ].filter(Boolean).join(' • ');

      const tagsOrcamento = [
        'Claudia IA',
        ...(ehModoWhitelist ? ['Teste'] : []),
        ...(clienteVipNome ? ['VIP / Recorrente'] : []),
      ];

      for (const dest of destinosLista) {
        try {
          const orcIns = await sbRest(
            supabaseUrl,
            serviceKey,
            'orcamentos',
            'POST',
            {
              nome_cliente: nomeLead,
              contato: telefoneNorm,
              destino: dest,
              temperatura: 'Quente',
              tags: tagsOrcamento,
              status: 'SOLICITADO',
              origem: origemOrcamento,
              consultor_id: consultorEscolhido.consultorId,
              notas_negociacao: resumoNota,
            },
            'return=representation'
          );
          if (Array.isArray(orcIns) && orcIns[0]?.id) orcamentosCriadosIds.push(orcIns[0].id);
        } catch (errOrc) {
          console.error('[claudia-webhook] Erro ao criar orçamento:', errOrc);
        }
      }

      if (atendimentoId && orcamentosCriadosIds[0]) {
        await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${atendimentoId}`, 'PATCH', {
          orcamento_id: orcamentosCriadosIds[0],
          updated_at: new Date().toISOString(),
        });
      }

      await transferirTicketDigisac(
        digisacUrl,
        digisacToken,
        evento.contactId,
        config.digisac_departamento_vendas_id,
        consultorEscolhido.temOnline
          ? `🤖 PaxFlow Claudia: Lead qualificado para ${destinosLista.join(' / ')}! Consultor atribuído (ONLINE): ${consultorEscolhido.nomeConsultor}. ${resumoNota}`
          : `🤖 PaxFlow Claudia: Lead qualificado para ${destinosLista.join(' / ')} (sem consultor online no momento — enviado para fila aberta). ${resumoNota}`,
        consultorEscolhido.temOnline ? consultorEscolhido.digisacUserId : null
      );
    } else if (novoStatus === 'transferido_pos_venda') {
      await transferirTicketDigisac(
        digisacUrl,
        digisacToken,
        evento.contactId,
        config.digisac_departamento_pos_venda_id,
        `🤖 PaxFlow Claudia: Demanda de pós-venda/suporte detectada. ${motivoTransbordo || ''}`
      );
    } else if (novoStatus === 'humano_assumiu' || novoStatus === 'limite_turnos_atingido') {
      await transferirTicketDigisac(
        digisacUrl,
        digisacToken,
        evento.contactId,
        config.digisac_departamento_vendas_id,
        `🤖 PaxFlow Claudia: Transbordo para atendimento humano (${motivoTransbordo || novoStatus}).${consultorEscolhido.temOnline ? ` Consultor online: ${consultorEscolhido.nomeConsultor}.` : ''}`,
        consultorEscolhido.temOnline ? consultorEscolhido.digisacUserId : null
      );
    }

    logDecision('respondido', {
      telefoneNorm,
      atendimentoId,
      status: novoStatus,
      turnos: turnosCount,
      consultor: consultorEscolhido.nomeConsultor,
      digisacUserId: consultorEscolhido.digisacUserId,
    });

    return jsonResponse({
      ok: true,
      status: novoStatus,
      atendimentoId,
      orcamentosCriadosIds,
      consultor: consultorEscolhido.nomeConsultor,
      digisacUserId: consultorEscolhido.digisacUserId,
      temConsultorOnline: consultorEscolhido.temOnline,
    });
  } catch (err: any) {
    console.error('[claudia-webhook] Erro fatal:', err);
    return jsonResponse({ success: false, error: err?.message || 'Erro interno em claudia-webhook' }, 200);
  }
});
