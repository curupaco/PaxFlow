# Plano de Conciliação Bancária de Entradas × Vendas (N:N)

**Data:** 2026-12-09  
**Versão:** 2.1 — Implementado e Validado (Pronto para Homologação com o Time Financeiro)  
**Validação Técnica:** 25 cenários subcutâneos (`tests/subcutaneous/conciliacaoVendasNN.test.ts`), suíte completa (111 arquivos / 874 testes) e `npm run build` aprovados.

---

## 1. Objetivo, Diagnóstico e os 4 Cenários N:N

Substituir a conferência manual feita hoje no Excel por um fluxo nativo no **PaxFlow** (evoluindo a aba **Conciliação Bancária** dentro do módulo Financeiro) que permita registrar e importar **entradas bancárias** (data, valor, origem e conta bancária real) e vinculá-las às **vendas executadas** (`VIA-XXXX`) com suporte completo a **relacionamento muitos-para-muitos (N:N), saldos parciais, taxas/retenções e dois medidores apartados**.

Hoje o PaxFlow já possui a aba **Conciliação Bancária** (`src/pages/Conciliacao.ts` + `src/services/conciliacaoService.ts`), com leitores de **OFX, CSV e PDF** e cadastro de contas em `fin_contas_bancarias`. Porém, ela ainda não substitui o Excel por 5 motivos:

1. **Não suporta N:N real com valores parciais:** o vínculo atual marca a entrada inteira e o recebimento inteiro como conciliados, sem guardar *quanto* de cada depósito foi alocado em cada venda.
2. **Vínculo frágil em `loc_pagamentos`:** ao editar os pagamentos de um localizador na viagem, o sistema recria os registros de `loc_pagamentos`, o que pode apagar vínculos antigos em cascata.
3. **Sem lançamento manual:** só permite importar arquivo, sem formulário rápido para lançar entradas avulsas (data, valor, origem e conta).
4. **Sem amarração às contas reais nem leitor `.xlsx`:** o seletor de banco na importação usa texto fixo em vez das contas de `fin_contas_bancarias`, não lê `.xlsx` (Santander) e não bloqueia reimportação duplicada.
5. **Sem visão espelho da planilha ("Vendas × Banco"):** não mostra, por venda, os dois medidores separados (*Recebimento de Cliente* e *Comissão Recebida*), quanto falta cair e quais depósitos ainda têm saldo sobrando.

### Os 4 cenários reais de N:N que o novo motor resolve

```mermaid
flowchart LR
    subgraph C1["1:1 — Pagamento Único"]
        E1["PIX Cliente R$ 8.000"] -->|"R$ 8.000"| V1["VIA-0101 (R$ 8.000)"]
    end

    subgraph C2["1 Venda : N Entradas"]
        E2A["PIX Sinal R$ 3.000"] -->|"R$ 3.000"| V2["VIA-0102 (R$ 10.000)"]
        E2B["PIX Saldo R$ 4.000"] -->|"R$ 4.000"| V2
        E2C["Cartão R$ 3.000"] -->|"R$ 3.000"| V2
    end

    subgraph C3["N Vendas : 1 Entrada (Lote)"]
        E3["Repasse Operadora / Maquininha R$ 15.000"] -->|"R$ 6.000"| V3A["VIA-0103"]
        E3 -->|"R$ 5.000"| V3B["VIA-0104"]
        E3 -->|"R$ 4.000"| V3C["VIA-0105"]
    end

    subgraph C4["N:N Misto (Parcial dos Dois Lados)"]
        E4A["TED Empresa R$ 12.000"] -->|"R$ 10.000"| V4A["VIA-0106 (R$ 10.000)"]
        E4A -->|"R$ 2.000 (parcial)"| V4B["VIA-0107 (R$ 7.000)"]
        E4B["PIX Complemento R$ 5.000"] -->|"R$ 5.000"| V4B
    end
```

---

## 2. Todas as Decisões Fechadas com o Time Financeiro

