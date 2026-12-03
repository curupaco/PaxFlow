# 📋 Pré-Requisitos e Preparação de Infraestrutura — PaxFlow Claudia™

> **Projeto**: PaxFlow Claudia™ (Assistente Autônoma de Qualificação e Triagem de Viagens)  
> **Conceito**: *Claudia* — a concierge virtual de alta performance da agência.  
> **Estratégia de Implantação ("PaxFlow-First & Testes Direcionados")**: O desenvolvimento começa **primeiro dentro do PaxFlow** (tela de configurações, regras, guardrails e simulador interno). Só depois conectamos as chaves externas para iniciar os **testes direcionados via Whitelist** (onde apenas os números autorizados pela gestão interagem com a Claudia, sem impactar nenhum cliente real da agência).

---

## 1. O que é necessário para cada etapa (Sem Travar o Início do Desenvolvimento)

Para você não precisar esperar todas as aprovações da Meta ou do Digisac antes de ver a Claudia funcionando:

| Etapa | O que vamos fazer | O que precisa estar pronto antes dela |
| :--- | :--- | :--- |
| **Etapa 1 — Desenvolvimento Interno no PaxFlow** *(Imediato)* | Criar as tabelas (`claudia_config` e `claudia_atendimentos`), a página **`Configurações -> Claudia (Triagem IA)`** (ligar/desligar, tom de fala, limites, guardrails, whitelist) e o **Simulador Interno**. | **Apenas acesso ao Supabase do PaxFlow** (nenhuma credencial do Digisac ou Meta é obrigatória para construir a tela e o simulador). |
| **Etapa 2 — Link do Cérebro IA + Digisac** | Conectar a LLM (Gemini/Claude) e vincular os IDs de filas do Digisac pela tela de Configurações do PaxFlow. | **Chave de API da IA (`AI_API_KEY`)** + **Token de API do Digisac**. |
| **Etapa 3 — Testes Direcionados no WhatsApp Real (Modo Whitelist)** | Ligar o Webhook no modo **`🧪 Homologação (Whitelist)`**: a Claudia responde **somente** aos celulares cadastrados na lista de teste e ignora 100% dos clientes reais. | **Lista de 1 a 5 números de WhatsApp de teste** (sócios/gestores) + **Departamentos criados no Digisac**. |
| **Etapa 4 — Produção & Instagram Direto** | Virar a chave no PaxFlow para `🟢 Produção` e plugar comentários/DMs do Instagram. | **App Meta for Developers** + **Instagram Comercial vinculado à Página do Facebook**. |

---

## 2. Integração com o Digisac (WhatsApp Existente — Para as Etapas 2 e 3)

> [!NOTE]
> Como o WhatsApp da agência já opera centralizado no **Digisac**, **NÃO é necessário comprar chip novo nem migrar o número**. Durante a Etapa 3 (Modo Whitelist), o webhook recebe os eventos mas a Claudia **ignora silenciosamente qualquer número que não esteja na lista de testes**, garantindo zero interferência no atendimento diário da equipe.

- [ ] **Acesso de Administrador ao Digisac**:
  - Acesso ao painel web do Digisac da agência.
- [ ] **Token de API do Digisac**:
  - Em *Configurações -> API / Desenvolvedores*, gerar ou copiar o Bearer Token de integração da agência (e a URL/domínio da instância Digisac).
- [ ] **Mapeamento dos Departamentos / Filas no Digisac** *(vinculados depois na tela de Configurações do PaxFlow)*:
  - Identificar ou criar o departamento de **Entrada / Triagem IA** (ex: `Claudia / Triagem IA`).
  - Identificar o departamento de **Comercial / Vendas** (para onde a Claudia transfere leads qualificados).
  - Identificar o departamento de **Pós-Venda / Operações** (para onde a Claudia transfere imediatamente passageiros com viagem ativa ou dúvidas de suporte).
- [ ] **Números de Celular para a Whitelist de Testes Direcionados**:
  - Separar os números (no formato `55 + DDD + Número`) que serão cadastrados na Whitelist da página de Configurações da Claudia para os testes reais controlados no WhatsApp.
- [ ] **Configuração do Webhook de Mensagens no Digisac** *(apenas no momento de iniciar a Etapa 3)*:
  - Cadastrar o endpoint do PaxFlow (`https://<projeto>.supabase.co/functions/v1/claudia-webhook`) com a Claudia em modo `🧪 Homologação (Whitelist)`.

---

## 3. Provedor de Inteligência Artificial (LLM — Cérebro da Claudia)

