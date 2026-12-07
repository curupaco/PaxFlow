# 🚀 Plano Diretor de Implementação: PaxFlow Claudia™ (Digisac + Instagram)

> **Módulo**: PaxFlow Claudia™ — A Concierge Virtual Autônoma da Agência  
> **Conceito**: *Claudia* (arquitetura Cloud + IA) — atendimento acolhedor, qualificação de alto nível e handoff transparente para o vendedor.  
> **Filosofia**: Desenvolvimento **PaxFlow-First** (construção da central de comando e simulador no PaxFlow primeiro, conexão dos canais depois), testes direcionados via **Whitelist / Modo Homologação** (zero risco de acionar clientes reais durante os testes), zero vazamento de dados e transparência total com a equipe comercial.

---

## 1. Visão Geral da Arquitetura Híbrida (WhatsApp via Digisac + Instagram Direto)

O ecossistema respeita as ferramentas consolidadas da agência e opera sob governança centralizada na tela **`Configurações -> Claudia (Triagem IA)`** do PaxFlow:
1. **WhatsApp (via Digisac)**: O WhatsApp já conectado no Digisac recebe a mensagem. O Digisac notifica o PaxFlow via Webhook. A Edge Function consulta `public.claudia_config` para verificar se a Claudia está ligada, se está em **Modo Homologação (Whitelist)** ou **Produção**, e aplica os guardrails configurados. Ao qualificar, o PaxFlow transfere o ticket no Digisac para a fila dos vendedores e cria o orçamento no PaxFlow.
2. **Instagram (via Meta Graph API)**: Comentários e DMs do Instagram são recebidos diretamente pelo PaxFlow. A IA faz a triagem e captura o WhatsApp do lead.

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (WhatsApp / Simulador)
    participant Digi as Digisac (Hub Atual)
    participant Edge as Supabase Edge Function
    participant DB as Banco PostgreSQL (claudia_config & claudia_atendimentos)
    participant IA as LLM (Gemini Flash / Claude)
    actor Consultor as Consultor no Digisac / PaxFlow

    Cliente->>Digi: "Olá! Gostaria de cotação para Gramado em Julho!"
    Digi->>Edge: Dispara Webhook de nova mensagem
    Edge->>DB: 1. Lê claudia_config (Modo: Desligada | Whitelist | Produção)
    Note over Edge,DB: Se Modo = Whitelist e telefone não estiver na lista de teste -> Ignora silenciosamente
    Edge->>DB: 2. Verifica status do atendimento e limites de turnos/diário
    Edge->>IA: Envia histórico (janela configurada) + Tom de Voz + Guardrails
    IA-->>Edge: Retorna resposta + JSON estruturado
    Edge->>Digi: Envia mensagem na conversa via API do Digisac
    Digi-->>Cliente: "Olá! Que delícia de viagem! Quantas pessoas vão com você?"
    
    Note over Cliente,IA: Cliente responde e a IA constata qualificação completa
    
    rect rgb(238, 242, 255)
        Note over Edge,DB: Handoff Automático & Transferência de Fila
        Edge->>DB: 1. Upsert em public.clientes (Nome, Telefone)
        Edge->>DB: 2. Insert em public.orcamentos (Status: 'novo', Origem: 'whatsapp')
        Edge->>DB: 3. Salva transcrição completa e Cheat Sheet na conversa
        Edge->>Digi: 4. Transfere Ticket para o Departamento Comercial configurado
    end
    
    Digi-->>Consultor: Ticket aparece na fila do Vendedor no Digisac
    DB-->>Consultor: Card criado no Kanban do PaxFlow com botão 'Ver Histórico Completo'
