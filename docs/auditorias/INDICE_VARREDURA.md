# 🧭 Índice Mestre de Varredura Autônoma — PaxFlow

Este arquivo controla a fila rotativa de auditoria técnica, UX e inteligência competitiva do PaxFlow, garantindo que cada sessão analise um módulo diferente sem repetir apontamentos.

## 📋 Fila Rotativa de Módulos (7 Macro-Módulos)

| Ordem | Módulo / Escopo | Arquivos Principais | Status | Última Varredura | Relatório Gerado |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **01** | **Financeiro: Contas a Pagar, Remessas & Plano de Contas** | `finContasPagarService.ts`, `finRemessasService.ts`, `finPlanoContasService.ts`, `Financeiro.ts` | ✅ Concluído | 29/11/2026 | [2026-11-29-auditoria-financeiro-contas-pagar.md](file:///home/curupaco/Projetos/PaxFlow/docs/auditorias/2026-11-29-auditoria-financeiro-contas-pagar.md) |
| **02** | **Conciliação Bancária & Importadores (OFX/CSV/PDF)** | `conciliacaoService.ts`, `ofxParser.ts`, `Conciliacao.ts`, `FecharMesModal.ts` | ⏳ **PRÓXIMO DA FILA** | — | — |
| **03** | **Studio de Propostas & Extração Inteligente de Vouchers** | `studioPropostasService.ts`, `studioExtractionService.ts`, `StudioPage.ts`, `PublicViews.ts` | 🕒 Pendente | — | — |
| **04** | **Orçamentos, Funil Comercial & Motor NextTrip / Upsell** | `orcamentosService.ts`, `nextTripEngineService.ts`, `upsellEngineService.ts`, `Orcamentos.ts`, `NextTripPage.ts` | 🕒 Pendente | — | — |
| **05** | **Dashboard Operacional, Ciclo de Viagens, Divisões & Risk Score** | `Dashboard.ts`, `viagensDivisoesService.ts`, `riskScoreService.ts`, `ViagensTransicaoManager.ts` | 🕒 Pendente | — | — |
| **06** | **Inbox Unificado, Escala de Plantão & Integração WhatsApp** | `inboxService.ts`, `escalaService.ts`, `Inbox.ts`, `EscalaView.ts` | 🕒 Pendente | — | — |
| **07** | **Relatórios Gerenciais, Metas, Campanhas, Reembolsos & Gamificação** | `Relatorios.ts`, `metasService.ts`, `reembolsosService.ts`, `gamification.ts` | 🕒 Pendente | — | — |

---

## 📌 Histórico de Achados Já Reportados (Memória Anti-Repetição)

### Em 29/11/2026 — Módulo 01 (Financeiro: Contas a Pagar & Remessas) — ✅ TODOS IMPLEMENTADOS EM 29/11/2026
- `[#1]` ✅ Implementado: Validação `usuarioRole === 'admin'` em `FinRemessasService.reverterBaixaRemessa`.
- `[#2]` ✅ Implementado: Correção de transbordo de datas (`calcularDataMesSeguinteSegura` para dias 29/30/31) em `FinContasPagarService`.
- `[#3]` ✅ Implementado: Expurgo dos blocos residuais de fallback silencioso (`42P01`/`42703`) em `finContasPagarService.ts` e `finRemessasService.ts`.
- `[#4]` ✅ Implementado: Bloqueio de `desagruparRemessa` para remessas já pagas + propagação de `fornecedor_id`/`forma_pagamento`/`contrato_recorrente_id` no saldo residual de baixa parcial + validação de erro no loop de lote.
- `[#5]` ✅ Implementado: Sincronização de `docs/documentation.md`, `README.md` e `src/config/ajuda.ts` com os 4 submódulos financeiros da sidebar.
- `[#6]` ✅ Implementado: Ação rápida de `📄 Duplicar Título` no Contas a Pagar.
- `[#7]` ✅ Implementado: Indicador do status da viagem vinculada (`viagem_id`) na linha do Contas a Pagar.
