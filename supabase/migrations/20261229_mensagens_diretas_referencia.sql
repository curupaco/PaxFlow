-- Adiciona vínculo estruturado opcional de Viagem ou Orçamento nas mensagens diretas do Inbox
ALTER TABLE public.mensagens_diretas
  ADD COLUMN IF NOT EXISTS referencia_tipo TEXT,
  ADD COLUMN IF NOT EXISTS referencia_id UUID,
  ADD COLUMN IF NOT EXISTS referencia_label TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_mensagens_diretas_referencia_tipo'
  ) THEN
    ALTER TABLE public.mensagens_diretas
      ADD CONSTRAINT chk_mensagens_diretas_referencia_tipo
      CHECK (referencia_tipo IS NULL OR referencia_tipo IN ('viagem', 'orcamento'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_mensagens_diretas_referencia
  ON public.mensagens_diretas(referencia_tipo, referencia_id)
  WHERE referencia_id IS NOT NULL;