| Tema | Decisão Oficial Definida |
|---|---|
| **Unidade de venda vinculada** | Sempre vincular à **Viagem (`VIA-XXXX`)**, com campo **opcional** para detalhar Localizador ou Produto quando necessário. |
| **Natureza das entradas** | Suportar **ambos**: `recebimento_cliente` (dinheiro da venda entrando na conta da agência) e `repasse_comissao` (comissões/RAV/markup caindo depois, inclusive em lotes de várias vendas). |
| **Taxas e Retenções (3.1)** | Cada vínculo possui **Valor Alocado** (líquido que entrou) + campo opcional **Taxa / Retenção / Ajuste** (`valor_taxa_retencao`), distinguindo pagamento parcial de quitação com desconto de taxa/MDR/imposto. |
| **Fontes e Formatos Oficiais (3.2)** | **Santander (`.xlsx`)**, **XP (`.csv`)** e **Getnet (`.csv`)**, mantendo também OFX e PDF existentes. |
| **Getnet vs. Santander/XP (Regra Anti-Duplicidade)** | **Getnet cadastrada como conta/carteira própria** em `fin_contas_bancarias` para conciliar venda a venda com a taxa já lida do CSV; quando o depósito consolidado da Getnet cair no Santander ou XP, é classificado como **"Repasse / Transferência Getnet"** (evitando dupla contagem). |
| **Dois Medidores Apartados por Venda (3.3)** | **Medidor 1 (Recebimento Cliente)** vs. **Medidor 2 (Comissão Operadora)** exibidos de forma apartada. Nova chave booleana **`entra_no_banco`** em `Cadastros -> Formas de Recebimento` para o Medidor 1 somar apenas as formas que realmente entram na conta da agência. |
| **Entradas Não-Venda e Vendas Pendentes (3.4)** | Cadastro gerenciável de **Categorias de Entrada Não-Venda** (`fin_categorias_entrada_conciliacao`), incluindo *"Venda recebida ainda não liberada no PaxFlow"* (que depois pode ser convertida em vínculo real quando a venda for liberada), *"Reembolso"*, *"Compra coletiva de vouchers"*, *"Repasse / Transferência Getnet"*, *"Transferência entre contas"*, etc. |
| **Estrutura do campo Origem** | Dois campos claros: **Tipo de Origem** (`cliente_direto`, `maquininha_cartao`, `operadora_comissao`, `transferencia_interna`, `outros`) + **Pagador / Histórico**. |
| **Permissões Restritas (3.5)** | Movimentação (importar, lançar manual, vincular, justificar, estornar, fechar/reabrir mês) restrita a **Fernanda e Thiago** através da flag dedicada `acesso_conciliacao_movimentar` no perfil (`Configurações -> Usuários`). Demais usuários financeiros veem em modo somente leitura. |
| **Fechamento e Reabertura Mensal (3.5)** | Ao **Fechar Mês**, o período fica **travado** contra qualquer alteração. Se precisar ajustar algo, usuário autorizado pode clicar em **Reabrir Mês** (com registro de quem reabriu, quando e motivo), no mesmo padrão de conferir/desconferir vendas. |
| **Reflexo no restante do PaxFlow** | Status bancário independente do status operacional da viagem (não mexe em *"Processo Conferido"* nem em comissões), mas exibe o resumo somente-leitura **"Conciliação Bancária"** dentro da viagem (`EditTravelModal.ts`). |

---

## 3. Os Dois Medidores Apartados por Venda (Regras de Cálculo Exatas)

Em uma mesma venda (`VIA-XXXX`), o financeiro precisa enxergar separadamente o que deveria entrar **do cliente na conta da agência** e o que deveria entrar **de comissão/repasse da operadora**, pois em vendas mistas a retenção ou não da comissão depende de ação humana.

