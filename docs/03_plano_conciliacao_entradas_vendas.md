# Plano de Conciliação Bancária de Entradas × Vendas (N:N)

**Data:** 2026-12-08  
**Status:** Rascunho para Alinhamento com o Time Financeiro — Aguardando Aprovação

---

## 1. Objetivo e Diagnóstico do que já existe vs. o que precisa mudar

Substituir a conferência manual feita hoje no Excel por um fluxo nativo no **PaxFlow** (evoluindo a aba **Conciliação Bancária** dentro do módulo Financeiro) que permita registrar e importar **entradas bancárias** (data, valor, origem e conta bancária real) e vinculá-las às **vendas executadas** (`VIA-XXXX`) com suporte completo a **relacionamento muitos-para-muitos (N:N) e saldos parciais**.

Hoje o PaxFlow já possui a aba **Conciliação Bancária** (`src/pages/Conciliacao.ts` + `src/services/conciliacaoService.ts`), com leitores de **OFX, CSV e PDF** e cadastro de contas em `fin_contas_bancarias`. Porém, ela ainda não substitui o Excel por 5 motivos:

1. **Não suporta N:N real com valores parciais:** o vínculo atual marca a entrada inteira e o recebimento inteiro como conciliados, sem guardar *quanto* de cada depósito foi alocado em cada venda.
2. **Vínculo frágil em `loc_pagamentos`:** ao editar os pagamentos de um localizador na viagem, o sistema recria os registros de `loc_pagamentos`, o que pode apagar vínculos antigos em cascata.
3. **Sem lançamento manual:** só permite importar arquivo, sem formulário rápido para lançar entradas avulsas (data, valor, origem e conta).
4. **Sem amarração às contas reais:** o seletor de banco na importação usa texto fixo em vez das contas de `fin_contas_bancarias`, e não bloqueia reimportação duplicada.
5. **Sem visão espelho da planilha ("Vendas × Banco"):** não mostra, por venda, quanto já caiu no banco, quanto falta cair e quais depósitos ainda têm saldo sobrando.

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

## 2. Decisões Já Alinhadas

| Tema | Decisão Aprovada |
|---|---|
| **Unidade de venda vinculada** | Sempre vincular à **Viagem (`VIA-XXXX`)**, com campo **opcional** para detalhar Localizador ou Produto quando necessário. |
| **Natureza das entradas** | Suportar **ambos**: `Recebimento de Cliente` (dinheiro da venda entrando na conta da agência) e `Repasse de Comissão / Operadora` (comissões/RAV caindo depois, inclusive em lotes de várias vendas). |
| **Encaixe no PaxFlow** | Evoluir a aba **Conciliação Bancária** atual dentro de **Financeiro**, mantendo a conciliação de saídas com Contas a Pagar e conectando tudo às contas reais (`fin_contas_bancarias`). |
| **Estrutura do campo Origem** | Dois campos claros: **Tipo de Origem** (`Cliente PIX/TED`, `Maquininha / Cartão`, `Operadora / Comissão`, `Transferência Interna`, `Outros`) + **Pagador / Histórico** (texto livre ou descrição vinda do extrato). |
| **Reflexo no restante do sistema** | Status de **Conciliação Bancária** independente do status operacional da viagem (não altera automaticamente *"Processo Conferido"* nem trava comissões), mas exibe um indicador somente-leitura de **"Recebido no Banco"** na viagem e uma aba **"Vendas × Banco"** para substituir o Excel. |

---

## 3. Pauta de Validação com o Time Financeiro (Pontos em Aberto)

> Leve estas **5 perguntas objetivas** para a reunião com o time financeiro antes do início do desenvolvimento. Use os espaços abaixo para anotar as decisões.

### 1. Taxas de maquininha/gateway e retenções de operadora *(decisão pendente)*
- **Pergunta para o financeiro:** Quando uma venda é de R$ 10.000,00 no cartão, mas caem R$ 9.680,00 líquidos no banco (R$ 320,00 de taxa), ou quando a operadora retém imposto no repasse de comissão, **como eles registram essa diferença hoje no Excel?**
- **Recomendação técnica:** Incluir no banco e no modal o campo opcional **Taxa / Retenção / Ajuste** junto com **Valor Alocado**. Assim o sistema distingue claramente:
  - **Sinal parcial:** entrou R$ 3.000,00 de R$ 10.000,00 (taxa R$ 0,00) → venda fica **Parcial** (faltam R$ 7.000,00).
  - **Quitação com taxa:** entrou R$ 9.680,00 + taxa R$ 320,00 = R$ 10.000,00 → venda fica **Conciliada (100%)** e a taxa fica auditável.