```

---

## 2. Como Funciona a Entrada e Extração Invisível dos Dados

A experiência é desenhada para ser **zero atrito**: o cliente não preenche formulários, links externos ou menus engessados; ele apenas conversa naturalmente.

### A. Recepção do Payload Bruto (Webhook ou Simulador Interno)
Quando o cliente manda mensagem (ou quando o gestor testa pelo **Playground Interno no PaxFlow**), a Edge Function recebe o evento:
- **WhatsApp**: Número E.164 (`5511999998888`), timestamp, nome de perfil e `ticket_id` / `department_id` do Digisac.
- **Instagram**: IGSID da conta, `@usuario` e texto da DM ou comentário em publicação.
- **Simulador Interno (PaxFlow)**: Sessão de teste marcada com `is_teste = true` para validação sem tocar no WhatsApp real.

### B. Extração Semântica Progressiva (Parsing por IA)
A cada mensagem, a IA compara o histórico da conversa com os critérios de qualificação ativos em `claudia_config` e devolve um JSON invisível:
```json
{
  "nome": "Carlos Silva",
  "telefone": "5511999998888",
  "destino": "Cancun",
  "periodo_estimado": "Julho/2027",
  "quantidade_adultos": 2,
  "quantidade_criancas": 1,
  "idade_criancas": [7],
  "tem_flexibilidade": true,
  "intencao_detectada": "nova_venda",
  "gatilho_humano_acionado": false,
  "dados_faltantes": []
}
```
Se ainda faltarem dados (ex: quantidade de pessoas) e o número de turnos não tiver atingido o limite máximo (`max_turnos_triagem`), a IA formula a próxima pergunta natural no tom configurado.

### C. O Momento da Gravação no PaxFlow (Handoff Automático)
No momento em que `dados_faltantes` estiver vazio (ou seja, ficha mínima completa):
1. **Upsert em `public.clientes`**: Localiza pelo telefone/email. Se novo, cria a ficha; se existente, atualiza o histórico de interesse.
2. **Insert em `public.orcamentos`**:
   - Cria o card no funil Kanban com status `'novo'` e canal `origem = 'whatsapp'` ou `'instagram'`.
   - Gera um **Resumo Executivo + Cheat Sheet** nas notas para o vendedor (ex: *"Lead qualificado pela Claudia: Casal com 1 filho de 7 anos querendo Cancun em Julho. Flexíveis com datas."*).
3. **Pausa Defensiva da Claudia**: O registro em `claudia_atendimentos` muda para `status = 'humano_assumiu'`, impedindo qualquer resposta automática futura naquela conversa.
4. **Alerta Instantâneo ao Vendedor**: Dispara notificação no PaxFlow com atalho de 1-clique para o consultor assumir a conversa no Digisac/Direct.

---

## 3. Estrutura de Banco de Dados Necessária (Supabase)

Para garantir governança total pelo painel do PaxFlow (zero parâmetros chumbados em código) e separar configuração de histórico de conversas, utilizamos **duas tabelas relacionais dedicadas**:

### A. Tabela de Governança e Parâmetros: `public.claudia_config`
```sql
CREATE TABLE IF NOT EXISTS public.claudia_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- 1. Chaves de Ativação e Modo de Operação
    modo_operacao TEXT NOT NULL DEFAULT 'desligada' CHECK (modo_operacao IN ('desligada', 'homologacao_whitelist', 'producao')),
    canal_whatsapp_ativo BOOLEAN NOT NULL DEFAULT TRUE,
    canal_instagram_dm_ativo BOOLEAN NOT NULL DEFAULT FALSE,
    canal_instagram_comentarios_ativo BOOLEAN NOT NULL DEFAULT FALSE,
    transcricao_audio_ativa BOOLEAN NOT NULL DEFAULT TRUE,
    regime_horario TEXT NOT NULL DEFAULT '24x7' CHECK (regime_horario IN ('24x7', 'apenas_fora_expediente')),
    horario_expediente_inicio TIME NOT NULL DEFAULT '08:30',
    horario_expediente_fim TIME NOT NULL DEFAULT '18:30',

    -- 2. Testes Direcionados & Whitelist (Modo Homologação)
    whitelist_telefones JSONB NOT NULL DEFAULT '[]'::jsonb, -- Ex: ["5511999998888", "5511988887777"]
    whitelist_instagram JSONB NOT NULL DEFAULT '[]'::jsonb, -- Ex: ["@meu_usuario_teste"]

    -- 3. Tom de Fala, Personalidade & Mensagens
    nome_assistente TEXT NOT NULL DEFAULT 'Claudia',
    tom_de_voz TEXT NOT NULL DEFAULT 'acolhedor' CHECK (tom_de_voz IN ('acolhedor', 'consultivo_executivo', 'concierge_luxury')),
    nivel_emojis TEXT NOT NULL DEFAULT 'moderado' CHECK (nivel_emojis IN ('nenhum', 'moderado', 'expressivo')),
    msg_boas_vindas TEXT NOT NULL DEFAULT 'Olá! Sou a Claudia, concierge virtual da agência. Que alegria ajudar a planejar sua próxima viagem! ✈️',
    msg_handoff_comercial TEXT NOT NULL DEFAULT 'Excelente, {nome}! Já organizei tudo por aqui. O consultor {consultor} vai assumir sua conversa agora mesmo com as melhores opções!',
    msg_handoff_pos_venda TEXT NOT NULL DEFAULT 'Entendi perfeitamente! Como se trata de uma viagem já confirmada, vou transferir você direto para nossa equipe de suporte e operações com prioridade!',
    msg_fora_expediente TEXT NOT NULL DEFAULT 'Perfeito! Registrei todos os detalhes da sua viagem. Nosso especialista entrará em contato logo às 08h30 do próximo dia útil!',
    instrucoes_extras_prompt TEXT, -- Orientações sazonais livres da agência

    -- 4. Limites Operacionais & Controle de Custo/Tokens
    max_turnos_triagem INT NOT NULL DEFAULT 8, -- Máximo de respostas da IA antes de forçar passagem para humano
    janela_contexto_mensagens INT NOT NULL DEFAULT 6, -- Quantas mensagens recentes enviar à LLM
    limite_diario_atendimentos INT NOT NULL DEFAULT 200, -- Teto diário de segurança
    tempo_lembrete_abandono_min INT NOT NULL DEFAULT 120, -- 2 horas
    tempo_arquivar_abandono_horas INT NOT NULL DEFAULT 24, -- 24 horas
    tempo_followup_proposta_horas INT NOT NULL DEFAULT 48, -- 48 horas

    -- 5. Guardrails & Travas de Segurança
    guardrail_proibir_perguntar_budget BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_proibir_estimar_precos BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_bloquear_viagem_ativa BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_detectar_pos_venda BOOLEAN NOT NULL DEFAULT TRUE,
    guardrail_checagem_documental_risk_score BOOLEAN NOT NULL DEFAULT TRUE,
    palavras_gatilho_humano JSONB NOT NULL DEFAULT '["atendente", "humano", "vendedor", "reclamação", "cancelar", "reembolso", "emergência", "procon"]'::jsonb,
    produtos_nao_operados JSONB NOT NULL DEFAULT '["passagem de ônibus", "rodoviário", "compra de milhas avulsas"]'::jsonb,

    -- 6. Regras de Distribuição & Vínculo de Filas do Digisac
    regra_distribuicao TEXT NOT NULL DEFAULT 'roleta_escala' CHECK (regra_distribuicao IN ('roleta_escala', 'mesa_unica', 'especialista_destino', 'fila_gestor')),
    regra_abandono TEXT NOT NULL DEFAULT 'silencioso' CHECK (regra_abandono IN ('silencioso', 'criar_lead_incompleto')),
    digisac_departamento_triagem_id TEXT,
    digisac_departamento_vendas_id TEXT,
    digisac_departamento_pos_venda_id TEXT,

    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### B. Tabela de Estado das Conversas: `public.claudia_atendimentos`