| Medidor | Base Esperada na Venda | Soma Recebida no Banco | Regra de Status |
|---|---|---|---|
| **Medidor 1 — Recebimento de Cliente (Agência)** | `SUM(loc_pagamentos.valor)` apenas onde a `formas_recebimento` vinculada tem `entra_no_banco = true` | `SUM(valor_alocado + valor_taxa_retencao)` dos vínculos com `natureza_alocacao = 'recebimento_cliente'` | Se base = 0 e recebido = 0 → `Não se aplica` (ex.: venda 100% direta na operadora). Caso contrário: `Sem Entrada`, `Parcial`, `Conciliado` (±R$ 0,01) ou `Excedente`. |
| **Medidor 2 — Comissão / Repasse (Operadora)** | `SUM(comissao + rav + markup)` de `produtos_viagem` ativos da viagem (excluindo status `cancelado` e `reembolsado`) | `SUM(valor_alocado + valor_taxa_retencao)` dos vínculos com `natureza_alocacao = 'repasse_comissao'` | Se base = 0 e recebido = 0 → `Não se aplica`. Caso contrário: `Sem Entrada`, `Parcial`, `Conciliado` (±R$ 0,01) ou `Excedente`. |

### Regras Matemáticas Invioláveis do Motor N:N

1. **Integridade do lado do Banco (Entrada Bancária):**
   - A soma de `valor_alocado` de todos os vínculos de uma mesma entrada **nunca pode ultrapassar** o `valor` da entrada bancária.
   - `Saldo Disponível da Entrada` = `valor - SUM(valor_alocado)`.
   - **Status automático da entrada:**
     - `SUM(valor_alocado) == 0` e sem justificativa → `pendente`
     - `0 < SUM(valor_alocado) < valor - 0,01` → `parcial`
     - `SUM(valor_alocado) >= valor - 0,01` → `conciliado`
2. **Estorno cirúrgico:**
   - Remover 1 vínculo de um lote devolve o `valor_alocado` exato ao saldo livre da entrada (`conciliado` → `parcial` ou `pendente`), mantendo os demais vínculos do lote intactos.
3. **Conversão de "Venda recebida ainda não liberada":**
   - Entradas justificadas inicialmente com a categoria *"Venda recebida ainda não liberada no PaxFlow"* ficam destacadas na aba **Aguardando Venda**. Assim que a viagem aparecer no PaxFlow, basta clicar em **🔗 Vincular Venda Agora**: a justificativa é limpa e o vínculo N:N oficial é gravado na mesma transação.

---

## 4. Arquitetura de Banco de Dados (SQL Completo Pronto para Revisão)

> **Governança Estrita de Banco (PaxFlow):** o script SQL abaixo deverá ser revisado e executado **exclusivamente pelo usuário** no Editor SQL do Supabase antes do deploy. O código seguirá estritamente o padrão **Fail-Fast Transparente**, sem mascaramento de colunas ausentes.

### Diagrama de Relacionamento

```mermaid
erDiagram
    FIN_CONTAS_BANCARIAS ||--o{ EXTRATOS_BANCARIOS_LOTES : "possui"
    FIN_CONTAS_BANCARIAS ||--o{ EXTRATOS_BANCARIOS_TRANSACOES : "recebe"
    EXTRATOS_BANCARIOS_LOTES ||--o{ EXTRATOS_BANCARIOS_TRANSACOES : "agrupa"
    FIN_CATEGORIAS_ENTRADA_CONCILIACAO ||--o{ EXTRATOS_BANCARIOS_TRANSACOES : "classifica_nao_venda"
    EXTRATOS_BANCARIOS_TRANSACOES ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "aloca_em"
    VIAGENS ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "recebe_de"
    PRODUTOS_VIAGEM ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "detalha_opcional"

    FORMAS_RECEBIMENTO {
        uuid id PK
        varchar nome
        boolean entra_no_banco "indica se compoe Medidor 1"
    }

    PROFILES {
        uuid id PK
        boolean acesso_conciliacao_movimentar "Fernanda e Thiago = true"
    }

    FIN_CATEGORIAS_ENTRADA_CONCILIACAO {
        uuid id PK
        text nome UK
        boolean aguardando_venda "true para venda ainda nao liberada"
        boolean ativo
    }

    EXTRATOS_BANCARIOS_TRANSACOES {
        uuid id PK
        uuid conta_bancaria_id FK
        uuid lote_id FK
        uuid categoria_entrada_id FK "opcional nao-venda"
        date data_transacao
        numeric valor
        numeric valor_taxa_origem "ex MDR Getnet"
        text tipo "CREDITO ou DEBITO"
        text origem_lancamento "extrato_importado ou manual"
        text origem_tipo "cliente_direto | maquininha_cartao | operadora_comissao | transferencia_interna | outros"
        text pagador_nome
        text descricao
        text hash_deduplicacao UK
        text status "pendente | parcial | conciliado | justificado"
    }

    EXTRATOS_CONCILIACOES_VENDAS {
        uuid id PK
        uuid extrato_transacao_id FK
        uuid viagem_id FK
        uuid produto_viagem_id FK "opcional"
        text codigo_localizador "opcional"
        text natureza_alocacao "recebimento_cliente | repasse_comissao"
        numeric valor_alocado "sempre > 0"
        numeric valor_taxa_retencao "padrao 0"
        text observacoes
        uuid criado_por
        timestamptz created_at
    }

    COMPETENCIAS_FINANCEIRAS_FECHADAS {
        uuid id PK
        text ano_mes UK
        text status "fechado | reaberto"
        uuid fechado_por
        uuid reaberto_por
        timestamptz reaberto_em
        text motivo_reabertura
    }
```