- **Decisão do Financeiro:**
  - [ ] Usar campo de Taxa / Retenção no vínculo (recomendado)
  - [ ] Deixar como saldo aberto e encerrar manualmente na venda
  - [ ] Anotações: _______________________________________________

### 2. Bancos, maquininhas e formatos de arquivo usados na rotina
- **Pergunta para o financeiro:** Quais bancos eles conciliam hoje (ex.: Santander, XP, Itaú, Bradesco) e em qual formato baixam o extrato (**OFX, CSV, PDF ou Excel `.xlsx`**)? Eles exportam relatórios de maquininhas (Cielo, Rede, Stone, Getnet) para abrir lotes de cartão?
- **Impacto no escopo:** Hoje já temos leitores para **OFX, CSV e PDF**. Se usarem **Excel (`.xlsx`)** direto de algum banco ou portal de maquininha, incluímos leitor `.xlsx` já na 1ª entrega.
- **Decisão do Financeiro:**
  - [ ] Apenas OFX / CSV / PDF
  - [ ] Também usam `.xlsx` (listar bancos/maquininhas): _____________________

### 3. Como calcular o "Valor Esperado no Banco" de cada venda
- **Pergunta para o financeiro:** Quando olham uma venda na planilha para saber se *"faltou cair dinheiro"*, contra qual número comparam?
  - Em venda paga **direto na agência**: compara contra o **Valor Total da Viagem**.
  - Em venda paga **direto na operadora**: compara contra a **Comissão + RAV + Markup** dos produtos.
  - Em venda **mista** (parte na agência, parte na operadora): preferem ver **dois medidores separados** (*Recebido de Cliente* e *Comissão Recebida*) ou um resumo consolidado?
- **Decisão do Financeiro:**
  - [ ] Dois medidores separados (Cliente vs. Comissão)
  - [ ] Resumo consolidado único
  - [ ] Anotações: _______________________________________________

### 4. Entradas que NÃO são vendas (e estornos/reembolsos)
- **Pergunta para o financeiro:** Além de vendas e comissões, quais categorias de entrada não-venda precisam existir para zerar o extrato do mês (ex.: transferência entre contas da agência, rendimento de aplicação, aporte, estorno de fornecedor)? Quando uma companhia aérea/operadora devolve um **reembolso** na conta da agência para repassar ao cliente, querem vincular à viagem ou classificar como *Reembolso / Estorno*?
- **Decisão do Financeiro:**
  - [ ] Categorias definidas: ________________________________________
  - [ ] Reembolso recebido de cia/operadora: [ ] Vincula à viagem  [ ] Classifica como Não-Venda

### 5. Permissões, estorno e fechamento mensal
- **Pergunta para o financeiro:** Quem pode importar extratos, lançar entradas manuais e desfazer vínculos? Ao clicar em **Fechar Mês**, o período deve ficar travado contra alterações (permitindo reabertura apenas por administrador)?
- **Decisão do Financeiro:**
  - [ ] Travar edições após Fechar Mês (apenas Admin reabre)
  - [ ] Apenas informativo
  - [ ] Anotações: _______________________________________________

---

## 4. Arquitetura Proposta (Modelo N:N)

> **Governança Estrita de Banco (PaxFlow):** o script SQL de migração será revisado e executado **exclusivamente pelo usuário** no Editor SQL do Supabase antes do deploy. O código seguirá estritamente o padrão **Fail-Fast Transparente**, sem mascaramento de colunas ausentes.

### Diagrama de Relacionamento

```mermaid
erDiagram
    FIN_CONTAS_BANCARIAS ||--o{ EXTRATOS_BANCARIOS_LOTES : "possui"
    FIN_CONTAS_BANCARIAS ||--o{ EXTRATOS_BANCARIOS_TRANSACOES : "recebe"
    EXTRATOS_BANCARIOS_LOTES ||--o{ EXTRATOS_BANCARIOS_TRANSACOES : "agrupa"
    EXTRATOS_BANCARIOS_TRANSACOES ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "aloca_em"
    VIAGENS ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "recebe_de"
    PRODUTOS_VIAGEM ||--o{ EXTRATOS_CONCILIACOES_VENDAS : "detalha_opcional"

    EXTRATOS_BANCARIOS_TRANSACOES {
        uuid id PK
        uuid conta_bancaria_id FK
        uuid lote_id FK
        date data_transacao
        numeric valor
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
```

