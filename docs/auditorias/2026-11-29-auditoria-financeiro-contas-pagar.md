# 🏛️ Dossiê de Auditoria Autônoma — Módulo 01: Financeiro (Contas a Pagar, Remessas & Plano de Contas)

- **Data da Varredura**: 29/11/2026
- **Escopo Auditado**: `src/services/finContasPagarService.ts`, `src/services/finRemessasService.ts`, `src/services/finPlanoContasService.ts`, `src/pages/Financeiro.ts`, `docs/documentation.md`, `src/config/ajuda.ts`, `README.md`
- **Status dos Testes Atuais**: 31 testes em `finContasPagarService.test.ts`, 8 em `finRemessasService.test.ts`, 7 em `finPlanoContasService.test.ts`, 11 em `financeiroUnificado.test.ts` (100% passando).

---

## 1. Resumo Executivo da Saúde do Módulo

O módulo Financeiro possui uma base funcional rica (cálculo de dias úteis com antecipação de tributos, calendário de liquidez, regime misto de pagamento/vencimento no Fluxo de Caixa & DRE, bloqueio de baixa sem banco e remessas agrupadas). Contudo, a auditoria cirúrgica no código identificou **4 vulnerabilidades e bugs críticos de regra/segurança**, **2 gargalos importantes de integridade e fluxo operacional** e **1 desalinhamento de documentação**.

---

## 2. 🚨 Achados Críticos & Riscos de Regra/Código