```sql
CREATE TABLE IF NOT EXISTS public.claudia_atendimentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canal TEXT NOT NULL CHECK (canal IN ('whatsapp', 'instagram', 'simulador_interno')),
    is_teste BOOLEAN NOT NULL DEFAULT FALSE, -- Identifica conversas do Simulador ou da Whitelist
    identificador_cliente TEXT NOT NULL, -- Número E.164 no WhatsApp, IGSID no Instagram ou ID de sessão de teste
    digisac_ticket_id TEXT,
    nome_identificado TEXT,
    turnos_ia_count INT NOT NULL DEFAULT 0, -- Contador para respeitar max_turnos_triagem
    dados_coletados JSONB DEFAULT '{}'::jsonb, -- { destino, periodo, adultos, criancas, cheat_sheet }
    historico_mensagens JSONB DEFAULT '[]'::jsonb, -- Últimas mensagens para manter o contexto
    status TEXT NOT NULL DEFAULT 'em_triagem' CHECK (status IN ('em_triagem', 'qualificado', 'humano_assumiu', 'transferido_pos_venda', 'limite_turnos_atingido', 'arquivado')),
    motivo_transbordo TEXT,
    orcamento_id UUID REFERENCES public.orcamentos(id) ON DELETE SET NULL,
    consultor_atribuido_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_identificador ON public.claudia_atendimentos(identificador_cliente);
CREATE INDEX IF NOT EXISTS idx_claudia_atendimentos_status ON public.claudia_atendimentos(status);
```