### Regras Matemáticas Invioláveis do Motor N:N

1. **Integridade do lado do Banco (Entrada Bancária):**
   - A soma de `valor_alocado` de todos os vínculos de uma mesma entrada **nunca pode ultrapassar** o `valor` da entrada bancária.
   - `Saldo Disponível da Entrada` = `valor - SUM(valor_alocado)`.
   - **Status automático da entrada:**
     - `SUM(valor_alocado) == 0` → `pendente`
     - `0 < SUM(valor_alocado) < valor - 0,01` → `parcial`
     - `SUM(valor_alocado) >= valor - 0,01` → `conciliado`
2. **Integridade do lado da Venda (Viagem `VIA-XXXX`):**
   - `Recebido de Cliente` = `SUM(valor_alocado)` onde `natureza_alocacao = 'recebimento_cliente'`.
   - `Comissão Recebida` = `SUM(valor_alocado)` onde `natureza_alocacao = 'repasse_comissao'`.
   - `Taxas / Retenções` = `SUM(valor_taxa_retencao)`.
   - `Status da Venda no Banco` (calculado em tempo real):
     - `sem_entrada` (R$ 0,00 alocado)
     - `parcial` (alocado menor que o esperado)
     - `conciliado` (alocado + taxas dentro de ±R$ 0,01 do esperado)
     - `excedente` (alocado acima do valor da venda — gera alerta visual para conferência)
3. **Antiduplicidade na importação:**
   - Geração de `hash_deduplicacao` combinando `conta_bancaria_id + data_transacao + tipo + valor + (fitid ou documento + descrição normalizada)` com índice único parcial. Reimportar um extrato com datas sobrepostas ignora automaticamente o que já existe e informa o resumo ao usuário.
4. **Proteção de auditoria e estorno cirúrgico:**
   - `viagem_id` usa `ON DELETE RESTRICT` (impede excluir viagem já conciliada sem estornar antes) e `produto_viagem_id` usa `ON DELETE SET NULL` (editar produtos nunca apaga a conciliação).
   - Remover 1 vínculo de um lote devolve o valor exato ao saldo livre da entrada, mantendo os demais vínculos intactos.

### Prévia da Migração SQL (`supabase/migrations/202612XX_conciliacao_entradas_vendas_nn.sql`)

```sql
-- 1. Evolução de extratos_bancarios_lotes para amarrar à conta bancária oficial
ALTER TABLE public.extratos_bancarios_lotes
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.fin_contas_bancarias(id) ON DELETE SET NULL;

-- 2. Evolução de extratos_bancarios_transacoes (conta real, lançamento manual, origem estruturada, status parcial e deduplicação)
ALTER TABLE public.extratos_bancarios_transacoes
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.fin_contas_bancarias(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origem_lancamento TEXT NOT NULL DEFAULT 'extrato_importado'
    CHECK (origem_lancamento IN ('extrato_importado', 'manual')),
  ADD COLUMN IF NOT EXISTS origem_tipo TEXT
    CHECK (origem_tipo IN ('cliente_direto', 'maquininha_cartao', 'operadora_comissao', 'transferencia_interna', 'outros')),
  ADD COLUMN IF NOT EXISTS pagador_nome TEXT,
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

-- 3. Nova tabela pivô N:N (Entrada Bancária <-> Venda / Viagem)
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

-- 4. RLS
ALTER TABLE public.extratos_conciliacoes_vendas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso total extratos_conciliacoes_vendas para usuarios autenticados" ON public.extratos_conciliacoes_vendas;
CREATE POLICY "Acesso total extratos_conciliacoes_vendas para usuarios autenticados"
  ON public.extratos_conciliacoes_vendas FOR ALL TO authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
```

---

## 5. Experiência nas Telas