Para a IA interpretar a linguagem natural do cliente (texto e áudio), respeitar os guardrails configurados na tela do PaxFlow e extrair o JSON de qualificação.

### A. Google Gemini API (Recomendado pelo suporte nativo a áudio e baixíssimo custo) ou Anthropic Claude
- [ ] **Google AI Studio / Google Cloud**:
  - Acessar [aistudio.google.com](https://aistudio.google.com), criar um projeto e gerar uma **API Key**.
  - Habilitar faturamento Pay-as-you-go (o modelo *Gemini Flash* processa texto e áudio diretamente por frações de centavo, e o gasto fica protegido pelos limites de turnos e teto diário da tela de Configurações do PaxFlow).
- [ ] **Alternativa (Anthropic Claude)**:
  - Acessar [console.anthropic.com](https://console.anthropic.com) e gerar a chave de API.

---

## 4. Conta da Meta & Instagram Graph API (Para a Etapa 4 — Instagram Direto)

Necessário apenas quando formos ativar a resposta automática em comentários de posts e DMs do Instagram:

- [ ] **Meta Business Suite ([business.facebook.com](https://business.facebook.com))**:
  - Acesso de Administrador e empresa verificada com CNPJ.
  - Página do Facebook da agência vinculada à conta de Instagram **Profissional / Comercial**.
- [ ] **Permissão de Acesso a Mensagens no App do Instagram**:
  - No celular: *Configurações e privacidade -> Mensagens e respostas a stories -> Controles de mensagens -> Ativar "Permitir acesso às mensagens"*.
- [ ] **App no Meta for Developers**:
  - App do tipo *Empresa (Business)* com o produto *Instagram* adicionado para emissão do Token e assinatura do Webhook.

---

## 5. Infraestrutura Supabase (Backend Soberano do PaxFlow)

O próprio projeto Supabase já existente do PaxFlow hospedará as tabelas de configuração e a Edge Function da Claudia.

- [ ] **Execução do Script DDL no SQL Editor do Supabase** *(Etapa 1)*:
  - Criação das tabelas `public.claudia_config` e `public.claudia_atendimentos`.
- [ ] **Secrets da Edge Function no Supabase** *(Etapa 2)*:
  - `AI_API_KEY`: Chave da API da LLM (Google Gemini ou Anthropic Claude).
  - `DIGISAC_URL` e `DIGISAC_TOKEN`: URL e Token Bearer da instância Digisac (também sincronizáveis com as configurações globais da agência).
  - `META_INSTAGRAM_TOKEN` e `META_VERIFY_TOKEN` *(apenas na Etapa 4)*.

---

## 6. Parâmetros Iniciais que Serão Configurados na Tela do PaxFlow

Como agora toda a inteligência comercial terá painel próprio em **`Configurações -> Claudia (Triagem IA)`**, você poderá ajustar a qualquer momento na interface:
1. **Modo de Operação**: `🔴 Desligada` → `🧪 Homologação (Whitelist)` → `🟢 Produção`.
2. **Tom de Fala & Mensagens**: Estilo (*Acolhedor*, *Consultivo/Executivo* ou *Concierge Luxury*), nível de emojis, mensagens de boas-vindas/handoff/fora de expediente e instruções sazonais.
3. **Limites de Segurança**: Máximo de perguntas por conversa (`8 turnos`), janela de memória (`6 mensagens`), teto diário de atendimentos e tempos de abandono/follow-up.
4. **Guardrails & Gatilhos**: Travas contra pergunta de budget e invenção de preços, bloqueio de clientes com viagem ativa, detecção de pós-venda, palavras-gatilho para chamar humano na hora e lista de produtos que a agência não opera.

---

## Resumo do Checklist por Fase

| Item | Quando é necessário | Responsável | Status |
| :--- | :---: | :--- | :---: |
| Tabelas `claudia_config` e `claudia_atendimentos` + Tela e Simulador no PaxFlow | **Etapa 1** | Desenvolvimento PaxFlow | ✅ Concluído (Migration pronta para execução) |
| Chave de API de IA (`GEMINI_API_KEY` — Google Gemini) | **Etapa 2** | Agência / TI | ✅ Concluído (`gemini-3.5-flash-lite`) |
| Token de API do Digisac + Filas (`Triagem`, `Consultores`, `Operacional`) | **Etapa 2** | Agência | ✅ Concluído (`agaxturibirapuera.digisac.app`) |
| Lista de celulares de teste para a **Whitelist de Homologação** | **Etapa 3** | Agência | ⏳ Pendente |
| Instagram Comercial + App Meta for Developers | **Etapa 4** | Agência / TI | ⏳ Pendente |