---

## 4. Página de Configuração no PaxFlow (`Configurações -> Claudia (Triagem IA)`)

O desenvolvimento começa **100% dentro do PaxFlow** construindo esta central de comando dividida em **6 blocos visuais** (seguindo os Design Tokens oficiais do sistema: inputs `h-[42px]`, cards `rounded-2xl`, tags `rounded-xl`):

### Bloco 1: 🔘 Controle Mestre (Ligar/Desligar, Canais & Horários)
- **Seletor de Modo de Operação (3 Estados)**:
  1. `🔴 Desligada (Kill Switch)`: A Claudia não processa nenhuma mensagem externa (apenas o Simulador Interno funciona).
  2. `🧪 Modo Homologação / Teste Direcionado (Whitelist)`: A Claudia **só responde** aos números de telefone e `@usuarios` cadastrados na Whitelist de Teste. **Todos os demais clientes reais da agência são 100% ignorados pela IA** e seguem o fluxo normal do Digisac.
  3. `🟢 Produção (Ativa para Todos)`: A Claudia atende todos os novos contatos de vendas nos canais habilitados.
- **Interruptores por Canal**: Ativar/desativar individualmente *WhatsApp (Digisac)*, *Instagram Direct (DM)*, *Comentários em Posts do Instagram* e *Escuta de Áudios (Multimodal)*.
- **Janela de Atuação**: Alternar entre *24/7 (Dia e Noite)* ou *Apenas Fora do Horário Comercial (Plantão Noturno e Fins de Semana)* com definição de horário de início e fim do expediente.

### Bloco 2: 🧪 Testes Direcionados (Whitelist + Playground Simulador Interno)
Para permitir testes exaustivos sem ligar o robô para os clientes reais:
1. **Gerenciador de Whitelist (Números & Perfis de Teste)**:
   - Lista editável de números de WhatsApp (ex.: celular dos sócios e líderes) e `@perfis` do Instagram.
   - Enquanto o Modo de Operação estiver em `🧪 Modo Homologação`, a Edge Function faz um `if (!whitelist.includes(numero)) return 200 OK (ignored)` antes de qualquer chamada de IA ou resposta no Digisac.
2. **Simulador "Playground da Claudia" (Embutido na Tela)**:
   - Um painel lateral/modal de chat dentro da própria página de Configurações do PaxFlow.
   - Permite conversar com a Claudia usando exatamente o tom, os limites e os guardrails salvos na tela, exibindo ao lado em tempo real:
     - O **JSON extraído** a cada mensagem (`destino`, `adultos`, `criancas`, `dados_faltantes`);
     - Qual **Guardrail** foi acionado (se você testar pedir preço, falar de cancelamento ou atingir o limite de turnos);
     - Botão **"Simular Handoff no Kanban"** para testar a criação do orçamento de teste e do Cheat Sheet sem precisar enviar mensagem pelo celular.

### Bloco 3: 🎙️ Tom de Fala, Personalidade & Templates de Mensagem
- **Estilo de Voz**:
  - *Acolhedor & Descontraído* (caloroso, leve, ideal para lazer e famílias);
  - *Consultivo & Executivo* (direto, objetivo, ideal para atendimento ágil e corporativo);
  - *Concierge Luxury / Alta Renda* (vocabulário sofisticado, foco em exclusividade e experiências sob medida).