1. **Aba Entradas Bancárias:** lista créditos importados e manuais com filtro por **Conta Bancária** (`fin_contas_bancarias`), **Período**, **Tipo de Origem** e **Status**, mostrando barra de saldo (`Total` • `Alocado` • `Saldo Livre`) + botões **➕ Lançar Entrada Manual** e **📁 Importar Extrato** (com contagem de duplicatas ignoradas).
2. **Aba Vendas × Banco (Substitui a Planilha):** lista todas as vendas (`VIA-XXXX`) do período com `Cliente`, `Destino / Data`, `Valor Venda`, `Comissão Prevista`, `Entrou no Banco`, `Taxas/Retenções`, `Saldo Pendente` e pílula de status (`Sem Entrada`, `Parcial`, `Conciliado`, `Excedente`), com botão **🔗 Vincular Entradas** direto na linha.
3. **Modal de Conciliação N:N Bidirecional (`ConciliarEntradaVendasModal.ts`):**
   - **Pela Entrada → N Vendas:** busca vendas por `VIA`, cliente, localizador ou valor, distribui o valor entre N vendas com medidor de *Restante a Alocar* em tempo real, natureza (`Recebimento Cliente` / `Repasse Comissão`), detalhamento opcional de produto/LOC e campo de taxa/retenção.
   - **Pela Venda → N Entradas:** mostra todas as entradas bancárias com saldo livre (priorizando sugestões por valor/data/nome) para puxar 1 ou N depósitos para aquela venda.
4. **Modal "Lançar Entrada Manual" (`LancarEntradaManualModal.ts`):** data, valor, conta bancária real, tipo de origem, pagador/histórico, documento opcional e botão *"Salvar e já vincular a vendas"*.
5. **Bloco na Tela de Viagens (`EditTravelModal.ts`):** cartão somente-leitura de **Conciliação Bancária** exibindo as entradas vinculadas e o resumo `Recebido no Banco`, sem alterar `processo_conferido` nem regras de comissão.

---

## 6. Mapa Técnico de Entrega e Plano de Verificação (Após Aprovação)

### Arquivos Previstos
- **Banco:** `supabase/migrations/202612XX_conciliacao_entradas_vendas_nn.sql` (novo)
- **Tipos & Regras Puras:** `src/types/index.ts` (modificar) e `src/utils/conciliacaoVendasHelper.ts` (novo)
- **Serviço:** `src/services/conciliacaoService.ts` (modificar)
- **Interface:** `src/components/conciliacao/UploadExtratoModal.ts` (modificar), `src/components/conciliacao/LancarEntradaManualModal.ts` (novo), `src/components/conciliacao/ConciliarEntradaVendasModal.ts` (novo), `src/pages/Conciliacao.ts` (modificar) e `src/components/dashboard/EditTravelModal.ts` (modificar)
- **Documentação & Ajuda:** `README.md`, `docs/documentation.md` e `src/config/ajuda.ts` (atualizar no mesmo ciclo)
- **Testes Subcutâneos:** `tests/subcutaneous/conciliacaoVendasNN.test.ts` (novo)

### Plano de Testes (Vitest + Build)
Comando previsto:
```bash
npx vitest run tests/subcutaneous/conciliacaoVendasNN.test.ts tests/services/conciliacao*.test.ts && npm run build
```

Cenários obrigatórios:
1. **1:1 exato:** entrada de R$ 5.000,00 vinculada à venda de R$ 5.000,00 → entrada `conciliado`, venda `conciliado`.
2. **1 Venda : N Entradas:** venda de R$ 10.000,00 recebendo 3 depósitos (R$ 3.000,00 + R$ 3.000,00 + R$ 4.000,00) → `sem_entrada` → `parcial` → `conciliado`.
3. **N Vendas : 1 Entrada (Lote):** 1 depósito de R$ 15.000,00 rateado em 3 vendas (R$ 6.000,00 + R$ 5.000,00 + R$ 4.000,00).
4. **N:N Misto:** entrada A (R$ 12.000,00) quita venda 1 (R$ 10.000,00) e aloca R$ 2.000,00 na venda 2 (R$ 7.000,00); entrada B (R$ 5.000,00) completa a venda 2.
5. **Trava de estouro de saldo:** tentativa de alocar acima do valor da entrada rejeitada com erro claro.
6. **Taxa / Retenção:** entrada de R$ 9.680,00 + taxa R$ 320,00 quitando venda de R$ 10.000,00.
7. **Repasse de Comissão:** lote de operadora alocado como `repasse_comissao` contabilizado separado de `recebimento_cliente`.
8. **Estorno cirúrgico:** remover 1 vínculo de um lote devolve o saldo exato para a entrada (`conciliado` → `parcial`) sem afetar as outras vendas.
9. **Antiduplicidade na importação:** reimportar extrato na mesma conta ignora duplicatas.
10. **Lançamento manual:** criar entrada manual com conta, tipo de origem e pagador pronta para vínculo.
