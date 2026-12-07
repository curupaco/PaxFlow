// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-claudia-secret',
};

const STATUS_ORCAMENTO_ENCERRADO = new Set([
  'CONCLUIDO',
  'ACEITO',
  'DESISTIDO',
  'CANCELADO',
  'PERDIDO',
]);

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

async function enviarMensagemDigisac(
  digisacUrl: string,
  digisacToken: string,
  params: { contactId?: string | null; number?: string | null; text: string }
) {
  const payload: any = {
    text: params.text,
    origin: 'bot',
  };
  if (params.contactId) {
    payload.contactId = params.contactId;
  } else if (params.number) {
    payload.number = normalizarTelefone(params.number);
    payload.dontOpenTicket = true;
  } else {
    throw new Error('Sem contactId nem número para enviar mensagem no Digisac.');
  }

  const resp = await fetch(`${digisacUrl}/api/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${digisacToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const errTxt = await resp.text();
    throw new Error(`Digisac sendMessage (${resp.status}): ${errTxt.slice(0, 300)}`);
  }
}

function obterRefMs(atendimento: any, agoraMs: number): number {
  const ref = atendimento.updated_at || atendimento.created_at;
  if (ref) {
    const p = Date.parse(ref);
    if (!Number.isNaN(p)) return p;
  }
  const ultima = Array.isArray(atendimento.historico_mensagens) ? atendimento.historico_mensagens.at(-1) : null;
  if (ultima?.timestamp) {
    const p = Date.parse(ultima.timestamp);
    if (!Number.isNaN(p)) return p;
  }
  return agoraMs;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const webhookSecret = Deno.env.get('CLAUDIA_WEBHOOK_SECRET') || '';
    const urlObj = new URL(req.url);
    if (webhookSecret) {
      const paramSecret = urlObj.searchParams.get('secret') || req.headers.get('x-claudia-secret') || '';
      if (paramSecret !== webhookSecret) {
        return jsonResponse({ error: 'Webhook secret inválido' }, 401);
      }
    }

    let bodyJson: any = {};
    if (req.method === 'POST') {
      try {
        const raw = await req.text();
        if (raw.trim()) bodyJson = JSON.parse(raw);
      } catch (_) {
        bodyJson = {};
      }
    }

    const dryRun = urlObj.searchParams.get('dryRun') === 'true' || bodyJson?.dryRun === true;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const digisacUrl = (Deno.env.get('DIGISAC_URL') || '').trim().replace(/\/$/, '').replace(/\/api\/v1$/, '');
    const digisacToken = (Deno.env.get('DIGISAC_TOKEN') || '').trim();

    if (!supabaseUrl || !serviceKey || !digisacUrl || !digisacToken) {
      return jsonResponse({
        success: false,
        error: 'Secrets obrigatórios ausentes em claudia-followup-cron (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DIGISAC_URL, DIGISAC_TOKEN).',
      }, 200);
    }

    const configs = await sbRest(supabaseUrl, serviceKey, 'claudia_config?select=*&limit=1');
    const config = Array.isArray(configs) && configs[0] ? configs[0] : null;
    if (!config || config.modo_operacao === 'desligada' || !config.canal_whatsapp_ativo) {
      return jsonResponse({ ok: true, dryRun, skipped: 'claudia_desligada_ou_whatsapp_inativo' });
    }

    const ehHomologacao = config.modo_operacao === 'homologacao_whitelist';
    const whitelist = Array.isArray(config.whitelist_telefones) ? config.whitelist_telefones : [];
    const agoraMs = Date.now();
    const agoraIso = new Date(agoraMs).toISOString();

    const elegivelModo = (a: any) => {
      if (!ehHomologacao) return true;
      return a.is_teste === true || telefoneNaWhitelist(a.identificador_cliente, whitelist);
    };

    let lembretesEnviados = 0;
    let arquivadosSilenciosos = 0;
    let duplicadosArquivados = 0;
    let leadsIncompletosCriados = 0;
    let followupsPropostaEnviados = 0;
    const detalhes: any[] = [];

    // LOTE 1: Atendimentos em triagem (mais recentes primeiro para deduplicar por telefone)
    const emTriagem = await sbRest(
      supabaseUrl,
      serviceKey,
      'claudia_atendimentos?status=eq.em_triagem&canal=eq.whatsapp&order=updated_at.desc&limit=100'
    );

    const limiteLembreteMin = Math.max(15, Number(config.tempo_lembrete_abandono_min) || 120);
    const limiteArquivarMin = Math.max(60, (Number(config.tempo_arquivar_abandono_horas) || 24) * 60);
    const telefonesTriagemVistos = new Set<string>();

    for (const a of (Array.isArray(emTriagem) ? emTriagem : [])) {
      if (!elegivelModo(a)) continue;

      const normTel = normalizarTelefone(a.identificador_cliente);
      const chaveTel = normTel.length >= 8 ? normTel.slice(-8) : normTel || a.id;
      if (telefonesTriagemVistos.has(chaveTel)) {
        if (!dryRun) {
          await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${a.id}`, 'PATCH', {
            status: 'arquivado',
            motivo_transbordo: 'Sessão antiga deduplicada (mesmo telefone possui atendimento mais recente)',
            updated_at: agoraIso,
          });
        }
        duplicadosArquivados++;
        detalhes.push({ id: a.id, acao: 'arquivar_duplicado', dryRun });
        continue;
      }
      telefonesTriagemVistos.add(chaveTel);

      const refMs = obterRefMs(a, agoraMs);
      const minutosInativo = Math.max(0, (agoraMs - refMs) / 60000);
      const nome = a.dados_coletados?.nome || a.nome_identificado || '';
      const destino = a.dados_coletados?.destino || '';

      if (minutosInativo >= limiteArquivarMin) {
        let orcamentoId = a.orcamento_id || null;
        if (config.regra_abandono === 'criar_lead_incompleto' && !orcamentoId) {
          if (!dryRun) {
            const origemIncompleto = a.origem_campanha
              ? `${a.origem_campanha} (Incompleto)`
              : a.is_teste
              ? 'WhatsApp Claudia IA (Incompleto Teste)'
              : 'WhatsApp Claudia IA (Incompleto)';
            const orcIns = await sbRest(
              supabaseUrl,
              serviceKey,
              'orcamentos',
              'POST',
              {
                nome_cliente: `${a.is_teste ? '[TESTE CLAUDIA] ' : ''}${nome || a.identificador_cliente}`,
                contato: a.identificador_cliente || 'WhatsApp',
                destino: destino || 'A definir (Resgate)',
                temperatura: 'Frio',
                tags: ['Claudia IA', '⚠️ Incompleto / Resgate'],
                status: 'SOLICITADO',
                origem: origemIncompleto,
                notas_negociacao: `⚠️ Incompleto / Resgate — Cliente iniciou triagem via WhatsApp e não respondeu em ${config.tempo_arquivar_abandono_horas || 24}h.`,
              },
              'return=representation'
            );
            if (Array.isArray(orcIns) && orcIns[0]?.id) orcamentoId = orcIns[0].id;
          }
          leadsIncompletosCriados++;
        } else {
          arquivadosSilenciosos++;
        }

        if (!dryRun) {
          await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${a.id}`, 'PATCH', {
            status: 'arquivado',
            orcamento_id: orcamentoId,
            motivo_transbordo: `Abandono após ${config.tempo_arquivar_abandono_horas || 24}h sem resposta (${config.regra_abandono || 'silencioso'})`,
            updated_at: agoraIso,
          });
        }

        detalhes.push({ id: a.id, acao: 'arquivar_abandono', regra: config.regra_abandono, dryRun });
        continue;
      }

      if (!a.lembrete_abandono_enviado_em && minutosInativo >= limiteLembreteMin) {
        const saudacao = nome ? `Oi, ${nome}!` : 'Oi!';
        const trechoDestino = destino ? ` sua viagem para ${destino}` : ' o seu roteiro de viagem';
        const msg = `${saudacao} Passando só para saber se você ainda gostaria que eu encaminhasse${trechoDestino} para um de nossos consultores montar uma cotação especial para você. 😊`;

        if (!dryRun) {
          await enviarMensagemDigisac(digisacUrl, digisacToken, {
            contactId: a.digisac_contact_id,
            number: a.identificador_cliente,
            text: msg,
          });

          const histAtual = Array.isArray(a.historico_mensagens) ? a.historico_mensagens : [];
          await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${a.id}`, 'PATCH', {
            lembrete_abandono_enviado_em: agoraIso,
            historico_mensagens: [
              ...histAtual,
              { autor: 'claudia', texto: msg, timestamp: agoraIso, guardrail: 'Lembrete Automático de Abandono' },
            ],
            updated_at: agoraIso,
          });
        }

        lembretesEnviados++;
        detalhes.push({ id: a.id, acao: 'enviar_lembrete', minutosInativo: Math.round(minutosInativo), dryRun });
      }
    }

    // LOTE 2: Follow-up de proposta após 48h para leads qualificados ainda em aberto (deduplicado por telefone)
    const qualificados = await sbRest(
      supabaseUrl,
      serviceKey,
      'claudia_atendimentos?status=eq.qualificado&canal=eq.whatsapp&orcamento_id=not.is.null&followup_proposta_enviado_em=is.null&order=updated_at.desc&limit=100'
    );

    const limiteFollowupHoras = Math.max(1, Number(config.tempo_followup_proposta_horas) || 48);
    const telefonesFollowupVistos = new Set<string>();

    for (const a of (Array.isArray(qualificados) ? qualificados : [])) {
      if (!elegivelModo(a)) continue;

      const normTel = normalizarTelefone(a.identificador_cliente);
      const chaveTel = normTel.length >= 8 ? normTel.slice(-8) : normTel || a.id;
      if (telefonesFollowupVistos.has(chaveTel)) {
        if (!dryRun) {
          await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${a.id}`, 'PATCH', {
            followup_proposta_enviado_em: agoraIso,
            updated_at: agoraIso,
          });
        }
        continue;
      }
      telefonesFollowupVistos.add(chaveTel);

      const refMs = obterRefMs(a, agoraMs);
      const horasDecorridas = Math.max(0, (agoraMs - refMs) / 3600000);
      if (horasDecorridas < limiteFollowupHoras) continue;

      const orcs = await sbRest(
        supabaseUrl,
        serviceKey,
        `orcamentos?id=eq.${encodeURIComponent(a.orcamento_id)}&select=id,status&limit=1`
      );
      const orc = Array.isArray(orcs) && orcs[0] ? orcs[0] : null;
      if (!orc) continue;

      const statusOrc = String(orc.status || '').trim().toUpperCase();
      if (STATUS_ORCAMENTO_ENCERRADO.has(statusOrc)) continue;

      const nome = a.dados_coletados?.nome || a.nome_identificado || '';
      const destino = a.dados_coletados?.destino || '';
      const saudacao = nome ? `Olá, ${nome}!` : 'Olá!';
      const trechoDestino = destino ? ` para ${destino}` : '';
      const msg = `${saudacao} Tudo bem? Passando para saber se você conseguiu conversar com nosso especialista sobre a sua viagem${trechoDestino} ou se precisa de algum ajuste nas opções! ✈️`;

      if (!dryRun) {
        await enviarMensagemDigisac(digisacUrl, digisacToken, {
          contactId: a.digisac_contact_id,
          number: a.identificador_cliente,
          text: msg,
        });

        const histAtual = Array.isArray(a.historico_mensagens) ? a.historico_mensagens : [];
        await sbRest(supabaseUrl, serviceKey, `claudia_atendimentos?id=eq.${a.id}`, 'PATCH', {
          followup_proposta_enviado_em: agoraIso,
          historico_mensagens: [
            ...histAtual,
            { autor: 'claudia', texto: msg, timestamp: agoraIso, guardrail: 'Follow-up Automático 48h' },
          ],
          updated_at: agoraIso,
        });
      }

      followupsPropostaEnviados++;
      detalhes.push({ id: a.id, acao: 'enviar_followup_proposta', horasDecorridas: Math.round(horasDecorridas), dryRun });
    }

    return jsonResponse({
      ok: true,
      dryRun,
      modo: config.modo_operacao,
      lembretesEnviados,
      arquivadosSilenciosos,
      duplicadosArquivados,
      leadsIncompletosCriados,
      followupsPropostaEnviados,
      detalhes,
    });
  } catch (err: any) {
    console.error('[claudia-followup-cron] Erro fatal:', err);
    return jsonResponse({ success: false, error: err?.message || 'Erro interno em claudia-followup-cron' }, 200);
  }
});