- **Densidade de Emojis**: *Nenhum*, *Moderado (1 a 2 por mensagem)* ou *Expressivo*.
- **Mensagens Editáveis com Variáveis (`{nome}`, `{consultor}`, `{destino}`)**:
  - Saudação inicial, mensagem de passagem comercial (*Warm Handoff*), mensagem de passagem para Pós-Venda/Suporte e mensagem de encerramento fora do horário comercial.
- **Instruções Extras da Agência (Prompt Complementar)**:
  - Caixa de texto livre para o administrador orientar a IA sobre campanhas vigentes, postura da loja ou avisos temporários (ex.: *"Estamos com bloqueios exclusivos para Gramado no inverno; sempre pergunte de qual cidade o cliente pretende embarcar"*).

### Bloco 4: 🎚️ Limites Operacionais & Proteção de Consumo (Tokens)
- **Máximo de Turnos por Conversa (`max_turnos_triagem`)**: Define quantas respostas a Claudia pode dar em uma mesma conversa (ex.: `8 turnos`). Se a conversa passar desse número sem fechar o JSON mínimo, ela encerra gentilmente e transfere para um consultor humano — evitando loops infinitos e protegendo o gasto de tokens.
- **Janela de Contexto (`janela_contexto_mensagens`)**: Quantas mensagens recentes da conversa são enviadas à LLM a cada turno (ex.: `6 mensagens`).
- **Teto Diário de Atendimentos (`limite_diario_atendimentos`)**: Limite máximo de novas triagens por dia para controle financeiro absoluto da API de IA.
- **SLAs de Abandono e Follow-up**: Campos numéricos para ajustar o tempo do lembrete de abandono (padrão `120 min`), arquivamento (`24h`) e follow-up de orçamento enviado (`48h`).

### Bloco 5: 🛡️ Guardrails (Travas Comerciais, Gatilhos Humanos & Restrições)
- **Switches de Regras de Ouro**:
  - ✅ **Nunca perguntar Orçamento / Budget do cliente** (sondagem financeira exclusiva do vendedor humano);
  - ✅ **Proibir invenção ou estimativa de preços/tarifas** (preços oscilam em tempo real);
  - ✅ **Escopo exclusivo de Novas Vendas (Detectar Pós-Venda)**: Se detectar check-in, alteração de voo emitido, voucher, bagagem, cancelamento ou reembolso, interrompe a triagem na hora e transfere para a fila de Suporte/Operações;
  - ✅ **Proteção de Clientes com Viagem Ativa**: Se o telefone já pertencer a um cliente com viagem em andamento no PaxFlow, a Claudia **nunca responde** e transfere direto ao consultor titular (se for cliente histórico sem viagem ativa, cumprimenta pelo nome e direciona com tag `VIP / Recorrente` ao consultor que o atendeu da última vez);
  - ✅ **Desmembramento de Múltiplos Destinos**: Se o cliente pedir cotação comparativa (ex.: *Cancun ou Nordeste*), cria cards de orçamento separados por destino no PaxFlow;
  - ✅ **Checagem Sanitária e Documental Pré-Venda (Risk Score™)**: Antecipa perguntas sobre Visto Americano (EUA), validade de passaporte/Seguro Schengen (Europa), CIVP (Febre Amarela) e RG < 10 anos (Mercosul).
- **Tags de Palavras-Gatilho para Transbordo Humano Imediato**:
  - Editor de pílulas/tags onde a gestão adiciona ou remove termos que forçam a parada imediata do robô (ex.: `atendente`, `humano`, `reclamação`, `cancelar`, `emergência`, `procon`).
- **Tags de Produtos/Temas Não Operados pela Agência**:
  - Editor de pílulas para cadastrar o que a loja não vende (ex.: `passagem de ônibus`, `milhas avulsas`), permitindo que a Claudia informe educadamente sem poluir a fila dos vendedores.