### Script SQL Oficial (`supabase/migrations/20261209_conciliacao_entradas_vendas_nn.sql`)

```sql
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
```

---

## 5. Importadores Especializados + Lançamento Manual + Antiduplicidade

1. **Leitor Santander (`.xlsx`):**
   - Novo parser dedicado (`src/services/xlsxExtratoParser.ts`) utilizando biblioteca leve com **importação dinâmica** (só carrega quando o usuário sobe um `.xlsx`, sem pesar no carregamento inicial do PaxFlow).
   - Detecta automaticamente as linhas de cabeçalho (ignorando linhas de logo/resumo do Santander no topo da planilha), converte datas seriais do Excel ou `DD/MM/AAAA` e valores brasileiros.
2. **Leitor XP (`.csv`):**
   - Evolução de `csvExtratoParser.ts` para suportar as variações de colunas e cabeçalhos do extrato XP Empresas.
3. **Leitor Getnet (`.csv`):**
   - Parser dedicado reconhecendo **Valor Bruto**, **Valor Líquido** e **Taxa / MDR** quando presentes no relatório da Getnet.
   - Grava o valor líquido na entrada bancária e guarda a taxa em `valor_taxa_origem` para **pré-preencher automaticamente** o campo `Taxa / Retenção` ao vincular a venda!
4. **Antiduplicidade (`hash_deduplicacao`):**
   - Hash determinístico por `conta_bancaria_id + data_transacao + tipo + valor + (fitid ou documento + descrição normalizada)`.
   - Reimportar extratos com dias repetidos ignora o que já existe e mostra o resumo exato: *"18 novas entradas importadas • 6 já existentes ignoradas"*.
5. **Lançamento Manual:**
   - Modal rápido com **Data**, **Valor**, **Conta Bancária** (`fin_contas_bancarias`), **Tipo de Origem**, **Pagador / Histórico**, **Documento (opcional)** e botão *"Salvar e já vincular a vendas"*.

---

## 6. Experiência nas Telas e Governança

1. **Permissão Granular (`podeMovimentarConciliacao`):**
   - Em `Configurações -> Usuários`, nova chave **"Pode movimentar Conciliação Bancária (Entradas, Vínculos e Fechamento)"** marcada apenas para **Fernanda** e **Thiago**.
   - Usuários sem essa flag continuam podendo visualizar em modo leitura (se tiverem acesso ao Financeiro), mas botões de importar, lançar, vincular, estornar, gerenciar categorias e fechar/reabrir mês ficam bloqueados.
