-- ==============================================================================
-- MIGRATION: Conciliação Bancária N:N (Entradas x Vendas), 2 Medidores,
--            Categorias Gerenciáveis, Permissões Dedicadas e Reabertura de Mês
-- Data: 2026-12-09
-- ==============================================================================

-- 1. Formas de Recebimento: define quais entram no banco da agência (Medidor 1)
ALTER TABLE public.formas_recebimento
  ADD COLUMN IF NOT EXISTS entra_no_banco BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE public.formas_recebimento
SET entra_no_banco = FALSE
WHERE UPPER(TRIM(nome)) IN ('DESCONTO', 'PREJUÍZO', 'PREJUIZO');

-- 2. Perfis: permissão granular para movimentação na Conciliação (Fernanda e Thiago)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS acesso_conciliacao_movimentar BOOLEAN NOT NULL DEFAULT FALSE;

-- Opcional: após rodar esta migration, você pode marcar Fernanda e Thiago pela tela
-- Configurações -> Usuários, ou executar manualmente:
-- UPDATE public.profiles SET acesso_conciliacao_movimentar = TRUE
-- WHERE LOWER(nome) LIKE '%fernanda%' OR LOWER(nome) LIKE '%thiago%';

-- 3. Cadastro gerenciável de Categorias de Entrada Não-Venda / Pendências
CREATE TABLE IF NOT EXISTS public.fin_categorias_entrada_conciliacao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  aguardando_venda BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.fin_categorias_entrada_conciliacao (nome, descricao, aguardando_venda)
VALUES
  ('Venda recebida ainda não liberada no PaxFlow', 'Valor já entrou no banco/maquininha, mas o processo da venda ainda será liberado no sistema', TRUE),
  ('Repasse / Transferência Getnet', 'Depósito consolidado da Getnet no Santander/XP cujas vendas individuais já são conciliadas na carteira Getnet', FALSE),
  ('Reembolso / Estorno de Fornecedor ou Cia Aérea', 'Devolução recebida de operadora, hotel ou companhia aérea', FALSE),
  ('Compra Coletiva de Vouchers', 'Rateio ou entrada referente a compra coletiva de vouchers organizada pela agência', FALSE),
  ('Transferência Entre Contas da Agência', 'Movimentação interna entre contas próprias (ex: Santander <-> XP)', FALSE),
  ('Rendimento de Aplicação / Juros', 'Rendimentos financeiros creditados em conta', FALSE)
ON CONFLICT (nome) DO NOTHING;

-- 4. Lotes de Extratos vinculados à conta bancária oficial
ALTER TABLE public.extratos_bancarios_lotes
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.fin_contas_bancarias(id) ON DELETE SET NULL;

-- 5. Transações Bancárias (conta real, lançamento manual, origem, taxa de origem, status parcial e deduplicação)
ALTER TABLE public.extratos_bancarios_transacoes
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.fin_contas_bancarias(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origem_lancamento TEXT NOT NULL DEFAULT 'extrato_importado'
    CHECK (origem_lancamento IN ('extrato_importado', 'manual')),
  ADD COLUMN IF NOT EXISTS origem_tipo TEXT
    CHECK (origem_tipo IN ('cliente_direto', 'maquininha_cartao', 'operadora_comissao', 'transferencia_interna', 'outros')),
  ADD COLUMN IF NOT EXISTS pagador_nome TEXT,
  ADD COLUMN IF NOT EXISTS valor_taxa_origem NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS categoria_entrada_id UUID REFERENCES public.fin_categorias_entrada_conciliacao(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hash_deduplicacao TEXT;

ALTER TABLE public.extratos_bancarios_transacoes
  DROP CONSTRAINT IF EXISTS extratos_bancarios_transacoes_status_check;

ALTER TABLE public.extratos_bancarios_transacoes
  ADD CONSTRAINT extratos_bancarios_transacoes_status_check
  CHECK (status IN ('pendente', 'parcial', 'conciliado', 'justificado'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_extratos_transacoes_hash_dedup
  ON public.extratos_bancarios_transacoes (hash_deduplicacao)
  WHERE hash_deduplicacao IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_extratos_transacoes_conta_data
  ON public.extratos_bancarios_transacoes (conta_bancaria_id, data_transacao DESC);

-- 6. Nova tabela pivô N:N (Entrada Bancária <-> Venda / Viagem)
CREATE TABLE IF NOT EXISTS public.extratos_conciliacoes_vendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extrato_transacao_id UUID NOT NULL REFERENCES public.extratos_bancarios_transacoes(id) ON DELETE CASCADE,
  viagem_id UUID NOT NULL REFERENCES public.viagens(id) ON DELETE RESTRICT,
  produto_viagem_id UUID REFERENCES public.produtos_viagem(id) ON DELETE SET NULL,
  codigo_localizador TEXT,
  natureza_alocacao TEXT NOT NULL DEFAULT 'recebimento_cliente'
    CHECK (natureza_alocacao IN ('recebimento_cliente', 'repasse_comissao')),
  valor_alocado NUMERIC(12, 2) NOT NULL CHECK (valor_alocado > 0),
  valor_taxa_retencao NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (valor_taxa_retencao >= 0),
  observacoes TEXT,
  criado_por UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conciliacoes_vendas_transacao
  ON public.extratos_conciliacoes_vendas (extrato_transacao_id);

CREATE INDEX IF NOT EXISTS idx_conciliacoes_vendas_viagem
  ON public.extratos_conciliacoes_vendas (viagem_id);

-- 7. Competências Fechadas: remove eventuais duplicatas antigas mantendo a mais recente e cria trava/reabertura
DELETE FROM public.competencias_financeiras_fechadas a
USING public.competencias_financeiras_fechadas b
WHERE a.ano_mes = b.ano_mes
  AND (a.created_at < b.created_at OR (a.created_at = b.created_at AND a.id::text < b.id::text));

ALTER TABLE public.competencias_financeiras_fechadas
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'fechado'
    CHECK (status IN ('fechado', 'reaberto')),
  ADD COLUMN IF NOT EXISTS reaberto_por UUID,
  ADD COLUMN IF NOT EXISTS reaberto_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS motivo_reabertura TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_competencias_ano_mes_unico
  ON public.competencias_financeiras_fechadas (ano_mes);

-- 8. RLS
ALTER TABLE public.fin_categorias_entrada_conciliacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extratos_conciliacoes_vendas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso total fin_categorias_entrada_conciliacao para usuarios autenticados" ON public.fin_categorias_entrada_conciliacao;
CREATE POLICY "Acesso total fin_categorias_entrada_conciliacao para usuarios autenticados"
  ON public.fin_categorias_entrada_conciliacao FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso total extratos_conciliacoes_vendas para usuarios autenticados" ON public.extratos_conciliacoes_vendas;
CREATE POLICY "Acesso total extratos_conciliacoes_vendas para usuarios autenticados"
  ON public.extratos_conciliacoes_vendas FOR ALL TO authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
