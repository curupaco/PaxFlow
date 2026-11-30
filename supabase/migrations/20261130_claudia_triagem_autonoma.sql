-- ==============================================================================
-- MIGRATION: PAXFLOW CLAUDIA™ - GOVERNANÇA DE TRIAGEM AUTÔNOMA & SIMULADOR (FASE 1)
-- Data: 30/11/2026
-- Descrição:
--   1. Cria a tabela oficial public.claudia_config para controle de modo de operação
--      (desligada, homologacao_whitelist, producao), canais, tom de voz, limites,
--      guardrails, palavras-gatilho, produtos não operados e filas do Digisac.
--   2. Cria a tabela oficial public.claudia_atendimentos para histórico de sessões,
--      extração JSON, contador de turnos e rastreio de testes (is_teste).
-- ==============================================================================

-- 1. Tabela de Governança e Configurações da Claudia
CREATE TABLE IF NOT EXISTS public.claudia_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    modo_operacao TEXT NOT NULL DEFAULT 'desligada' CHECK (modo_operacao IN ('desligada', 'homologacao_whitelist', 'producao')),
    canal_whatsapp_ativo BOOLEAN NOT NULL DEFAULT TRUE,
    canal_instagram_dm_ativo BOOLEAN NOT NULL DEFAULT FALSE,
    canal_instagram_comentarios_ativo BOOLEAN NOT NULL DEFAULT FALSE,
    transcricao_audio_ativa BOOLEAN NOT NULL DEFAULT TRUE,
    regime_horario TEXT NOT NULL DEFAULT '24x7' CHECK (regime_horario IN ('24x7', 'apenas_fora_expediente')),
    horario_expediente_inicio TIME NOT NULL DEFAULT '08:30',
    horario_expediente_fim TIME NOT NULL DEFAULT '18:30',

    whitelist_telefones JSONB NOT NULL DEFAULT '[]'::jsonb,
    whitelist_instagram JSONB NOT NULL DEFAULT '[]'::jsonb,

    nome_assistente TEXT NOT NULL DEFAULT 'Claudia',
    tom_de_voz TEXT NOT NULL DEFAULT 'acolhedor' CHECK (tom_de_voz IN ('acolhedor', 'consultivo_executivo', 'concierge_luxury')),
    nivel_emojis TEXT NOT NULL DEFAULT 'moderado' CHECK (nivel_emojis IN ('nenhum', 'moderado', 'expressivo')),
    msg_boas_vindas TEXT NOT NULL DEFAULT 'Olá! Sou a Claudia, concierge virtual da agência. Que alegria ajudar a planejar sua próxima viagem! ✈️',
    msg_handoff_comercial TEXT NOT NULL DEFAULT 'Excelente, {nome}! Já organizei tudo por aqui. O consultor {consultor} vai assumir sua conversa agora mesmo com as melhores opções para {destino}!',
    msg_handoff_pos_venda TEXT NOT NULL DEFAULT 'Entendi perfeitamente! Como se trata de uma viagem já confirmada, vou transferir você direto para nossa equipe de suporte e operações com prioridade!',
    msg_fora_expediente TEXT NOT NULL DEFAULT 'Perfeito! Registrei todos os detalhes da sua viagem. Nosso especialista entrará em contato logo às 08h30 do próximo dia útil!',
    instrucoes_extras_prompt TEXT DEFAULT '',

    max_turnos_triagem INT NOT NULL DEFAULT 8,
    janela_contexto_mensagens INT NOT NULL DEFAULT 6,
    limite_diario_atendimentos INT NOT NULL DEFAULT 200,
    tempo_lembrete_abandono_min INT NOT NULL DEFAULT 120,
    tempo_arquivar_abandono_horas INT NOT NULL DEFAULT 24,
    tempo_followup_proposta_horas INT NOT NULL DEFAULT 48,

    guardrail_proibir_perguntar_budget BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_proibir_estimar_precos BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_bloquear_viagem_ativa BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_detectar_pos_venda BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_desmembrar_multiplos_destinos BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_checagem_documental_risk_score BOOLEAN NOT NULL DEFAULT TRUE,
    palavras_gatilho_humano JSONB NOT NULL DEFAULT '["atendente", "humano", "vendedor", "reclamação", "cancelar", "reembolso", "emergência", "procon"]'::jsonb,
    produtos_nao_operados JSONB NOT NULL DEFAULT '["passagem de ônibus", "rodoviário", "compra de milhas avulsas"]'::jsonb,

    regra_distribuicao TEXT NOT NULL DEFAULT 'roleta_escala' CHECK (regra_distribuicao IN ('roleta_escala', 'mesa_unica', 'especialista_destino', 'fila_gestor')),
    regra_abandono TEXT NOT NULL DEFAULT 'silencioso' CHECK (regra_abandono IN ('silencioso', 'criar_lead_incompleto')),
    digisac_departamento_triagem_id TEXT DEFAULT '',
    digisac_departamento_vendas_id TEXT DEFAULT '',
    digisac_departamento_pos_venda_id TEXT DEFAULT '',

    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insere linha padrão inicial caso a tabela esteja vazia
INSERT INTO public.claudia_config (modo_operacao, nome_assistente)
SELECT 'desligada', 'Claudia'
WHERE NOT EXISTS (SELECT 1 FROM public.claudia_config);

-- 2. Tabela de Sessões e Atendimentos da Claudia
CREATE TABLE IF NOT EXISTS public.claudia_atendimentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canal TEXT NOT NULL CHECK (canal IN ('whatsapp', 'instagram', 'simulador_interno')),
    is_teste BOOLEAN NOT NULL DEFAULT FALSE,
    identificador_cliente TEXT NOT NULL,
    digisac_ticket_id TEXT,
    nome_identificado TEXT,
    turnos_ia_count INT NOT NULL DEFAULT 0,
    dados_coletados JSONB DEFAULT '{}'::jsonb,
    historico_mensagens JSONB DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'em_triagem' CHECK (status IN ('em_triagem', 'qualificado', 'humano_assumiu', 'transferido_pos_venda', 'limite_turnos_atingido', 'arquivado')),
    motivo_transbordo TEXT,
    orcamento_id UUID REFERENCES public.orcamentos(id) ON DELETE SET NULL,
    consultor_atribuido_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_identificador ON public.claudia_atendimentos(identificador_cliente);
CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_status ON public.claudia_atendimentos(status);
CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_is_teste ON public.claudia_atendimentos(is_teste);

-- 3. Políticas RLS
ALTER TABLE public.claudia_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claudia_atendimentos ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    DROP POLICY IF EXISTS "claudia_config_authenticated_policy" ON public.claudia_config;
    CREATE POLICY "claudia_config_authenticated_policy" ON public.claudia_config
        FOR ALL TO authenticated USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "claudia_atendimentos_authenticated_policy" ON public.claudia_atendimentos;
    CREATE POLICY "claudia_atendimentos_authenticated_policy" ON public.claudia_atendimentos
        FOR ALL TO authenticated USING (true) WITH CHECK (true);
END $$;
