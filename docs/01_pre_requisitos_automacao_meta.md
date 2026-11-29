# 📋 Pré-Requisitos e Preparação de Infraestrutura — PaxFlow Claudia™

> **Projeto**: PaxFlow Claudia™ (Assistente Autônoma de Qualificação e Triagem de Viagens)  
> **Conceito**: *Claudia* (homenagem à arquitetura Cloud + IA Claude) — a concierge virtual de alta performance da agência.  
> **Objetivo**: Checklist detalhado de contas, acessos, números e credenciais que a agência precisa preparar antes do desenvolvimento técnico.

---

## 1. Conta da Meta (Facebook / WhatsApp / Instagram)

Toda a infraestrutura do WhatsApp Cloud API e Instagram Graph API é gerida pelo ecossistema empresarial da Meta.

### A. Meta Business Suite (Gerenciador de Negócios)
- [ ] **Acesso de Administrador**: Acesso de Administrador ao [business.facebook.com](https://business.facebook.com) da agência.
- [ ] **Verificação da Empresa (CNPJ)**:
  - Documentos em mãos: Cartão CNPJ atualizado, Contrato Social ou Certidão MEI, e uma conta de consumo (energia, telefone ou internet) no nome/endereço da empresa.
  - A verificação garante limites maiores de mensagens e evita bloqueios temporários por spam.
- [ ] **Página do Facebook da Agência**:
  - Deve estar vinculada ao Gerenciador de Negócios.
  - A conta do Instagram comercial deve estar associada a essa Página.

### B. Conta do Instagram
- [ ] **Perfil Comercial**: O Instagram da agência deve ser uma conta do tipo **Profissional / Comercial** (não pode ser conta pessoal ou conta de criador não vinculada).
- [ ] **Permissão de Acesso a Mensagens**:
  - No app do Instagram no celular: *Configurações e privacidade -> Mensagens e respostas a stories -> Ferramentas para mensagens -> Ativar "Permitir acesso às mensagens"*.

### C. Integração com o Digisac (WhatsApp Existente)
> [!NOTE]
> Como o WhatsApp da agência já opera centralizado no **Digisac**, **NÃO é necessário comprar chip novo nem migrar o número**. A **Claudia** atuará como o cérebro de recepção e triagem via Webhook do próprio Digisac, transferindo os tickets qualificados automaticamente para os vendedores na fila do Digisac.

- [ ] **Acesso de Administrador ao Digisac**:
  - Acesso ao painel web do Digisac da agência.
- [ ] **Token de API do Digisac**:
  - Em *Configurações -> API / Desenvolvedores*, gerar ou copiar o Bearer Token de integração da agência.
- [ ] **Criação dos Departamentos / Fila no Digisac**:
  - Criar/identificar a fila inicial de entrada: ex: `Claudia / Triagem IA`.
  - Criar/identificar o departamento de destino dos vendedores: ex: `Comercial / Vendas`.
- [ ] **Configuração do Webhook de Mensagens no Digisac**:
  - Cadastrar o endpoint do PaxFlow (`https://<projeto>.supabase.co/functions/v1/digisac-webhook`) para a Claudia receber as mensagens recebidas em tempo real.

---

## 2. Instagram Graph API Direto (Meta for Developers)
Para comentários públicos em posts e mensagens diretas (DM) no Instagram onde a Claudia iniciará a conversa:

- [ ] **Instagram Comercial**: Vinculado à Página do Facebook da agência.
- [ ] **Permissão de Acesso a Mensagens no App**: Ativar em *Configurações -> Mensagens -> Permitir acesso*.
- [ ] **App no Meta for Developers**: App criado para a Claudia receber os webhooks do Instagram.

---

## 3. Provedor de Inteligência Artificial (LLM - Cérebro da Claudia)

Para a IA interpretar a linguagem natural do cliente, extrair as informações e responder com tom humano.

### A. Google Gemini API (Recomendado pelo custo e velocidade) ou Anthropic Claude
- [ ] **Google AI Studio / Google Cloud**:
  - Acessar [aistudio.google.com](https://aistudio.google.com).
  - Criar um projeto e gerar uma **API Key**.
  - Vincular uma conta de faturamento (cartão de crédito) para habilitar o plano Pay-as-you-go (o modelo *Gemini 1.5 Flash* é ultrarrápido e custa frações de centavos).
- [ ] **Alternativa (Anthropic Claude)**:
  - Acessar [console.anthropic.com](https://console.anthropic.com), criar a conta e gerar a chave para o modelo *Claude 3.5 Haiku*.

---

## 4. Infraestrutura Supabase (Backend do PaxFlow)

Como toda a arquitetura será soberana, o próprio projeto Supabase já existente da agência hospedará a Claudia.

- [ ] **Acesso ao Painel do Supabase**:
  - Acesso com perfil `Owner` ou `Admin` no projeto do PaxFlow.
- [ ] **Supabase CLI instalada/configurada**:
  - Necessária para o deploy das **Edge Functions** (onde a Claudia processa as mensagens).
- [ ] **Variáveis de Ambiente / Secrets a Registrar no Supabase**:
  - `DIGISAC_TOKEN`: Token de autorização Bearer da API do Digisac.
  - `DIGISAC_DEPARTMENT_VENDAS_ID`: ID da fila comercial para transferência.
  - `META_INSTAGRAM_TOKEN`: Token permanente do Instagram Graph API.
  - `META_VERIFY_TOKEN`: Palavra-chave secreta definida por nós para validação do webhook.
  - `AI_API_KEY`: Chave da API da LLM (Google Gemini ou Anthropic Claude).

---

## 5. Definições de Negócio & Personalidade da Claudia

Antes de programar o prompt da Claudia, o time da agência deve definir os parâmetros de voz:

1. **Tom de Voz da Claudia**:
   - Padrão recomendado: Simpática, atenciosa, elegante e prestativa (*"Olá! Sou a Claudia, assessora de viagens aqui da [Agência]! ✈️"*).
2. **Critérios Mínimos de Qualificação**:
   - Dados obrigatórios para a Claudia colher:
     1. Nome completo do viajante.
     2. Destino(s) desejado(s).
     3. Data prevista ou mês/ano estimado.
     4. Quantidade de passageiros (adultos e crianças com idades).
3. **Distribuição dos Leads no PaxFlow e Digisac**:
   - Roleta balanceada (Round-Robin) entre vendedores escalados vs Mesa única de vendas.
   - Fidelização com consultor histórico (clientes antigos vão sempre para o vendedor original com a tag `VIP / Recorrente`).
4. **Horário de Atendimento Noturno**:
   - A Claudia acolhe e qualifica 24/7, avisando no encerramento que o especialista humano assumirá logo no primeiro horário do próximo dia útil.

---

## Resumo do Checklist de Entrega

| Item | Responsável | Status |
| :--- | :--- | :--- |
| Token de API e Fila configurados no Digisac | Agência | ⏳ Pendente |
| Instagram comercial vinculado à Página do Facebook | Agência | ⏳ Pendente |
| Chave de API de Inteligência Artificial (Google Gemini) | Agência / TI | ⏳ Pendente |
| Definição das regras de distribuição de vendas | Agência / Vendas | ⏳ Pendente |

