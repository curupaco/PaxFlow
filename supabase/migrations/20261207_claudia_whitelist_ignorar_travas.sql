-- Migration: Controle de liberação de travas para testes da Whitelist (Claudia™)
-- Execute manualmente no SQL Editor do Supabase antes de salvar a configuração na tela.

ALTER TABLE public.claudia_config
  ADD COLUMN IF NOT EXISTS whitelist_ignorar_travas_teste BOOLEAN NOT NULL DEFAULT FALSE;