2. **Trava Real, Cálculo Automático e Reabertura de Mês:**
   - Ao abrir o fechamento, o sistema calcula o **total conciliado**, soma as **taxas/retenções** e alerta caso existam entradas ou saídas ainda pendentes naquela competência.
   - Se a data da entrada estiver em um `ano_mes` com `status = 'fechado'` em `competencias_financeiras_fechadas`, toda movimentação naquela competência é bloqueada no serviço e na tela.
   - Na aba **Fechamentos**, aparece o botão **🔓 Reabrir Mês** (exige motivo, grava `reaberto_por` + `reaberto_em` e libera os ajustes na hora, estilo conferir/desconferir vendas).
3. **Sub-abas da Conciliação Bancária:**
   - **Entradas a Conciliar:** lista créditos importados e manuais com filtro por Período/Competência (padrão *Últimos 90 dias*, com opção *Ano Atual* e *Todo o Histórico*), Conta Bancária real (`conta_bancaria_id`), Tipo de Origem e busca, barra de saldo (`Total` • `Alocado` • `Saldo Livre`) e modal com **busca remota no banco** para localizar viagens antigas.
   - **Aguardando Venda (Não Liberadas):** lista apenas entradas justificadas como *"Venda recebida ainda não liberada no PaxFlow"*, com botão direto **🔗 Vincular Venda Agora**.
   - **Vendas × Banco (2 Medidores):** espelho da planilha mostrando por venda `VIA-XXXX`: `Cliente`, `Destino / Data`, **Medidor 1 (Cliente)** (`Esperado` vs. `Recebido` + `Taxas`), **Medidor 2 (Comissão)** (`Previsto` vs. `Recebido` + `Retenções`) e botão **🔗 Vincular Entradas**.
   - **Conciliados & Justificados:** histórico com expansão dos vínculos N:N e estorno unitário.
   - **Saídas (Contas a Pagar):** preserva 100% do fluxo já existente (também respeitando competência fechada).
   - **Fechamentos:** histórico de competências com **Fechar Mês** / **Reabrir Mês**.
4. **Cadastro de Categorias e Formas de Recebimento:**
   - Em `Cadastros -> Formas de Recebimento`: nova coluna/chave **"Entra no banco da agência?"** (`entra_no_banco`).
   - Dentro da Conciliação: modal/painel **"⚙️ Categorias de Entrada"** para criar, editar ou inativar categorias não-venda a qualquer momento.
5. **Tela de Viagens (`EditTravelModal.ts`):**
   - Bloco somente-leitura **"Conciliação Bancária"** visível **exclusivamente para usuários com acesso ao Financeiro** (`podeAcessarFinanceiro`), exibindo os dois medidores e a lista de depósitos vinculados à viagem com atualização automática após edições de pagamentos do localizador.

---

## 7. Mapa Técnico de Arquivos e Plano de Verificação

### Arquivos Previstos para Alteração/Criação
- **Banco:** `supabase/migrations/20261209_conciliacao_entradas_vendas_nn.sql` (novo)
- **Tipos & Permissões:** `src/types/index.ts` (modificar), `src/utils/permissaoFinanceiro.ts` (modificar — adicionar `podeMovimentarConciliacao`)
- **Regras Puras & Parsers:** `src/utils/conciliacaoVendasHelper.ts` (novo), `src/services/xlsxExtratoParser.ts` (novo), `src/services/csvExtratoParser.ts` (modificar para XP e Getnet)
- **Serviços:** `src/services/conciliacaoService.ts` (modificar — Fail-Fast Transparente, N:N, categorias, trava/reabertura de mês, antiduplicidade, 2 medidores), `src/pages/Cadastros.ts` (modificar — chave `entra_no_banco`), `src/pages/Configuracoes.ts` (modificar — chave `acesso_conciliacao_movimentar`)
- **Interface Conciliação & Viagens:** `src/components/conciliacao/UploadExtratoModal.ts` (modificar), `src/components/conciliacao/LancarEntradaManualModal.ts` (novo), `src/components/conciliacao/ConciliarEntradaVendasModal.ts` (novo), `src/components/conciliacao/CategoriasEntradaModal.ts` (novo), `src/pages/Conciliacao.ts` (modificar), `src/components/dashboard/EditTravelModal.ts` (modificar)
- **Documentação & Ajuda:** `README.md`, `docs/documentation.md` e `src/config/ajuda.ts` (atualizar no mesmo ciclo)
- **Testes Subcutâneos:** `tests/subcutaneous/conciliacaoVendasNN.test.ts` (novo)