### Bloco 6: 🔗 Vínculo de Filas (Digisac) & Estratégia de Distribuição
- **Mapeamento de Departamentos do Digisac**:
  - Seleção/ID do Departamento de **Entrada / Triagem IA**;
  - Seleção/ID do Departamento de **Vendas / Comercial** (destino do handoff qualificado);
  - Seleção/ID do Departamento de **Pós-Venda / Operações** (destino de clientes em viagem ou demandas de suporte);
  - Botão **"🔍 Testar Conexão e Listar Filas do Digisac"** para validar o token e puxar os departamentos automaticamente.
- **Regra de Distribuição dos Leads Qualificados**:
  - *Roleta Balanceada (Round-Robin na Escala do Dia)*, *Mesa Única (Fila Aberta)*, *Especialistas por Destino* ou *Fila do Gestor*.
- **Regra de Abandono de Triagem**:
  - *Padrão Silencioso* (1 lembrete + arquivar sem poluir Kanban) vs. *Lead Incompleto no Kanban* (tag `⚠️ Incompleto / Resgate`).

---

## 5. Aceleradores de Conversão & Inteligência Comercial

1. **"Cheat Sheet" do Vendedor (Perfil Psicológico de Compra)**:
   - Grava no orçamento a sensibilidade a preço (econômico vs. conforto/voos diretos), ocasião da viagem (Lua de Mel, Família, Amigos) e alertas de objeções.
2. **Integração com o PaxFlow Studio™ (Proposta Relâmpago)**:
   - Pré-cria rascunho de proposta visual no **PaxFlow Studio™** com o destino qualificado para o vendedor apenas inserir valores.
3. **"Warm Handoff" com Identidade Real do Consultor**:
   - Consulta a escala do dia (`public.escala`) e anuncia ao cliente o nome real do especialista que assumirá o atendimento.
4. **Rastreamento de Campanhas (Meta Ads Attribution)**:
   - Captura metadados `referral` de anúncios *Click-to-WhatsApp* e Instagram Ads no campo `origem` do orçamento.
5. **Painel Executivo & Métricas da Claudia em Relatórios**:
   - Seção em **Relatórios -> Inteligência Comercial** exibindo: Volume Total de Contatos, Taxa de Conversão da Triagem (% Qualificados), Curiosos Filtrados, SLA de Primeiro Toque Humano e Receita Faturada Originada pela Claudia.

---

## 6. As 4 Fases do Plano de Execução (Ordem "PaxFlow-First")

### Fase 1: Construção no PaxFlow (Banco + Tela de Configurações + Simulador Interno) — ✅ Concluída em 30/11/2026
- [x] Criação da migration com as tabelas `public.claudia_config` e `public.claudia_atendimentos` (`supabase/migrations/20261130_claudia_triagem_autonoma.sql`).
- [x] Desenvolvimento do serviço `ClaudiaConfigService` e da aba **`Configurações -> Claudia (Triagem IA)`** no PaxFlow com todos os 6 blocos (Modo de Operação, Whitelist, Tom de Fala, Limites, Guardrails e Vínculo de Filas).
- [x] Construção do **Simulador "Playground da Claudia"** dentro da tela de Configurações para testar prompts, extração JSON, guardrails e criação de orçamento no Kanban 100% dentro do PaxFlow.

### Fase 2: Cérebro da Claudia & Link com Digisac / LLM
- [x] Implementação do botão **"🔍 Sincronizar Filas do Digisac"** na tela de Configurações do PaxFlow (`ClaudiaConfigTabView.ts` + `action: 'listDepartments'` em `digisac-proxy`) para vincular os IDs reais dos departamentos do Digisac.
- [x] Construção dos blocos internos independentes de chave LLM: motor de regras de proteção de viagem ativa / fidelização VIP e roleta balanceada da escala (`ClaudiaHandoffService`), experiência no Kanban de Orçamentos (Cheat Sheet do vendedor, modal `📜 Histórico` e botão `🙋 Assumir`) e Dashboard Executivo `🤖 Claudia (Triagem IA)` no módulo de Relatórios.
- [x] Criação da Edge Function `claudia-ai` (`supabase/functions/claudia-ai/index.ts`) conectada à Gemini API (`gemini-2.5-flash-lite` com `x-goog-api-key`) e integrada ao Playground em `Configurações -> Claudia (Triagem IA)` com alternador `Simulador Local` vs `IA Real (Gemini)` e telemetria de tokens/custo.
- [x] Desenvolvimento da Edge Function `claudia-webhook` (`supabase/functions/claudia-webhook/index.ts`) lendo dinamicamente as regras salvas em `public.claudia_config`, com trava de Whitelist, anti-loop para token compartilhado, bloqueio de viagem ativa, fidelização VIP, roteamento estrito para consultores **ONLINE no Digisac em tempo real** (`GET /api/v1/users` com fallback seguro para fila aberta caso ninguém esteja online), criação de orçamento e transferência automática de departamento no Digisac.
- [x] Suporte multimodal a texto e áudio (`.ogg`/`.opus`) respeitando a janela de contexto e o limite máximo de turnos configurados.