### 🔴 Achado Crítico 1 — Falha de Permissão (RBAC): Estorno de Lote/Remessa sem trava de Administrador
- **Localização**: [finRemessasService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finRemessasService.ts#L206-L230)
- **Diagnóstico**: No estorno de título individual ([finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L915-L917)), o serviço bloqueia rigorosamente operadores não-administradores (`if (usuarioRole !== 'admin') return { sucesso: false, erro: '...' }`). Porém, em `FinRemessasService.reverterBaixaRemessa`, embora o método receba `usuarioRole?: string` na assinatura (linha 209), **não há nenhuma validação de perfil**.
- **Impacto**: Qualquer operador comum com acesso ao financeiro pode reverter a baixa de uma remessa inteira, violando a regra de governança documentada em [documentation.md](file:///home/curupaco/Projetos/PaxFlow/docs/documentation.md#L1601).
- **Solução Proposta**: Exigir `usuarioRole === 'admin'` no início de `reverterBaixaRemessa` (idêntico a `estornarBaixa`) e adicionar teste subcutâneo garantindo o bloqueio para perfis não-admin.

### 🔴 Achado Crítico 2 — Bug de Calendário (Transbordo de Dias 29, 30 e 31) na Geração de Recorrências e Parcelamentos
- **Localização**: [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L576-L578) e [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L623-L625) (e na criação inicial de recorrências/parcelas).
- **Diagnóstico**: O código calcula os vencimentos dos meses seguintes usando `new Date(Date.UTC(anoBase, mes - 1, diaBase, 12, 0, 0))`. No JavaScript, se `diaBase` for `31` (ex.: `31/01/2026`), ao projetar Fevereiro (`Date.UTC(2026, 1, 31)`), a data transborda automaticamente para **`03/03/2026`**.
- **Impacto**: O mês de Fevereiro fica **sem nenhuma parcela** no Contas a Pagar/Fluxo de Caixa, e o mês de Março recebe **duas parcelas** (uma em 03/03 e outra em 31/03). O mesmo ocorre nos meses de 30 dias (Abril, Junho, Setembro, Novembro) quando o vencimento base é dia 31 (`31/04` vira `01/05`).
- **Solução Proposta**: Criar um helper `ajustarDiaNoMes(ano, mes, diaDesejado)` que limite o dia ao `ultimoDiaDoMes = new Date(ano, mes, 0).getDate()` (`Math.min(diaDesejado, ultimoDiaDoMes)`).

### 🔴 Achado Crítico 3 — Resquícios de Fallbacks Silenciosos (`42P01` / `42703`) Retornando Falso Sucesso
- **Localização**:
  - [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L458-L460) (`cadastrarConta`)
  - [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L504-L506) (`editarConta`)
  - [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L809-L811) (`baixarConta`)
  - [finRemessasService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finRemessasService.ts#L85-L87) (`criarRemessa`)
  - [finRemessasService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finRemessasService.ts#L306-L318) (`desagruparRemessa`)
- **Diagnóstico**: Em `baixarConta`, `editarConta` e `criarRemessa`, ainda existem blocos `if (err.code === '42P01' || err.code === '42703') return { sucesso: true }` (em `criarRemessa` chega a retornar um ID fictício `temp-remessa-${Date.now()}`).
- **Impacto**: Viola diretamente o **Protocolo Mandatório de Banco de Dados (Proibição Total de Zero-Drift e Fallbacks Silenciosos)**. Se houver qualquer divergência de coluna no banco, o sistema informa ao usuário que a conta foi baixada ou a remessa criada sem gravar nada no Supabase.
- **Solução Proposta**: Expurgar todos os 11 fallbacks silenciosos `42P01`/`42703` nos serviços financeiros, adotando o padrão *Fail-Fast Transparente*.

### 🔴 Achado Crítico 4 — `desagruparRemessa` não impede exclusão de Remessa já Paga e Baixa em Lote sofre de Loop N+1 sem Atomicidade
- **Localização**: [finRemessasService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finRemessasService.ts#L158-L193) e [finRemessasService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finRemessasService.ts#L296-L320)
- **Diagnóstico**:
  1. `desagruparRemessa(remessaId)` desvincula os títulos e faz `DELETE` na tabela `fin_remessas` sem checar se `status === 'paga'`. Se chamado em remessa paga, apaga o cabeçalho do lote deixando títulos pagos órfãos.
  2. `baixarRemessaConsolidada` e `reverterBaixaRemessa` fazem `UPDATE` item a item dentro de um `for (const item of itens)` sem checar o `{ error }` do update dos filhos e zerando `forma_pagamento: null` no estorno do lote.
- **Solução Proposta**: Bloquear `desagruparRemessa` quando `status === 'paga'` (exigindo estorno prévio por admin), verificar erros nos updates dos filhos e preservar `fornecedor_id`/`forma_pagamento` originais no estorno.

---

## 3. 🛠️ Melhorias de Fluxo Operacional, Dados & Documentação

1. **Propagação de Vínculos no Saldo Residual de Baixa Parcial** *(Impacto: Alto | Esforço: Baixo)*
   - Em [finContasPagarService.ts](file:///home/curupaco/Projetos/PaxFlow/src/services/finContasPagarService.ts#L873-L890), quando uma baixa parcial gera o novo título `[SALDO RESIDUAL]`, o `insert` não copia `fornecedor_id`, `forma_pagamento` nem `contrato_recorrente_id` da conta original. Copiar esses 3 campos evita que o resíduo perca o vínculo com a ficha do fornecedor e a forma de pagamento padrão.
2. **Incluir / Remover Título Avulso em Remessa Aberta** *(Impacto: Médio | Esforço: Médio)*
   - Hoje, se o operador agrupou 4 títulos em uma remessa aberta e precisa incluir uma 5ª nota do mesmo fornecedor, precisa desfazer o lote inteiro e recriar. Permitir "Remover do lote" em 1 item ou "Adicionar a lote aberto existente" reduz cliques operacionais.
3. **Sincronização da Documentação das 4 Visões do Financeiro** *(Impacto: Médio | Esforço: Baixo)*
   - Enquanto [ajuda.ts](file:///home/curupaco/Projetos/PaxFlow/src/config/ajuda.ts#L1167) já reflete a arquitetura nova (onde Remessas foi unificada dentro de Contas a Pagar, e os 4 submódulos da sidebar são: `Contas a Pagar`, `Fluxo de Caixa & DRE`, `Conciliação` e `Plano de Contas`), os arquivos [documentation.md](file:///home/curupaco/Projetos/PaxFlow/docs/documentation.md#L1603-L1607) e [README.md](file:///home/curupaco/Projetos/PaxFlow/README.md#L233-L237) ainda listam "Remessas Agrupadas" como uma 2ª aba separada.

---

## 4. 🌎 Benchmark de Concorrentes & Ideias de Produto (Turismo & Back-Office)

A partir da análise de plataformas de back-office de turismo (**Monde**, **Reserva Fácil**, **Tern**, **Travefy**, **TravoBooks/TESS**), destacam-se 3 oportunidades de evolução para o Financeiro do PaxFlow:

1. **💡 Vínculo Direto "Repasse de Fornecedor vs. Liquidação do Cliente" (Trava Anti-Furo de Caixa — Padrão Monde / TravoBooks)**
   - **Como o mercado faz**: Em agências de turismo, grande parte do Contas a Pagar é repasse a operadoras/consolidadoras/hotéis referente a uma viagem específica (`viagem_id`). Sistemas especializados sinalizam no Contas a Pagar se a viagem vinculada **já teve o pagamento do cliente confirmado/conciliado** ou se a agência está prestes a pagar um fornecedor de uma viagem cujo cliente ainda está inadimplente ou em desacordo.
   - **Adaptação para o PaxFlow**: Como `fin_contas_pagar` já possui a coluna `viagem_id`, exibir na linha do Contas a Pagar um badge de alerta caso a conta esteja vinculada a uma viagem cancelada/reembolsada ou sem pagamento recebido.

2. **💡 Conferência Rápida de Descasamento de Prazo / Float (Alerta de Fluxo Líquido)**
   - **Como o mercado faz**: Sistemas de gestão de turismo comparam na mesma grade mensal os recebimentos previstos de clientes (ou conciliações de entrada) com os desembolsos do Contas a Pagar para apontar "Dias de Descasamento" (quando um repasse alto a fornecedor vence antes da liquidação do cartão/boleto do cliente).
   - **Adaptação para o PaxFlow**: No cabeçalho do Calendário do Fluxo de Caixa, adicionar um indicador opcional comparando o Total de Saídas do Mês com o Total de Entradas Conciliadas no período.

3. **💡 Rateio / Clonagem Rápida de Despesa com 1-Clique ("Duplicar Título")**
   - **Como o mercado faz**: Em ERPs ágeis (Omie / ContaAzul / Monde), ao lançar notas recorrentes variáveis (ex.: múltiplos reembolsos, adiantamentos ou taxas do mesmo fornecedor), há um botão `📄 Duplicar` na linha da conta que abre o modal já preenchido com Fornecedor, Categoria, Tipo de Custo e Banco, pedindo apenas o novo valor e data.

---

## 5. ✅ Plano de Ação Numerado (Cardápio de Decisão)

Para autorizar a execução de qualquer item abaixo em uma próxima tarefa, basta informar os números desejados:

- **[#1] (Crítico - Segurança RBAC)**: Bloquear `FinRemessasService.reverterBaixaRemessa` exclusivamente para perfil `admin` + criar teste subcutâneo.
- **[#2] (Crítico - Bug de Datas)**: Corrigir o transbordo de dias 29/30/31 (`Date.UTC`) na criação e conversão de contas recorrentes e parceladas em `FinContasPagarService` + teste subcutâneo cobrindo vencimento no dia 31.
- **[#3] (Crítico - Governança Zero-Drift)**: Expurgar os 11 blocos de fallback silencioso (`42P01`/`42703`) em `finContasPagarService.ts` e `finRemessasService.ts`, garantindo falha transparente (*Fail-Fast*).
- **[#4] (Alto - Integridade de Remessas e Baixa Parcial)**: Impedir `desagruparRemessa` em lotes já pagos, propagar `fornecedor_id`/`forma_pagamento`/`contrato_recorrente_id` no título de `[SALDO RESIDUAL]` de baixa parcial e validar erros no loop de lote.
- **[#5] (Documentação)**: Sincronizar `docs/documentation.md` e `README.md` com a estrutura atual dos 4 submódulos financeiros da sidebar.
- **[#6] (Melhoria UX - Ação Rápida)**: Adicionar botão `📄 Duplicar Título` na tabela de Contas a Pagar para pré-preencher o modal com Fornecedor, Categoria e Banco.
- **[#7] (Evolução de Produto - Turismo)**: Exibir badge de status financeiro da Viagem vinculada (`viagem_id`) diretamente na linha do Contas a Pagar para alertar repasses a fornecedores de viagens com pendência/cancelamento.
