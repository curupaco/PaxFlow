-- Migration B1 + B3: Colunas de Follow-up/Abandono e Rastreamento Meta Ads (Click-to-WhatsApp)
-- Execute manualmente no SQL Editor do Supabase antes de ativar a Edge Function claudia-followup-cron.

ALTER TABLE public.claudia_atendimentos
  ADD COLUMN IF NOT EXISTS digisac_contact_id TEXT,
  ADD COLUMN IF NOT EXISTS lembrete_abandono_enviado_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS followup_proposta_enviado_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS origem_campanha TEXT,
  ADD COLUMN IF NOT EXISTS meta_referral JSONB;

CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_followup_triagem
  ON public.claudia_atendimentos(status, updated_at)
  WHERE status IN ('em_triagem', 'qualificado');