### Fase 3: Testes Direcionados em Modo Homologação (Whitelist no WhatsApp Real) — ✅ Concluída em 04/12/2026
- [x] Ativação do modo **`🧪 Modo Homologação (Whitelist)`** no painel do PaxFlow, cadastrando apenas os números de celular de teste dos gestores.
- [x] Conexão do Webhook do Digisac apontando para a Edge Function (`claudia-webhook` com `Verify JWT` desmarcado e `CLAUDIA_WEBHOOK_SECRET`):
  - **Garantia de Isolamento**: 100% dos clientes reais fora da Whitelist são ignorados pela Claudia (`fora_da_whitelist`); apenas os números cadastrados na Whitelist conversam com a assistente no WhatsApp real.
- [x] Bateria dos 7 cenários validada ao vivo (`claudia-webhook`, `claudia-ai` com `gemini-3.5-flash-lite`, áudio multimodal e consulta online do Digisac) e eternizada na suíte subcutânea `tests/subcutaneous/claudia_webhook_7_cenarios.test.ts`: novo orçamento, múltiplos destinos, áudio, guardrail de preço/Visto EUA, cliente com viagem ativa, pedido de pós-venda e intervenção humana/anti-loop.

### Fase 4: Abertura Gradual para Produção & Instagram
- [x] **Robô de Abandono & Follow-up (`claudia-followup-cron`)**: Edge Function agendada sem custo de LLM que envia lembrete após `tempo_lembrete_abandono_min` (120 min), arquiva ou cria card `⚠️ Incompleto / Resgate` após `tempo_arquivar_abandono_horas` (24h) e faz follow-up de proposta após `tempo_followup_proposta_horas` (48h) (`supabase/migrations/20261204_claudia_followup_e_meta_ads.sql`).
- [x] **Meta Ads Attribution (`Click-to-WhatsApp`)**: captura metadados `referral` / `externalAdReply` no `claudia-webhook` e grava a campanha automaticamente em `origem_campanha`, `meta_referral` e no campo `origem` do orçamento no Kanban.
- [x] **Proteção Pós-Transferência Configurável**: seletor em `Configurações -> Claudia` com 3 modos (`Desligado`, `Janela de Silêncio / Cooldown` por horas no telefone e `Trava por Departamento` no Digisac) evitando que a IA reinicie a conversa caso o cliente envie mensagens curtas após o transbordo (`supabase/migrations/20261204_claudia_trava_pos_handoff.sql`).
- [x] **Operação Sem Filas, Memória Contínua & Controles de Teste da Whitelist**: `claudia-webhook` recuperando sessões ativas por telefone + ticket (eliminando perguntas repetidas), transferindo direto para `userId` online sem exigir departamento, respeitando tickets já atribuídos a humanos e permitindo liberar sessões/travas da Whitelist direto na tela (`supabase/migrations/20261207_claudia_whitelist_ignorar_travas.sql`).
- [ ] Ajuste fino do tom de fala, mensagens e guardrails pelo painel do PaxFlow com base nos testes da Whitelist.
- [ ] Virada de chave na tela de Configurações de `🧪 Modo Homologação` para `🟢 Produção` (inicialmente fora do horário comercial ou em horário supervisionado, até operação 24/7).
- [ ] Conexão complementar com Instagram Graph API (DMs e comentários em posts) e acompanhamento pelo dashboard de Relatórios.