### Plano de Testes Automatizados (Vitest + Build)
```bash
npx vitest run tests/subcutaneous/conciliacaoVendasNN.test.ts tests/services/conciliacao*.test.ts && npm run build
```

### Roteiro de Homologação — Cenários Obrigatórios (14 cenários)

- [ ] **1. 1:1 exato** (entrada R$ 5.000,00 ↔ venda R$ 5.000,00).
- [ ] **2. 1 Venda : N Entradas** (`sem_entrada` → `parcial` → `conciliado`).
- [ ] **3. N Vendas : 1 Entrada (Lote)** (rateio de 1 depósito em 3 vendas).
- [ ] **4. N:N Misto** com saldos parciais dos dois lados.
- [ ] **5. Trava de estouro de saldo** na entrada (rejeita alocação acima do saldo disponível).
- [ ] **6. Taxa / Retenção** (entrada R$ 9.680,00 + taxa R$ 320,00 liquidando venda de R$ 10.000,00).
- [ ] **7. Dois medidores apartados** em venda mista (`recebimento_cliente` vs. `repasse_comissao`).
- [ ] **8. Chave `entra_no_banco`** em `formas_recebimento` filtrando corretamente o Medidor 1.
- [ ] **9. Leitura de Santander `.xlsx`, XP `.csv` e Getnet `.csv`** (Santander `.xlsx` e XP `.csv` já validados com extratos reais; **Getnet `.csv`** pronto no layout padrão e sujeito a calibração final quando o time enviar 1 arquivo real).
- [ ] **10. Antiduplicidade (`hash_deduplicacao`)** na reimportação do mesmo arquivo na mesma conta (preservando 2 lançamentos iguais do mesmo dia).
- [ ] **11. Lançamento manual + "Venda recebida ainda não liberada"** convertida depois em vínculo N:N pela aba **🕒 Aguardando Venda → 🔗 Vincular Venda Agora**.
- [ ] **12. Estorno cirúrgico** de 1 vínculo de um lote devolvendo saldo para `parcial`.
- [ ] **13. Permissão restrita (`podeMovimentarConciliacao`)**: bloqueia quem não tem a flag (somente leitura), libera Fernanda e Thiago.
- [ ] **14. Fechamento e Reabertura de Mês**: calcula totais, avisa pendências, bloqueia movimentação em mês fechado e volta a permitir após **Reabrir Mês** com motivo.

---

## 8. Checklist de Pré-Requisitos Antes de Iniciar os Testes (Time Financeiro)

- [ ] **1. Banco de Dados & Publicação:** executar o script oficial `supabase/migrations/20261209_conciliacao_entradas_vendas_nn.sql` no SQL Editor do Supabase e publicar a versão atualizada do PaxFlow.
- [ ] **2. Contas Bancárias (`Financeiro → Plano de Contas`):** cadastrar as contas reais (**Santander**, **XP** e **Getnet**), pois a importação e o lançamento manual exigem uma conta real selecionada.
- [ ] **3. Permissões (`Configurações → Usuários`):** marcar a chave **"Pode movimentar Conciliação Bancária"** apenas para **Fernanda** e **Thiago** (por segurança, ela nasce desmarcada para todos).
- [ ] **4. Formas de Recebimento (`Cadastros → Formas de Recebimento`):** revisar e desmarcar **"Entra no banco da agência?"** nas formas pagas direto na operadora (para o Medidor 1 refletir somente o que entra na conta da agência).
- [ ] **5. Dica do Filtro de Período:** a tela abre filtrando **"Últimos 90 dias"** por padrão. Ao testar com extratos mais antigos (ex.: Junho, Julho e Agosto), alterar o filtro de período no topo da tabela para **"Ano Atual"** ou **"Todo o Histórico"**.
