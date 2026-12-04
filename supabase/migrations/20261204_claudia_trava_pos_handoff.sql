-- Migration: Proteção Pós-Transferência da Claudia™ (Desligado / Cooldown / Trava por Departamento)
-- Execute manualmente no SQL Editor do Supabase antes de salvar a configuração na tela.

ALTER TABLE public.claudia_config
  ADD COLUMN IF NOT EXISTS modo_trava_pos_handoff TEXT NOT NULL DEFAULT 'cooldown_telefone'
    CHECK (modo_trava_pos_handoff IN ('desligado', 'cooldown_telefone', 'trava_departamento')),
  ADD COLUMN IF NOT EXISTS cooldown_pos_handoff_horas INT NOT NULL DEFAULT 24;
