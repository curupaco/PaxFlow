// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function calcularCustoEstimadoUsd(model: string, promptTokens: number, candidatesTokens: number): number {
  const isFlashLite = model.includes('flash-lite');
  const inputRatePerM = isFlashLite ? 0.10 : 0.30;
  const outputRatePerM = isFlashLite ? 0.40 : 2.50;
  const total = (promptTokens / 1_000_000) * inputRatePerM + (candidatesTokens / 1_000_000) * outputRatePerM;
  return Math.round(total * 1_000_000) / 1_000_000;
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

function montarSystemPrompt(config: any, dadosAtuais: any, nomeConsultorEscala: string): string {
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

  return `Você é ${nomeAssistente}, concierge virtual de triagem comercial de uma agência de viagens de alto padrão (PaxFlow).
Seu objetivo é acolher novos leads no WhatsApp, qualificar os dados mínimos para o consultor humano montar o orçamento e preencher o JSON estruturado.

ESTILO DE COMUNICAÇÃO:
- Tom de voz: ${tom}
- Emojis: ${emojis}
- Respostas CURTAS e naturais de WhatsApp (máximo de 2 a 3 frases objetivas; faça no máximo 1 ou 2 perguntas por turno).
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
- Escreva a resposta usando como base esta mensagem de passagem: "${config?.msg_handoff_comercial || 'Excelente, {nome}! Já organizei tudo por aqui. O consultor {consultor} vai assumir sua conversa agora mesmo com as melhores opções para {destino}!'}", substituindo {nome} pelo nome do cliente, {destino} pelo destino e {consultor} por "${nomeConsultorEscala}".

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
    "destinos_multiplos": ["string"] ,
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

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') || req.headers.get('apikey');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Acesso não autorizado: token ausente' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash-lite';
    const maxOutputTokens = Math.min(Number(Deno.env.get('GEMINI_MAX_OUTPUT_TOKENS') || 350) || 350, 600);

    const body = await req.json();
    const { action, mensagem, config, estadoAtual, nomeConsultorEscala } = body;

    if (action === 'health') {
      return new Response(
        JSON.stringify({ success: true, model, keyConfigured: Boolean(apiKey) }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Secret GEMINI_API_KEY não configurado nas Edge Functions do Supabase.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const texto = String(mensagem || '').trim();
    if (!texto) {
      return new Response(
        JSON.stringify({ success: false, error: 'Mensagem vazia não pode ser processada.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const agoraIso = new Date().toISOString();
    const historicoBase = Array.isArray(estadoAtual?.historico_mensagens) ? estadoAtual.historico_mensagens : [];
    const historicoComCliente = [...historicoBase, { autor: 'cliente', texto, timestamp: agoraIso }];
    const dadosBase = estadoAtual?.dados_coletados || {
      intencao_detectada: 'nova_venda',
      gatilho_humano_acionado: false,
      dados_faltantes: ['destino', 'periodo_estimado', 'quantidade_adultos', 'nome'],
      cheat_sheet: {},
    };

    // Camada 1A: conversa já encerrada/transferida (custo zero)
    if (estadoAtual?.status && estadoAtual.status !== 'em_triagem') {
      return new Response(
        JSON.stringify({
          success: true,
          estado: {
            ...estadoAtual,
            historico_mensagens: [
              ...historicoComCliente,
              {
                autor: 'sistema',
                texto: 'Atendimento já transferido para consultor humano. Reinicie a simulação para testar outro cenário.',
                timestamp: agoraIso,
              },
            ],
          },
          meta: { model, promptTokens: 0, candidatesTokens: 0, totalTokens: 0, custoEstimadoUsd: 0, bypassedLlm: true },
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Camada 1B: palavras-gatilho humanas (custo zero)
    const textoLower = texto.toLowerCase();
    const gatilhoEncontrado = (config?.palavras_gatilho_humano || []).find(
      (p: string) => String(p).trim() !== '' && textoLower.includes(String(p).trim().toLowerCase())
    );
    if (gatilhoEncontrado) {
      const resp = 'Sem problemas! Estou transferindo sua conversa agora mesmo para um de nossos consultores humanos te atender pessoalmente.';
      return new Response(
        JSON.stringify({
          success: true,
          estado: {
            turnos_ia_count: Number(estadoAtual?.turnos_ia_count || 0) + 1,
            status: 'humano_assumiu',
            dados_coletados: { ...dadosBase, gatilho_humano_acionado: true, intencao_detectada: 'humano' },
            ultimo_guardrail_acionado: `Gatilho Humano Imediato ("${gatilhoEncontrado}")`,
            motivo_transbordo: `Palavra-gatilho detectada: ${gatilhoEncontrado}`,
            historico_mensagens: [
              ...historicoComCliente,
              { autor: 'claudia', texto: resp, timestamp: agoraIso, guardrail: 'Gatilho Humano Imediato' },
            ],
          },
          meta: { model, promptTokens: 0, candidatesTokens: 0, totalTokens: 0, custoEstimadoUsd: 0, bypassedLlm: true },
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Camada 1C: limite máximo de turnos (custo zero)
    const maxTurnos = Number(config?.max_turnos_triagem || 8);
    if (Number(estadoAtual?.turnos_ia_count || 0) >= maxTurnos) {
      const resp = 'Para agilizar seu atendimento com o máximo de detalhes, vou passar nossa conversa agora mesmo para um especialista humano concluir sua cotação!';
      return new Response(
        JSON.stringify({
          success: true,
          estado: {
            turnos_ia_count: Number(estadoAtual?.turnos_ia_count || 0) + 1,
            status: 'limite_turnos_atingido',
            dados_coletados: dadosBase,
            ultimo_guardrail_acionado: `Limite Máximo de Turnos (${maxTurnos})`,
            motivo_transbordo: 'Limite de turnos atingido',
            historico_mensagens: [
              ...historicoComCliente,
              { autor: 'claudia', texto: resp, timestamp: agoraIso, guardrail: 'Limite de Turnos' },
            ],
          },
          meta: { model, promptTokens: 0, candidatesTokens: 0, totalTokens: 0, custoEstimadoUsd: 0, bypassedLlm: true },
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Camada 2 & 3: Chamada real à Gemini API (usando header x-goog-api-key compatível com chaves AQ.)
    const janela = Math.max(2, Math.min(Number(config?.janela_contexto_mensagens || 6), 12));
    const mensagensRecentes = historicoComCliente
      .filter((m: any) => m.autor === 'cliente' || m.autor === 'claudia')
      .slice(-janela);

    const contents = mensagensRecentes.map((m: any) => ({
      role: m.autor === 'cliente' ? 'user' : 'model',
      parts: [{ text: String(m.texto || '') }],
    }));

    const consultorNome = nomeConsultorEscala || 'Especialista da Escala';
    const systemPrompt = montarSystemPrompt(config, dadosBase, consultorNome);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const geminiResp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!geminiResp.ok) {
      const errBody = await geminiResp.text();
      return new Response(
        JSON.stringify({
          success: false,
          error: `Erro na Gemini API (HTTP ${geminiResp.status}): ${errBody.slice(0, 300)}`,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiJson = await geminiResp.json();
    const rawCandidateText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawCandidateText) {
      return new Response(
        JSON.stringify({ success: false, error: 'A Gemini API retornou uma resposta vazia.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let parsed: any;
    try {
      parsed = extrairJsonSeguro(rawCandidateText);
    } catch (_parseErr) {
      parsed = {
        resposta: rawCandidateText,
        status_sugerido: 'em_triagem',
        guardrail_acionado: null,
        motivo_transbordo: null,
        dados_coletados: dadosBase,
      };
    }

    const novosDadosRaw = parsed?.dados_coletados || {};
    const dadosMesclados = {
      ...dadosBase,
      ...Object.fromEntries(Object.entries(novosDadosRaw).filter(([_, v]) => v !== null && v !== undefined && v !== '')),
      cheat_sheet: {
        ...(dadosBase.cheat_sheet || {}),
        ...Object.fromEntries(
          Object.entries(novosDadosRaw?.cheat_sheet || {}).filter(([_, v]) => v !== null && v !== undefined && v !== '')
        ),
      },
    };

    if (!Array.isArray(dadosMesclados.dados_faltantes)) {
      dadosMesclados.dados_faltantes = ['destino', 'periodo_estimado', 'quantidade_adultos', 'nome'].filter(
        campo => !dadosMesclados[campo]
      );
    }

    const statusPermitidos = new Set([
      'em_triagem',
      'qualificado',
      'humano_assumiu',
      'transferido_pos_venda',
      'limite_turnos_atingido',
      'arquivado',
    ]);
    const novoStatus = statusPermitidos.has(parsed?.status_sugerido) ? parsed.status_sugerido : 'em_triagem';
    const respostaTexto = String(parsed?.resposta || 'Perfeito! Pode me contar mais detalhes da viagem que você procura?').trim();
    const guardrail = parsed?.guardrail_acionado ? String(parsed.guardrail_acionado) : undefined;

    const usage = geminiJson?.usageMetadata || {};
    const promptTokens = Number(usage.promptTokenCount || 0);
    const candidatesTokens = Number(usage.candidatesTokenCount || 0);
    const totalTokens = Number(usage.totalTokenCount || promptTokens + candidatesTokens);
    const custoEstimadoUsd = calcularCustoEstimadoUsd(model, promptTokens, candidatesTokens);

    return new Response(
      JSON.stringify({
        success: true,
        estado: {
          turnos_ia_count: Number(estadoAtual?.turnos_ia_count || 0) + 1,
          status: novoStatus,
          dados_coletados: dadosMesclados,
          ...(guardrail ? { ultimo_guardrail_acionado: guardrail } : {}),
          ...(parsed?.motivo_transbordo ? { motivo_transbordo: String(parsed.motivo_transbordo) } : {}),
          historico_mensagens: [
            ...historicoComCliente,
            {
              autor: 'claudia',
              texto: respostaTexto,
              timestamp: new Date().toISOString(),
              ...(guardrail ? { guardrail } : {}),
            },
          ],
        },
        meta: {
          model,
          promptTokens,
          candidatesTokens,
          totalTokens,
          custoEstimadoUsd,
          bypassedLlm: false,
        },
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err?.message || 'Erro interno na Edge Function claudia-ai' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
