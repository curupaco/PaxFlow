# PaxFlow — Documentação Comercial e Técnica

> **Sistema de Gestão de Pós-Venda e Fluxo de Passageiros para Agências de Viagem**
>
> _Versão 1.0.1 — © 2026 Thiago Costa_

---

## Sumário

- [1. Visão Geral e Proposta de Valor](#1-visão-geral-e-proposta-de-valor)
- [2. Público-Alvo](#2-público-alvo)
- [3. Módulos e Funcionalidades](#3-módulos-e-funcionalidades)
  - [Inbox](#31-inbox)
  - [Viagens](#32-viagens)
  - [Orçamentos](#33-orçamentos)
  - [Clientes](#34-clientes)
  - [Reembolsos](#35-reembolsos)
  - [Configurações](#36-configurações)
  - [Quadro de Planejamento Interno (Todo Kanban)](#37-quadro-de-planejamento-interno-todo-kanban)
  - [Navegação e UI Shell Premium](#38-navegação-e-ui-shell-premium)
  - [Sistema de Gamificação e Perfis](#39-sistema-de-gamificação-e-perfis)
  - [Módulo de Cadastros](#310-módulo-de-cadastros)
  - [Localização de Erros e Tradutor Global (I18n)](#311-localização-de-erros-e-tradutor-global-i18n)
  - [Dashboard de Resultados (Analytics) e Relatórios Gerenciais](#312-dashboard-de-resultados-analytics-e-relatórios-gerenciais)
  - [Sistema de Comentários, Notas, Menções e Agendamento Automático](#313-sistema-de-comentários-notas-menções-e-agendamento-automático)
  - [Exclusão Administrativa e Políticas de Delegação (RBAC)](#314-exclusão-administrativa-e-políticas-de-delegação-rbac)
  - [Itinerário Digital Interativo Público](#315-itinerário-digital-interativo-público)
  - [Pesquisa NPS Pós-Viagem Pública](#316-pesquisa-nps-pós-viagem-pública)
  - [Hub de Modelos de Mensagens (WhatsApp)](#317-hub-de-modelos-de-mensagens-whatsapp)
  - [Campanhas de Vendas & Leaderboard](#318-campanhas-de-vendas-leaderboard)
  - [Códigos de Referência Internos Sequenciais (ORC, VIA, RBS, CLI)](#319-códigos-de-referência-internos-sequenciais-orc-via-rbs-cli)
  - [Validação Automatizada de Viagens e Conferência de Processos](#320-validação-automatizada-de-viagens-e-conferência-de-processos)
  - [Configurações de Identidade Visual (White-Label Branding)](#321-configurações-de-identidade-visual-white-label-branding)
  - [Alertas Automatizados de Pré-Embarque e Pós-Viagem NPS](#322-alertas-automatizados-de-pré-embarque-e-pós-viagem-nps)
  - [Métricas Avançadas de Performance, Rendimento de Equipe & Console de Pacing](#323-métricas-avançadas-de-performance-rendimento-de-equipe-console-de-pacing)
  - [Central Administrativa de Escala de Funcionários](#324-central-administrativa-de-escala-de-funcionários)
  - [Redesenho de Usabilidade Mobile da Gestão de Viagens](#325-redesenho-de-usabilidade-mobile-da-gestão-de-viagens)
  - [PaxFlow Risk Score™ (Diagnóstico Preditivo de Saúde Operacional 0 a 100)](#326-paxflow-risk-score-diagnóstico-preditivo-de-saúde-operacional-0-a-100)
  - [Relatório de Embarque e Rastreamento de Contato Pré-Embarque](#327-relatório-de-embarque-e-rastreamento-de-contato-pré-embarque)
  - [Next Trip Engine™ (Motor Heurístico & Estatístico de Recompra & Ciclo de Vida do Viajante)](#328-next-trip-engine-motor-heurístico-estatístico-de-recompra-ciclo-de-vida-do-viajante)
  - [PaxFlow Upsell Engine™ (Motor Preditivo de Oportunidades & Ticket Médio)](#329-paxflow-upsell-engine-motor-preditivo-de-oportunidades-ticket-médio)
  - [PaxFlow Studio™ (Criação de Propostas Digitais de Luxo & Cadernos de Viagem)](#330-paxflow-studio-criação-de-propostas-digitais-de-luxo-cadernos-de-viagem)
  - [Gestão Inteligente de Anexos e Documentos (Clientes e Viagens)](#331-gestão-inteligente-de-anexos-e-documentos-clientes-e-viagens)
  - [Melhorias de Usabilidade, Produtividade e Feedback Visual de UX (Plano 1)](#332-melhorias-de-usabilidade-produtividade-e-feedback-visual-de-ux-plano-1)
  - [Melhorias de Eficiência Operacional, Pipeline e Ações Rápidas de UX (Plano 2)](#333-melhorias-de-eficiência-operacional-pipeline-e-ações-rápidas-de-ux-plano-2)
  - [Experiência Premium, Inteligência Relacional e Microinterações de UX (Plano 3)](#334-experiência-premium-inteligência-relacional-e-microinterações-de-ux-plano-3)
  - [Atalho Rápido e Modal de Cadastro do Cliente na Venda](#335-atalho-rápido-e-modal-de-cadastro-do-cliente-na-venda)
  - [PaxFlow FinRecon™ (Módulo de Conciliação Bancária & Fechamento Contábil)](#336-paxflow-finrecon-módulo-de-conciliação-bancária-fechamento-contábil)
  - [Design System de Tabelas, Proporções e Padronização Visual PaxFlow](#337-design-system-de-tabelas-proporções-e-padronização-visual-paxflow)
  - [Painel de Filtros Avançados Combináveis, Resumo Financeiro & Exportação CSV de Viagens](#338-painel-de-filtros-avançados-combináveis-resumo-financeiro-exportação-csv-de-viagens)
  - [Tabela Operacional Desktop, Cards Mobile & Gestos Swipe (ViagensTableView.ts)](#339-tabela-operacional-desktop-cards-mobile-gestos-swipe-viagenstableviewts)
  - [Transições de Status, Criação de Viagem & Modo Co-Piloto Balcão (NovaViagemModal, ViagensTransicaoManager, BalcaoCopilotoSection)](#340-transições-de-status-criação-de-viagem-modo-co-piloto-balcão-novaviagemmodal-viagenstransicaomanager-balcaocopilotosection)
  - [Melhorias Estratégicas em Relatórios e Central de Lembretes](#341-melhorias-estratégicas-em-relatórios-e-central-de-lembretes)
  - [Governança de Desistências, Check de Contato do Gestor & Reabertura de Orçamentos](#342-governança-de-desistências-check-de-contato-do-gestor-reabertura-de-orçamentos)
  - [Arquitetura de Web Push Server-Side, Exclusão em Cascata & Integridade Transacional](#343-arquitetura-de-web-push-server-side-exclusão-em-cascata-integridade-transacional)
  - [Agregação Segura de Produtos & Junção de Viagens com Proteção Contábil](#344-agregação-segura-de-produtos-junção-de-viagens-com-proteção-contábil)
  - [Assistente de Remarcação de Viagens com Blindagem Contábil em 1-Clique](#345-assistente-de-remarcação-de-viagens-com-blindagem-contábil-em-1-clique)
  - [Divisão de Viagens, Comissões e Parcerias entre Consultores (com Rateio de RAV Aérea)](#346-divisão-de-viagens-comissões-e-parcerias-entre-consultores-com-rateio-de-rav-aérea)
  - [Redesign e Organização em 5 Abas do Gerenciador de Viagens](#347-redesign-e-organização-em-5-abas-do-gerenciador-de-viagens)
  - [Ergonomia Visual, Barras de Rolagem de Alto Contraste & Indicador de Transbordo (Scroll Fade)](#348-ergonomia-visual-barras-de-rolagem-de-alto-contraste-indicador-de-transbordo-scroll-fade)
  - [Rateio Integral de Parcerias e RAV no Módulo de Relatórios e Dashboard Comercial](#349-rateio-integral-de-parcerias-e-rav-no-módulo-de-relatórios-e-dashboard-comercial)
  - [Módulo de Campanhas & Segmentação Comercial de Base](#350-módulo-de-campanhas-segmentação-comercial-de-base)
  - [Painel Analítico de Pesquisa de Satisfação (NPS)](#351-painel-analítico-de-pesquisa-de-satisfação-nps)
  - [Ergonomia do Painel de Relatórios & Menu Lateral Retrátil](#352-ergonomia-do-painel-de-relatórios-menu-lateral-retrátil)
  - [Módulo Financeiro de Contas a Pagar, Remessas & Plano de Contas](#353-módulo-financeiro-de-contas-a-pagar-remessas-plano-de-contas)
  - [Identificação Visual de Participações & Módulos na Gestão de Equipe](#354-identificação-visual-de-participações-módulos-na-gestão-de-equipe)
  - [Unificação do Módulo Financeiro & Submenu Indentado na Barra Lateral](#355-unificação-do-módulo-financeiro-submenu-indentado-na-barra-lateral)
  - [Polimento Visual, UX Responsiva Mobile-First & Scorecards do Financeiro](#356-polimento-visual-ux-responsiva-mobile-first-scorecards-do-financeiro)
  - [Apresentação Comercial Oficial & Vitrine de Produto (/conheca)](#357-apresentação-comercial-oficial-vitrine-de-produto-conheca)
  - [Arquitetura de Alta Performance da Central de Relatórios & Cache por Competência](#358-arquitetura-de-alta-performance-da-central-de-relatórios-cache-por-competência)
  - [Arquitetura de Alta Performance do Painel Comercial & Otimização de Competência](#359-arquitetura-de-alta-performance-do-painel-comercial-otimização-de-competência)
  - [Arquitetura de Alta Performance da Central de Reembolsos & Gestão de SLAs](#360-arquitetura-de-alta-performance-da-central-de-reembolsos-gestão-de-slas)
  - [Arquitetura de Alta Performance da Conciliação Bancária & Smart Match Indexado](#361-arquitetura-de-alta-performance-da-conciliação-bancária-smart-match-indexado)
  - [Arquitetura de Alta Performance do Módulo de Viagens e Modal de Detalhes](#362-arquitetura-de-alta-performance-do-módulo-de-viagens-e-modal-de-detalhes)
  - [Evolução Visual PaxFlow: Tipografia Tabular, Paleta Mineral & Microinterações](#363-evolução-visual-paxflow-tipografia-tabular-paleta-mineral-microinterações)
  - [Governança Estrita de Banco de Dados, Saneamento de Schema & Padrão Fail-Fast](#364-governança-estrita-de-banco-de-dados-saneamento-de-schema-padrão-fail-fast)
  - [Desacoplamento Total dos Filtros de Conferência (Financeiro e Processo)](#365-desacoplamento-total-dos-filtros-de-conferência-financeiro-e-processo)
  - [Harmonização e Integridade de Fechamento Contábil & Rateio de Divisões de Vendas](#366-harmonização-e-integridade-de-fechamento-contábil-rateio-de-divisões-de-vendas)
  - [Blindagem de Projeções Relacionais e Consistência de Dados em Tempo Real](#367-blindagem-de-projeções-relacionais-e-consistência-de-dados-em-tempo-real)
  - [Rolagem Natural Mobile & Modo Foco na Busca (iPhone / Smartphones)](#368-rolagem-natural-mobile-modo-foco-na-busca-iphone-smartphones)
- [4. Diferenciais Competitivos](#4-diferenciais-competitivos)
- [5. Arquitetura Tecnológica](#5-arquitetura-tecnológica)
- [6. Segurança e Conformidade](#6-segurança-e-conformidade)
- [7. Integrações](#7-integrações)
- [8. Modelos de Implantação](#8-modelos-de-implantação)
- [9. Fluxo de Implantação para Novos Clientes](#9-fluxo-de-implantação-para-novos-clientes)
- [10. FAQ Comercial](#10-faq-comercial)

---

## 1. Visão Geral e Proposta de Valor

O **PaxFlow** é uma plataforma SaaS de CRM e gestão operacional projetada especificamente para agências de viagem. Diferente de CRMs genéricos (Salesforce, HubSpot) ou ERPs pesados, o PaxFlow ataca a **dor específica do pós-venda turístico**: o acompanhamento do passageiro desde o fechamento da venda até o retorno da viagem, passando por emissão de documentos, SLAs de passaporte, reembolsos e fluxo de orçamentos.

### Por que agências de viagem precisam do PaxFlow?

| Problema | Solução PaxFlow |
| --- | --- |
| Perda de prazos de passaporte/visto | Alertas SLA automáticos com 180 dias de antecedência |
| Reembolsos parados sem visibilidade | Central de reembolsos com cronômetro SLA em tempo real |
| Orçamentos esquecidos no e-mail | Pipeline Kanban com lembretes agendados ("Me Lembre Depois") |
| Documentos espalhados em drives pessoais | Upload seguro para o Supabase Storage com pastas por cliente |
| Sem visibilidade da carga de trabalho | Kanban operacional com drag-and-drop e indicadores visuais |
| Fluxo de cancelamento desorganizado | Modal de reembolso vinculado a produtos da viagem |

### Valor Entregue

- **Redução de custos operacionais**: automatiza lembretes e SLAs que hoje são controlados manualmente em planilhas
- **Aumento de receita**: orçamentos não caem no esquecimento — o pipeline garante follow-up contínuo
- **Professionalismo na entrega**: pastas organizadas no Supabase Storage e documentos centralizados transmitem confiança ao cliente final

---

## 2. Público-Alvo

O PaxFlow atende **agências de viagem de pequeno e médio porte** que:

- Operam com 2 a 30 consultores
- Vendem pacotes internacionais (passaporte/visto são obrigatórios)
- Trabalham com comissões e reembolsos de fornecedores
- Querem se profissionalizar sem adotar ERPs caros e complexos
- Precisam de uma ferramenta 100% em português e adequada à realidade brasileira

### Personas

1. **Diretor/Proprietário de Agência**: busca controle, redução de custos e escalabilidade
2. **Consultor de Viagens**: quer organizar seus leads, clientes e reembolsos em um só lugar
3. **Administrador/Financeiro**: precisa de visibilidade sobre reembolsos e SLAs

---

## 3. Módulos e Funcionalidades

### 3.1 Inbox

**Central de comando operacional** que consolida todos os alertas críticos da agência em uma única caixa de entrada, estilo e-mail corporativo.

- **Arquitetura de Alta Performance & Paralelização Concorrente (`Promise.all`) [NEW]**:
  - **Zero Cascata Sequencial**: Todas as 13 fontes de dados e consultas ao Supabase (lembretes manuais, SLA de passaportes, reembolsos, notificações, mensagens recebidas, mensagens enviadas, pré-embarque, escala, contas a pagar e campanhas) rodam simultaneamente em uma única rodada de rede.
  - **Aceleração Drástica**: O tempo de abertura da Inbox foi reduzido de 2.5s-5s para menos de 400ms.
  - **Checagem Cirúrgica de Passaportes**: Eliminação completa da varredura irrestrita da tabela inteira de clientes (`clientes.select('*')`). O Supabase filtra no banco com cláusula `.lte` apenas clientes com passaportes expirados ou com validade inferior a 180 dias, reduzindo em até 95% os dados trafegados.
  - **Janela Operacional Cirúrgica de Viagens**: Viagens para pré-embarque (próximos 15 dias) e pós-viagem NPS (últimos 8 dias) são filtradas com intervalo temporal direto no banco, eliminando o tráfego do histórico antigo.
  - **Microinterações Instantâneas em Memória (Zero Roundtrip)**: Marcar um alerta como lido, não lido ou leitura em massa atualiza a interface e badges no mesmo instante (< 50ms) com atualização de estado em memória local e sincronização assíncrona em background com rollback seguro, eliminando requisições repetitivas de `getReadAlerts()` a cada clique.

- **Alertas de passaporte**: monitora automaticamente a validade dos passaportes cadastrados e dispara alertas com 180 dias de antecedência (padrão internacional) ou quando expirados (mapeados no calendário na data de expiração).
- **Alertas de SLA de reembolso**: notifica quando um reembolso ultrapassa o prazo configurado pela agência (mapeados no calendário na data exata em que o SLA estourou: Data de Criação + Prazo de SLA).
- **Lembretes manuais ("Me Lembre Depois")**: agendados a partir do pipeline de orçamentos, do painel de notas/comentários ou de mensagens diretas, com suporte a campo dedicado de **descrição/motivo do lembrete** (ex: _"Ligar para confirmar hotel"_), data, período (manhã/tarde/noite) e resolução fidedigna do passageiro titular da viagem/orçamento (`cliente.nome`), eliminando completamente fallbacks genéricos como "Cliente Viagem".
- **Busca e Filtros Omnipresentes**:
  - Filtro por consultor (admin), por tipo de alerta, ativos/arquivados/todos.
  - **Filtro Rápido "Apenas Não Lidas" [NEW]**: Botão toggle contextual na barra superior de ferramentas do Inbox, permitindo focar instantaneamente nas pendências de leitura com badge numérico em tempo real.
  - **Contador Dinâmico de Exibição**: Indicador limpo no formato `Mostrando xx de yy`, sincronizado com todos os filtros textuais e de categoria.
  - **Pesquisa em tempo real de alta precisão (client-side)**: O filtro textual da caixa de entrada cobre perfeitamente todos os campos e datas, incluindo a data alvo do evento (`eventDate`), data amigável formatada (`dateStr`), período do lembrete (`periodText`) e o nome amigável do consultor responsável na visualização administrativa.
- **Leitor de mensagens corporativo & Persistência Universal**:
  - Modal com visual estilo e-mail profissional, integrado com deep-linking interativo e arquivamento em tempo real.
  - **Persistência de Leitura no Supabase & Reconciliação Canônica (`isAlertRead`) [UPDATED]**: Qualquer mensagem aberta (mensagens diretas, solicitações de escala, atendimentos presenciais de balcão e alertas operacionais) tem seu status de leitura gravado diretamente no banco de dados na tabela `public.notificacoes`. O sistema conta com reconciliação canônica (`isAlertRead`) que mapeia com exatidão IDs compostos (como pré-embarque por trecho `pre-embarque-${v.id}-${emb.chave}` e contas a pagar do financeiro `financeiro-conta-${conta.id}`), eliminando regressões de leitura e garantindo que o status permaneça consistente em todos os dispositivos.
- **Sistema de Mensagens Diretas Internas (P2P)**:
  - Permite o envio de mensagens diretas no estilo e-mail (com destinatários "Para" e "Cc" múltiplos) entre consultores da agência.
  - **Autocomplete de Contatos**: Interface de seleção de destinatários utilizando tags/badges interativos com remoção instantânea.
  - **Pasta de Enviadas**: Uma gaveta dedicada para acompanhamento de todas as correspondências autoradas pelo consultor logado.
  - **Ação de Resposta (Reply) e Threading [NEW]**: Botão de resposta direta integrado ao leitor de e-mail. O PaxFlow agrupa automaticamente as mensagens diretas e suas respostas sob chaves relacionais (`parent_id` e `thread_id`) no banco de dados. Ao abrir qualquer e-mail/notificação que possua thread associada, o leitor exibe a linha do tempo completa do diálogo de forma cronológica em cartões individuais, facilitando o acompanhamento pela equipe e mantendo o contexto.
  - **Integridade Relacional no Envio de Mensagens [NEW]**: O serviço de envio (`InboxService.sendDirectMessage`) conta com validação preventiva de chaves estrangeiras na tabela `mensagens_diretas`. Ao responder a alertas gerais (solicitações de escala, menções ou lembretes) que não são mensagens diretas na origem, o sistema sanitiza o `parent_id` e associa a conversa à estrutura oficial de threads do Supabase.
  - **Status e Contadores Reativos da Sidebar [NEW]**: O badge do menu lateral (`nav-inbox-badge`) reflete fielmente o volume de pendências ativas não lidas da Caixa de Entrada (`unreadAtivos`), desconsiderando decisões já finalizadas.
- **Visualização em Calendário Interativo [NEW]**:
  - **Navegação de Topo Unificada [NEW]**: A alternância entre **Lista de Mensagens** e **Calendário** é integrada diretamente nas abas de topo do módulo (`[ 📨 Lista de Mensagens ]`, `[ 📅 Calendário ]` e `[ 👥 Escala de Funcionários ]`), eliminando controles dispersos pelo meio da tela e garantindo navegação com rolagem horizontal suave no mobile. Todos os filtros da barra lateral (Ativos/Arquivados/Todos e consultores), categorização e pesquisa continuam 100% integrados e reativos no modo calendário.
  - **Diferenciação por Cores (Sinalizadores de Atribuição)**:
    - _Verde / Ícone de Check_: Lembretes próprios normais.
    - _Âmbar / Laranja_: Lembretes delegados a você por outros consultores do time.
    - _Azul / Slate_: Lembretes criados por você e atribuídos (delegados) a terceiros.
  - **Rastreamento de Conclusão (Line-Through & Opacidade)**: Se um lembrete delegado por você for arquivado (concluído) pelo destinatário no Inbox dele, o evento aparecerá em seu calendário com estilo riscado (`line-through`) e opacidade reduzida a 50%, fornecendo controle gerencial instantâneo.
  - **Agendamento via Nova Mensagem**: Checkbox integrado na criação de mensagens diretas que permite cadastrar lembretes/tarefas na agenda dos destinatários, com seleção de data, período (manhã/tarde/noite) e vínculo opcional a orçamentos ativos ou viagens em andamento.
  - **Três Visões Operacionais**:
    - **MÊS**: Grade proporcional de 35 a 42 dias com eventos exibidos como pílulas horizontais arredondadas (estilo Google Agenda).
    - **SEMANA**: Grade horizontal moderna de 7 colunas (Domingo a Sábado), empilhando cards de atividades de forma vertical com demarcação do período (Manhã, Tarde, Noite).
    - **AGENDA**: Linha do tempo (Timeline) vertical corrida e minimalista, agrupada exclusivamente por datas com eventos pendentes, exibindo avatares de remetente e atalhos rápidos.
  - **Sumarização Dinâmica via Regex**: O calendário resume automaticamente os títulos longos e genéricos das notificações (ex: extrai o nome do passageiro e destino de forma compacta, como _"João Silva - Orlando"_ em vez de _"Lembrete cadastrado - Orçamento"_).
  - **Saliência Estética e Alinhamento**: As colunas e células possuem travamento rígido proporcional de largura (`minmax(0, 1fr)` e `min-width: 0`) para evitar qualquer distorção visual. Inclui hover tridimensional (`translateY`) e anel brilhante animado no dia atual ("Hoje").
  - **Visão Dupla e Agendamento Imediato de Viagens Futuras [NEW]**: Todas as viagens ativas confirmadas aparecem imediatamente na grade do Calendário (mesmo com embarque em anos futuros), diferenciando visualmente a data de início da ação operacional (`📞 Ação Pré-Embarque` conforme SLA de 7d aéreo ou 20d cruzeiro) em âmbar e a data real da viagem (`✈️ Embarque` e `🏠 Retorno`) em índigo/esmeralda.
  - **Legenda de Cores Tooltip**: Um círculo flutuante **"?"** no topo direito do cabeçalho que exibe instantaneamente, via hover com popover puramente em CSS Tailwind, a legenda de cores e mapeamento de tipos de eventos (`✈️ Embarques`, `📞 Ação Pré-Embarque SLA`, `🏠 Retornos/Lembretes` e `Reembolsos`).
  - **Ação com Reuso de Modal**: Clicar em qualquer evento do calendário abre instantaneamente o leitor corporativo de e-mail existente, mantendo links funcionais e re-renderizando a tela sob arquivamento.

### 3.2 Viagens

**Visualização em lista unificada** de alto desempenho para gerenciar o ciclo de vida operacional de cada viagem, do fechamento ao pós-viagem.

**6 Fases de Venda / Status Operacional:**

| Fase | Descrição | SLA |
| --- | --- | --- |
| Fechado | Venda concluída, aguardando conferência | — |
| Pós-Venda | Documentação, passaportes, conferência | — |
| Pré-Embarque | Próximo ao embarque | Indicador de atenção ⚠️ se <= N dias |
| Em Viagem | Passageiro embarcado e viagem em andamento | Status de acompanhamento operacional em curso |
| Pós-Viagem | Cliente já retornou da viagem | Alerta crítico 🚨 se sem contato pós-viagem > N dias |
| Reembolso Solicitado | Cancelamento ou devolução em andamento | — |

- **Motor de Transições Temporais Automáticas do Ciclo de Vida**:
  - Na carga de viagens do Dashboard (`ViagensTransicaoManager.determinarStatusTemporal`), o sistema reclassifica automaticamente as viagens de acordo com a linha do tempo real:
    - **`hoje > data_volta`**: Transiciona autonomamente para `🔵 Pós-Viagem`, ativando a cobrança de NPS e pesquisa de satisfação.
    - **`hoje >= data_embarque` e `hoje <= data_volta`**: Transiciona autonomamente para `✈️ Em Viagem`, indicando passageiro no destino e finalizando checklists prévios de embarque.
    - **`diasParaEmbarque <= slaPreEmbarqueDias`**: Transiciona autonomamente para `🟠 Pré-Embarque` e gera alertas na Inbox e Relatório de Embarques.
    - **`diasParaEmbarque > slaPreEmbarqueDias`**: Mantém o status em `🟡 Pós-Venda` para gestão documental.

- **Painel de Filtros Avançados Combináveis & Resumo Financeiro em Tempo Real [UPDATED]**:
  - Painel colapsável acionado pelo botão **🎛️ Avançado (N)** com contagem dinâmica de critérios ativos e rolagem interna suave (`overflow-y-auto max-h-[75vh]`).
  - **Filtro de Produtos / Serviços Multi-Select**: Seleção combinada com alternância de operadores booleanos (**Contém TODOS [E]** vs **Contém QUALQUER [OU]**).
  - **Filtros de Markup & RAV por Produto**: Pills reativas de categorização (`Todos`, `💎⚡ Markup + RAV (e/ou)` [viagens com produtos de Markup ou RAV], `💎 Com Markup` [viagens com Markup > 0], `⚡ Com RAV` [viagens com RAV > 0], `✨ Ambos (MKP e RAV)` [viagens que possuem simultaneamente produtos com Markup e RAV], `💼 Apenas Comissão` [comissão pura sem markup nem rav] e `🚫 Sem MKP/RAV`).
  - **Filtro por Todos os Valores Financeiros do Produto (R$)**: Faixas numéricas combinadas de valor Mínimo e Máximo para cada componente dos produtos da viagem:
    - **Tarifa Base Líquida (Custo)**: `advTarifaMin` e `advTarifaMax`.
    - **Taxas de Embarque / Serviço**: `advTaxaMin` e `advTaxaMax`.
    - **Comissão de Fornecedor**: `advComissaoMin` e `advComissaoMax`.
    - **Markup / Margem Própria**: `advMarkupMin` e `advMarkupMax`.
    - **RAV Bruta**: `advRavMin` e `advRavMax`.
    - **Rentabilidade Líquida Total** (`Comissão + Markup + 88% RAV`): `advRentabilidadeMin` e `advRentabilidadeMax`.
    - **Valor Total de Venda da Viagem**: `advValorMin` e `advValorMax`.
  - **Consultores / Equipe**: Pills multi-select com avatar e iniciais dos membros da agência.
  - **Formas de Recebimento**: Pills integradas aos lançamentos de `loc_pagamentos` (Pix, Cartão de Crédito, Boleto, Faturado, Dinheiro, TED).
  - **Origem do Lead**: Pills categorizadas pelo canal de captação do cliente titular (WhatsApp, Instagram, Google, Indicação, etc.).
  - **Faixas de Passageiros (PAX)**: Pills operacionais rápidas (1 PAX Individual, 2 PAX Casal, 3 a 5 PAX Família, 6+ PAX Grupo).
  - **Tags e Classificações**: Multi-select consolidado de etiquetas da viagem e do cliente titular.
  - **Período e Seletor de Competência**: Mês/Ano rápido (`YYYY-MM`) ou intervalo de datas personalizadas (Criação, Financeiro, Ida, Volta).
  - **Destinos & Fornecedores**: Multi-select de destinos turísticos e busca textual instantânea por fornecedor, consolidadora ou cia aérea.
  - **Vouchers / Anexos**: Tri-state para viagens com ou sem documentos emitidos.
  - **Barra de Resumo Financeiro Reativa**: Atualiza em tempo real exibindo Faturamento Total, Rentabilidade Total, Ticket Médio e Quantidade de Viagens do recorte atual.
  - **Chips de Filtros Ativos**: Tags visuais abaixo das abas com remoção individual (`✕`) e limpeza total em 1 clique (`Limpar Todos`).
  - **Exportação CSV Formatada para Excel Brasil**: Exporta com fidelidade o recorte filtrado em UTF-8 com BOM e delimitador `;`.
- **Abas de Status Rápidas**: Seletores de fase no topo da lista com contadores consolidados de viagens de forma dinâmica.
- **Fácil Atualização de Fases**: Dropdown inline para transição rápida de status para cada linha de viagem cadastrada.
- **Badge ✔️ PAGO na Coluna FINANCEIRO**: Na visualização em lista de viagens, exibe um badge visual verde suave (`✔️ PAGO`) com tooltip explicativo ao lado do valor de venda principal exclusivamente quando todos os produtos/serviços de cada Localizador (LOC) da viagem estiverem 100% quitados através dos registros de `loc_pagamentos`. Se houver qualquer valor pendente, produto sem pagamento ou a viagem não possuir produtos cadastrados, nenhum badge é exibido.
- **SLAs Visuais**: Indicadores icônicos na tabela (🟢 Normal, ⚠️ Pré-Embarque Próximo, 🚨 Pós-Viagem Pendente, ✅ Reembolso Finalizado) baseados nos prazos de alerta.
- **Busca Global**: Pesquisa instantânea por Destino, Código Localizador (LOC), dados do Cliente (nome, e-mail, telefone, CPF/CNPJ), observações operacionais e equipe de consultores.
- **Modal de criação de viagem**: vinculação com cliente, datas no formato DD/MM/AAAA, valor em R$.
- **Modal de Edição & Gerenciamento Avançado**:
  - Reestruturado em abas com layout ampliado de `max-w-2xl` para maior legibilidade.
  - **Dono e SLA no Topo**: A aba "Detalhes e Edição" possui agora um cabeçalho proeminente contendo a identificação do Consultor Responsável com seu avatar correspondente e um indicador pulsante de Alerta de SLA ativo (se aplicável), fornecendo visibilidade direta da urgência do card.
  - **Persistência Contínua de Tela no Salvamento**: Ao salvar alterações na coluna esquerda da viagem (passageiro, destino, datas, valor total, status, observações), o modal agora **permanece aberto** na aba de Detalhes com os dados sincronizados em tempo real, só sendo fechado quando o usuário clicar explicitamente no botão de fechar (`✕` ou Cancelar) ou excluir o registro.
  - **Aba Dinâmica '💸 Histórico de Reembolsos'**: Fica visível apenas para cartões de viagem que possuam reembolsos associados no banco de dados. Exibe de forma organizada a listagem detalhada de cada solicitação vinculada: Produto afetado, Valor Solicitado, Valor Aprovado, Taxa de Retenção, Data de Solicitação e data de encerramento, Justificativa do Cancelamento e o Status do Reembolso com badges HSL temáticos.
- **Produtos, Detalhamento de Valores e Rentabilidade (Especialização por Tipo)**:
  - **Especialização por Tipo de Produto**:
    - **Produto "RAV - 12%" / "RAV"**: Apresenta apenas os campos **Venda (R$)** e **RAV (R$)**. A rentabilidade líquida é apurada automaticamente como `RAV * 0.88`, dispensando os campos de tarifa, taxa, comissão e markup.
    - **Produto "MARKUP"**: Apresenta apenas os campos **Venda (R$)** e **MARKUP (R$)**. A rentabilidade é apurada integralmente como `MARKUP`, dispensando taxas, comissão, rav e tarifa.
    - **Demais Produtos (Aéreo, Hotel, Seguro, etc.)**: Apresentam **Venda**, **Taxas (Embarque/Serviço)**, **Comissão** e **Tarifa Líquida** calculada (`Tarifa = Venda - Taxas - Comissão`). Os campos de Markup e RAV são permanentemente removidos.
  - Permite gerenciar itens de viagem preenchendo fornecedor, descrição, data do serviço, valor de venda, status e o **Código de Reserva (LOC)**.
  - **Cópia Rápida de LOC em 1-Clique (📋) [NEW]**: Todos os códigos de reserva (LOC) exibidos no cabeçalho da viagem, nos agrupamentos de LOC, nos cards de produtos individuais e no formulário de edição lateral possuem botões com ícone `📋` para cópia instantânea para a área de transferência com feedback visual e toast de confirmação, agilizando consultas em sistemas de cias aéreas e fornecedores.
  - **Código de Reserva (LOC) Obrigatório**: O campo LOC do produto é obrigatório (máximo 20 caracteres, código único sem espaços, barras ou delimitadores textuais).
  - **Quitação Financeira por LOC [NEW]**: Cada LOC exige a alocação de formas de recebimento. O usuário pode fracionar o total da venda em múltiplas formas de pagamento cadastradas. O salvamento só é permitido se a soma dos pagamentos corresponder exatamente ao valor total do LOC, ou se o usuário remover todos os pagamentos para resetar o LOC para "Sem Pagamento". O cabeçalho de cada LOC apresenta badges indicativos (`⚠️ Sem Pagamento`, `⚠️ Incompleto`, ou `✅ Pago`).
  - **Bloqueio Inteligente de Pagamento para Produtos em Edição [UPDATED]**: Quando um produto estiver com alterações pendentes não salvas no editor lateral (`dirty`), o botão de pagamento do respectivo LOC é bloqueado e desabilitado visualmente (`opacity-55 cursor-not-allowed` e tooltip indicativa), impedindo o registro de pagamentos com dados obsoletos. Assim que o usuário clica em **Salvar Alterações** e o produto é gravado no banco com sucesso, o botão de pagamento do LOC é **imediatamente liberado** para recebimento e conferência, **sem a necessidade de fechar o painel lateral**.
  - **Inicialização Consistente de RAV e Markup [NEW]**: Ao adicionar produtos do tipo RAV ou Markup, o sistema inicializa os registros no banco com `rav = valor_venda` ou `markup = valor_venda` e `tarifa = 0`, prevenindo estados temporários inconsistentes entre a criação e o detalhamento.
  - **Detalhamento de Valores**: Após salvar o produto na viagem, ao clicar no item listado na aba "Produtos e Serviços", abre-se um modal de detalhamento que permite fracionar o valor de venda nas categorias: **Tarifa (Valor Líquido)**, **Taxa** e **Comissão** (ou **RAV** / **Markup** conforme a especialização do tipo de serviço).
  - **Validação de Alinhamento**: O sistema bloqueia a gravação caso a soma `Tarifa + Taxa + Comissão` divirja centavo por centavo do `Valor de Venda` do produto, orientando o usuário em tempo real sobre o saldo restante a preencher.
  - **Rentabilidade da Viagem [NEW]**: No modal de gerenciamento (aba de detalhes), o PaxFlow calcula a rentabilidade financeira geral acumulada da viagem baseado na margem total dos produtos e serviços cadastrados (`Σ(Valor de Venda - Valor de Custo)`), exibida de forma destacada em um painel HSL elegante.
  - **Exibição Unitária do Serviço no Editor Lateral**: Na terceira coluna (editor lateral), o formulário de edição exibe apenas o serviço selecionado no momento, eliminando a exibição em acordeão de múltiplos itens e tornando a interface mais limpa e focada.
- **Processo de Conferência Financeira (por LOC) [NEW]**:
  - Administradores dispõem de um botão de toggle (`⚙️ Conferir` / `✔️ Conferido`) no cabeçalho de cada LOC. Consultores visualizam apenas um badge estático `✔️ Conferido` quando ativo (oculto quando inativo).
  - A conferência de um LOC bloqueia todas as suas edições, adições, exclusões e alteração de formas de pagamento associadas, mantendo o campo de **Notas e Comentários** ativo.
  - Se houver pendências de quitação no LOC, a conferência é barrada com a mensagem `"LOC com recebimento pendente."`.
  - Um botão de **Financeiro Global** no topo superior direito indica dinamicamente o status geral da viagem (Apagado, Médio, Aceso) e permite bulk-toggle por administradores se não houver pendências.
- **Processo de Conferência de Processo (por Viagem) [NEW]**:
  - Controlado por um botão de toggle (`⚙️ Conferir Processo` / `✔️ Processo Conferido`) no topo direito (exclusivo para administradores; consultores visualizam como badge estático se ativo).
  - Bloqueia as edições dos campos cadastrais gerais da viagem (passageiro, destino, datas, valor, observações e botão excluir).
  - **Exceções operacionais:** O status da etapa permanece editável (habilitando botões de cancelar/salvar ao alterar), o anexo e download de documentos permanecem funcionais, a área de comentários permanece ativa e os produtos/serviços pertencentes a LOCs não conferidos financeiramente permanecem editáveis.
- **Menu Popover de Conferência com Pills no Dashboard [NEW]**:
  - Substituição do antigo select por um botão inteligente `Conf.` com indicador de quantidade de filtros ativos (`Ativo (X)`).
  - Menu suspenso glassmorphic com pills clicáveis: `⏳ Fin. Pendente`, `✅ Fin. OK`, `⏳ Proc. Pendente`, `✅ Proc. OK`.
  - Suporte a múltiplos filtros combinados via interseção lógica (`AND`) e atalhos rápidos (`✨ 100% OK`, `⏳ Nenhum OK` e `Limpar`).
- **Trava de Segurança na Transição de Status**:
  - Ao arrastar ou alterar o status de uma viagem no Kanban para qualquer status posterior a "Fechado" (Pós-Venda, Pré-Embarque, Pós-Viagem ou Reembolso Solicitado), o PaxFlow realiza duas validações em tempo de execução:
    1. O valor total da viagem deve ser completamente coberto pelos produtos cadastrados (o saldo financeiro deve ser zero).
    2. Todos os produtos adicionados a essa viagem precisam estar 100% detalhados (soma de Tarifa + Taxa + Comissão igual ao Valor de Venda de cada produto).
    Qualquer desalinhamento impede a transição e exibe uma notificação pop-up informativa.
- **Solicitação de reembolso**: ao arrastar para "Reembolso Solicitado", abre formulário automatizado que autocompleta valores com base no produto de viagem selecionado.

### 3.3 Orçamentos

**Kanban controlado** (sem drag-and-drop) em **3 estágios ativos** para o fluxo unificado de prospecção e vendas:

**3 Estágios do Pipeline:**

| Estágio | Ações Disponíveis |
| --- | --- |
| Em Andamento | Ponto de entrada unificado de todo novo orçamento. Ações: Enviar Proposta → move para "Aguardando", Abrir no Studio™ |
| Aguardando | Alterar (volta para Em Andamento), Desistir (vai para Concluído), Vender/Aceitar (vai para Concluído) |
| Concluído | Exibe sub-status: ACEITO (viagem fechada) ou DESISTÊNCIA (com opção de reabertura para Em Andamento) |

- **Modal Unificado de Novo Orçamento [NEW]**: Integra dados cadastrais do cliente, destino com suporte a siglas IATA (`MCO`, `GRU`, `LIS`), valor estimado da proposta, temperatura, campo ampliado para briefing/anotações (`rows="5"`), upload opcional de PDFs/imagens e botões de ação `[ 💾 Salvar Orçamento ]` e `[ ✨ Salvar e Abrir Studio™ ]`.

- **Arquitetura de Alta Performance do Funil Kanban [OTIMIZAÇÃO PLANO 4]**:
  - **Abertura Ultrarrápida (< 300ms)**: Expurgado o download massivo de toda a base de clientes durante a inicialização da tela (`loadClientes`), liberando a thread do navegador e reduzindo a latência de abertura para milissegundos.
  - **Lazy Loading Remoto de Clientes no Formulário**: O autocompletar de clientes agora opera de forma assíncrona sob demanda com `debounce` de 300ms a partir de 3 caracteres via `ClienteSearchService.buscarClientes`, populando incrementalmente o cache local apenas com os registros relevantes.
  - **Filtro Inteligente na Coluna de Concluídos**: As colunas ativas (*Solicitado*, *Em Andamento*, *Aguardando*) trazem 100% dos orçamentos abertos, enquanto a coluna *Concluído / Desistência* traz por padrão propostas recentes dos últimos 30 dias. O histórico completo pode ser expandido a qualquer momento pelo botão `👁️ / 🙈` ou link dedicado na coluna.
  - **Mutações Cirúrgicas em Memória nas Interações**: Microações do Kanban (alteração de temperatura, alternância do check de contato do gestor em propostas desistidas, reabertura de orçamentos e transições de status) agora realizam mutação direta no array local em memória e re-renderizam a interface de forma instantânea, eliminando recargas destrutivas da rede (`loadOrcamentos`) e o efeito de tela piscando.
- **Busca em Tempo Real no Cabeçalho**: Pesquisa em tempo real (client-side) filtrando instantaneamente por nome do cliente, destino, contatos, temperatura, notas, tags e nome do consultor.
- **Busca e Recomendação Inteligente Multi-Critério de Clientes Recorrentes [UPDATED]**: O formulário de criação de orçamentos conta com mecanismo de autocompletação instantâneo e multi-critério (`OrcamentosService.filtrarClientesRecomendados`):
  - **Pesquisa Flexível**: O consultor pode digitar o **Nome**, **CPF** (com formatação `000.000.000-00` ou apenas números limpos), **E-mail** ou **Telefone** (com DDD/DDI ou apenas sufixo numérico) diretamente no campo de nome ou nos campos de contato.
  - **Normalização Fonética e Acentuação**: Implementa remoção de diacríticos Unicode NFD (ex: "Érica" localiza "Erica", "João" localiza "Joao"), permitindo digitação ágil sem exigência de pontuação ou acentos.
  - **Detalhamento nos Cards de Recomendação**: O menu suspenso renderiza com destaque o Nome, Código Sequencial (`CLI-XXXX`), Documento/CPF (`🆔`), Telefone (`📞`) e E-mail (`✉️`), facilitando a conferência visual imediata.
  - **Preenchimento Automático e Vínculo**: Ao clicar na sugestão, os campos Nome Completo, Telefone (com separação do DDI no seletor) e E-mail são populados instantaneamente, associando o `cliente_id` à proposta e exibindo o badge `✔️ Cliente Cadastrado`.
  - **Prevenção de Duplicidades e Reconciliação no Salvamento**: Caso o consultor cole o CPF ou telefone no campo de nome e salve o orçamento sem interagir com o dropdown, o sistema identifica automaticamente o passageiro existente na base, restaura o nome original e associa a proposta ao cliente existente, eliminando duplicidades cadastrais e retrabalho.
  - **Busca Híbrida Remota**: Além do cache de alta velocidade em memória, executa busca remota indexada no Supabase via `ClienteSearchService.buscarClientes`.
- **Fechamento de Venda (Close Sale)**: Ao concluir e aceitar um orçamento, se o cliente associado não possuir dados de documento em sua ficha cadastral, o sistema exibe um modal que obriga o preenchimento do CPF/CNPJ. Esse campo possui máscara e validação matemática de integridade ativa (suportando inclusive a nova regra de CNPJ Alfanumérico da Receita Federal), prevenindo a persistência de identificações incorretas. A data de nascimento do passageiro torna-se obrigatória para fins operacionais de emissão, enquanto a data de volta é opcional (permitindo viagens de ida simples).
- **Modal de Detalhes Reformulado (`openVerNotasModal`)**:
  - Reestruturado para adotar um **layout de grid premium de duas colunas (visualizador amplo `max-w-2xl`)**:
    - **Coluna Esquerda (2/3 da largura)**: Exibe a listagem completa das Notas da Negociação e a seção dedicada a Documentos e Propostas Anexas.
    - **Coluna Direita/Sidebar (1/3 da largura)**: Uma barra lateral corporativa com status, temperatura do lead, consultor com avatar, links clicáveis de contato (WhatsApp/Email), tags e cronômetro de SLA decorrido.
- **Visualização de Propostas e Anexos Inline [NEW]**:
  - Propostas comerciais e documentos em PDF anexados às notas de negociação no painel esquerdo podem ser abertos de forma imediata no visualizador inline.
  - Em Modo Sandbox, exibe uma ficha comercial simulada contendo o nome do passageiro, destino, valor do pacote formatado em reais e serviços inclusos (voo, hotel, passeios) correspondentes àquele orçamento.
- **Temperatura do lead**: Frio / Normal / Quente.
- **Tags**: categorização livre (ex: "Família", "Lua de Mel", "Europa").
- **"Me Lembre Depois"**: agenda lembretes operacionais com período (manhã/tarde/noite).
- **Realtime & Offline**: alterações sincronizadas via WebSocket Supabase com fallback local no localStorage.

### 3.4 Clientes

**Ficha única de passageiro** com gestão documental completa.

- **Dados pessoais**:
  - Nome completo, e-mail, telefone, data de nascimento e endereço.
  - **Máscara e Validação de CPF/CNPJ**: O campo de documento possui máscara em tempo real integrada (`000.000.000-00` ou `00.000.000/0000-00` dependendo do tamanho). Realiza a validação lógica dos dígitos verificadores (checksum). Em caso de documento matematicamente inválido, o sistema impede a submissão do formulário e exibe mensagem de erro intuitiva.
- **Documentação internacional**:
  - Número do passaporte com alerta visual de validade.
  - Validade monitorada por SLA (mesma engine do Inbox).
  - Informações de vistos ativos.
- **Visualizador de Documentos Inline PaxFlow [NEW]**:
  - **Experiência Incorporada (Lightbox)**: Um modal elegante com design glassmorphic (`backdrop-blur-md bg-slate-950/60`) que permite abrir PDFs e imagens do passaporte de forma 100% interna e integrada.
  - **Suporte Legado**: Documentos salvos no Google Drive legado possuem um atalho rápido "Abrir Original" para que o consultor possa acessá-los diretamente em sua conta do Google Drive corporativo.
  - **Gestão de Downloads e Memória**: A barra superior inclui ações rápidas para baixar o PDF localmente, abrir a URL temporária do arquivo assinado seguro (Signed URL válida por 15 minutos) do Supabase Storage e desalocar recursos e URLs temporárias da memória (`revokeObjectURL`) ao fechar o popover.
- **Upload drag-and-drop**: arraste PDFs, JPEGs ou PNGs para enviar ao Supabase Storage. As imagens são automaticamente comprimidas no navegador (Canvas API) antes do upload, economizando armazenamento.
- **Segurança e Organização**: Cada cliente possui uma pasta dedicada identificada pelo seu ID único no bucket do Supabase Storage.
- **Busca em Tempo Real Ampliada**:
  - O mecanismo de busca da barra lateral foi estendido para uma busca completa de alta precisão (client-side). O usuário pode filtrar instantaneamente a lista de clientes por qualquer dado cadastrado, incluindo **telefone, e-mail, documento, endereço residencial, visto ativo, passaporte e observações gerais**.
- **Seleção lateral**: lista de clientes com indicador visual de SLA do passaporte (verde/amarelo/vermelho).

### 3.5 Reembolsos

**Painel dedicado** para acompanhamento de cancelamentos e reembolsos.

- **Tabela completa** com cliente, destino, produto cancelado, fornecedor, valor solicitado.
- **Busca em Tempo Real Dedicada & Filtro por Forma de Devolução**:
  - Campo de busca instantânea acima da tabela de reembolsos com filtro local em memória de alto desempenho (<1ms) cobrindo **nome e e-mail do cliente, destino, localizador da viagem, tipo de produto, fornecedor, descrição do item cancelado, justificativa da solicitação, status e valores monetários formatados**.
  - **Filtro Financeiro por Forma de Devolução**: Seletor dropdown integrado permitindo filtrar por `Estorno Cartão de Crédito`, `Pix / Transferência Bancária` e `Carta de Crédito / Voucher Fornecedor`.
- **Cronômetro SLA em tempo real**: mostra dias, horas, minutos e segundos decorridos desde a abertura da solicitação.
- **Controle dos 4 Status da Tratativa**:
  - 🏢 `Reembolso pendente ação agência`: aguardando documentação ou conferência interna da agência.
  - ✈️ `Reembolso pendente ação fornecedor`: sob análise de tarifas/multas com cia aérea ou hotel.
  - 🌐 `Reembolso pendente ação Agaxtur`: aguardando repasse financeiro pela operadora parceira.
  - ✅ `Reembolso concluido`: tratativa e devolução finalizadas com registro de data de conclusão.
- **Edição de Tratativas e Valores Diretamente na Viagem (`EditarReembolsoModal`)**:
  - Na aba de Reembolsos dentro da viagem (`EditTravelModal`), cada card possui o botão `✏️ Atualizar Tratativa`, permitindo ajustar status, valor aprovado e saldo utilizado pelo passageiro sem sair da visualização da viagem.
- **Exclusão Segura com Restauração Atômica de Produtos**:
  - Ao excluir um processo de reembolso na Central de Reembolsos via `ReembolsosService.excluirReembolso`, o produto vinculado em `produtos_viagem` tem seu status restaurado automaticamente para `confirmado`. Se não restarem outros processos pendentes na viagem, o sistema orienta o retorno do status geral da viagem.
- **Integridade de SLA para Múltiplos Reembolsos Simultâneos**:
  - O motor de SLA no Dashboard e no Inbox utiliza a função pura `areAllReembolsosConcluidos`: uma viagem com 1 reembolso pago e outro reembolso pendente em atraso mantém o alerta de SLA ativo (🚨 Crítico), impedindo que reembolsos parciais silenciem atrasos graves de outros itens.
- **Desacoplamento do Ciclo de Vida da Viagem vs. Ciclo Financeiro**:
  - Cancelamentos de produtos individuais não impedem que a viagem continue ocorrendo no mundo real.
  - A viagem passa normalmente por Pós-Venda, Pré-Embarque e Pós-Viagem; o término da viagem nunca é bloqueado por processos de reembolso em andamento.
  - O checkbox de alteração de status geral da viagem vem desmarcado por padrão (`atualizarStatusViagem: false`), reservado apenas para cancelamentos integrais da viagem como um todo.
- **Arquitetura de Alertas Cross-Viagem & Ficha do Cliente**:
  - Qualquer viagem de um cliente com processo financeiro aberto exibe banner de atenção âmbar no topo do editor de viagens (`EditTravelModal`).
  - O cadastro do passageiro (`ClienteDetalhesModal` e `Clientes.ts`) estampa badge de destaque `💸 Reembolso Aberto` na listagem e na ficha detalhada, com suporte a busca digitando "reembolso".
  - No Dashboard operacional, destinos com reembolsos ativos recebem badge visual `💸 Reembolso`.
  - As notificações de prazos e SLAs permanecem ativas na Inbox e no Mission Control até a liquidação final.

### 3.6 Configurações

**Restrito a administradores**. Controle total da configuração e parâmetros globais da agência, organizado em 4 abas principais:

- **Aba Parâmetros Globais**:
  - Nome da agência, logotipo corporativo e cor primária (Branding)
  - Taxa de cancelamento padrão e prazo padrão de reembolso
  - E-mail de suporte e limite máximo de upload configurável (MB)
  - Parâmetros e testes de integração com a API Digisac
- **Aba Consultores**:
  - Lista completa com nome, e-mail, role (admin/consultor), status e indicador de participação em metas
  - Edição inline de role e alternador de ativar/desativar conta
  - Cadastro de novo consultor com criação de credencial no Supabase Auth e definição da flag `participa_metricas`
  - Modal de edição com troca de avatar, redefinição de senha e interruptor `🎯 Participa de Campanhas, Metas e KPIs`
  - **Governança de Métricas**: Usuários com `participa_metricas = false` são excluídos de rankings comerciais, metas de equipe e leaderboards de XP, mantendo o total financeiro da agência.
- **Aba Claudia (Triagem IA)** (`public.claudia_config` e `public.claudia_atendimentos`):
  - **Controle Mestre & Canais**: chave de 3 estados (`Desligada`, `Modo Homologação / Whitelist` e `Produção`), interruptores por canal (WhatsApp Digisac, Instagram DM, Comentários e Áudios) e janela de horário (`24/7` ou `Apenas Fora do Expediente`).
  - **Whitelist de Testes Direcionados**: lista de telefones E.164 e `@perfis` autorizados para validar o robô em ambiente real ignorando 100% dos clientes fora da lista, contando com chave para liberar travas durante os testes (`whitelist_ignorar_travas_teste`) e botão **`🔄 Liberar Sessões da Whitelist`** para reiniciar testes sem espera de cooldown.
  - **Tom de Fala, Limites & Guardrails**: seleção de estilo de voz (*Acolhedor*, *Consultivo/Executivo*, *Concierge Luxury*), mensagens editáveis, limite máximo de turnos por atendimento, trava contra pergunta de budget e invenção de preços, detecção automática de pós-venda, palavras-gatilho de transbordo humano e produtos não operados.
  - **Sincronização de Filas & Webhook Digisac (`claudia-webhook` e `claudia-followup-cron`)**: botão `🔍 Sincronizar Filas do Digisac` (`action: 'listDepartments'` em `digisac-proxy`) para vincular os departamentos de Triagem, Vendas e Pós-Venda; seletor de **Proteção Pós-Transferência** (`Desligado`, `Janela de Silêncio (Cooldown)` por telefone e `Trava por Departamento` no Digisac) para evitar reinício de triagem após mensagens de cortesia; Edge Function `claudia-webhook` recebendo `message.created` em tempo real (texto e áudio multimodal), aplicando trava de Whitelist, anti-loop para conta compartilhada, captura automática de anúncios **Meta Ads / Instagram Ads (`Click-to-WhatsApp`)** no campo `origem`, criação de orçamento e transferência de ticket no Digisac **exclusivamente para consultores ONLINE no Digisac no momento**; e Edge Function `claudia-followup-cron` executando lembretes de abandono (120 min), arquivamento/resgate (24h) e follow-up de proposta (48h) sem consumo de tokens de IA.
  - **Playground Simulador Interno**: chat de testes integrado à tela com inspetor de JSON em tempo real, cenários rápidos, simulação de handoff no Kanban (incluindo desmembramento de múltiplos destinos) e alternador entre **Simulador Local (Grátis)** e **IA Real (Gemini)** via Edge Function `claudia-ai` (`gemini-2.5-flash-lite`) com contador de tokens e custo estimado por sessão.
  - **Experiência no Kanban de Orçamentos & Handoff**: cards originados pela Claudia exibem o **Cheat Sheet** (ocasião, perfil de compra e observação), botão `📜 Histórico` com a conversa completa (`ClaudiaHistoricoModal`) e botão `🙋 Assumir` (`assumirAtendimentoHumano`) para pausar a IA imediatamente.
  - **Motor de Proteção & Roleta na Escala (`ClaudiaHandoffService`)**: bloqueia a IA para clientes com viagem ativa, identifica clientes históricos como `VIP / Recorrente` e distribui novos leads de forma balanceada entre os consultores escalados no dia (`escala_diaria`).
  - **Painel Executivo em Relatórios (`🤖 Claudia (Triagem IA)`)**: aba administrativa em Relatórios com KPIs de contatos triados, taxa de qualificação, curiosos filtrados, pós-venda transferidos, receita faturada vinculada e filtro para incluir ou ocultar atendimentos de teste/simulador.
- **Aba Importações**:
  - Área de upload drag-and-drop para arquivos CSV de chamados/oportunidades
  - Mapeador dinâmico De-Para de colunas e matching inteligente de atendentes
  - Preview visual em carrossel e salvamento em lote (Batch Insert)
- **Aba Automações & SLAs [NEW]**:
  - Regras de inatividade e cancelamento automático de orçamentos (dias)
  - SLAs operacionais de pré-embarque e pós-viagem
  - Automação de disparo eletrônico de pesquisas NPS e prazos de reembolsos

### 3.7 Quadro de Planejamento Interno (Todo Kanban)

**Standalone Kanban** (acessível via `todo.html`) para gestão de tarefas internas da equipe.

- 4 colunas padrão: Backlog, A Fazer, Em Progresso, Concluído
- CRUD completo de cartões com título, descrição, prazo, tag, prioridade, dono
- Filtro por prioridade e busca textual
- Gerenciamento de colunas (criar, renomear, excluir)
- Persistência em Supabase com fallback para localStorage
- Migração automática de dados locais para o banco
- Realtime multi-usuário
- Exportação/importação JSON do board

### 3.8 Navegação e UI Shell Premium

**Experiência visual e navegação avançada** em toda a interface do sistema.

- **Pesquisa Global Unificada & Modo Co-Piloto (Balcão) [UPDATED]**:
  - Campo de busca global ultra-rápido no topo da tela com atalho de teclado (`/`) e debounce inteligente de 250ms.
  - **Filtro Direto em Tela (Enter ou Clique na Lupa)**: Quando o usuário estiver nas telas de **Viagens (Dashboard)**, **Orçamentos** ou **Reembolsos**, pressionar `ENTER` no campo de busca ou clicar no botão da **Lupa** aplica o filtro imediatamente na listagem/quadro da tela atual, sincronizando os campos locais e ocultando o dropdown de sugestões.
  - **Suspensão Inteligente de Mês Corrente**: Durante a busca ativa via filtro, a restrição de mês corrente é automaticamente suspensa para encontrar registros em qualquer período do histórico da agência, sendo restaurada assim que a busca é limpa.
  - **Limpeza Sincronizada (✕)**: Clicar no botão limpar da busca global remove o filtro da tela atual e restaura a visualização completa de dados.
  - **Pesquisa Multicritério em Tempo Real**: Consulta instantaneamente tabelas de `clientes` (nome, CPF, telefone, e-mail), `viagens` (código de referência `VIA-...`, localizador da viagem, produtos de voo, hotel, cruzeiro e transfers) e `orcamentos` (código de referência `ORC-...`, destino, propostas e contatos).
  - **Isolamento Estrito por Cliente & Fim do Vazamento de Dados [NEW]**: As subqueries de viagens e orçamentos implementam cláusula mandatória `v.cliente_id = c.id` e `o.cliente_id = c.id`. Isso garante que cada card de cliente exiba exclusivamente o seu próprio histórico operacional (ex: clientes com 2 viagens e 1 orçamento mostram rigorosamente 2 viagens e 1 orçamento), eliminando a cláusula `OR` anterior que agregava viagens e orçamentos de outros passageiros em todos os resultados.
  - **Agrupamento Inteligente Condensado (Acordeão)**: Os resultados são consolidados por cliente em cards compactos com contadores (`✈️ X Viagens · 📋 Y Orçamentos`). Para buscas com múltiplos resultados, os grupos iniciam colapsados para economizar espaço em tela.
  - **Alternador Global de Expansão**: Botão `[Expandir Todos / Recolher Todos]` no cabeçalho dos resultados para alternar a visualização completa com 1 clique.
  - **Desambiguação Visual por Datas**: Cada viagem exibe o período formatado (`🗓️ 15/10/2026 a 25/10/2026` ou `🗓️ Ida: 15/10/2026`) junto ao status e consultor responsável; cada orçamento exibe a data de cadastro (`📅 12/09/2026`) com o valor total (`R$ ...`).
  - **Atendimento de Balcão em 1-Clique**: Botão `Atender 🤝` abre a ficha instantaneamente e dispara notificação automática no Inbox do consultor titular (`EscalaService`).
- **Barra Lateral (Sidebar) Colapsável**:
  - Permite ocultar rótulos textuais e encolher a barra lateral para uma coluna estreita de ícones (`md:w-20`), ampliando significativamente a área de trabalho útil para visualização das colunas Kanban e tabelas de dados.
  - **Persistência de Estado**: O estado colapsado é salvo automaticamente em `localStorage` (`"paxflow-sidebar-collapsed"`), garantindo que a preferência do consultor seja mantida em futuros acessos.
  - **Responsividade Adaptativa**: Transições CSS animadas ocultam elementos textuais e centralizam ícones e fotos de perfil de forma totalmente orgânica.
- **Campos de Busca com Lupa Vetorial**:
  - Depreciação do antigo emoji de lupa `🔍`, substituído por um ícone vetorial minimalista em formato SVG.
  - O ícone está posicionado de forma absoluta e perfeitamente centrado verticalmente no campo (`absolute inset-y-0 left-0 flex items-center`), garantindo harmonia estética profissional de nível corporativo em todas as listagens (Dashboard, Orçamentos, Clientes e Reembolsos).
- **Responsividade Coesa do Cabeçalho**:
  - Ajustes avançados de alinhamento em telas médias e compactas para evitar quebra desalinhada de caixas de busca e botões primários.

### 3.9 Sistema de Gamificação e Perfis

**Mecânica de engajamento baseada em conformidade e boas práticas operacionais**, integrando o progresso do consultor diretamente às ações do CRM, prospecção e pós-venda.

- **Evolução de Níveis e Patentes**:
  - O XP (Experiência) recompensa preenchimentos e processos corretos no sistema, calculados através de patentes: Mochileiro (Níveis 1-4), Explorador (Níveis 5-9), Navegador (Níveis 10-14), Guia de Elite (Níveis 15-19) e Embaixador do Turismo (Níveis 20+).
  - Curva de XP: Progressão baseada no nível do usuário, calculada e recalculada automaticamente por triggers do banco de dados (PL/pgSQL) ao lançar logs na tabela `public.profiles_xp_logs`.
- **Mural de Medalhas (Badges) e Celebrações Globais Coletivas**:
  - 14 conquistas exclusivas que cobrem diferentes categorias operacionais (como Mestre dos Prazos, Organizador Implacável, Mestre dos Vouchers, Guardião do Reembolso, Caçador de Oportunidades, etc.).
  - Exibidas no modal "Meu Perfil" em formato de grade interativa. Medalhas não conquistadas são exibidas em escala de cinza e com opacidade reduzida, com Tooltips flutuantes (puramente em CSS Tailwind) que revelam o nome e os requisitos de desbloqueio ao passar o mouse.
  - **Celebração em Tempo Real na Agência (Realtime Coletivo)**: Quando qualquer consultor bate uma meta ou recebe uma medalha, o evento é gravado na tabela `gamification_celebrations` e transmitido para todos os clientes online via Supabase Realtime, disparando confetes, som triunfal (Web Audio API) e o modal de conquista coletiva com o nome do consultor.
  - **Fila de Celebrações Pendentes (Zero-LocalStorage)**: Usuários que estavam offline no momento da conquista têm suas pendências recuperadas através do cruzamento com `gamification_celebration_views` nas últimas 48h, sendo exibidas no próximo login.
  - **Exibição Contínua de Campanhas Atingidas**: Campanhas cuja meta foi batida continuam visíveis na barra lateral e no perfil até o término da vigência (`data_fim >= hoje`), destacadas com o status `100% • Meta Atingida! 🏆` em tons esmeralda/dourado.
- **Sincronização em Tempo Real via Supabase Realtime**:
  - Inscrição reativa em tempo real (WebSockets) nas tabelas `profiles` e `gamification_celebrations`. Qualquer alteração no XP ou nova comemoração de meta atualiza instantaneamente a interface de todos os usuários conectados sem necessidade de recarregar a página.
- **Visualização de XP na Sidebar**:
  - O avatar na barra lateral é envolto por um anel circular dinâmico SVG que se preenche com base na porcentagem de XP para o próximo nível, acompanhado por um badge numérico flutuante do nível atual e patente exibida abaixo do nome do consultor.
- **Comemorações e Efeitos Visuais/Sonoros**:
  - **Level Up e Conquistas de Metas:** Dispara animações de confete (`canvas-confetti` carregado sob demanda via CDN) e sintetiza acordes musicais em tempo real usando a API nativa Web Audio API (sem carregar arquivos de áudio externos), abrindo também um modal glassmorphic premium em 3D.
- **Self-Service de Fotos de Perfil (Supabase Storage)**:
  - Integração direta com o bucket público `avatars` no Supabase Storage. O consultor pode subir sua própria foto a partir do modal de perfil.
  - **Compactação automática Canvas API:** Antes de enviar a imagem, o frontend a redimensiona para um quadrado perfeito de `200x200px` e a comprime para JPEG (qualidade 0.85), transformando arquivos pesados em blobs levíssimos de <50KB para economizar recursos e garantir carregamento instantâneo.
  - **Segurança (RLS):** Política de RLS restrita que permite uploads e escrita somente se a subpasta corresponder ao `UUID` do próprio usuário logado (`auth.uid()`).

### 3.10 Módulo de Cadastros

**Módulo exclusivo para administradores** (`src/pages/Cadastros.ts`) voltado ao cadastro e controle operacional da agência. Concentra as abas de **Tipos de Produtos**, **Destinos**, **Formas de Recebimento**, **Modelos de Mensagem** (seção 3.17) e **Campanhas & Metas** (seção 3.18).

- **Definição de Tipos Customizados**: Possibilita criar registros dinâmicos de produtos (ex: "Passagem Aérea", "Cruzeiro", "Seguro Viagem", "Aluguel de Carro") determinando cores de exibição, ícones visuais estilizados e metadados.
- **Campos Extras Dinâmicos**: Permite associar campos adicionais personalizados a cada tipo de produto, que aparecem automaticamente na tela de detalhes da viagem quando esse produto é adicionado.
- **Gestão Centralizada de Destinos [NEW]**: Aba administrativa dedicada a cadastrar e padronizar os destinos de viagem (cidade/país).
  - Restrito a administradores (RLS no Supabase).
  - Listagem com paginação e busca rápida.
  - Carga inicial automatizada de 188 destinos turísticos pré-higienizados.
  - Resguardo de histórico legado: destinos antigos inconsistentes são rotulados com o prefixo `ARRUMAR | [original]` para higienização manual posterior pelos gestores.
- **Gestão de Formas de Recebimento**: Aba na central de cadastros.
  - Cadastro dos tipos de recebimento acordados com os clientes (ex: "Cartão de Crédito", "Pix", "Boleto").
  - Formulário contendo nome do tipo de recebimento, seleção intuitiva de emoji/ícone em grid, botão de ativação/desativação e edição direta.
- **Gestão de Origens de Lead [NEW]**: Aba dedicada ao gerenciamento dinâmico dos canais de captação comercial da agência (ex: WhatsApp, Instagram, Indicação, Google, Site, Loja, Feiras, TikTok, etc.).
  - Cadastro com seletor de emojis/ícones visuais e ordenação flexível.
  - Mecanismo de **Soft-Delete / Ativação**: canais inativados deixam de aparecer como opção em novos orçamentos, mas continuam íntegros nos orçamentos históricos e relatórios de inteligência.
  - **Prevenção contra Exclusão Acidental**: o sistema trava a exclusão definitiva caso a origem já tenha sido utilizada em orçamentos cadastrados, orientando o gestor a utilizar a desativação.
  - **Valores Pré-Definidos**: Suporte aos canais padrão de origem (`ORIGENS_LEAD_PADRAO`) para inicialização de novas contas.
- **Identidade de Cabeçalho Unificada**: O design e as transições do cabeçalho herdam o mesmo padrão premium das páginas operacionais, exibindo badges de identificação e descrições formatadas.

### 3.11 Localização de Erros e Tradutor Global (I18n)

**Sistema global de interceptação e mapeamento de mensagens** (`src/utils/errorTranslator.ts`) para consistência linguística e melhor usabilidade.

- **Tradução Automática de Backend**: Traduz mensagens técnicas e de sistema em inglês provenientes do Supabase (Auth, RLS, banco de dados PostgreSQL, storage ou falhas de rede) para o Português do Brasil.
- **Centralização via Window**: A função de tradução fica disponível de forma global no objeto `window` e é invocada automaticamente ao exibir Toasts de sucesso/erro e diálogos de alerta da plataforma.

### 3.12 Dashboard de Resultados (Analytics) e Relatórios Gerenciais

**Painel consolidado de inteligência de negócios e auditoria de equipe** (`src/pages/ComercialDashboard.ts` e `src/pages/Relatorios.ts`) focado em fornecer métricas financeiras, taxa de conversão, auditoria de fornecedores e acompanhamento de equipe de forma visual, reativa e offline.

- **Painel Geral de Relatórios (Abas Estratégicas de Auditoria)**:
  - **1. Desempenho e Produtividade**: Rastreia orçamentos abertos, aceitos, taxa de conversão e tempo de fechamento médio. Exibe ranking de consultores em gráfico de barras SVG.
  - **3. Faturamento e Rentabilidade [UPDATED]**: Exibe faturamento bruto, taxas, comissões de produtos, markup, RAV líquido (com retenção de 12%) e rentabilidade total real distribuídos por linha de serviço (aéreo, hospedagem, cruzeiro, seguro, etc.).
    - **Filtro Dinâmico por Produto**: Permite isolar o relatório para um produto específico cadastrado (ex: `AÉREO OPERADORA`, `HOTEL`, `CRUZEIRO`, etc.) ou visualizar o consolidado global ("Todos os Produtos"), recalculando instantaneamente todos os KPIs de topo e a tabela discriminada.
    - **Filtro de RAV (<> 0)**: Permite auditar com precisão receitas que possuem Remuneração Adicional de Venda (`⚡ Apenas com RAV (RAV <> 0)`), isolar produtos sem RAV (`Sem RAV (RAV = 0)`) ou visualizar todas as linhas (`Todos`), refletindo de imediato nos totais consolidados e na exportação CSV.
  - **4. Recebimentos & Auditoria Operacional [UPDATED]**: Auditoria analítica de quitação por Localizador (LOC) e meios de pagamento cadastrados (Pix, Cartão, Boleto, etc.). Conta com **Drilldown Interativo em 1-Clique** nas barras de meios de pagamento e botão **Extrato Completo ↗**, abrindo o modal analítico de extrato detalhado com mapeamento de produtos vinculados aos LOCs, filtros dinâmicos por consultor e busca em tempo real, além de exportação completa para planilha CSV. O modal conta com arquitetura de alta densidade (`max-w-[96vw] xl:max-w-7xl` e `max-h-[94vh]`), eliminando cortes horizontais em monitores convencionais e garantindo visibilidade nativa de todas as 7 colunas (incluindo `Valor Pago` e ação `Abrir ↗`).
  - **5. Metas & Campanhas Comerciais [UPDATED]**: Acompanhamento executivo e ranking de equipe para metas financeiras e campanhas de incentivo (ativas, passadas e futuras). Suporta 4 métricas analíticas: Faturamento Bruto (R$), Rentabilidade / Lucro (R$), Quantidade de Orçamentos Criados (Unidades, ex: campanha de 40 orçamentos cadastrados) e Quantidade de Vendas Fechadas (Unidades).
    - **KPIs Executivos Inteligentes & Proporcionais**:
      - _Meta Global de Loja_: O alvo e o percentual de progresso são calculados diretamente sobre a capacidade total unificada da agência (`totalAgencia / valorMetaLoja`).
      - _Campanhas e Metas Individuais_: O alvo exibido destaca o valor individual por consultor e a capacidade consolidada da equipe (`alvoConsultor * totalConsultores`). O percentual de progresso reflete fielmente o avanço da equipe como um todo em direção ao potencial global da campanha, sem mascarar 100% caso nenhum consultor tenha atingido a faixa individual.
    - Inclui projeções de faixas (Bronze, Prata, Ouro) e **Auditoria Analítica em 1-Clique (`🔍 Auditar`)** com drilldown direto nos orçamentos ou vendas que compõem o resultado do consultor.
  - **6. Fuga de Receita e Perdas**: Donut chart SVG dinâmico exibindo perdas percentuais classificadas por motivos de desistência (preço, concorrência, etc.).
  - **7. Previsão de Fechamentos (Weighted Pipeline)**: Cálculo estatístico local que pondera o faturamento previsto do pipeline em aberto (solicitado = 15%, andamento = 45%, aguardando = 75%) e estima embarques iminentes.
  - **8. Qualidade de Fornecedores e Incidentes**: Tabulação de reembolsos, volume vendido e score de risco por fornecedor.
  - **9. Origem de Leads e Eficiência de Funil [UPDATED]**: Matriz analítica de canais de captação (WhatsApp, Instagram, Indicação, Google, Site, Outros) com gráfico de share percentual e tabela de desempenho:
    - **Coluna de Rentabilidade Real**: Posicionada estrategicamente entre _Faturamento Realizado_ e _Tíquete Médio_, permitindo visualizar a rentabilidade líquida total gerada por cada canal comercial (considerando comissão, markup e 88% da RAV dos produtos de viagens vinculadas).
    - **Métricas Completas por Canal**: Origem, Total de Leads, Ganhos, Conversão %, Faturamento Realizado, Rentabilidade e Tíquete Médio.
    - **Exportação CSV Sincronizada**: O download de planilha (.csv compatível com Excel) exporta a coluna de Rentabilidade na mesma disposição tabular.
- **Seção "⭐ Mais Acessados" & Matriz Estrita de Permissões por Perfil [NEW]**:
  - **Atalhos Nobre no Topo ("⭐ Mais Acessados")**: Exibido no topo do menu lateral, na mini-bar e no seletor mobile com atalhos de 1 clique para **Relatório de Embarque** e **Faturamento**.
  - **Isolamento Estrito do Perfil Consultor**: Consultores visualizam exclusivamente 5 relatórios filtrados para a própria carteira (*Metas & Campanhas*, *Faturamento*, *Desistências & Perdas*, *Pesquisa de Satisfação NPS* e *Relatório de Embarque*), enquanto administradores possuem acesso irrestrito a toda a matriz gerencial da agência.
- **Segurança de Acesso (RLS local)**: Consultores comuns têm visão bloqueada a seu próprio ID (o filtro é desativado). Apenas administradores auditam o consolidado e selecionam qualquer consultor da agência.
- **Exportação e PDF**: Geração de arquivo **CSV** Excel compatível e folha de estilos de impressão `@media print` que esconde barras de navegação e filtros, permitindo salvar relatórios como PDFs corporativos limpos.
- **KPIs Financeiros de Caixa**:
  - **Faturamento Realizado [UPDATED]**: Agora calculado com precisão absoluta de faturamento real. O cálculo considera todas as vendas convertidas e as criadas diretamente na aba Viagens, com base no campo **Data Financeiro** do registro (caindo para a data de criação como fallback).
  - **Pipeline Ativo**: Soma de propostas comerciais abertas e orçamentos em andamento.
  - **Gap de Desistência**: Caixa potencial perdido em negociações não concluídas (desistências).
  - **Conversão Comercial**: Porcentagem reativa de orçamentos aceitos em relação aos decididos.
- **Gráficos Dinâmicos Reativos**:
  - **Donut Chart (SVG Nativo)**: Visualiza a distribuição proporcional do caixa total entre realizado, pipeline e perdas.
  - **Funil de Conversão**: Barra de progressão visual do fluxo de leads, da captação ao fechamento.
- **Performance de Consultores (Admin)**:
  - Tabela consolidada com dados de performance individual da equipe, exibindo o número de propostas, taxa de conversão individual, ticket médio e volume vendido (alinhado em tempo real com as vendas diretas).
- **Precisão Temporal & Sincronização [UPDATED]**:
  - **Tratamento de Timezone**: O motor de datas analisa strings date-only (`YYYY-MM-DD`) em fuso horário local (`T00:00:00`), eliminando distorções causadas pelo desvio UTC que anteriormente moviam vendas criadas no início do mês para o mês anterior.
  - **Sincronização em Tempo Real Inter-Abas**: O ouvinte de sincronização local (`StorageEvent`) agora escuta a chave `paxflow-viagens-local`. Ao adicionar ou editar uma viagem na aba de Viagens, o Dashboard Comercial se atualiza instantaneamente no navegador (mesmo sem recarregamento manual).

### 3.13 Sistema de Comentários, Notas, Menções e Agendamento Automático

**Mecanismo colaborativo integrado** (`src/services/comments.ts`) que permite a comunicação contextualizada entre consultores dentro de orçamentos, viagens e produtos.

- **Notas de Negociação e Operação**:
  - Inserção de anotações e feedback rústico com formatação e data/hora.
  - CRUD de comentários onde o autor possui direito de remoção nativa.
- **Agendamento Integrado (Visual e Texto)**:
  - **Painel Visual e Rodapé Unificado**: O painel de agendamento fica posicionado organicamente entre o campo de texto e o rodapé de ações, evitando desconexão visual. O botão de ação altera dinamicamente entre `Enviar Nota` e `Enviar Nota e Agendar`.
  - **Parser Inteligente de Datas (`parseSmartDate`)**: Aceita entradas de data flexíveis, eliminando descarte silencioso:
    - Entrada por dia simples (ex: `27`): normaliza automaticamente para o mês e ano correntes.
    - Entrada por dia e mês (ex: `27/09`): completa com o ano corrente.
    - Formato completo brasileiro (`27/09/2026`) ou ISO (`2026-09-27`), com validação rigorosa de dias válidos no calendário e seletor nativo de calendário embutido.
  - **Agendamento Autônomo (Nota Opcional)**: Se o consultor abre o painel de agendamento e submete sem digitar uma nota, o sistema gera automaticamente uma nota descritiva (`📅 Lembrete agendado para [Nome] em [DD/MM/AAAA] ([Período])`), preservando o histórico cronológico do item.
  - **Comments Text Parser (Regex)**: Scanner de linguagem natural que varre os comentários em busca de menções a consultores (`@Amanda`) seguidos por data (`20/08/2026`, `27/09` ou `dia 27`) e período opcional (`tarde`, `manha`, `noite`). Ao identificar o padrão, cria o lembrete no calendário e Inbox automaticamente.
  - **Sincronização em Tempo Real e Feedback Visual**: Ao gravar o agendamento no Supabase, despacha os eventos `paxflow-inbox-updated` e `paxflow-reminders-updated`, atualizando o Inbox e o Calendário sem necessidade de reload, além de exibir feedback via Toast e destacar notas agendadas com a tag `📅 Lembrete Agendado`.
- **Autocomplete de Menções com `@`**:
  - Dropdown dinâmico que filtra a lista de consultores ativos à medida que o usuário digita `@`.
  - Inserção amigável do nome selecionado e destaque estilizado em badges HSL/Tailwind no texto.
- **Triggers de Notificação de Menção**:
  - Triggers integrados que processam o texto do comentário em busca de menções e geram registros na tabela `notificacoes` para os consultores citados, alimentando seus painéis de Inbox em tempo real.
- **Modal de Notas de Produto Standalone**:
  - Popup isolado que permite associar anotações técnicas e notas operacionais a produtos específicos dentro de uma viagem.

### 3.14 Exclusão Administrativa e Políticas de Delegação (RBAC)

**Módulo de governança e segurança de dados** com restrição estrita baseada em permissões de perfil corporativo.

- **Role-Based Access Control (RBAC)**:
  - Acesso restrito e exclusivo a usuários de perfil `admin` para ações destrutivas no sistema. Consultores sem privilégios têm os botões de exclusão ocultados ou desativados em toda a interface.
- **Interface de Deleção Segura**:
  - Exclusão com confirmações visuais utilizando popups de diálogo (`showCustomConfirm`) para evitar cliques acidentais.
  - Cobertura em todos os componentes-chave: Clientes, Viagens (Vendas), Orçamentos, Reembolsos e Mensagens de Inbox.
- **Integridade Referencial em Cascata**:
  - O backend e as políticas SQL realizam a limpeza de registros filhos associados (ex: ao excluir uma Viagem, remove os produtos relacionados; ao excluir um Orçamento, trata logs e propostas vinculadas) garantindo estabilidade do banco de dados.

### 3.15 Itinerário Digital Interativo Público

**Visualização externa e mobile-first** projetada para o cliente final da agência acompanhar o andamento operacional de sua viagem de forma anônima e descomplicada.

- **Navegação Sem Autenticação**: O passageiro acessa sua visualização diretamente através de links seguros contendo o hash da rota e o identificador único da viagem (`#itinerario?id=UUID`), eliminando barreiras de login.
- **Estrutura de Linha do Tempo (Cronograma)**: Exibe a lista completa de serviços contratados (vôos, hotéis, traslados) agrupados e ordenados por data em cartões elegantes e responsivos.
- **Contagem Regressiva Interativa**: Um cronômetro reativo no topo do cabeçalho que calcula dias, horas e minutos restantes para o início da viagem.
- **Segurança de Dados via RPC**: O carregamento é alimentado por uma procedure PostgreSQL (`obter_itinerario_publico`) com privilégios `SECURITY DEFINER`, que restringe a consulta pública apenas aos dados operacionais necessários (datas, localizadores, fornecedores e nomes dos passageiros), omitindo informações confidenciais (comissões, faturamento, markups e dados de outros clientes).

### 3.16 Pesquisa NPS Pós-Viagem Pública

**Mecanismo público de coleta de feedbacks de satisfação** (Net Promoter Score) integrado aos fluxos de automação pós-viagem da agência.

- **Coleta Simplificada**: Acessível pelo link seguro de hash `#feedback?id=UUID`. O passageiro avalia o atendimento geral e a experiência de 0 a 10 com cliques rápidos e pode deixar comentários opcionais.
- **Segurança e Privacidade**: Protegido por políticas RLS no banco de dados que admitem inserção pública e anônima mas bloqueiam qualquer consulta externa às avaliações de outros clientes.
- **Armazenamento Centralizado**: As notas alimentam a tabela `feedbacks_nps`, permitindo futuras análises estatísticas automáticas.

### 3.17 Hub de Modelos de Mensagens (WhatsApp)

**Central de automação de correspondências de WhatsApp**, acessível pela aba "Modelos de Mensagem" dentro do menu **Cadastros**, permitindo que consultores enviem mensagens padronizadas em segundos com dados reativos.

- **Gestão de Modelos (CRUD)**: Administradores gerenciam a base de templates (título, descrição, conteúdo e variáveis suportadas) diretamente na aba dedicada no módulo **Cadastros** do app.
- **Preview de Variáveis Reativo**: Modal de disparo que exibe em tempo real o texto final formatado ao substituir tags dinâmicas como `{{cliente}}`, `{{destino}}`, `{{localizador}}`, `{{link_itinerario}}` e `{{link_feedback}}` com base no contexto selecionado.
- **Atalhos Rápidos na Interface**: Botões de WhatsApp incorporados diretamente na linha de viagens do Dashboard, nos perfis de clientes e nos cards do Kanban de Orçamentos, permitindo inicializar o contato instantaneamente.
- **Gamificação Integrada**: O envio de uma mensagem utilizando o hub de templates recompensa o consultor ativo com **+10 XP** no sistema de patentes.

### 3.18 Campanhas de Vendas & Leaderboard

**Mecanismo de engajamento interno**, acessível pela aba "Campanhas & Metas" dentro do menu **Cadastros**, projetado para motivar a equipe de consultores através de competição saudável por ranking de performance.

- **Leaderboard Unificado**: Exibe o ranking em tempo real de todos os consultores cadastrados na agência ordenados de forma decrescente por XP acumulado.
- **Aba de Campanhas & Metas**: Inserida no modal "Meu Perfil", permitindo que os consultores vejam sua posição atualizada frente aos colegas e acompanhem as campanhas de incentivo ativas.

### 3.19 Códigos de Referência Internos Sequenciais (ORC, VIA, RBS, CLI)

**Sistema unificado de codificação legível** para agilizar a identificação de itens chave na operação cotidiana, reduzindo a dependência de identificadores complexos (como UUIDs de banco de dados).

- **Mapeamento de Prefixos**:
  - `CLI-` para Clientes (ex: `CLI-0012`)
  - `ORC-` para Orçamentos (ex: `ORC-0402`)
  - `VIA-` para Viagens/Vendas (ex: `VIA-0118`)
  - `RBS-` para Reembolsos (ex: `RBS-0091`)
- **Geração e Integridade**: Os códigos são gerados de forma atômica no banco de dados (PostgreSQL) usando sequências dedicadas e colunas geradas (`lpad` para 4 dígitos), garantindo exclusividade absoluta e ordem cronológica impecável.
- **Pesquisa Omnipresente**: Permite localizar instantaneamente registros digitando o número sequencial simples ou a referência inteira nas caixas de busca de Clientes, Orçamentos, Viagens e Reembolsos.
- **Badges Visuais**: Exibidos em posições estratégicas na UI (tabelas, cabeçalhos de modais e cartões de Kanbans) para rápida visualização e citação direta.

### 3.20 Validação Automatizada de Viagens e Conferência de Processos

**Mecanismo de governança financeira e de workflow** projetado para certificar a completude das viagens operadas na agência.

- **Conferência Financeira por LOC**: Exige que cada produto/serviço possua seu código de reserva (LOC) exclusivo. A conferência (exclusiva do perfil admin) audita a quitação por Formas de Recebimento cadastradas e trava modificações caso existam pendências de faturamento.
- **Conferência de Processo**: Trava dados cadastrais sensíveis da viagem contra alterações indevidas (permitindo apenas a edição de status, controle de anexos e comentários colaborativos).
- **Trava de Transição de Status**: A movimentação de viagens a partir do estágio 'Fechado' requer saldo líquido zerado e detalhamento completo de custos de fornecedor (Tarifa + Taxa + Comissão = Valor de Venda do produto).
- **Filtros Rápidos no Dashboard**: Painel de visualização com filtros dedicados por status de conferência (Financieramente Conferido, Processo Conferido, Completo, Pendente).

### 3.21 Configurações de Identidade Visual (White-Label Branding)

**Ferramenta de personalização estética e de marca** que permite às agências parceiras remover o logotipo padrão do PaxFlow e estabelecer sua própria identidade corporativa nas interfaces públicas de atendimento.

- **Definição de Cor Primária**: Seletor de cor hexadecimal dinâmico integrado às configurações. A cor escolhida altera automaticamente botões, badges, links e realces de estilo de todas as visualizações externas do passageiro.
- **Upload de Logotipo com Redimensionamento**: Upload de imagem com compressão integrada no navegador via Canvas. Garante que os logotipos sejam ajustados e mantidos sob limites ideais de peso antes de serem persistidos no Supabase Storage.
- **Páginas Públicas customizadas**: O Itinerário Digital e o formulário de Pesquisa NPS passam a exibir o logotipo oficial e a paleta de cores da agência, aumentando a credibilidade e a percepção de valor do cliente final.

### 3.22 Alertas Automatizados de Pré-Embarque e Pós-Viagem NPS

**Automações integradas à Caixa de Entrada (Inbox) e ao Dashboard** focadas em mitigar falhas de comunicação operacional, eliminar perdas de prazo e assegurar a coleta contínua de pesquisas de satisfação pós-venda.

- **Janela Dinâmica de SLA Baseada em Configuração Global**:
  - Os prazos de alerta deixaram de usar limites rígidos em código e agora respeitam rigorosamente os **Parâmetros de SLAs & Prazos Automáticos** da agência (`global_settings.sla_pre_embarque_dias` e `global_settings.sla_pos_viagem_dias`).
  - Cada agência pode definir sua antecedência ideal de pré-embarque (ex: 7, 5 ou 3 dias) e a janela de pós-viagem (ex: 2 a 15 dias).
- **Unificação com o Motor de Embarques (`ContatosEmbarqueService`)**:
  - O Inbox agora utiliza exatamente o mesmo motor analítico do Relatório de Embarques (`ContatosEmbarqueService.obterEmbarquesViagem`).
  - Todos os trechos aéreos, voos, conexões e bilhetes cadastrados em `produtos_viagem` (independente da categoria do produto conter "AÉREO", "VOO", "PASSAGEM" ou apenas trechos preenchidos) são rastreados com precisão de data e hora.
  - Para viagens terrestres, cruzeiros ou hospedagem sem trechos aéreos, o sistema calcula a data a partir de `data_ida`/`data_volta`.
- **Suporte Pleno a Parcerias e Divisões de Venda**:
  - Os alertas de Pré-Embarque e Pós-Viagem no Inbox são gerados tanto para o consultor titular (`viagens.consultor_id`) quanto para os consultores parceiros cadastrados na divisão de venda (`viagens_divisoes`).
- **Transição Automática de Status (`pos_venda` ➔ `pre_embarque`)**:
  - Viagens com pagamentos validados que estejam no status `pos_venda` passam a ser auditadas pelo motor de SLA (`DashboardFilterEngine.checkSLA`).
  - Ao entrar na janela configurada de pré-embarque (`diasParaEmbarque <= slaPreEmbarqueDias`), o PaxFlow atualiza automaticamente o status da viagem de `pos_venda` para `pre_embarque` no Supabase e aciona os alertas no Inbox e no Dashboard, garantindo que nenhum cliente embarque sem atendimento prévio.
- **Resolução Estrita de Histórico no Digisac / WhatsApp**:
  - A integração com a API do Digisac realiza a resolução prévia do ID do contato (`GET /api/v1/contacts?where[data.number][$iLike]=...`) antes de consultar o histórico, filtrando as mensagens unicamente por `contactId`. Isso elimina de forma definitiva qualquer risco de exibição de conversas de terceiros ou dados aleatórios na interface.
- **Integração Imediata via WhatsApp**: Cada card de alerta contém uma ação de um clique para **Enviar Mensagem**, que carrega o modelo do WhatsApp correspondente pré-preenchido e com o link personalizado da viagem.

### 3.23 Métricas Avançadas de Performance, Rendimento de Equipe & Console de Pacing

**Painel analítico detalhado e console comparativo executivo** integrado ao Dashboard Comercial (`#comercial`) para permitir que a diretoria, gestores e consultores tenham visibilidade completa sobre o ritmo de vendas, pacing e eficiência comercial.

- **Toggle de Modo de Visualização (`📊 Visão Mensal` ⇄ `⚡ Console Comparativo`)**:
  - Permite alternar instantaneamente entre a visão de competência do mês corrente e o módulo analítico de comparação de períodos.
- **Presets de Ritmo (Pacing) Pré-Calibrados**:
  - `📅 Mês até hoje vs. Mês Anterior (mesmo dia)`: Compara a receita acumulada do dia 1 até a data atual contra o mesmo intervalo homólogo do mês passado (MoM Same-Period).
  - `🗓️ Mês até hoje vs. Mesmo Mês do Ano Passado`: Mede o crescimento anualizado do mesmo período (YoY Same-Period).
  - `📈 Trimestre até hoje vs. Média do Trimestre`: Compara o ritmo acumulado do trimestre corrente em relação aos períodos trimestrais anteriores (QTD).
  - `🛠️ Intervalo Customizado Livre`: Permite que o operador informe datas personalizadas de De/Até para o período base e o período comparativo.
- **Critério Estrito de Data de Vendas**:
  - As vendas são apuradas **exclusivamente com base na data de confirmação financeira (`data_financeiro`)**, sem fallbacks silenciosos ou mascaramento de datas.
- **Gráfico Interativo de Ritmo Acumulado Diário (Curva S de Pacing)**:
  - Desenvolvido em SVG nativo responsivo de alta performance (sem bibliotecas externas pesadas).
  - Exibe 4 curvas comparativas: **Período Atual até hoje** (linha sólida índigo com área preenchida), **Período Anterior no mesmo corte** (linha tracejada slate), **Benchmark de Fechamento Total do período anterior** (linha pontilhada slate) e **Projeção Linear de Fechamento / Run-Rate** (linha pontilhada esmeralda).
  - Círculos interativos em hover/touch exibindo a data, o faturamento do dia e o acumulado até aquele momento.
- **Tabela de Desempenho da Equipe com Rateio Proporcional de Vendas em Parceria**:
  - Em vendas com múltiplos consultores registrados em `viagens_divisoes`, o faturamento, a quantidade de viagens e a rentabilidade líquida são rateados estritamente conforme o percentual cadastrado (ex: 50/50 credita metade para cada um).
  - A soma individual dos consultores bate com 100% de exatidão matemática com o total faturado da loja.
  - Colunas: Consultor, Vendas Atual (R$ e Qtd), Vendas Anterior (R$ e Qtd), Variação (Δ R$ e Δ%), Rentabilidade Líquida Total (`Comissão + Markup + 88% RAV`), Margem Média %, Volume e Conversão de Orçamentos da Safra, e Share (%) da Loja.
  - Linha destacada de **Totais da Loja** no rodapé.
- **Controle de Acesso e Níveis de Privacidade (RBAC)**:
  - **Administradores**: Acesso integral ao consolidado da agência, seletor de equipe e ranking completo do time.
  - **Consultores**: Modo focado em auto-gestão, visualizando exclusivamente seus próprios KPIs, sua própria Curva S e histórico individual, preservando o sigilo dos números dos colegas.
- **Compatibilidade Mobile & Telas Compactas**:
  - Grid de KPIs em 2 colunas no celular.
  - Gráfico com ticks espaçados e touch tooltip.
  - Tabela com rolagem horizontal defensiva (`scroll-indicator-fade`) e toggle opcional para visualização em **Cartões de Consultor Mobile**.
- **Exportação e Relatório Executivo**:
  - Exportação em planilha CSV formatada para Excel Brasil (UTF-8 com BOM e ponto-e-vírgula `;`).
  - Suporte completo a impressão limpa de relatórios em PDF (`@media print`), ocultando menus laterais e barras de navegação.

### 3.24 Central Administrativa de Escala de Funcionários

**Módulo completo de gestão de turnos e folgas da equipe de vendas** (`src/pages/Inbox.ts`, `src/services/escalaService.ts`) integrado como uma nova aba no Inbox do PaxFlow (inspiração Agatur).

- **Grade Mensal Interativa com Sticky Column**:
  - Exibe a lista de consultores da agência com nomes fixados à esquerda (`sticky column`), enquanto os dias 1 a 31 do mês rolam horizontalmente com destaque visual para o dia atual ("Hoje").
  - Identificação de turnos por legendas de cores exclusivas: `10-17` (verde), `12-19` (azul claro), `14-21` (laranja), `15-22` (vermelho), `Folga` (amarelo), `Férias` (cinza), `Reunião` (roxo) e `F` (off).
- **Controle de Acesso Diferenciado (RBAC)**:
  - **Administradores**: Acesso total para alterar turnos de qualquer dia/funcionário (selecionando presets ou digitando texto/observação customizada), editar saldos do Banco de Folgas, adicionar treinamentos e aprovar/recusar solicitações de troca.
  - **Consultores**: Visualização da escala inteira da equipe e botão dedicado para **Solicitar Troca de Turno** ou **Solicitar Folga/Férias**.
- **Fluxo de Aceite Duplo e Aprovação no Inbox**:
  - Solicitação de troca criada pelo Consultor A gera um card de notificação no Inbox do Consultor B.
  - Após o aceite do colega, a solicitação é encaminhada ao Inbox do Administrador para aprovação final.
  - Ao aprovar, o PaxFlow atualiza automaticamente as células dos turnos da escala no mês selecionado e notifica ambos.
- **Banco de Folgas & Agenda de Treinamentos/Eventos**:
  - Painel com saldos de folgas compensatórias por consultor e histórico de justificativas.
  - Agenda de reuniões corporativas, coffees e treinamentos da franquia por data e responsável.
- **Card de Feriados & Automação Inteligente dos Últimos 3 Feriados [NEW]**:
  - **Identificação Dinâmica Retroativa**: O PaxFlow calcula automaticamente quais são os 3 feriados mais recentes ocorridos até o mês em exibição (ex.: em Outubro/2026, exibe exatamente **09/07 - Rev. Constitucionalista**, **07/09 - Independência** e **12/10 - Aparecida**).
  - **Preenchimento Automático via Escala Diária**: O sistema consulta a tabela `escala_diaria` do Supabase para as 3 datas ISO e marca automaticamente os consultores como `"Sim"` (se exerceram turno ativo) ou `"Folga"`, eliminando a necessidade de cadastro e marcação manual repetitiva a cada novo feriado.
  - **Cabeçalhos Limpos e Informativos**: Cada coluna exibe a data formatada (`DD/MM`) e o nome curto do feriado logo abaixo, com tooltip descritivo contendo o nome completo oficial.
  - **Botão "Ajustar" (Precedência da Gestão)**: Permite que gestores e administradores façam correções manuais pontuais no modal de plantões. Os ajustes são gravados em `escala_eventos` com IDs canônicos determinísticos e sobrepõem os valores automáticos, mantendo flexibilidade total sem abrir mão da automação.

### 3.25 Redesenho de Usabilidade Mobile da Gestão de Viagens

**Experiência mobile-first de padrão aplicativo nativo** para acompanhamento operacional de viagens em smartphones Android e iOS.

- **Botão Flutuante (FAB - Floating Action Button)**:
  - Botão circular de alta prioridade (`[+ Nova Viagem]`) fixado no canto inferior direito da tela móvel (`fixed bottom-6 right-6`), permitindo abrir o formulário de cadastro de viagem instantaneamente com o polegar.
- **Compartilhamento Nativo (`navigator.share`)**:
  - Botão `[🔗]` integrado no card mobile de cada viagem que dispara a folha de compartilhamento nativa do sistema operacional (iOS/Android), enviando o link do itinerário público do cliente diretamente via WhatsApp, Telegram, e-mail ou cópia rápida.
- **Modal Responsivo Full-Screen (`EditTravelModal.ts`)**:
  - O modal de gerenciamento de viagem adapta-se automaticamente a 100% da altura do smartphone com as ações `[Cancelar]` e `[Salvar Alterações]` fixadas no rodapé da viewport para facilidade de toque.
- **Gavetas Inferiores (Bottom Sheets)**:
  - Estilos de transição e backdrop com desfoque (`.pf-bottom-sheet-content`) para interações rápidas no celular sem distorções horizontais.

### 3.26 PaxFlow Risk Score™ (Diagnóstico Preditivo de Saúde Operacional 0 a 100)

**Motor de inteligência preditiva de auditoria operacional** que calcula e monitora 24/7 a saúde operacional de cada viagem cadastrada na agência.

- **Pontuação Dinâmica de 0 a 100**: Toda viagem é inicializada com nota 100 (Saúde Operacional Total). O algoritmo varre continuamente o dossiê da viagem e aplica penalidades parametrizadas no score conforme encontra inconformidades operacionais.
- **Os 5 Pilares da Auditoria de Risco**:
  1. **Documental & Vistos (Peso 30%)**: Valida se o cliente possui número e validade de passaporte cadastrados e se a data de expiração possui no mínimo **180 dias de validade** a partir da data de desembarque/retorno da viagem internacional.
  2. **Vouchers & Fornecedores (Peso 25%)**: Audita a anexação dos vouchers e comprovantes oficiais emitidos pelos fornecedores (voos, hotéis, receptivos) e a presença de códigos de reserva nos produtos.
  3. **Governança & Financeiro (Peso 20%)**: Audita a conferência operacional do processo e a confirmação de **Contato Pré-Embarque em viagens com partida nas próximas 24 horas**. Se faltarem < 24h e o contato estiver pendente, aplica penalidade crítica de **25 pontos** (`p3-contato-pre-embarque-24h`), recuperada instantaneamente assim que o contato é marcado como feito.
  4. **Cobertura de Roteiro (Peso 15%)**: Audita gaps de hospedagem em viagens superiores a 2 dias e a contratação obrigatória de seguro viagem internacional.
  5. **Qualidade Cadastral (Peso 10%)**: Valida a completude do perfil do cliente (CPF/documento, e-mail e telefone de contato).
- **Isenções Inteligentes**: O algoritmo detecta a categoria e destino da viagem, aplicando isenções automáticas para não penalizar indevidamente a agência:
  - **Viagens Nacionais**: Isentas de passaporte e visto.
  - **Passeios / Bate-Volta (duração <= 1 dia)**: Isentos de exigência de vouchers de hospedagem.
  - **Vouchers Unificados**: Reconhecimento automático de vouchers gerais de pacote anexados à viagem.
- **Gaveta Lateral de Diagnóstico (`RiskDiagnosisDrawer.ts`) & Plano de Ação Corretivo em 1-Clique**:
  - Ao clicar no badge 🛡️ da viagem, abre-se uma gaveta lateral animada detalhando o diagnóstico, os pontos perdidos por pilar e botões de ação rápida de 1-Clique para resolver cada pendência (ex: _🛂 Preencher Passaporte_, _💳 Conferir Recebimentos_, _📎 Anexar Voucher_, _✈️ Realizar Contato Pré-Embarque_).
  - **Cobrança Rápida de WhatsApp (`💬 Cobrar no WhatsApp`)**: Cada item de risco crítico com pendência documental ou operacional gera automaticamente uma mensagem pré-formatada de alta persuasão (`acaoWhatsAppTexto`). Ao clicar no botão, o texto é copiado para a área de transferência com feedback tátil e o WhatsApp Web/App é acionado diretamente no número do cliente (com DDI 55) para cobrança imediata de passaporte vencendo (< 180 dias), passaportes ausentes de acompanhantes ou confirmação pré-embarque de última hora.
- **Visibilidade Unificada & Alertas Proativos na Barra Lateral e Inbox**:
  - Exibido nos cards do Kanban do Dashboard, na tabela do Dashboard e no topo do modal **Gerenciar Viagem** (`EditTravelModal.ts`).
  - **Badge Pulsante no Menu Lateral (`#nav-viagens-badge`)**: Viagens ativas com partida nos próximos 15 dias que atingirem pontuação crítica (< 60 pontos) disparam automaticamente um badge vermelho pulsante no botão _Viagens_ da barra lateral, alertando a equipe de plantão sem necessidade de abrir relatórios.
  - **Notificações Críticas no Inbox**: O motor gera alertas operacionais automáticos no Inbox (`risk-alerta-${viagem.id}`) com a discriminação dos pontos perdidos e checklist imediato de regularização de passaportes, vouchers e contatos pré-embarque.
- **Controle Administrativo Global**:
  - Administradores podem ativar/desativar o recurso (`habilitar_risk_score`), ajustar a janela de carência pré-embarque (padrão 60 dias) e o limite crítico de risco (padrão < 50 pontos) na aba _Automações_ das Configurações.
- **Validador Inteligente de Exigências Sanitárias, Vacinas e Vistos por Destino [ONDA 3]**:
  - **Mapeamento Heurístico Oficial de Entrada**: O motor cruza o destino informado com os requisitos consulares e de imigração internacionais vigentes:
    - **Estados Unidos & Territórios Americanos**: Exigência de Visto Consular B1/B2 válido ou autorização eletrônica ESTA para portadores de passaporte europeu elegível.
    - **Europa & Espaço Schengen (Tratado de Schengen)**: Obrigatoriedade estrita de Seguro Viagem Internacional com cobertura médico-hospitalar mínima de **€ 30.000 (ou equivalente em USD)**. A ausência de apólice de seguro anexada aplica penalidade crítica de **25 pontos** (`p4-seguro-obrigatorio-schengen`), alertando o consultor para blindar o passageiro contra deportação na fronteira europeia.
    - **Tailândia, África do Sul, Colômbia & Destinos Endêmicos**: Exigência mandatória de Certificado Internacional de Vacinação ou Profilaxia (CIVP) emitido pela Anvisa comprovando a vacina contra a Febre Amarela tomada com no mínimo 10 dias de antecedência.
    - **América do Sul / Mercosul (Argentina, Chile, Uruguai, Peru, Paraguai, Bolívia)**: Aceitação de RG original em excelente estado com menos de 10 anos de emissão ou Passaporte válido. **Alerta explícito de recusa de CNH**: o sistema adverte que a Carteira Nacional de Habilitação brasileira (física ou digital) é sumariamente recusada na imigração de fronteira dos países vizinhos.
  - **Cartão Visual na Gaveta de Risco (`RiskDiagnosisDrawer.ts`)**:
    - Exibição de bloco temático `🛡️ Guia Sanitário & Vistos` destacando o país/região auditada, badges de nível de rigor (`OBRIGATÓRIO`, `RECOMENDADO`) e a lista detalhada de documentos exigidos, vacinas requeridas e seguro viagem.
    - **Ação Resolutiva de 1-Clique (`💬 Enviar Guia no WhatsApp`)**: Gera mensagem executiva de alta persuasão contendo as exigências sanitárias do destino, instruções de emissão do CIVP Anvisa ou agendamento de visto, disparando o WhatsApp do titular da viagem com um único clique.

---

### 3.27 Relatório de Embarque e Rastreamento de Contato Pré-Embarque

**Módulo operacional e analítico de controle de partidas e embarques**, desenhado para garantir que 100% dos passageiros recebam atendimento pré-embarque antes de se dirigirem ao aeroporto ou embarque rodoviário.

- **Filtro Global Inteligente e Contextual (Hoje até Hoje + 30 Dias)**:
  - Ao alternar para o Relatório de Embarque, a barra global superior ajusta-se automaticamente para o período operacional de `Hoje até Hoje + 30 dias`, focando diretamente nos embarques iminentes sem exigir intervenção manual.
  - Ao navegar para qualquer relatório comercial ou financeiro (ex: Faturamento, Desempenho), o sistema restaura com segurança o padrão de fechamento contábil (`01 do mês corrente até Hoje`).
  - O botão _Limpar_ é contextual: quando acionado em Embarques, restaura a janela de `Hoje até Hoje + 30 dias`.
- **Atalhos Rápidos de Janela no Cabeçalho (7d, 15d, 30d, 60d)**:
  - Botões compactos de 1-clique no cabeçalho da tabela de embarques para alternar a amplitude temporal (`7d`, `15d`, `30d`, `60d`).
  - A seleção sincroniza instantaneamente com os inputs de data da barra superior (sincronização bidirecional), permitindo que relatórios impressos em PDF ou exportados em CSV reflitam com fidelidade o período ativo.
- **Granularidade e Consolidação Inteligente por Trecho**:
  - Se a viagem possui **produtos aéreos cadastrados com trechos**, o relatório prioriza e exibe **exclusivamente os trechos de voo** (com Cia aérea, rota `Origem ➔ Destino` e código localizador/reserva), eliminando qualquer duplicidade visual com as datas gerais do card.
  - Para viagens que **não possuem produtos aéreos** (ex: reservas apenas de hotel, rodoviário ou cruzeiro), o sistema utiliza automaticamente as datas gerais de Ida e Volta da viagem.
  - O sistema audita o status de contato de cada trecho de forma independente no banco de dados (`viagens.contatos_embarque`).
- **Resolução do Código Localizador (LOC) do Produto Aéreo**:
  - A coluna **CÓDIGO (LOC)** exibe rigorosamente o localizador (`codigo_reserva`) do produto aéreo cadastrado nos produtos da viagem (`produtos_viagem`), garantindo fidelidade com o bilhete e reserva emitidos na companhia aérea.
  - Para viagens com múltiplos produtos aéreos (ex: ida e volta emitidos em companhias distintas), cada trecho apresenta o LOC do seu respectivo produto aéreo ou a consolidação dos localizadores cadastrados.
  - Em viagens sem produtos aéreos (ex: apenas hotel ou rodoviário), o sistema exibe o localizador geral da viagem ou fallback `N/I`.
- **Coluna CONTATO com Botão Toggle em 1-Clique**:
  - Posicionada entre as colunas **Alerta** e **Ações**, exibe botões visuais interativos:
    - `⏳ Pendente`: estilo âmbar com ícone de relógio indicando pendência de contato.
    - `✅ Feito`: estilo esmeralda com ícone de confirmação.
  - Permite alternância livre (marcar ou desmarcar em caso de clique acidental), salvando imediatamente no Supabase em tempo real.
- **Auditoria Transparente (Tooltip em Hover)**:
  - Ao passar o mouse sobre o botão `Feito`, um tooltip exibe quem realizou o contato e a data/hora exata (ex: _Contato realizado por Thiago em 11/09 às 15:45_).
- **Filtro Rápido no Cabeçalho**:
  - Seletor suspenso no topo da tabela permitindo filtrar por:
    - _Todos os Embarques_
    - _✅ Contato Feito_
    - _⏳ Contato Pendente_
- **Exportação CSV Completa**:
  - O arquivo CSV gerado pelo botão _Exportar CSV_ inclui a coluna `Contato Pré-Embarque`, refletindo o status real da auditoria para relatórios de diretoria.
- **Integração no Modal Gerenciar Viagem (`EditTravelModal.ts`)**:
  - Na linha de **Comunicação:** ao lado do botão WhatsApp:
    - Se houver embarque pendente: exibe `Pré-Embarque: Pendente ⏳` que abre o modal de mensagens com modelo de Pré-Embarque já selecionado. Ao enviar, marca o contato automaticamente como feito.
    - Se todos os embarques estiverem feitos: exibe `Pré-Embarque: Feito ✅ (Digisac)` que abre o painel focado no histórico de conversa do Digisac.

---

### 3.28 Next Trip Engine™ (Motor Heurístico & Estatístico de Recompra & Ciclo de Vida do Viajante)

**Motor determinístico de inteligência comercial preditiva** que analisa o histórico transacional do cliente no Supabase (_quem viajou, para onde, quando, com quem, quanto gastou, notas de NPS e preferências_) para responder dinamicamente: _"Quais clientes da agência estão no momento ideal para comprar uma nova viagem ou reativar propostas antigas?"_. Acessível na tela dedicada **🎯 Next Trip Engine** no menu lateral (`#next-trip`) e em versão de gaveta/widget na tela de Viagens.

- **Transparência Absoluta (Zero Caixas Pretas & Zero Menções Enganosas a IA)**:
  - O motor é 100% determinístico e auditável. O operador ou gestor pode clicar a qualquer momento no card superior **🧠 5 Vetores** ou no botão **🧠** em cada oportunidade para inspecionar exatamente a fórmula de cálculo e a decomposição de pontos do cliente.
- **Score de Potencial de Recompra (0 a 100) — Composição dos 5 Vetores**:
  1. **Sazonalidade & Janela Temporal (Até 30 pts)**: Avalia o tempo decorrido desde o retorno ou proposta. A janela de **10 a 14 meses (~1 ano)** confere pontuação máxima (30 pts), pois coincide com o ciclo anual de férias; 5 a 9 meses ou 15 a 24 meses conferem 20 a 25 pts.
  2. **Histórico de Satisfação NPS (Até 25 pts)**: Clientes Promotores (NPS 9-10) recebem 25 pts; clientes com avaliação neutra ou sem NPS recebem 15 pts neutros de segurança. Clientes _Detratores (NPS < 8)_ são descartados preventivamente para priorizar o pós-venda.
  3. **Perfil de Destino & Passageiros (Até 20 pts)**: Afinidade temática baseada em reservas passadas (Europa, Resorts All-Inclusive, Cruzeiros, Disney ou Nacional).
  4. **Mês Habitual de Viagem (Até 15 pts)**: Concede bônus de 15 pts quando o mês atual ou o próximo coincidem com o período histórico de embarque do cliente.
  5. **Conformidade Operacional & SLA (Até 10 pts)**: Concede 10 pts para clientes sem pendências ou reembolsos abertos.
- **Radar Heurístico de Destinos Complementares ("Próximo Passo Natural")**:
  - Motor determinístico que correlaciona o destino da viagem anterior com a evolução natural das preferências da família (ex: Disney → Universal Studios & Epic Universe; Paris → Itália Clássica; Cancún → Punta Cana/Aruba; Gramado → Mendoza/Bariloche; Resorts → Tivoli Ecoresort/Trancoso).
  - Cada oportunidade exibe um bloco visual dedicado com a sugestão do destino complementar (`destinoComplementarSugerido`), a justificativa da evolução (`motivoComplementar`) e um roteiro consultivo personalizado pronto para disparo no WhatsApp.
- **Sincronização Total com a Tela de Viagens**:
  - Resolução definitiva de discrepâncias: os mesmos dados relacionais de viagens e clientes consultados no Dashboard são sincronizados com a página dedicada `#next-trip`, garantindo consistência total entre o indicador do widget e a listagem completa.
- **Visualização & Filtros na Central Preditiva**:
  - Exibido na tela dedicada (`#next-trip`) com filtros por **Alto Potencial (>= 75)**, **Médio Potencial**, Categoria de Destino, Busca por Cliente/Destino e Filtro por Consultor Titular (para administradores).
- **Ações Rápidas de 1-Clique**:
  - `🎯 Criar Orçamento`: Abre o formulário de novo orçamento pré-preenchido com o cliente e destino recomendado.
  - `💬 WhatsApp`: Abre o modal de templates com dados contextuais pré-carregados.
  - `🧠 Auditoria`: Abre o modal de auditoria matemática do cliente com a discriminação dos pontos em cada um dos 5 vetores.
  - `⏸️ Snooze (30 Dias)`: Adia temporariamente a abordagem comercial persistindo o limite de carência diretamente na tabela `clientes` do Supabase.
- **Ações Comerciais em Lote com Presets [ONDA 3]**:
  - **Seleção Individual e Mestre**: Checkbox contextual em cada oportunidade e seletor mestre no cabeçalho dos filtros (`Selecionar Todas as Visíveis (N)`), permitindo selecionar múltiplos clientes simultaneamente.
  - **Barra de Ações em Lote Flutuante**: Fixada na parte inferior da tela (`fixed bottom-6 z-40`), exibindo contador em tempo real (`X oportunidades selecionadas`) e 4 ações operacionais:
    - **📄 Gerar Lote WhatsApp (.txt)**: Compila e faz download de arquivo de texto estruturado contendo o roteiro de abordagem completo, sugestão de destino e link direto de WhatsApp para cada um dos clientes selecionados, pronto para disparo ágil da equipe comercial.
    - **📊 Exportar Planilha (.csv)**: Exporta arquivo CSV sanitizado contendo colunas comerciais completas (Cliente, Telefone formatado com DDI 55, Destino Recomendado, Motivo/Gatilho e Pontuação).
    - **📋 Copiar Telefones**: Higieniza e copia para a área de transferência todos os números de telefone do lote separados por vírgula para disparo em ferramentas de mensageria da agência.
    - **⏸️ Snooze em Lote (30 dias)**: Aplica carência de 30 dias em lote diretamente na coluna `next_trip_snooze_until` da tabela `clientes` do Supabase com diálogo de confirmação defensivo, removendo as oportunidades da esteira imediata.
- **Arquitetura de Alta Performance & Lazy Rendering Progressivo**:
  - **Janela de Recompra Delimitada no Supabase**: As consultas de viagens e orçamentos aplicam filtros temporais diretamente no banco (últimos 24 meses para viagens e últimos 12 meses para orçamentos), eliminando o carregamento arcaico de dados fora do alcance de recompra.
  - **Projeção Enxuta sem Joins Pesados**: Expurgados os joins relacionais pesados com tabelas satélites desnecessárias ao motor (`produtos_viagem` e `destinos`), resultando em redução drástica de tráfego de dados e latência de rede.
  - **Paginação Sob Demanda no DOM**: A interface renderiza progressivamente lotes de 20 oportunidades com botão dedicado `[ 🔄 Carregar Mais Oportunidades ]`, garantindo resposta visual instantânea e fluida mesmo em agências com mais de 5.000 passageiros cadastrados.
- **Governança & Parâmetros Administrativos**:
  - Regras rígidas de bloqueio automático para clientes com viagens futuras ativas ou orçamentos em andamento no funil (SOLICITADO, EM_ANDAMENTO, AGUARDANDO).
  - Consultores visualizam clientes próprios; Administradores possuem visão global de toda a agência de forma irrestrita.

### 3.29 PaxFlow Upsell Engine™ (Motor Preditivo de Oportunidades & Ticket Médio)

**Algoritmo preditivo de recomendação de adicionais e upgrades em tempo real**, desenhado para elevar a margem de contribuição e o ticket médio de cotações de orçamentos e oportunidades de recompra.

- **5 Gatilhos Inteligentes de Recomendação**:
  1. **🛡️ Seguro Saúde Internacional Obrigatório**: Disparado automaticamente em cotações internacionais (Europa, EUA/Orlando, Disney, Cancún, Chile, Argentina) quando nenhum seguro saúde estiver vinculado.
  2. **🎟️ Passeios VIPs & Ingressos de Atrações**: Sugere pacotes de passeios privativos e ingressos antecipados para destinos de alto fluxo.
  3. **🚘 Transfer Privativo Aeroporto-Hotel**: Recomendação ativada para grupos de 3+ passageiros, viagens internacionais ou cotações acima de R$ 8.000,00 sem traslado cadastrado.
  4. **🏨 Upgrade de Categoria de Hotelaria / All-Inclusive**: Identifica pacotes com hospedagem padrão e sugere acréscimo de meia pensão ou categoria luxo com margem estimada de +18%.
  5. **📋 Seguro Cancel Flex (Reembolso 100%)**: Recomendação para cotações acima de R$ 10.000,00 que diminui a hesitação do cliente e acelera o fechamento do contrato.
- **Simulador de Comissão & Ganho Imediato para o Consultor**:
  - Para cada oportunidade identificada, o motor calcula automaticamente a **comissão estimada** (`comissaoEstimada`) e o percentual de margem comercial (`percentualComissao`, variando entre 10% e 15%), exibindo um badge chamativo de incentivo (`💰 + R$ XX,XX comissão`) diretamente nas cotações de orçamentos e no modal Gerenciar Viagem.
- **Scripts Comerciais Persuasivos de WhatsApp em 1-Clique**:
  - Geração dinâmica de mensagens consultivas e altamente persuasivas para cada gatilho, incluindo saudação personalizada com o primeiro nome do viajante, menção contextual ao destino cotado, benefícios concretos do adicional e chamada para fechamento imediato.
  - Botão direto `💬 WhatsApp` para disparo ou cópia do roteiro comercial com um único clique.
- **Inclusão em 1-Clique nas Notas de Orçamento**:
  - No modal de envio de proposta, o consultor pode clicar em `+ Incluir` para injetar o texto da sugestão diretamente na proposta comercial.
- **Controle de Ativação Global**:
  - Pode ser ativado ou desativado em tempo real por administradores na aba **Automações** das Configurações (`global_settings_table.habilitar_upsell_preditivo`).
  - Administradores podem ajustar os parâmetros de sensibilidade (Janela de Sazonalidade, Nota mínima de NPS, Corte de Score e Dias de Snooze) na aba _Configurações -> Automações_.
- **4 Modelos Padrão Nativos de WhatsApp**:
  - Modelos nativos pré-carregados para _Aniversário de Viagem 12m_, _Resorts de Verão_, _Disney & Família_ e _Recompra VIP Promotor NPS_.

---

### 3.30 PaxFlow Studio™ (Criação de Propostas Digitais de Luxo & Cadernos de Viagem)

Módulo avançado de orquestração visual e documental da agência, permitindo consolidar múltiplos vouchers, bilhetes e cotações em propostas visuais cinematográficas e cadernos de viagem prontos para impressão.

- **Geração de Proposta em 1-Clique a partir de Orçamento (`Orcamentos.ts`)**:
  - No Kanban de Orçamentos, o consultor pode clicar em _✨ Criar Proposta no Studio_ (no menu de ações rápidas ou na barra secundária do card) para converter qualquer cotação em proposta cinematográfica de luxo.
  - O motor mapeia dados de cliente, datas, valor total, consultor e busca automaticamente fotografias de alta resolução para o destino no catálogo Unsplash, inicializando a timeline sem digitação repetitiva.
- **Rastreamento de Leitura em Tempo Real (Viewer Analytics)**:
  - Ao carregar a página pública da proposta (`/proposta/:id`), o sistema incrementa o contador `visualizacoes_count` e registra o timestamp exato em `ultima_visualizacao_em` de forma assíncrona.
  - Permite aos consultores e à liderança monitorar o momento exato em que o passageiro está interagindo com a proposta para timing perfeito de fechamento.
- **Experiência Pública Interativa do Viajante & Ciclo Automático de Aprovação (`PublicViews.ts` & `studioPropostasService.ts`)**:
  - **Aprovação Formal com Metadados Jurídicos**: Na visualização pública (`#proposta?id=...`), o passageiro dispõe do botão de aceite formal onde insere seu Nome Completo e CPF/Passaporte. O sistema captura de forma não-bloqueante o endereço IP público do cliente, User-Agent do dispositivo e timestamp exato ISO, gravando o bloco de auditoria jurídica `aceite_formal`.
  - **Automação Completa de Fechamento de Venda (Zero Fricção)**:
    1. *Criação Automática da Viagem*: O motor cria imediatamente a viagem confirmada (`status: confirmada`) na tabela `viagens`, vinculando ou criando a ficha do cliente na tabela `clientes`, datas de ida e volta, destino e valor total;
    2. *Fechamento do Orçamento no Kanban*: Caso a proposta tenha nascido a partir de um orçamento (`orcamento_origem_id`), ele é transicionado automaticamente para *Venda Fechada (CONCLUÍDO / sub_status: ACEITO)* com o valor da viagem atualizado;
    3. *Alerta Imediato no Inbox*: Insere um lembrete comemorativo no Inbox do consultor responsável para acompanhamento da emissão e contato com o cliente;
    4. *Notificação Web Push Server-Side*: Dispara alerta push instantâneo no navegador/dispositivo do consultor informando o nome do cliente e o destino aprovado;
    5. *Efetivação de Status*: A proposta é atualizada para o status `EFETIVADA` diretamente no banco de dados.
  - **Dúvidas Contextuais por Dia do Itinerário**: Cada dia sequencial da programação possui o botão `💬 Dúvida sobre o Dia X`, que gera um link inteligente de WhatsApp contendo a identificação do dia e da atividade para o viajante tirar dúvidas operacionais ou solicitar personalizações pontuais diretamente com o consultor.
- **Arquitetura Split Screen (Tela Dividida)**:
  - **Coluna da Esquerda (Editor Estruturado)**:
    - **1. Ingestão Multimodelo de Documentos com pdfjs-dist**:
      - Motor avançado de parsing de arquivos PDF de operadoras (ex: Agaxtur, MSC Cruzeiros, Krooze, Infotera, CVC, Trend, BeFly) e bilhetes NDC/GDS (LATAM, Azul, Gol, Delta, Air France) utilizando `pdfjs-dist` nativo.
      - **Mapeamento & Desmembramento dos Novos 4 Modelos Oficiais de Vouchers**:
        1. *MSC Cruzeiros (Formulário de Embarque)*: Identificação do Localizador de Reserva (`75942907`), Navio (`MSC Virtuosa`), Cabine (`11225`), Deck (`11`), Categoria (`Balcony`), Experiência (`FANTASTICA`), Horário de Abertura de Check-in (`15:30`), Hóspedes completos e Contato de Emergência.
        2. *Itinerário Náutico Dia a Dia (Escalas)*: Desdobramento cronológico de todos os portos de escala em cartões dia a dia no roteiro (Santos ➔ Búzios ancorado ➔ Navegando & Lazer ➔ Salvador ➔ Navegando ➔ Copacabana Réveillon ➔ Ilhabela ancorado ➔ Santos desembarque) e serviços adicionais (`EASY PACKAGE`, `HOTEL SERVICE CHARGE`, `Browse Wi-Fi`).
        3. *Multi-Hospedagem Agaxtur Infotera*: Detecção e separação de múltiplos hotéis agrupados em um mesmo voucher (`Pestana CR7 Lisboa` e `Hotel Acta Atrium Palace`), extraindo localizadores individuais (`9111139149617` e `9111139149762`), datas de check-in/out, quartos, regimes e taxas obrigatórias em euros.
        4. *Confirmação Multisserviço Agaxtur Krooze*: Identificador (`CR-0E92F2A329`), desmembramento e alocação financeira precisa de 3 produtos distintos em uma única importação: Marítimo (`MSC SEAVIEW Yacht Club` - R$ 34.258,10), Taxa de Serviço de Hotelaria (R$ 1.694,00) e Seguro Viagem (`Europ Assistance 29 Motivos` - R$ 480,00), com soma auditada de R$ 36.432,10.
        5. *Agaxtur Travellink / GOL*: Localizador PNR (`OABIUA`), bilhete eletrônico IATA (`127-2311356591`), passageira e os 2 trechos de voo (`G3 1634` e `G3 1639`).
      - Extração inteligente de múltiplos trechos aéreos (ida e volta independentes), códigos de voo, horários de decolagem/pouso, passageiros, bilhetes eletrônicos e localizadores de reserva (PNR), integrando-os de forma instantânea na linha do tempo dia a dia da proposta.
      - **Integração no Modal de Produtos de Viagens (`EditTravelModal`)**: O botão `⚡ Importar Voucher / PNR` permite carregar o PDF oficial ou colar o texto do voucher/e-mail, pré-populando tipo de produto, fornecedor, descrição, datas de serviço e valor de venda com 1 clique.
    - **2. Dados do Passageiro, Capa & Consultor**:
      - **Branding / Tagline da Capa**: Campo editável para personalizar o título de marca (padrão _"PAXFLOW LUXURY TRAVEL"_) para o nome da agência ou slogan da proposta.
      - **Galeria Unsplash™ & Acervo Próprio da Agência [ONDA 3]**:
        - O modal de seleção de foto de capa conta com sistema de abas duplas:
          - `🌐 Catálogo Unsplash™`: Busca de alta fidelidade com catálogo de destinos mundiais e nacionais (ex: Nova York, Paris, Pantanal, Bonito, Toscana, Maldivas, Dubai, etc.), busca por tags semânticas e campo para aplicação direta de URL da web.
          - `📁 Minha Galeria & Upload`: Acervo institucional compartilhado da própria agência com fotos de hotéis parceiros, aeronaves executivas, receptivos e eventos.
        - **Upload Direto do Computador com Compressão Client-Side**: O consultor pode selecionar qualquer foto do seu computador (`.jpg`, `.jpeg`, `.png`, `.webp`). O arquivo é processado na hora pelo navegador via Canvas API, sofrendo redimensionamento proporcional e compressão inteligente para ficar com menos de 250 KB sem perda perceptível de nitidez, evitando estouro de cota e garantindo carregamento instantâneo.
        - **Persistência Segura com Fallback Zero-Break**: Salvo no bucket `studio-propostas` do Supabase Storage ou armazenado como Data URI base64 no banco relacional (`studio_fotos_agencia`), garantindo operação 100% resiliente mesmo em agências sem bucket configurado.
      - **Governança de Canais de Atendimento**: O telefone fixo e WhatsApp vinculados à proposta são **estritamente institucionais e padronizados da agência / loja** (campos travados para leitura), garantindo que nenhum consultor informe números pessoais aos clientes. O e-mail profissional de atendimento é sempre o do consultor atribuído.
      - **Consultor Dedicado**: Seletor integrado à equipe cadastrada com auto-preenchimento de foto/avatar via `getAvatarSvg` (suporte a animais do PaxFlow, fotos de perfil ou iniciais estilizadas), nome, e-mail profissional e preview visual imediato.
      - **Máscaras e Padrão Brasileiro**: Todos os campos de data utilizam formato nacional `DD/MM/AAAA` com conversão bidirecional transparente para ISO (`YYYY-MM-DD`), e o campo de valor total adota separador decimal por vírgula no padrão brasileiro (`R$ 1.234,56`), prevenindo erros de digitação.
    - **3. Roteiro & Atividades**: Lista de dias sequenciais com cartões compactos de atividades (voos, hotéis, transfers, passeios e seguros) com badges visuais de localizador, companhia aérea e horários.
  - **Coluna da Direita (Live Preview em Tempo Real)**:
    - Prévia fidedigna da proposta de luxo com renderização instantânea a cada caractere digitado pelo consultor.
    - Seletores de visualização `Desktop` (largura total) e `Mobile` (simulador realista de smartphone).
    - **Card do Consultor Dedicado**: Exibição do consultor com foto/iniciais, status online e botões funcionais de WhatsApp e ligação direta direcionando sempre para a central oficial da loja.
- **Barra Inferior Fixa de Salvamento & Aplicação**:
  - Posicionada permanentemente na base da tela com indicador reativo de status (`Modificações pendentes` com alerta âmbar pulsante vs `Todas as alterações salvas no banco` com selo verde de conformidade).
  - Botão de ação em destaque `Salvar Proposta`, com atalho de teclado global **`Ctrl+S`** / **`Cmd+S`**.
  - Ações de saída em 1-clique: Impressão do Caderno de Viagem em PDF A4 de alta resolução, Link do Cliente para aprovação online e conversão direta da proposta aprovada em Viagem confirmada no Kanban.
- **Gaveta Lateral de Propostas (Drawer)**:
  - Painel lateral deslizante aberto pelo botão `📂 Minhas Propostas`, contendo campo de busca em tempo real por cliente ou destino, status da proposta e botões de carregamento e emissão de PDF. Mantém a bancada de trabalho 100% desobstruída.
- **Modal Focado de Atividades**:
  - Permite configurar detalhes profundos de voos (origem, destino, cia aérea via catálogo oficial, número de voo, PNR), hospedagens (quarto, regime, voucher, mapa) e serviços de forma espaçosa e focada, com botão explícito `Aplicar ao Roteiro`.
- **Persistência Blindada Zero-Break & Tolerância a Schema Drift (`StudioPropostasService.ts`)**:
  - **Eliminação de Requisições Inválidas**: O serviço não realiza consultas em tabelas estruturadas corporativas para armazenar dados genéricos de chave-valor (eliminando completamente erros 400).
  - **Encapsulamento Transparente de Metadados (`dados_extraidos._paxflow_meta`)**: Se o banco de dados da agência ainda não tiver recebido a migração de colunas (`consultor_avatar`, `consultor_whatsapp`, `consultor_telefone`, `consultor_email`, `titulo_cabecalho`, `visualizacoes_count`, `ultima_visualizacao_em`, `orcamento_origem_id`), o PostgREST responderia 400 (`PGRST204` / `42703`). O serviço intercepta o erro em tempo de execução, encapsula todos os campos novos dentro do campo JSONB existente `dados_extraidos._paxflow_meta` e reexecuta o salvamento com sucesso (Status 200).
  - **Normalização Bidirecional**: Tanto na listagem quanto na busca por ID, qualquer proposta carregada do banco desempacota automaticamente os metadados de `_paxflow_meta` para as propriedades raiz do TypeScript, garantindo integridade visual imediata e compatibilidade reversa.
  - **Fallback Estruturado em Supabase**: Caso a tabela principal inteira esteja ausente, o serviço mantém contingência relacional no Supabase em tabela com suporte a JSON, preservando 100% a premissa de ZERO localStorage para dados de negócio.

---

### 3.31 Gestão Inteligente de Anexos e Documentos (Clientes e Viagens)

Módulo unificado de governança e custódia documental para agências de viagem, eliminando a fragilidade de rotular cegamente qualquer anexo como passaporte. Estrutura a gestão de arquivos em duas frentes complementares: **documentos pessoais de identificação do passageiro** e **vouchers/contratos operacionais vinculados à viagem**.

- **Taxonomia Universal de 12 Categorias**:
  - **Identificação Pessoal**:
    - `PASSAPORTE` (Passaporte Internacional)
    - `RG` (Carteira de Identidade)
    - `CNH` (Carteira Nacional de Habilitação)
    - `VISTO` (Visto Consular / ETA)
  - **Vouchers & Logística**:
    - `VOUCHER_AEREO` (Bilhete / Passagem Aérea)
    - `VOUCHER_HOTEL` (Reserva de Hospedagem)
    - `INGRESSO` (Ingressos & Atrações)
    - `VOUCHER_TRANSPORTE` (Transfer / Locação de Veículo / Trem)
    - `SEGURO` (Apólice de Seguro Viagem)
  - **Governança & Roteiro**:
    - `CONTRATO` (Contrato de Intermediação e Termos)
    - `ROTEIRO` (Caderno / Programa de Viagem)
    - `OUTROS` (Comprovantes Gerais)

- **Upload em Lote com Inferência Inteligente (`UploadAnexoModal.ts`)**:
  - Área de arrastar e soltar (drag-and-drop) ou clique permitindo o envio simultâneo de múltiplos arquivos (PDFs, JPEGs, PNGs).
  - **Detecção Automática por Nome**: Analisa o nome original de cada arquivo por expressões regulares contextuais e pré-seleciona a categoria mais adequada (ex: `cnh_joao.pdf` ➔ `CNH`, `voucher_resort_cancun.pdf` ➔ `VOUCHER_HOTEL`, `passagem_voo_latam.pdf` ➔ `VOUCHER_AEREO`, `transfer_hotel.pdf` ➔ `VOUCHER_TRANSPORTE`).
  - **Edição Inline de Metadados**: Permite ajustar o rótulo amigável, o número do documento (`numero_documento`) e a data de validade (`data_validade`) antes de confirmar o envio.
  - **Seletor de Passageiros em Viagens em Grupo**: Permite atribuir cada voucher ou comprovante a um passageiro específico cadastrado na viagem (titular ou acompanhantes), organizando a pasta do grupo com total clareza.

- **Sincronização Inteligente entre Viagem e Ficha do Passageiro**:
  - Ao anexar documentos pessoais (`PASSAPORTE`, `RG`, `CNH`) dentro do modal de uma viagem ou na ficha do cliente, o serviço (`AnexosService`) sincroniza automaticamente as informações no cadastro do cliente (`clientes`), preenchendo número do documento e validade caso estejam pendentes.

- **Formatação e Apresentação Human-Friendly de Tamanho dos Arquivos (MB & KB)**:
  - O método unificado `AnexosService.formatarTamanho(bytes)` calcula e renderiza os tamanhos de forma legível e amigável para leitura humana imediata em todos os pontos do sistema (Upload em Lote, Galeria de Documentos do Cliente e Aba de Anexos da Viagem).
  - Exibe valores de forma dual combinando Megabytes (MB) e Kilobytes (KB) (ex: `2.4 MB (2.441 KB)` ou `450 KB (0.4 MB)`), eliminando a complexidade de leitura de números brutos de KB ou bytes.

- **Galeria Visual de Documentos e Ações Rápidas**:
  - Renderização em cards modernos com badges coloridos, data de envio, autor do upload e identificação do passageiro vinculado.
  - **Visualização Inline (Lightbox)**: Abertura imediata de PDFs e imagens com controles de ampliação e rotação sem sair da aplicação.
  - **Download Seguro**: Acesso direto ao arquivo original armazenado no Supabase Storage.
  - **Compartilhamento WhatsApp com 1-Clique**: Gera mensagem profissional pré-formatada contendo o nome do passageiro, a descrição do documento e o link seguro de visualização para envio ao cliente.
- **Separação de Destino: Viagem vs. Passageiro (Fim do Ruído no CRM)**:
  - **Seletor Dinâmico no Upload (`UploadAnexoModal`)**: Cada anexo enviado apresenta seletor segmentado com feedback visual em tempo real:
    - **✈️ Para a Viagem**: Documento gravado com `viagem_id` e `cliente_id = null`. Fica restrito à viagem (vouchers de hospedagem, passagens aéreas gerais, transfers, seguro, ingressos, roteiros e contratos). **Nunca polui a ficha cadastral do cliente no CRM**.
    - **👤 Para o Passageiro**: Documento gravado com `cliente_id` e `viagem_id` (e `passageiro_nome`). Fica registrado permanentemente na ficha do cliente e também visível na viagem identificando a quem pertence (`👤 Nome do Passageiro`).
  - **Inferência Inteligente Contextual**: Documentos com nomes indicando identificação pessoal (`passaporte`, `rg`, `cnh`, `visto`) já são pré-selecionados automaticamente como **Passageiro**. Documentos com termos operacionais (`hotel`, `aereo`, `voo`, `reserva`, `voucher`, `seguro`) são pré-selecionados como **Viagem**. O consultor pode alternar a qualquer momento com 1-clique.
  - **Suporte a Viagens com Múltiplos Passageiros (PAX)**:
    - Quando a viagem possui múltiplos passageiros (titular + dependentes cadastrados em `passaportes`/família), a opção Passageiro abre o combo listando todos os membros para seleção imediata.
    - Quando a viagem possui apenas 1 passageiro (apenas o titular), o sistema associa diretamente ao titular sem exibir campos redundantes.
  - **Filtro Limpo na Ficha do Cliente (`/clientes`)**:
    - O método `AnexosService.listarAnexos(undefined, clienteId, { apenasPessoais: true })` oculta automaticamente comprovantes, reservas e vouchers de viagens antigos que possam ter sido gravados antigamente associados ao cliente. A ficha exibe estritamente os documentos pessoais (`PASSAPORTE`, `RG`, `CNH`, `VISTO`).

- **Controle de Exclusão com Auditoria**: Apenas administradores ou o consultor autor do envio possuem autorização para excluir documentos anexados.

- **Integração com PaxFlow Risk Score™**:
  - Anexos categorizados como `VOUCHER_HOTEL`, `VOUCHER_AEREO`, `VOUCHER_TRANSPORTE` ou `SEGURO` abatem automaticamente pendências do pilar de Vouchers e Logística da viagem.
  - Documentos de identidade (`RG`, `CNH`) comprovados nos anexos do passageiro validam sua conformidade documental em viagens nacionais e destinos Mercosul, impedindo penalidades indevidas por ausência de passaporte internacional.

- **Compressão Inteligente Client-Side de PDFs Acima de 25MB (`PdfCompressorService.ts`)**:
  - **Gatilho Estrito**: O motor só entra em ação quando o arquivo for do tipo PDF e seu tamanho ultrapassar 25MB (limite operacional do sistema). Documentos com até 25MB ou em formatos de imagem são processados instantaneamente sem acionar o módulo.
  - **Arquitetura de Lazy Loading**: As bibliotecas de manipulação e renderização gráfica (`pdfjs-dist` e `pdf-lib`) são carregadas sob demanda via importação dinâmica exclusivamente na máquina do usuário quando o gatilho é disparado, garantindo **zero impacto** no tempo de carregamento da aplicação no dia a dia.
  - **Metodologia de Rasterização Visual (150 DPI)**: Cada página do PDF é renderizada em canvas gráfico em escala proporcional a 150 DPI e convertida para JPEG balanceado (qualidade 0.75 a 0.80), preservando com total nitidez assinaturas, carimbos e textos para impressão e leitura. Em seguida, um novo documento limpo e leve é remontado em memória via `pdf-lib`.
  - **Experiência do Usuário (UX)**: A modal `UploadAnexoModal` exibe badge visual ("⚡ Otimização Automática") e transmite feedback em tempo real página a página ("Otimizando documento: Página X de Y...") antes da gravação no Supabase Storage.
  - **Tratamento de Exceção e Fallback**: Se mesmo após a compressão a 150 DPI o documento continuar acima de 25MB (como catálogos de centenas de páginas), o sistema emite alerta amigável detalhando o tamanho reduzido atingido e orienta o usuário a desmembrar o arquivo.

- **Exclusão Resiliente de Anexos Oficiais e Legados**:
  - O método `AnexosService.excluirAnexo` opera com detecção inteligente de tipo de identificador:
    - **Anexos Oficiais (`documentos_anexos`)**: Identificados por UUID, removidos da tabela relacional e desvinculados do Storage.
    - **Documentos Legados da Ficha do Cliente (`legado-cliente-{id}`)**: Não disparam queries `DELETE` com strings não-UUID na tabela `documentos_anexos` (evitando erros 400 do PostgreSQL). Atualizam a tabela `clientes` limpando `google_drive_folder_url`, `passaporte_numero` e `passaporte_validade`, além de purgar o arquivo físico correspondente do Supabase Storage.
  - Sincroniza em tempo real a interface da Ficha do Cliente e do Gerenciador de Viagens, impedindo a exibição de documentos fantasmas ou links órfãos.

- **Resiliência a Schema Drift (Padrão Zero-Break)**:
  - O serviço `AnexosService` conta com tratamento nativo para erros de colunas inexistentes (`42703`, `PGRST204` ou `PGRST200`), abrangendo as colunas `numero_documento`, `data_validade` e `passageiro_nome`. Caso a coluna ainda não tenha sido criada no Supabase, a gravação é retrocedida para o schema base de forma transparente, mantendo a operação da agência 100% ativa sem toasts vermelhos nem interrupções.

- **Políticas de RLS para Storage (`documentos-clientes`) e Tabela (`documentos_anexos`)**:
  - Provisionamento das políticas completas de segurança em nível de linha (RLS) para o bucket de storage `documentos-clientes` (`storage.objects`) e para a tabela relacional `public.documentos_anexos`.
  - Garante operações irrestritas de `SELECT`, `INSERT`, `UPDATE` e `DELETE` para todos os usuários com papel autenticado (`TO authenticated`), prevenindo o erro genérico de _"Acesso negado. Você não tem permissão para realizar esta operação."_ durante o envio de comprovantes e documentos por consultores.
  - No frontend, o `errorTranslator` e o serviço `AnexosService` contam com mensagens contextuais de apoio diagnóstico caso o bucket não tenha sido provisionado com as políticas no ambiente de banco de dados.

- **Persistência Estrita em Tabela Relacional & Higienização de Observações**:
  - Eliminação de fallbacks que gravavam comentários HTML contendo JSON (`<!-- PAXFLOW_ANEXOS:[...] -->`) na coluna `observacoes` da tabela `viagens`.
  - Em caso de falha de persistência no banco (tabela inexistente ou bloqueio de permissão RLS), o sistema não polui campos de anotações humanas e exibe mensagem amigável e clara para o consultor, logando detalhes técnicos no console.
  - Implementação da função `limparObservacoesTralha` tanto na renderização visual do formulário de viagem quanto no salvamento dos dados, garantindo que qualquer texto técnico residual legado seja imediatamente removido sem perda de notas operacionais legítimas.
  - Migração sob demanda e transparente: ao carregar uma viagem com histórico legado em comentários, os arquivos são registrados na tabela oficial `documentos_anexos` e a coluna `observacoes` da viagem é higienizada no banco de dados.

---

### 3.32 Melhorias de Usabilidade, Produtividade e Feedback Visual de UX (Plano 1)

Pacote de micro-interações, transparência de estado e aceleração de produtividade operacional desenvolvido para otimizar o fluxo diário dos consultores e administradores da agência:

1. **Barra de Chips de Filtros Ativos no Dashboard**:
   - **Feedback Visual Imediato**: Renderiza tags (chips) arredondadas elegantes abaixo das abas de status sempre que qualquer critério de filtragem estiver ativo (termo de busca, períodos de datas financeiro/ida/volta, equipe/consultor, conferências financeiras/processo ou fase de venda).
   - **Desativação Granular em 1-Clique**: Cada chip possui botão de remoção individual (`✕`) para que o usuário possa desativar um critério específico sem perder a configuração dos demais.
   - **Ação Rápida de Limpeza Total**: O botão `Limpar Todos` restaura a visualização global de forma instantânea.

2. **Search Highlighting Inteligente (Realce Visual em Amarelo)**:
   - Utilitário puro e de alta performance (`highlightMatch` em `src/utils/textHelper.ts`) com escape seguro de caracteres especiais de Regex.
   - Aplica realce com tag `<mark>` estilizada em âmbar nos resultados pesquisados em tempo real nos módulos de **Dashboard / Viagens** (cliente, código de referência, destino), **Orçamentos** (cliente, código de referência, destino, contato) e **Central de Reembolsos** (cliente, código de referência, destino, fornecedor, localizador).

3. **Pills de Agendamento Rápido no Inbox (1-Toque)**:
   - Botões de seleção rápida integrados à seção de agendamento de lembretes no modal de Nova Mensagem Direta (`NewMessageModal.ts`):
     - `⚡ Hoje 17h`: Preenche a data de hoje no turno da tarde.
     - `☀️ Amanhã 09h`: Define o dia seguinte no turno da manhã.
     - `🗓️ Em 3 dias`: Pula 3 dias no calendário no turno da manhã.
     - `💼 Próx. Segunda`: Calcula e seleciona automaticamente a próxima segunda-feira útil.
   - Reduz drasticamente o tempo necessário para criar follow-ups e tarefas para a equipe.

4. **Calculadora Reativa & Barra de Status de Detalhamento Financeiro de Produtos**:
   - Barra visual de status em tempo real integrada ao painel de edição de produtos da viagem (`EditTravelModal.ts` / `DashboardTemplates.ts`).
   - Calcula em tempo real o percentual de conciliação entre o **Valor de Venda** e o rateio de custos (**Tarifa + Taxas + Comissão + Markup + RAV**).
   - Exibe indicador visual dinâmico (`✅ 100% OK (Totalmente Detalhado)` em verde ou `⏳ X% Detalhado` em âmbar com indicação do saldo pendente).

5. **Feedback Visual Inline no Botão Salvar**:
   - Ao salvar alterações no cadastro de viagens ou na edição de produtos, o botão de ação principal transiciona suavemente seu estado e cor para `✅ Salvo com Sucesso!` em verde esmeralda com sombra brilhante antes do recarregamento dos dados, fornecendo confirmação tátil e inequívoca da persistência no banco.

6. **Painel Financeiro Limpo & Desacoplamento de Valores no Gerenciamento da Viagem (`EditTravelModal.ts`)**:
   - Os totalizadores superiores (**Valor da Viagem**, **Total em Produtos**, **Alocação** e **Rentabilidade**) operam de forma 100% informativa e não intrusiva.
   - O sistema elimina qualquer sobreposição ou sugestão automática de sobrescrita de valores, garantindo que o consultor tenha autonomia total para definir e ajustar os valores comerciais da viagem e o detalhamento individual de cada produto sem bloqueios desnecessários.

### 3.33 Melhorias de Eficiência Operacional, Pipeline e Ações Rápidas de UX (Plano 2)

O **Plano 2 de UX** expande o ganho de agilidade e a ergonomia de uso do PaxFlow em 6 pilares estratégicos:

1. **Lead Aging (Tempo no Estágio) no Pipeline de Orçamentos [UPDATED]**:
   - Badges visuais calculam e exibem automaticamente o tempo em dias decorrido desde a última movimentação da proposta no Kanban:
     - 🟢 **Recente**: Até 2 dias na etapa (ex: `🟢 Hoje`, `🟢 1d na etapa`).
     - 🟡 **Moderado**: De 3 a 5 dias sem movimentação (ex: `🟡 4d na etapa`).
     - 🔴 **Crítico**: Acima de 5 dias estagnado (ex: `🔴 8d na etapa`), acionando animação pulsante para chamar a atenção imediata do consultor.
   - **Reinicialização ao Retornar para Solicitado**: Ao retornar uma proposta de `EM_ANDAMENTO` ou `AGUARDANDO` para `SOLICITADO` (via botão `↩️`, `🔄` ou menu rápido), o timestamp `updated_at` é renovado para o momento atual no banco e na interface, reiniciando o contador de tempo na etapa para `🟢 Hoje`.

2. **Menu de Ações Rápidas nos Cards de Orçamento (`⋮`) & Ações de Transição [UPDATED]**:
   - Dropdown compacto no topo direito de cada card que permite executar ações imediatas sem precisar abrir o modal detalhado:
     - **Voltar para Solicitado (`↩️`)**: Atalho direto tanto no menu rápido quanto no card para retroceder um orçamento em andamento ou aguardando para `SOLICITADO`, reiniciando seu Lead Aging.
     - **Alteração de Temperatura em 1-Toque**: Modifica a classificação comercial para 🔥 Quente, ⚡ Normal ou ❄️ Frio com persistência imediata no Supabase.
     - **WhatsApp Direto**: Dispara o envio de mensagem pré-formatada.
     - **Lembrete Rápido (+2 dias)**: Cria automaticamente um lembrete com agendamento no Inbox para daqui a 2 dias (turno manhã).
     - **Ver Detalhes / Notas**: Abertura instantânea da ficha completa.

3. **Central de Reembolsos, Acompanhamento Financeiro & Tratativas Operacionais**:
   - Barra de navegação tipo _pills_ no topo da tabela com contadores recalculados em tempo real segmentados pelos **4 Status da Tratativa**:
     - `Todos (N)`
     - `🏢 Ação Agência (N)` (`pendente_agencia`)
     - `✈️ Ação Fornecedor (N)` (`pendente_fornecedor`)
     - `🌐 Ação Agaxtur (N)` (`pendente_agaxtur`)
     - `✅ Concluídos (N)` (`concluido`)
   - **Campos e Rastreabilidade Completa**:
     - **ID do Reembolso**: Identificador único com formatação e cópia rápida (`#RMB-XXXX`).
     - **Viagem**: Código de referência (`VIA-XXXX`), Destino e Localizador (LOC).
     - **Produto & Valor**: Tipo de produto, fornecedor, descrição e o **Valor Original do Produto** na venda.
     - **Forma de Devolução**: Coluna dedicada e badge no card exibindo modalidade (`Estorno Cartão de Crédito`, `Pix / Transferência Bancária`, `Carta de Crédito / Voucher Fornecedor`).
     - **Acompanhamento dos 4 Valores**: **Valor do Produto**, **Valor Solicitado**, **Valor Aprovado** e **Valor Utilizado pelo Pax**, com cálculo automático do Saldo Restante (`Aprovado - Utilizado`).
     - **Botão de Ação Direta no Card de Produto (`💸`)**: No modal de edição da viagem (`EditTravelModal`), cada produto possui botão de 1-clique para abrir a solicitação de reembolso pré-preenchida.
     - **Desacoplamento do Ciclo Operacional & Cancelamentos Parciais**: O checkbox de alteração de status geral da viagem no modal de solicitação vem desmarcado por padrão (`atualizarStatusViagem: false`). Apenas o produto individual tem status alterado para `reembolsado`, permitindo que a viagem continue ocorrendo no mundo real e alcance sua conclusão/pós-viagem normalmente sem ser travada. A marcação para alterar a viagem para `reembolso_solicitado` fica restrita a cancelamentos integrais da venda.
     - **Alertas Cross-Viagem & Cadastro de Passageiro**: Se um passageiro tiver processos de reembolso em andamento, o sistema exibe alertas em todas as suas viagens abertas no `EditTravelModal` (com destino e código da viagem de origem) e na Ficha Cadastral (`ClienteDetalhesModal`), além de badge `💸 Reembolso` nos destinos do Dashboard.
     - **Alerta de Regularização em 1-Clique na Central de Reembolsos**: Se existirem viagens com status `reembolso_solicitado` sem linha na tabela `reembolsos`, a tela exibe card de alerta com botão `💸 Abrir Ficha` para resgate e regularização imediata.
     - **Modal de Edição Rápida de Valores (`✏️ Valores`)**: Permite ajustar a qualquer momento os valores aprovados, créditos utilizados e notas de negociação.
   - **Resiliência a Schema Drift (Zero-Break) & Integridade de Viagens**: Fallback transparente para o campo `observacoes_financeiras` em caso de erro `42703` na gravação de `forma_devolucao` ou outros campos novos, aliado à blindagem defensiva na sincronização de status da viagem e à migração DDL da coluna `updated_at` na tabela `viagens`.

4. **Upload Inteligente de Documentos com Triagem de Passageiro**:
   - Diálogo de triagem operacional em todos os uploads da viagem (`UploadAnexoModal`):
     - Opção 1: **Documento do Passageiro** (Passaporte, Visto, RG/CPF, Autorização). Em viagens com múltiplos passageiros, abre seletor dropdown para vincular exatamente ao passageiro titular ou dependente.
     - Opção 2: **Documento da Viagem** (Vouchers gerais de hotel/aéreo, recibos de quitação e contratos da agência).
   - Armazenamento em `documentos_anexos` com nova coluna `passageiro_nome`, indexada e persistida no Supabase Storage.

5. **Sync Scroll Espelhado no PaxFlow Studio™**:
   - Rolagem vertical sincronizada e proporcional entre a coluna do editor e a janela do **Live Preview** no modo desktop, garantindo que o consultor visualize no preview exatamente o dia ou serviço que está preenchendo no editor.

6. **Drag & Drop de Vouchers Diretamente sobre o Produto**:
   - Cards de produtos no modal de gerenciamento de viagens tornam-se zonas de soltura nativas HTML5.
   - Ao arrastar um arquivo PDF ou imagem sobre o card, o produto recebe destaque visual com borda tracejada índigo e aciona a janela de upload do `UploadAnexoModal` com vínculo automático àquele produto e passageiro.

7. **Atalho Universal de Teclado `Ctrl + Enter` / `Cmd + Enter`**:
   - Padronização de atalho de teclado para submissão imediata em:
     - Caixa de comentários e anotações (produtos, orçamentos e viagens).
     - Modal de Nova Mensagem Direta do Inbox (campos de assunto e corpo).
     - Formulário principal de Edição de Viagem e observações.

### 3.34 Experiência Premium, Inteligência Relacional e Microinterações de UX (Plano 3)

O **Plano 3 de UX** consolida a experiência de classe mundial do PaxFlow, integrando governança cadastral, visão 360° do passageiro, assistentes de conversão e transições visuais de alta fidelidade:

1. **Barra de Completude Cadastral (Profile Completeness na Ficha do Cliente)**:
   - Indicador visual em anel/badge no topo da Ficha do Cliente que audita e quantifica o preenchimento de dados essenciais para viagens:
     - 🔴 **< 50% (Baixo)**: Faltam dados críticos (contatos ou documentos).
     - 🟡 **50% a 79% (Médio)**: Contatos básicos preenchidos, pendente passaporte ou data de nascimento.
     - 🟢 **≥ 80% (Alto/Completo)**: Ficha com governança 100% apta para emissão nacional e internacional.
   - Tooltip flutuante interativo que decompõe em tempo real os itens concluídos (`✅ Nome`, `✅ E-mail`, `✅ Telefone`, `✅ CPF/CNPJ`) e as pendências ativas (`⚠️ Data de Nascimento`, `⚠️ Passaporte e Validade`).

2. **Linha do Tempo Unificada do Cliente (PaxFlow Customer 360°)**:
   - Aba dedicada na Ficha do Cliente que agrega todos os pontos de contato e eventos históricos do passageiro em ordem cronológica reversa:
     - 👤 **Cadastro Inicial**: Data de criação da ficha e canal de aquisição.
     - 📋 **Orçamentos Solicitados**: Histórico de cotações, destinos e status de proposta.
     - ✈️ **Viagens Operacionais**: Vendas confirmadas, localizadores (LOCs), datas de embarque e valores.
     - 🪪 **Documentos Anexados**: Passaportes, vistos e vouchers arquivados no Google Drive.
     - ⭐ **Feedbacks & Avaliações NPS**: Notas e depoimentos do pós-viagem.

3. **Assistente Passo a Passo para Conversão de Orçamento em Viagem (Mini-Wizard)**:
   - Transformação do fluxo de fechamento de vendas em um assistente guiado em 2 passos:
     - **Passo 1 — Validação do Passageiro**: Confirmação do titular, contatos, validação estrita de CPF/CNPJ com máscara e obrigatoriedade condicional de Data de Nascimento (para pessoas físicas).
     - **Passo 2 — Dados de Roteiro & Finanças**: Definição do destino com autocomplete inteligente, datas de ida/retorno, data do financeiro, valor total da venda e notas operacionais (ou vinculação direta a viagem existente).
   - Stepper visual superior de progresso e validação de consistência entre etapas.

4. **Reordenação Drag & Drop de Dias do Roteiro no PaxFlow Studio™**:
   - Cada bloco de dia no editor estruturado de propostas conta com uma alça de arraste nativa (`⋮⋮`).
   - Permite arrastar qualquer dia de viagem para uma nova posição cronológica com o mouse, acionando a renumeração sequencial automática (`diaNumero = index + 1`) e atualização instantânea do Live Preview e das lâminas do caderno em PDF.

5. **Telas de Carregamento Esqueleto (Skeleton Screens)**:
   - Eliminação de spinners estáticos convencionais por placeholders pulsantes estruturados (`animate-pulse`) via utilitário `skeletonHelper.ts`.
   - Espelha com fidelidade geométrica o formato de tabelas, cards e fichas detalhadas durante o carregamento de dados do Supabase, prevenindo qualquer salto visual de layout (CLS).

6. **Gestos de Deslizar nos Cards Mobile (Swipe Actions)**:
   - Suporte a gestos nativos de toque para smartphones e tablets:
     - 👉 **Deslizar para a Direita**: Dispara o envio imediato de mensagem pré-formatada no WhatsApp do passageiro.
     - 👈 **Deslizar para a Esquerda**: Abre a gaveta de detalhes operacionais da viagem.

### 3.35 Atalho Rápido e Modal de Cadastro do Cliente na Venda

O componente `ClienteDetalhesModal` resolve o atrito operacional de consulta e edição de dados de passageiros durante o atendimento e gestão de viagens ativas:

1. **Botão de Atalho Integrado (`👤 Ver Ficha`)**:
   - Localizado diretamente ao lado do campo de seleção de passageiro no modal de edição da venda (`EditTravelModal`).
   - Habilita e desabilita dinamicamente conforme a seleção do cliente no formulário da viagem.

2. **Modal Sobreposto (Camada Superior `z-[60]`)**:
   - Abre sobre o modal da viagem em background sem fechar o formulário de edição nem descartar alterações não salvas de produtos, datas ou valores.
   - Suporta fechamento por botão ✕, tecla `Escape` e clique no backdrop com animações suaves de escala e opacidade.

3. **Edição Completa e Governança de Dados**:
   - Permite visualizar e editar todos os campos cadastrais:
     - **Dados Pessoais & Contato**: Nome Completo, E-mail, Telefone/WhatsApp, CPF/CNPJ (com validação e máscara), Data de Nascimento, Endereço e Origem do Lead.
     - **Passaportes & SLA de Validade**: Controle de passaportes de titulares e acompanhantes com alertas visuais para prazos críticos (< 180 dias ou expirados).
     - **Preferências & Observações**: Notas gerais, milhagem/programas de fidelidade e preferências de assentos/alimentação.

4. **Sincronização em Tempo Real com a Venda**:
   - Ao salvar as alterações, os dados são persistidos no Supabase e propagados imediatamente para o formulário da viagem em memória (atualizando o `<select>` de clientes e as referências do passageiro) sem recarregar a tela.

### 3.36 PaxFlow FinRecon™ (Módulo de Conciliação Bancária & Fechamento Contábil)

O módulo **PaxFlow FinRecon™** (rota `#conciliacao`, restrito a Gestores e equipe Financeira) centraliza a governança e o cruzamento financeiro de extratos bancários com as vendas e recebimentos do sistema:

1. **Importação Universal de Extratos (OFX e CSV)**:
   - Suporte nativo para arquivos `.ofx` e `.csv` dos principais bancos brasileiros (Itaú, Bradesco, Santander, Banco Inter, Nubank, Banco do Brasil, C6 Bank e Caixa).
   - Zona de dropzone com drag-and-drop, extração imediata das movimentações, prévia com resumo de créditos/débitos e gravação em lote.
   - Arquivamento automático do arquivo original no bucket `extratos-bancarios` do Supabase Storage.

2. **Motor de Casamento Inteligente (Smart Matching™)**:
   - Algoritmo heurístico de pontuação (0 a 100 pontos) que compara as entradas bancárias com os recebimentos pendentes (`loc_pagamentos`):
     - **Valor Exato (+60 pts)** ou **Variação de Taxa de Gateway <= 5% (+40 pts)**.
     - **Proximidade de Data**: mesmo dia (+30 pts), ±1 dia (+25 pts) ou ±3 dias (+15 pts).
     - **Correspondência Textual**: código do localizador (LOC) (+25 pts) ou primeiro nome do passageiro (+15 pts).
   - Apresenta card com sugestões automáticas de alta confiança para **Conciliação em 1-Clique**.

3. **Conciliação Flexível (1:1 e 1:N) & Absorção de Taxas**:
   - **1:1**: Um lançamento bancário liquidando um recebimento de venda.
   - **1:N**: Um único crédito bancário liquidando múltiplos recebimentos (ex: lote de cartão ou TED agrupada).
   - **Absorção Automática de Taxas**: Checkbox inteligente para registrar a diferença de centavos ou percentuais como taxa de gateway/adquirente, sem gerar pendência residual.

4. **Justificativa de Lançamentos Não Operacionais**:
   - Classificação rápida de entradas e saídas que não pertencem a vendas de viagens (Aportes de Capital, Rendimentos de Aplicação, Transferências Entre Contas, Empréstimos e Estornos de Fornecedor), integrando-os ao saldo resolvido.

5. **Fechamento de Competência Contábil (`🔒 Fechar Mês`)**:
   - Trancamento de competências mensais (`YYYY-MM`) com consolidação de valores conciliados e observações de auditoria, protegendo os dados históricos contra edições indevidas.

6. **Exportação Gerencial em Planilha**:
   - Exportação em formato CSV padronizado (UTF-8 com BOM) para abertura perfeita no Microsoft Excel.

7. **Arquitetura Zero-Break (Resiliência a Schema Drift)**:
   - Tratamento nativo para ausência de tabelas ou colunas (`42P01` / `42703` / `PGRST204`), com fallbacks encadeados em `importarLoteExtrato` (tentativa alternativa com `banco_origem`, incorporação em `nome_arquivo` e payloads mínimos de segurança), garantindo que a aplicação continue operando sem quebras ou travamentos mesmo antes de rodar migrações DDL no banco.

### 3.37 Design System de Tabelas, Proporções e Padronização Visual PaxFlow

Com o objetivo de eliminar assimetrias, alturas discrepantes e o desalinhamento visual ("efeito serrote"), o PaxFlow institui o protocolo mandatório **DESIGN TOKENS PAXFLOW** em todos os módulos da plataforma:

1. **Altura Uniforme de Controles (`h-[42px]`)**:
   - Todos os botões de ação principais e secundários no topo das páginas (`Dashboard`, `Orcamentos`, `Relatorios`, `Inbox`, `Reembolsos`, `Conciliacao`, `Clientes` e `Cadastros`) utilizam estritamente `h-[42px]`.
   - Campos de busca (`input`), seletores dropdown (`select`) e contêineres de abas (`div`) utilizam a mesma altura de 42px.
   - Alinhamento vertical na mesma linha de base (`items-center` ou `items-end`), garantindo simetria absoluta e sem saltos visuais ao alternar opções.

2. **Cabeçalhos de Tabelas Unificados e Congelados (`sticky thead`)**:
   - Todas as tabelas do sistema compartilham os mesmos tokens de contraste e tipografia:
     `text-[9px] uppercase tracking-widest font-black text-slate-400 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800`.
   - **Cabeçalho Congelado no Topo**: Contêineres de tabelas extensas utilizam `overflow-y-auto max-h-[600px]` (ou `max-h-[650px]`) e cabeçalho `sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 shadow-xs`, mantendo os títulos das colunas permanentemente visíveis enquanto o usuário rola o corpo de dados.
   - Células de dados (`td`): `py-2.5 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap`.
   - Valores monetários e códigos: formatação monoespelhada com `font-mono tabular-nums`.

3. **Eliminação do "Efeito Serrote" nas Colunas de Ação**:
   - As colunas de ação recebem largura fixa (`w-28` ou `w-32`) e alinhamento centralizado (`text-center`).
   - Os botões em linha são contidos em `<div class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">`, garantindo que os botões de todas as linhas fiquem perfeitamente empilhados na mesma vertical.
   - Botões de ícones: `w-7 h-7` ou `w-8 h-8` com cantos `rounded-lg`, transição suave e escala ativa `active:scale-95`.

4. **Proteção de Transbordo com Scroll Fade**:
   - Todas as tabelas ricas contam com contêiner envolto em `overflow-x-auto custom-scrollbar scroll-indicator-fade min-w-[...]`, impedindo que colunas sejam ocultadas sem aviso visual ao usuário em telas menores ou monitores convencionais.

### 3.38 Painel de Filtros Avançados Combináveis, Resumo Financeiro & Exportação CSV de Viagens

Para atender operações de agências de alto volume e demandas complexas de cruzamento operacional e contábil, a tela de Viagens conta com um componente especialista e desacoplado — `DashboardFilterBar.ts` (`src/components/dashboard/DashboardFilterBar.ts`), integrado ao `Dashboard.ts` por meio de contratos formais de estado (`DashboardFilterState`), contexto de renderização (`DashboardFilterContext`) e despachante de eventos (`DashboardFilterBarHandlers`), mantendo a reatividade instantânea, métricas financeiras consolidadas e exportação para planilhas:

1. **Botão e Painel Expansível `🎛️ Avançado (N)` & Abertura Inteligente**:
   - Substitui o filtro simples de data por um botão dinâmico com badge indicativo da quantidade de critérios ativos em tempo real.
   - **Comutação Automática para "🌐 Ver Tudo" e Status "Todos"**: Ao clicar em **🎛️ Avançado**, o sistema alterna imediatamente o período de visualização para **Ver Tudo** (`viewModeMonth = 'all'`) e a aba de status para **Todos** (`activeStatusTab = 'todos'`), eliminando qualquer restrição invisível do mês corrente ou de abas operacionais específicas e prevenindo apontamentos de falsos erros/sumiço de registros.
   - **Botão Primário "✓ OK - Aplicar Filtros", Responsividade Mobile & Tecla Enter**: No rodapé fixo do painel avançado, o botão destacado `✓ OK - Aplicar Filtros` (com token de ação primária PaxFlow) confirma os dados de qualquer input pendente, recolhe automaticamente o painel de filtros e foca diretamente na tabela de resultados atualizada. Em dispositivos móveis (telas menores), o painel opera como sobreposição dedicada (`fixed inset-0 z-[60]`) independente da contenção de altura da página, apresentando rodapé fixo com botão de largura total (`w-full h-[42px]`) e botão de aplicação rápida no topo (`✓ Aplicar`), eliminando cortes laterais ou verticais e garantindo usabilidade total no celular. Pressionar a tecla `Enter` em qualquer campo ou `Escape` para recolher dispara o mesmo comportamento de controle rápido.
   - Painel colapsável moderno com background card suave, bordas translúcidas e transição fluida.

2. **Critérios Combinatórios Disponíveis**:
   - **Produtos / Serviços (Regra E vs OU)**: Multi-select em pills dinâmicos (Aéreo, Hotel, Seguro, Carro, Transfer, etc.). Suporte a alternância entre `Contém TODOS [E]` (interseção: a viagem precisa conter todos os produtos selecionados) e `Contém QUALQUER [OU]` (união: a viagem precisa conter pelo menos um dos produtos).
   - **Produtos com Markup e/ou RAV (Rentabilidade Avançada)**: Pills rápidas de categorização de margem operacional:
     - `Todos`: Todas as viagens sem restrição de margem.
     - `💎 Com Markup`: Filtra viagens que possuam ao menos um produto com Markup (`markup > 0`).
     - `⚡ Com RAV`: Filtra viagens que possuam ao menos um produto com Remuneração Adicional de Venda (`rav > 0`).
     - `💎⚡ Markup OU RAV`: Filtra viagens que possuam ao menos um produto com Markup ou RAV (`markup > 0 || rav > 0`).
     - `✨ Ambos (MKP + RAV)`: Filtra viagens que possuam simultaneamente produtos com Markup e RAV (`markup > 0 && rav > 0`).
     - `🚫 Sem MKP/RAV`: Filtra viagens compostas apenas por comissão pura tradicional (`markup === 0 && rav === 0`).
     - **Faixas Numéricas de Markup e RAV (R$)**: Inputs numéricos para estipular valores mínimos e máximos em R$ tanto para o Markup acumulado quanto para o RAV total da viagem.
   - **Consultores / Usuários Responsáveis**: Multi-select em pills interativos com avatar/iniciais circulares coloridas e nome do consultor, permitindo filtrar viagens de um ou múltiplos consultores simultaneamente para fechamentos e auditorias de equipes.
   - **Formas de Recebimento (Meios de Pagamento)**: Pills com as formas cadastradas na agência (_Pix 🪙, Cartão de Crédito 💳, Boleto 📄, Faturado 💼, Dinheiro 💵, TED 🏦_), cruzando com os recebimentos registrados em `loc_pagamentos`.
   - **Origem do Lead / Canais de Captação**: Pills com ícones e nomes das origens ativas (_WhatsApp 📱, Instagram 📸, Indicação 🤝, Google 🔍, Site 🌐, Loja 🏬, etc._), filtrando pela origem do cliente titular da viagem.
   - **Quantidade de Passageiros (PAX)**: Pills de faixas de capacidade operacional (_`👤 1 PAX`_, _`👥 2 PAX`_, _`👨‍👩‍👧 3 a 5 PAX`_, _`🚌 6+ PAX`_).
   - **Tags / Classificações**: Pills multi-select com as tags do cliente e da viagem (_VIP, Corporativo, Família, Lua de Mel, Resort, Aventura, etc._).
   - **Período e Atalho Rápido Mês/Ano**: Seletor rápido de competência (`YYYY-MM`, ex: `2026-02`) com aplicação instantânea, além de campos de Data Inicial e Data Final com escolha do tipo de data (`Data Criação`, `Data Financeiro`, `Data Ida`, `Data Volta`).
   - **Destinos Multi-Select**: Pills selecionáveis de todos os destinos cadastrados no sistema.
   - **Fornecedor / Cia Aérea / Consolidadora**: Campo de busca textual com auto-filtro instantâneo sobre fornecedores dos produtos das viagens.
   - **Faixas Financeiras (R$)**: Sliders/inputs numéricos para `Valor Venda Mínimo/Máximo` e `Rentabilidade Total Mínima/Máxima`.
   - **Vouchers / Anexos**: Filtro tri-state (`Todos`, `Com Vouchers / Anexos`, `Sem Vouchers / Anexos`).
   - **Conferência & Processo**: Filtros para conferência de processo (`Todos`, `Conferidos`, `Pendentes`) e conferência financeira de LOCs.
   - **Alertas Operacionais & Risco**: Filtro para viagens com alertas de SLA ativos ou classificação PaxFlow Risk Score™ (Crítico, Atenção, Saudável).

3. **Barra de Resumo Financeiro em Tempo Real**:
   - Localizada acima do grid de viagens, atualiza-se instantaneamente a cada tecla ou seleção:
     - **Vendas Totais**: Soma dos valores de venda do conjunto filtrado.
     - **Rentabilidade Acumulada**: Lucro bruto/comissões apuradas no recorte.
     - **Ticket Médio**: Média monetária por viagem ativa no filtro.
     - **Total de Viagens**: Contagem de passageiros/dossiês correspondentes.

4. **Barra de Chips de Filtros Ativos**:
   - Chips visuais no topo do grid para cada critério configurado com botão `✕` para remoção pontual sem necessidade de reabrir o painel.
   - Botão `Limpar Todos` para reset total instantâneo dos filtros.

5. **Exportação Formatada para Excel (CSV Brasil)**:
   - Botão `📥 Exportar CSV` no cabeçalho operacional.
   - Gera arquivo `.csv` codificado em UTF-8 com BOM (`\uFEFF`) e delimitador `;` (ponto e vírgula).
   - Formatação monetária com vírgula decimal brasileira (`R$ 2.500,00` -> `2500,00`) e datas `DD/MM/AAAA`.

### 3.39 Tabela Operacional Desktop, Cards Mobile & Gestos Swipe (ViagensTableView.ts)

A listagem operacional de viagens conta com o componente especialista `ViagensTableView.ts` (`src/components/dashboard/ViagensTableView.ts`), responsável por comutar dinamicamente entre visualização desktop (tabela densa) e visualização mobile (cards táteis):

1. **Tabela Densa Desktop com Cabeçalhos Ordenáveis**:
   - Cabeçalhos interativos com indicadores visuais de ordenação (`▲`, `▼`, `⇅`) para colunas como `SLA`, `Cliente`, `Destino / Produtos`, `Data Fin.`, `Financeiro`, `Consultor` e `Fase / Status`.
   - Badges operacionais integrados: PaxFlow Risk Score™ com acesso direto ao diagnóstico (`RiskDiagnosisDrawer`), status de pagamento quitado (`✔️ PAGO`), cotas proporcionais de parceria (`🤝 Parceria`), e tags de processos de reembolso pendente.
   - Dropdown inline de alteração rápida de status com validação prévia de conformidade (data financeiro, reconciliação de produtos e saldo zerado) e travas automáticas para o fluxo de reembolso.
   - Coluna de Ações padronizada com largura travada: Botões `🔍 Ver Detalhes`, `WhatsApp` e `📋 Copiar NPS` (ativo em pós-viagem).

2. **Cards Mobile Responsivos & Gestos de Deslizar (Swipe Actions)**:
   - Apresentação em cards compactos com borda colorida indicativa do SLA operacional (verde, amarelo ou vermelho pulsante).
   - Informações financeiras consolidadas (Valor da Venda, Rentabilidade e cota de parceria).
   - Suporte nativo a gestos táteis de deslizar:
     - **Deslizar para a direita (> 90px)**: Dispara instantaneamente a mensagem de WhatsApp com o cliente.
     - **Deslizar para a esquerda (< -90px)**: Abre a gaveta/modal de edição e produtos da viagem.
   - Botão de compartilhamento nativo de itinerário (`navigator.share`) com fallback automático para cópia de link na área de transferência.

### 3.40 Transições de Status, Criação de Viagem & Modo Co-Piloto Balcão (NovaViagemModal, ViagensTransicaoManager, BalcaoCopilotoSection)

No processo de desacoplamento e robustez da tela operacional de Viagens (`Dashboard.ts`), o núcleo de regras de negócio, modais e atendimento conjunto foi fatiado em componentes especialistas isolados:

1. **Modal de Criação de Viagem (`NovaViagemModal.ts`)**:
   - Componente localizado em `src/components/dashboard/NovaViagemModal.ts`.
   - Gerencia a abertura e o ciclo de vida completo do formulário modal para emissão de novas viagens, com busca e autocomplete inteligente de destinos cadastrados (`destinos`), validação de intervalo temporal de datas de ida e volta, cálculo de margem estimada e persistência direta no Supabase com resiliência a campos opcionais.

2. **Gerenciador de Transições e Regras de Negócio de Viagens (`ViagensTransicaoManager.ts`)**:
   - Componente localizado em `src/components/dashboard/ViagensTransicaoManager.ts`.
   - Implementa a máquina de estados rigorosa de conformidade:
     - **Trava de Fechamento**: Impede a passagem manual ou direta de 'Fechado' para 'Pós-Venda' ou 'Em Viagem' sem cumprimento dos critérios de embarque.
     - **Obrigatoriedade de Data Financeiro**: Exige a definição de data de competência financeira para viagens com produtos ativos antes da conclusão.
     - **Reconciliação e Recálculo Automático**: Detecta divergências entre a somatória dos produtos vinculados e o valor total cadastrado no cabeçalho da viagem, solicitando confirmação de ajuste automático antes de avançar o status.
     - **Delegação para Fluxo de Reembolso**: Ao acionar cancelamento ou estorno, orquestra a chamada de `SolicitarReembolsoModal` preservando a integridade da solicitação no banco de dados.

3. **Modo Co-Piloto & Pesquisa Multicritério de Balcão (`BalcaoCopilotoSection.ts`)**:
   - Componente localizado em `src/components/dashboard/BalcaoCopilotoSection.ts`.
   - Renderiza a faixa superior moderna e responsiva do Modo Co-Piloto quando a busca rápida textual detecta correspondências de clientes de outros consultores.
   - Apresenta cartões dedicados com dados do cliente (CPF, telefone, e-mail) e itinerários em andamento, permitindo que qualquer consultor presente na agência atenda presencialmente passageiros com 1-clique (`Atender 🤝`), abrindo o modal de edição e produtos de forma colaborativa e auditada.

4. **Motor de Filtragem Pura, SLAs e Totais Financeiros (`DashboardFilterEngine.ts`)**:
   - Componente localizado em `src/components/dashboard/DashboardFilterEngine.ts`.
   - Isola o motor de execução matemática e predicados lógicos em memória:
     - Regras de SLAs temporais dinâmicos (Pré-Embarque, Pós-Viagem e Reembolsos em Aberto);
     - Apuração proporcional de receitas de splits e parcerias entre consultores;
     - Filtragem combinatória multicritério com suporte a operadores booleanos `E` / `OU` sobre produtos, tags, formas de recebimento, origens e faixas de valores;
     - Ordenação multi-coluna estável e contagem de dossiês por fase operacional.

5. **Gerenciador de Estado Reativo de Filtros (`DashboardFilterStateManager.ts`)**:
   - Componente localizado em `src/components/dashboard/DashboardFilterStateManager.ts`.
   - Gerencia de maneira centralizada os mais de 35 parâmetros operacionais e avançados de busca, provendo métodos puros para alteração, remoção por chip (`removeSingleFilter`), reset global (`resetAllFilters`) e geração contratual do contexto visual (`getContext`) e dos ouvintes de evento (`createHandlers`).

6. **Exportador Especialista CSV para Excel Brasil (`DashboardExportManager.ts`)**:
   - Componente localizado em `src/components/dashboard/DashboardExportManager.ts`.
   - Gera relatórios analíticos em formato `.csv` compatível nativamente com o Microsoft Excel e LibreOffice Calc no padrão brasileiro (delimitador `;`, formatação monetária `R$ 0,00` e cabeçalho `\uFEFF` UTF-8 BOM).

### 3.41 Melhorias Estratégicas em Relatórios e Central de Lembretes

Para aprofundar o controle gerencial, a governança de auditoria e a agilidade nas rotinas de follow-up, o PaxFlow implementou uma série de melhorias fundamentais nas visões analíticas de Relatórios (`Relatorios.ts`) e no gerenciamento de Lembretes do Mission Control:

1. **Relatório de Desistências e Perdas Comerciais**:
   - **Orçamento Sobreposto com Zero-Crash**: O nome do cliente é um link clicável e a tabela analítica conta com a coluna de Ações com o botão `📄 Orçamento`. Ao clicar, o sistema abre diretamente o modal completo da proposta comercial (`VerNotasModal`) em modo sobreposto por cima da tela de Relatórios, sem desmanchar o estado dos filtros, da paginação ou da aba ativa.
   - **Blindagem Defensiva Contra Dados Nulos & Resiliência**: O modal trata de forma segura orçamentos com dados parciais ou ausentes (como contato sem separador de barra, contatos nulos, ausência de tags ou documentos), eliminando qualquer risco de travamento de tela por exceção de JavaScript (`TypeError: split of null`).
   - **Ergonomia e Fechamento Fluído**: O modal pode ser fechado a qualquer momento com a tecla `Escape`, clicando no botão `Fechar` (`✕`) ou clicando diretamente no backdrop escuro de fundo.
   - **Hierarquia de Z-Index & Caixas de Diálogo Invioláveis**: O sistema eleva as caixas de alerta, confirmação e prompts interativos (`showCustomConfirm`, `showCustomPrompt`, `showCustomAlert`) para `z-[100000]`, garantindo que perguntas de confirmação (como justificativa na reabertura do orçamento) fiquem sempre acima do modal de visualização (`z-[9999]`), sem bloqueio de cliques.
   - **Atalho de Conversa WhatsApp / Digisac**: Botão `💬 WhatsApp` na coluna de Ações que abre o modal de mensagens do Digisac em modo de visualização/controle com o histórico do cliente.

2. **Relatório de Embarques, Arquitetura de 6 Colunas (Zero Scroll) & Ações Compactas**:
   - **Tabela Fluida em 6 Colunas (Zero Scroll Horizontal)**: A tabela foi reestruturada para conter estritamente 6 colunas essenciais (`Data`, `Passageiro`, `Destino & Trecho`, `Consultor`, `Contato` e `Ações`), sem largura mínima forçada (`w-full`), encaixando-se perfeitamente no container em qualquer monitor ou notebook.
   - **Remoção de Código (LOC) da Tela**: Coluna omitida na interface para ganho de espaço visual e preservada na exportação Excel (CSV) para auditoria contábil.
   - **Avatar Redondo do Consultor**: Substituição do nome em texto por foto/avatar com nome completo no tooltip ao passar o mouse.
   - **Destino e Trecho Unificados**: O destino ganha destaque visual como link clicável, com o trecho limpo logo abaixo sem redundâncias (ex: `✈️ Ida` ou `✈️ Volta`).
   - **Alerta 🚨 Integrado**: Alertas operacionais vinculados ao embarque aparecem como badge compacto clicável diretamente ao lado do nome do passageiro.
   - **Navegação Clicável Direta**: Tanto o nome do passageiro quanto o destino abrem instantaneamente os detalhes da venda.

3. **Integração Global com WhatsApp / Digisac em Relatórios Analíticos**:
   - Disponibilização do botão de conversa no Digisac (`SendTemplateMessageModal.open({ ... focusChatHistory: true })`) em todas as visões que possuem passageiros e clientes vinculados:
     - Relatório de Desistências e Fuga de Receita
     - Relatório de Embarques e Trechos de Voo
     - Relatório de SLAs e Jornada de Pós-Venda
     - Relatório de Validação de Documentos Iminentes (Passaportes em Risco)
     - Painel Preditivo de Risco e Churn
   - Abre a gaveta de chat para visualização rápida sem efetuar disparos automáticos indevidos, utilizando resolução estrita de contato (`/api/v1/contacts`) para carregar exclusivamente o histórico do cliente selecionado em ordem cronológica, com fallback limpo de histórico vazio caso não haja interações prévias.

4. **Central de Lembretes com Descrição & Resolução de Nomes**:
   - Adição de campo de texto dedicado (`descricao`) na criação e agendamento de lembretes, permitindo detalhar claramente o objetivo da tarefa (ex: "Conferir marcação de assentos e voucher").
   - Resolução matemática precisa do nome do cliente titular vinculado ao orçamento ou viagem, eliminando de forma definitiva nomenclaturas genéricas (como "CLIENTE VIAGEM").

### 3.42 Governança de Desistências, Check de Contato do Gestor & Reabertura de Orçamentos

Para apoiar a retenção comercial, auditoria de perdas e recuperação de leads desengajados, o PaxFlow implementou uma arquitetura completa de governança para propostas finalizadas com sub-status **Desistência**:

1. **Check de Contato do Gestor ("Falamos c/ Cliente") [Exclusivo Administradores]**:
   - **Campos de Banco de Dados**: Colunas dedicadas `contato_realizado` (boolean), `contato_realizado_por` (UUID) e `contato_realizado_em` (timestamp com fuso horário) na tabela `orcamentos`.
   - **Superfícies de Interação**:
     - _Kanban de Orçamentos (`Orcamentos.ts`)_: No card da coluna Concluído (quando desistente), administradores podem marcar/desmarcar o checkbox com atualização em tempo real. Consultores visualizam o badge informativo (`✅ Sim` ou `⏳ Pendente`).
     - _Modal de Detalhes (`VerNotasModal.ts`)_: Bloco destacado de Gestão de Desistência na sidebar lateral.
     - _Relatório de Desistências & Perdas (`Relatorios.ts`)_: Coluna dedicada na tabela analítica com alternância direta em 1-clique e tooltip com data e nome de quem auditou.
   - **Resiliência a Schema Drift (Zero-Break / Fallback 42703)**: O serviço `OrcamentosService.alternarContatoDesistencia` intercepta erros de coluna ausente gravando a observação em `notas_negociacao` sem travar a aplicação.

2. **Reabertura de Orçamentos Desistidos com Histórico Preservado**:
   - **Fluxo de Transição**: Movimentação do orçamento de volta para a etapa **SOLICITADO**, limpando o `sub_status = null` e resetando o check de desistência.
   - **Modal de Confirmação & Motivo Opcional**: Ao acionar o botão `🔄 Reabrir Orçamento`, o usuário pode justificar a razão da retomada (ex: _"Cliente voltou a ter interesse e quer nova cotação"_).
   - **Preservação Histórica Imutável**: Um registro estruturado com data/hora (`DD/MM/AAAA às HH:mm`), autor e justificativa é inserido no topo das notas de negociação (`notas_negociacao`) e registrado na timeline de comentários (`comentarios`) do orçamento.

3. **Arquitetura de Modal Sobreposto em Relatórios (Isolamento de Escopo & Blindagem de Ponteiro)**:
   - **Isolamento de Seletores via Portal**: O componente `VerNotasModal` vincula seus ouvintes de evento (botão `Fechar`, `✕`, `Reabrir Orçamento`, checkbox `Falamos com o Cliente`, uploads e edição de destino) diretamente com escopo no nó raiz do container (`modalContent.querySelector`), prevenindo colisões quando outros modais ou overlays residem no DOM.
   - **Garantia Ativa de `pointer-events-auto`**: Para eliminar o bloqueio de cliques quando o usuário navega entre o Dashboard e os Relatórios, o overlay sobreposto do portal (`orcamento-modal-portal`) remove explicitamente classes de bloqueio (`pointer-events-none`) e estabelece `pointer-events-auto`, permitindo clicar, rolar, selecionar e editar livremente todos os campos e notas sem travar a interface.
   - **Fechamento e Limpeza no Desmonte**: O método `destroy()` de `RelatoriosPage` e a rotina `fecharModalOrcamento` limpam ativamente o conteúdo do portal e desvinculam o ouvinte de tecla `Escape`, assegurando integridade total do ciclo de vida da SPA.

### 3.43 Arquitetura de Web Push Server-Side, Exclusão em Cascata & Integridade Transacional

Para consolidar as garantias de segurança cibernética, integridade referencial e confiabilidade do ecossistema:

1. **Web Push 100% Server-Side via Edge Functions & Proteção VAPID**:
   - **Isolamento de Credenciais**: A chave privada VAPID (`JWK / d`) foi removida do bundle JavaScript do frontend, passando a residir exclusivamente em variáveis de ambiente seguras (`Deno.env.get('VAPID_PRIVATE_KEY')`) na Edge Function `send-push`.
   - **Validação de Autenticação**: Requisições de push exigem cabeçalho ``Authorization: Bearer <JWT>`` com validação de usuário no Supabase Auth antes do envio.
   - **Sincronização Não Intrusiva**: A solicitação de permissão no navegador deixa de ser executada de forma automática no boot quando em estado `default`, sendo solicitada apenas mediante consentimento voluntário ou sincronizada silenciosamente quando já concedida (`granted`).

2. **Exclusão de Viagens em Cascata com Integridade Referencial**:
   - **Motor `excluirViagemCascata`**: Implementado em `viagensController.ts` para coordenar a remoção ordenada e segura de todas as 11 entidades dependentes (comentários, notificações, pagamentos, conferências, lembretes, feedbacks NPS, reembolsos, tarefas, passageiros e produtos).
   - **Tratamento de Violações de Foreign Key (`23503`)**: Emissão de feedback amigável e explicativo na interface caso restrições de integridade bloqueiem a remoção, prevenindo falhas silenciosas e preservando a consistência dos dados contábeis.

### 3.44 Agregação Segura de Produtos & Junção de Viagens com Proteção Contábil

Para prevenir distorções no faturamento, fechamento de mês e estados de conferência ao agregar produtos ou converter propostas comerciais para um passageiro que já possui viagens cadastradas:

1. **Trava de Segurança Financeira para Pós-Venda e Itens Conferidos**:
   - Viagens cujo status seja **`pos_venda`** ou que já possuam validações financeiras/gestor conferidas **ficam bloqueadas para agregação de novos produtos**.
   - O seletor de viagens existentes desabilita a opção exibindo o selo explicativo `[🔒 Financeiro Fechado / Pós-Venda]`.
   - O sistema orienta o consultor a selecionar a opção **Criar Nova Viagem**, preservando a competência fiscal e a data de fechamento contábil original.

2. **Detalhamento Mandatório de Margem no Fluxo de Agregação**:
   - Em viagens abertas elegíveis, o consultor informa detalhadamente os atributos do item agregado: Fornecedor, Tipo de Produto (Aéreo, Hotel, Pacote, Seguro, Cruzeiro, etc.), Localizador (LOC), Data do Serviço, Tarifa, Taxa de Embarque, Comissão e Markup/RAV.
   - Elimina a inserção de produtos genéricos ou com rentabilidade zerada.

3. **Recálculo Atômico & Gestão de Pagamentos**:
   - O campo `valor_total` da viagem é recalculado de forma atômica pela soma real de seus produtos.
   - O sistema direciona o consultor para registrar a forma de pagamento e parcelamento referente ao valor adicional nos detalhes da viagem.

### 3.45 Assistente de Remarcação de Viagens com Blindagem Contábil em 1-Clique

Para solucionar o desafio operacional de passageiros que alteram as datas de suas viagens sem que isso gere discrepâncias fiscais e relatórios duplicados:

1. **Blindagem Contábil e Fiscal**:
   - A `data_financeiro` da viagem permanece estritamente intocada, preservando a competência fiscal original (DRE, comissões de consultores, rankings e metas mensais).
   - Impede que vendas realizadas em um mês (ex: Outubro) sejam movidas para meses subsequentes (ex: Novembro) ao alterar as datas operacionais de embarque.

2. **Sincronização Atômica do Relatório de Embarques (Zero Duplicidade)**:
   - A alteração das datas de Ida (`data_ida`) e Volta (`data_volta`) atualiza de forma síncrona os trechos aéreos nos produtos da viagem.
   - O `ContatosEmbarqueService` reflete de imediato as novas datas no Relatório de Embarques, removendo as datas antigas sem deixar registros órfãos ou duplicidades.

3. **Cobrança de Taxas de Remarcação & Diferença Tarifária**:
   - Modal interativo (`RemarcacaoModal`) com seletor opcional para registro de multas ou cobranças adicionais da cia aérea/fornecedor.
   - Ao lançar taxa adicional, um novo produto do tipo correspondente é cadastrado com a data de venda do dia atual (`hoje`), mantendo a rastreabilidade financeira limpa e atualizando atomicamente o `valor_total` da viagem.

4. **Auditoria e Timeline da Viagem**:
   - Toda remarcação gera automaticamente um log de auditoria nos comentários da viagem com data/hora, identificação do operador, datas anteriores e novas datas de embarque.

### 3.46 Divisão de Viagens, Comissões e Parcerias entre Consultores (com Rateio de RAV Aérea)

Para viabilizar o trabalho colaborativo entre membros da equipe da agência (prospecção compartilhada, atendimento conjunto ou emissão dividida) com rigor contábil e de governança:

1. **Validação Rígida de Dupla Soma de 100,00% (Venda & RAV)**:
   - A soma de todas as participações de consultores em uma viagem deve somar obrigatoriamente e exatamente **100,00%** tanto para a **Venda Geral** quanto para a **RAV Aérea**.
   - O algoritmo de validação opera em precisão centesimal (`Math.round(percentual * 100)`), eliminando erros de arredondamento de ponto flutuante do JavaScript.
   - O botão de salvamento no modal `ViagemSplitEditor` permanece desabilitado enquanto qualquer uma das duas barras acusar divergência.

2. **Rateio Independente de Taxa de Serviço / RAV (Aéreo)**:
   - Cada consultor possui campos numéricos lado a lado para `% Venda` e `% RAV`.
   - Permite arranjos comerciais onde o faturamento e comissões normais são divididos (ex: 50/50), mas a taxa de emissão aérea (RAV) é creditada 100% ao consultor emissor (ex: Rafael 100% RAV e Guto 0% RAV).
   - No cálculo de rentabilidade e metas de consultores, o lucro de produtos normais é ponderado pela fatia da venda e o lucro de RAV (`rav * 0.88`) é ponderado pela fatia específica de RAV.

3. **Incremento Amigável de 1% em 1% (`step="1"`)**:
   - Os controles numéricos de porcentagem avançam e recuam de 1 em 1 por cento, agilizando o preenchimento diário sem a lentidão do passo de 0,01. Digitação decimal livre permanece disponível.

4. **Atalhos Rápidos de Rateio (1-Clique)**:
   - O assistente disponibiliza atalhos instantâneos para os arranjos mais usuais da agência: `50/50`, `80/20`, `70/30`, `90/10`, `[⚡ Igualar RAV à Venda]` e `[✈️ RAV 100% Titular]`.

5. **Modelo Híbrido com Titular & Co-propriedade**:
   - A viagem mantém sempre **1 Consultor Titular** responsável pelo canal de contato com o passageiro, emissão de alertas operacionais, pós-venda e NPS.
   - Os consultores parceiros cadastrados na divisão ganham privilégio de **co-proprietários** (`isOwner = true`), podendo editar a viagem e seus produtos sem serem rebaixados para o modo de visualização ou co-piloto/balcão.

6. **Visibilidade Transversal e Rateio Proporcional no Dashboard & Kanban**:
   - Viagens em parceria aparecem simultaneamente no pipeline (Kanban) e na visualização em tabela de **ambos os consultores** quando filtrados por seu próprio nome ou no perfil do consultor logado.
   - **Rateio Proporcional no Dashboard**: Ao visualizar a tela de um consultor específico, o **Total de Vendas**, a **Rentabilidade**, o **Markup** e a **RAV** (barra de resumo superior, cards da tabela e modal mobile) são rateados pela respectiva porcentagem (`percentual` para venda geral e `percentual_rav` para taxa de emissão aérea), impedindo que o valor integral seja somado para múltiplos consultores.
   - Quando a fatia de RAV for diferente da fatia de venda, o card e a tabela exibem o badge enriquecido `🤝 Parceria N% • ✈️ RAV M%`.

7. **Consistência Contábil Sem Duplicidade (Metas & Relatórios)**:
   - **No Consolidado da Agência**: A viagem é contabilizada uma única vez em faturamento e lucro (100%), garantindo que o DRE e os relatórios globais não sofram inflação ou duplicações.
   - **Nos Relatórios e Metas Individuais**: As metas de faturamento, lucro e contagem de vendas (`qtd_vendas`) computam frações proporcionais (`+0,8` e `+0,2` vendas, por exemplo), garantindo que rankings e comissionamentos individuais reflitam a exata entrega de cada profissional.

8. **Governança & Trava Pós-Conferência**:
   - Caso o processo da viagem (`processo_conferido`) ou qualquer um de seus LOCs financeiros (`isFinanceiroConferido`) já tenham sido conferidos e auditados pela gestão, a edição das divisões é **automaticamente trancada** com ícone de cadeado (`🔒 Divisão Bloqueada`).
   - Consultores operacionais são impedidos de alterar participações já conferidas. Apenas usuários com perfil de **Administrador** possuem autorização para ajustar divisões de viagens conferidas.

9. **Persistência Estruturada & Integridade Relacional**:
   - A persistência é gerenciada na tabela dedicada `public.viagens_divisoes` com chave estrangeira `ON DELETE CASCADE` e coluna `percentual_rav NUMERIC(5,2)`.

---

### 3.47 Redesign e Organização em 5 Abas do Gerenciador de Viagens

A tela de Gerenciar/Editar Viagem (`EditTravelModal` e `DashboardTemplates`) passou por uma reformulação completa de arquitetura de informação e usabilidade, eliminando o empilhamento desordenado de dezenas de campos simultâneos e estabelecendo um fluxo de trabalho focado e visualmente limpo:

1. **Navegação em 5 Abas Especializadas (Desktop & Mobile)**:
   - **📝 Geral & Passageiro**: Concentra a governança cadastral da viagem (Passageiro, Destino, Datas de Ida/Volta/Financeiro, Status Operacional, Valor Total, Observações e Divisão de Vendas). Apresenta a barra de atalhos rápidos com WhatsApp, Remarcação de Viagem e Pós-Contato.
   - **🛍️ Produtos & Serviços**: Estruturada em layout de duas colunas balanceadas no desktop (`grid lg:grid-cols-12`):
     - **Coluna Esquerda (`lg:col-span-7`)**: Visão financeira analítica (Venda, Total em Produtos, Alocação e Rentabilidade com detalhamento de MKP/RAV), lista de produtos cadastrados agrupada por Localizador (LOC) com menu de ações (`⋮`) e recomendações preditivas do _PaxFlow Upsell Engine™_.
     - **Coluna Direita (`lg:col-span-5` com posicionamento ergonômico sticky)**: Formulário dinâmico embutido (por padrão exibe o formulário de cadastro de novo serviço; ao clicar em Editar em qualquer produto da lista, alterna para o formulário de edição com botão de retorno).
   - **🎫 Vouchers & Documentos**: Módulo dedicado e isolado para upload, pré-visualização e download de bilhetes aéreos, vouchers de hotéis, apólices de seguro e vistos do passageiro.
   - **💬 Linha do Tempo & Comentários**: Histórico auditado em tempo real com todas as anotações da equipe, registros de alterações e auditoria de remarcações.
   - **💸 Reembolsos**: Painel de controle de solicitações de cancelamento e estornos vinculadas à viagem, com badge de quantidade exibido na aba.

2. **Eliminação de Múltiplas Barras de Rolagem (Política de Rolagem Única)**:
   - Eliminação de qualquer barra de rolagem interna aninhada (`overflow-y-auto` na lista e overlays sobrepostos). O modal opera com uma única barra de rolagem suave e uniforme no diálogo principal (`#modal-container`), garantindo fluidez e evitando travamento do scroll do mouse.

3. **Cards de Produtos Despoluídos com Menu Dropdown (⋮)**:
   - Os antigos botões dispersos de reembolso (`💸`), anotações (`💬`) e lixeira (`🗑️`) foram unificados em um menu flutuante discreto acionado pelo botão `⋮`.
   - Clicar no menu abre opções claras: `✏️ Editar Serviço`, `💬 Anotações / Comentários` (com contador), `💸 Solicitar Reembolso` e `🗑️ Excluir Produto` (protegido se o LOC já estiver conferido).

4. **Cabeçalho de LOC com Colapso Padrão, Badge de Volume e Ação de Conferência**:
   - **Colapso Inicial Panorâmico**: Ao abrir o modal da viagem, todos os grupos de Localizador (LOC) iniciam colapsados por padrão (mesmo em viagens com um único LOC cadastrado). Essa abordagem oferece uma visualização financeira resumida e estruturada sem sobrecarregar a tela com dezenas de linhas de serviços abertos.
   - **Badge de Contagem de Itens**: Cada cabeçalho de LOC estampa um badge visual indicando a quantidade de serviços vinculados (`📦 1 produto`, `📦 3 produtos`), permitindo identificar a composição do grupo antes de expandi-lo.
   - **Ações em Massa (Expandir / Recolher Todos)**: Botões discretos e de alta usabilidade posicionados junto ao título "Produtos Cadastrados nesta Viagem" permitem abrir ou fechar todos os acordeões de LOC em um único clique.
   - **Preservação de Sessão & Foco na Edição**: O modal memoriza os LOCs expandidos manualmente pelo operador durante a edição na mesma sessão e auto-expande o LOC correspondente ao produto selecionado ou recém-salvo no painel lateral.
   - **Governança de Conferência**: Administradores contam com o botão dedicado `⚙️ Conferir` / `✔️ Conferido` posicionado diretamente ao lado do código da reserva (LOC). O sistema exige 100% de quitação antes de permitir a marcação e solicita confirmação via diálogo para remoção da conferência, enquanto consultores comuns visualizam apenas o selo informativo `✔️ Conferido` quando auditado pelo gestor.

5. **Transição Fluida entre Novo Serviço e Edição**:
   - A coluna direita da aba de produtos alterna instantaneamente entre o formulário de novo produto e a edição do serviço selecionado. O botão `✕ Cancelar Edição` e o atalho `➕ Novo Serviço` no topo da lista restabelecem imediatamente o formulário de criação sem necessidade de recarregar o diálogo.
   - **Fornecedor Opcional nos Detalhes do Serviço**: O campo de Fornecedor tanto no formulário de inclusão quanto no editor lateral é 100% opcional, permitindo o registro ágil de serviços locais, taxas ou adicionais sem obrigatoriedade de fornecedor cadastrado.
   - **Sincronização Reativa do Painel Financeiro**: Qualquer alteração no valor total da viagem efetuada na aba "Geral & Passageiro" é recalculada e refletida instantaneamente no painel de conciliação financeira da aba "Produtos & Serviços" sem necessidade de fechar e reabrir a viagem.

---

### 3.48 Ergonomia Visual, Barras de Rolagem de Alto Contraste & Indicador de Transbordo (Scroll Fade)

A experiência de navegação horizontal e vertical foi otimizada para eliminar problemas comuns em monitores Full HD (1920x1080) e telas de notebooks convencionais (1366x768), onde elementos com rolagem lateral frequentemente pareciam "cortados" sem que o usuário percebesse a existência de conteúdo adicional:

1. **Barras de Rolagem Universais Visíveis (8px)**:
   - A classe `.custom-scrollbar` no `src/index.css` recebeu espessura de 8px (tanto para rolagem horizontal quanto vertical), com trilho bem delineado (`#f1f5f9` no modo claro e `#0f172a` no modo escuro) e thumb com cor sólida de alto contraste (`#94a3b8` / `#475569` com hover para `#64748b` / `#334155`), com cantos arredondados (`rounded-full`).

2. **Indicador Visual de Transbordo Lateral (`scroll-indicator-fade`)**:
   - Para evitar rolagem "cega", contêineres tabulares ganharam um efeito de sombreamento/gradiente sutil nas margens laterais que indica a continuidade de dados além da viewport visível.
   - Aplicado no Extrato de Recebimentos, Tabela de Viagens do Dashboard, Abas de Edição de Viagem, Kanban de Orçamentos, Relatório de Rendimento da Equipe e Tabelas Analíticas de Relatórios.

3. **Otimização de Largura do Modal de Extrato de Recebimentos**:
   - Definição de `min-w-[780px]` para impedir a compressão indevida das colunas de valores e botões de ação `Abrir ↗`.

4. **Estabilidade de Layout no Kanban de Orçamentos**:
   - Aplicação de `scrollbar-gutter: stable` e padding inferior generoso (`pb-8`), garantindo que o scroll horizontal permaneça acessível sem sobrepor cartões de negociação nem provocar saltos de layout (CLS).

---

### 3.49 Rateio Integral de Parcerias e RAV no Módulo de Relatórios e Dashboard Comercial

Expansão das regras de governança e cálculo proporcional de vendas divididas (`viagens_divisoes`) para todos os painéis analíticos e métricas comerciais da agência:

1. **Visibilidade Abrangente para Não-Administradores**:
   - Consultores que não possuem privilégio de administrador passam a ter em suas consultas (`Relatorios.ts` e `ComercialDashboard.ts`) tanto as viagens em que figuram como consultor titular quanto as viagens em que participam como consultor parceiro, via query combinada `consultor_id.eq.{id},id.in.({viagens_divididas})`.

2. **Cálculo Fidedigno Sem Duplicação Contábil**:
   - Eliminação definitiva da distorção que somava 100% da viagem para ambos os consultores.
   - O volume vendido e o faturamento utilizam estritamente `ViagensDivisoesService.calcularParticipacaoConsultor(v, consultorId)`, dividindo o valor proporcionalmente (ex: 50% para cada).
   - O consolidado geral da agência para administradores continua somando 100% da viagem apenas uma vez, mantendo a integridade fiscal da agência.

3. **Ponderação Especializada de RAV Aérea**:
   - Inclusão da taxa de emissão aérea segregada (`ViagensDivisoesService.calcularParticipacaoRavConsultor(v, consultorId)`), permitindo que consultores que emitiram o bilhete recebam a totalidade da RAV mesmo quando a venda tiver rateio 50/50.
   - Nova coluna "RAV Rateada" na tabela de Desempenho e na exportação CSV para auditoria direta.

4. **Metas de Vendas e Campanhas Fracionadas**:
   - No Dashboard Comercial, as metas brutas e líquidas utilizam as fatias ponderadas por consultor, permitindo que vendas em parceria contribuam com frações exatas para o atingimento das metas individuais.

### 3.50 Módulo de Campanhas & Segmentação Comercial de Base

Ferramenta de inteligência relacional e prospecção ativa posicionada na aba `🚀 Campanhas & Segmentação` do módulo de Relatórios (`Relatorios.ts` e `campanhasService.ts`):

1. **Matriz de Filtros Estratégicos Combinados**:
   - **Origem da Base (Fonte)**: Permite alternar entre _Ambos Unificados_ (Viagens Confirmadas + Orçamentos/Leads), _Apenas Viagens Confirmadas_ ou _Apenas Orçamentos_.
   - **Origem do Lead**: Segmentação por canal de captação e conversão do passageiro (ex: WhatsApp, Instagram, Google, Loja Física, Indicação, etc.), identificado dinamicamente no cadastro do lead/viagem.
   - **Destino e Internacionalidade**: Filtro por Tipo de Destino (Nacional vs Internacional via `classificarTipoDestino`) e multi-busca flexível por termos separados por vírgula (ex: "Cuba, Cancun, Miami").
   - **Janela de Tempo**: Seleção de janelas dinâmicas dos últimos 3, 6, 12, 24 meses ou histórico completo.
   - **Faixa Financeira**: Parâmetros de corte para valor mínimo (R$ acima de X) e máximo (R$ abaixo de Y).
   - **Fornecedores & Cias Aéreas**: Busca por fornecedores cadastrados nos produtos das viagens (ex: LATAM, Azul, CVC, Coris, etc.).
   - **Sazonalidade de Embarque**: Filtro por mês de ida/embarque (1 a 12), ideal para campanhas sazonais de férias e réveillon.
   - **Status do Orçamento**: Segmentação de leads por etapa (Aberto, Em Andamento, Aguardando ou Desistência).
   - **Termômetro NPS**: Filtragem cirúrgica por Promotores (notas 9-10), Neutros (7-8) ou Detratores (0-6).

2. **Alternador de Modos de Visão (Oportunidade vs Cliente Único)**:
   - **Visão por Oportunidade**: Cada orçamento ou viagem é exibido individualmente na tabela, detalhando o histórico específico do atendimento.
   - **Visão por Cliente Único (`agruparPorCliente`)**: Deduplica a base por cliente (identificado por ID, telefone ou nome limpo), consolidando o somatório do ticket financeiro de todas as viagens e orçamentos, indicando o total de interações e unindo os destinos navegados pelo passageiro.

3. **Controle de Acesso Baseado em Papéis (RBAC)**:
   - **Administradores**: Acesso global irrestrito a todos os consultores, com botões para **Exportar CSV**, **Copiar Contatos em Lote** (nome, telefone formatado e destino) e **Salvar/Carregar Modelos de Presets**.
   - **Consultores**: Filtro travado permanentemente em sua própria carteira (`consultorId = usuario.id`). Os botões de exportação e cópia em lote são omitidos para proteger a base de leads da agência, mantendo liberado o botão individual do Digisac.

4. **Integração Operacional com Digisac**:
   - Cada linha da tabela possui o botão dedicado `💬 Digisac` (`btn-chat-digisac`), abrindo o modal `SendTemplateMessageModal` com foco imediato no histórico de conversas do cliente, mantendo o consultor original registrado.

5. **Persistência de Presets**:
   - Presets salvos pela gestão são gravados na tabela `campanhas_presets` no Supabase com identificador de autoria e payload JSONB de filtros.

### 3.51 Painel Analítico de Pesquisa de Satisfação (NPS)

Módulo visual de governança de qualidade posicionado na aba `⭐ Pesquisa de Satisfação (NPS)` em `Relatorios.ts`, integrando o motor matemático de `satisfacaoService.ts` aos feedbacks respondidos pós-viagem:

1. **Métricas Oficiais do Net Promoter Score**:
   - **Cálculo Oficial**: Índice NPS Score apurado por `% Promotores (notas 9-10) - % Detratores (notas 0-6)`, variando na escala clássica de -100 a +100.
   - **Média Geral**: Média simples das notas de 0 a 10 atribuídas pelos viajantes.
   - **Termômetro em Zonas de Mercado**:
     - _Zona de Excelência 🌟_: Score $\ge 75$ (Padrão de referência internacional).
     - _Zona de Qualidade 👍_: Score entre $50$ e $74$.
     - _Zona de Aperfeiçoamento ⚠️_: Score entre $0$ e $49$.
     - _Zona Crítica 🚨_: Score $< 0$ (Mais detratores que promotores).

2. **Filtros e Segmentação Avançada**:
   - Seletor de categorias para visualização instantânea de: _Todos_, _Promotores_, _Neutros_, _Detratores_ ou _Com Depoimento_.
   - Busca textual em tempo real cruzando nome do passageiro, destino, consultor ou palavras dentro do depoimento.
   - Filtro de período por datas e segregação por consultor responsável.

3. **Ranking de Satisfação por Atendente**:
   - Apuração do volume de avaliações, média de notas e pontuação NPS consolidada individualmente para cada membro da equipe de vendas.

4. **Mural de Depoimentos e Ação Rápida no Digisac**:
   - Exibição de cards tabulares com o texto integral dos feedbacks e notas identificadas por emojis coloridos (`🟢`, `🟡`, `🔴`).
   - Botão direto `💬 Digisac` em cada linha da tabela para contato imediato e resolução ágil de pós-venda.

### 3.52 Ergonomia do Painel de Relatórios & Menu Lateral Retrátil

Otimização ergonômica e de layout desenvolvida no módulo `Relatorios.ts` para resolver a limitação de espaço horizontal em monitores e telas de notebooks (Full HD e HD):

1. **Menu Lateral Retrátil & Mini-Barra de Ícones**:
   - **Botão de Alternância `[ ❮ ]` / `[ ❯ ]`**: Presente no cabeçalho do menu de relatórios, permite ao usuário recolher a barra lateral para o modo compacto ou expandir de volta a qualquer momento.
   - **Modo Expandido Padrão (`w-64`)**: Exibe as categorias completas com ícones e rótulos por extenso, organizado nos 4 grupos estratégicos (_Gestão Comercial_, _Financeiro & Auditoria_, _Operações & SLAs_ e _Gestão de Equipe_).
   - **Modo Mini-Barra Recolhida (`w-16`)**: Transforma a navegação lateral em uma barra vertical ultra-enxuta, contendo apenas os ícones destacados e linhas divisórias sutis entre os 4 grupos. Ao posicionar o cursor sobre qualquer botão, um tooltip exibe a categoria e o nome do relatório.

2. **Área de Dados Expandida & Eliminação de Scroll Horizontal**:
   - A área principal do relatório ativo utiliza dimensionamento flexível (`flex-1 min-w-0`), expandindo automaticamente e aproveitando os mais de 220px a 400px liberados pelo recolhimento do menu.
   - O contêiner geral foi adaptado de largura fixa (`max-w-7xl`) para largura total fluida (`max-w-full w-full xl:px-8`), permitindo que tabelas com múltiplas colunas (como o Relatório de Embarque, Faturamento, Desistências e Pesquisa NPS) respirem confortavelmente sem exigir rolagem horizontal indesejada.

3. **Navegação Responsiva Mobile com Seletor Dropdown Agrupado**:
   - Em smartphones e telas menores (`< lg`), as barras laterais verticais são ocultadas (`hidden lg:flex`), eliminando o empilhamento vertical que criava faixas vazias e empurrava o conteúdo para fora da primeira dobra.
   - Um seletor nativo moderno (`#select-relatorio-mobile`) com altura padrão `h-[42px]` e bordas `rounded-xl` é posicionado no topo, estruturado com `<optgroup>` para as 4 categorias estratégicas, permitindo alternar qualquer relatório com 1 toque e mantendo os dados imediatamente visíveis na tela inicial.

### 3.53 Módulo Financeiro de Contas a Pagar, Remessas & Plano de Contas

O Módulo de Contas a Pagar nasce como o coração financeiro do PaxFlow, operando desacoplado da área operacional comum, com unidade corporativa consolidada e estritamente protegido por governança baseada em papéis (RBAC):

1. **Governança & Controle de Acesso (RBAC)**:
   - **Novo Papel de Usuário (`financeiro`)**: Usuário dedicado da equipe financeira com foco operacional no contas a pagar, remessas e fluxo de caixa.
   - **Interruptor de Liberação (`acesso_financeiro: boolean`)**: Flag na tabela `profiles` do Supabase editável na Gestão de Consultores/Equipe. Permite que administradores e consultores selecionados tenham visibilidade do menu `Financeiro`.
   - **Competência Exclusiva de Administradores**: Ações críticas de **Estornar Pagamento** (reversão de Pago para Pendente com justificativa) e **Cancelar Título** em definitivo são bloqueadas para operadores comuns e liberadas unicamente a administradores, com registro obrigatório na tabela de auditoria (`fin_auditoria`).

2. **Os 4 Submódulos da Sidebar Financeira**:
   - **📋 Contas a Pagar (com Remessas Agrupadas Unificadas)**: Painel de liquidez com KPIs imediatos (Total a Pagar no Mês, Total Pago, Contas em Atraso com indicador pulsante e Vencimentos dos Próximos 7 Dias). Barra de filtros por mês/ano, status, tipo de custo, categoria e busca de favorecido. Tabela rica de títulos com visualização de vencimento nominal vs operacional, suporte a despesas estimadas/variáveis, botão rápido `📄 Duplicar Título` para clonagem ágil, badge de alerta do status financeiro da viagem vinculada (`viagem_id`) e estrutura mestre-detalhe expansível (accordion) para Remessas Agrupadas com baixa em lote (exigindo conta bancária) e estorno restrito a administradores.
   - **📈 Fluxo de Caixa & DRE**: Seletor direto de Mês/Ano com **Regra Unificada de Datas** (títulos realizados/pagos consideram a `data_pagamento`; títulos futuros/em aberto consideram o vencimento operacional). Inclui bloco de destaque **"🔴 Títulos em Atraso Pendentes"** exibindo todas as contas vencidas não pagas (inclusive de meses anteriores) com botão de baixa rápida, além de somar esses valores na coluna dedicada `Em Atraso` e no `Previsto / Orçado` do DRE. Grade visual mensal (domingo a sábado) com identificador de maior desembolso do mês (`⚡ Maior Desembolso`), média diária por dia ativo, sinalização de picos contratuais (_dias 1, 5, 10, 15, 20 e 30_), modal detalhado indicando data de pagamento ou vencimento e demonstrativo gerencial consolidando os 5 macro grupos de custo com exportação CSV.
   - **🪙 Conciliação Bancária**: Importação multiformato (OFX, CSV e PDF), Smart Match entre extratos e títulos do Contas a Pagar/Receber, baixa assistida e fechamento mensal de competências.
   - **⚙️ Plano de Contas & Bancos**: Gestão da árvore contábil de 3 níveis (`Tipo de Custo -> Categoria -> Subcategoria`), cadastro das contas bancárias e caixas da agência com seus saldos iniciais.

3. **Motor de Vencimentos em Dias Úteis & Regra Tributária Diferenciada**:
   - **Para Tributos e Impostos** (ex: _Imposto, IPTU, INSS/IRPF, FGTS_): Qualquer vencimento nominal que recaia em finais de semana ou feriados nacionais é **antecipado para o dia útil anterior**, evitando multas e encargos fiscais.
   - **Para Todos os Demais Títulos**: O vencimento operacional é **postergado para o próximo dia útil**, respeitando o calendário bancário padrão.

4. **Baixa Inteligente com Suporte a Resíduo Parcial**:
   - O modal de baixa permite seleção da conta bancária de saída, forma de pagamento (Pix, Boleto, Transferência, Débito, Dinheiro), acréscimo de juros/multa, aplicação de desconto e upload ou link de comprovante.
   - Caso o valor efetivamente pago seja menor que o total devido, o PaxFlow conclui a baixa do montante informado e gera automaticamente um novo título pendente com o **Saldo Residual** remanescente, eliminando perdas contábeis.

5. **Trilha Imutável de Auditoria (`fin_auditoria`)**:
   - Todo ciclo de vida dos títulos financeiros (criação, alteração, baixa, estorno e cancelamento) é gravado de forma imutável com carimbo de data/hora, identificador do usuário e payload JSONB com valores anteriores e novos.

6. **Badge Reativo na Sidebar & Notificações no Inbox**:
   - **Indicador Dinâmico no Menu Lateral (`nav-financeiro-badge`)**: Monitora ativamente compromissos críticos. Exibe badge vermelha pulsante (`animate-pulse`) se houver títulos atrasados, badge âmbar se houver contas vencendo no dia ou nas próximas 48h, ou oculta quando todos os pagamentos estiverem em dia.
   - **Compilação no Inbox (`InboxService`)**: Consultores credenciados e administradores recebem no feed unificado do Inbox cards identificados pelo badge `Financeiro 💰`, contendo dados do fornecedor, valor nominal formatado, vencimento original vs operacional, forma de pagamento e atalho direto `💰 Abrir no Financeiro`.
   - **Reatividade sem Recarregamento**: Evento de sistema `paxflow-financeiro-updated` dispara atualizações instantâneas de badge na Sidebar após qualquer mutação (cadastro, baixa, estorno ou cancelamento).

7. **Edição em Cascata de Contas Recorrentes e Parcelamentos**:
   - **Controle por Série Contratual (`contrato_recorrente_id`)**: Permite ao operador selecionar se uma alteração em título recorrente (ex: reajuste de aluguel ou troca de plano de telefonia) deve se aplicar exclusivamente ao mês vigente (`apenas_esta`) ou propagar para o título selecionado e todas as parcelas futuras pendentes daquela série (`esta_e_futuras`).
   - **Preservação de Histórico Liquidado**: Títulos com status `pago` ou `cancelado` são imunes à propagação em lote, protegendo os fechamentos contábeis passados.
   - **Recálculo Inteligente de Datas e Prazos Úteis**: A alteração do dia de vencimento nominal atualiza o dia em todos os meses futuros pendentes, reavaliando individualmente cada data com o motor de antecipação tributária ou postergação bancária.
   - **Trilha de Auditoria Granular**: Cada alteração em cascata registra na tabela `fin_auditoria` a quantidade total de títulos afetados, payload de alterações e identificador do usuário responsável.

8. **Contas com Valor Estimado / Variável & Desmarcação Automática na Realização**:
   - Títulos cadastrados com valor variável ou estimado (folha de pagamento, despesas de consumo ou impostos provisionados) exibem o badge azul `ESTIMADO` na coluna de valor nominal enquanto o título estiver `pendente` ou `atrasado`.
   - Ao realizar a baixa ou liquidação do título (`status = 'pago'`), o montante é consolidado como valor efetivamente realizado e a flag `valor_estimado` é desmarcada automaticamente (`false`) tanto no banco de dados quanto na renderização da tabela e dos cards mobile, assegurando que despesas liquidadas nunca permaneçam rotuladas como estimadas.
   - No modal de edição, contas já pagas mantêm a opção de estimativa desativada com aviso indicando que o título já foi liquidado.

9. **Coluna Dinâmica DATA no Contas a Pagar (Pagamento vs Vencimento)**:
   - O cabeçalho da tabela de despesas adota o nome unificado `DATA`.
   - **Comportamento quando Pago (`status = 'pago'`)**: Exibe a data de pagamento efetiva (`data_pagamento`) em destaque na linha e nos cards mobile, complementada por um subtítulo discreto indicando o vencimento original (`Venc: DD/MM/AAAA`).
   - **Comportamento quando Pendente/Atrasado (`status <> 'pago'`)**: Exibe a data de vencimento operacional em destaque com os badges de alerta de prazo (`Atraso`, `Vence Hoje`, `Vence em X dias`) e nominal se houver ajuste útil.
   - **Exportação CSV Conciliada**: A exportação para planilha CSV incorpora a coluna dedicada `Data Pagamento`, garantindo auditoria completa entre vencimento e liquidação.

10. **Governança Bancária Obrigatória na Baixa e Exibição Transparente do Banco**:
    - **Obrigatoriedade de Conta Bancária na Baixa (Avulsa e em Lote)**: Tanto no modal de baixa avulsa quanto no modal de baixa de lote consolidado (e na camada de serviço `FinContasPagarService.baixarConta` / `FinRemessasService.baixarRemessaConsolidada`), é estritamente obrigatório informar a **Conta Bancária / Caixa de Saída** (`conta_bancaria_id`). Caso não exista banco cadastrado, um atalho `+ Cadastrar Banco` fica disponível diretamente no modal.
    - **Proteção de Títulos Pagos na Edição**: No modal de edição (`abrirModalEditarConta`) e em `FinContasPagarService.editarConta`, títulos já liquidados (`status = 'pago'`) impedem a remoção da conta bancária vinculada.
    - **Exibição Compacta em Lotes e Títulos (Desktop e Mobile)**: A conta bancária escolhida e a forma de pagamento são exibidas em tag compacta (`🏦 Nome do Banco • FORMA`) na linha/card mestre do lote consolidado, nos itens filhos expandidos e nos títulos avulsos pagos, sem adicionar colunas extras à tabela.

### 3.54 Identificação Visual de Participações & Módulos na Gestão de Equipe

A gestão de colaboradores e consultores em **Configurações -> Equipe de Consultores** adota um padrão de alta densidade informativa e ergonomia sem esticar a altura vertical das linhas da tabela:

1. **Coluna Unificada `Participações & Módulos`**:
   - Substitui a antiga coluna isolada de Metas por um contêiner flexível horizontal com alinhamento centralizado que acomoda o trio de módulos essenciais de governança da agência.
2. **Os Três Indicadores Semânticos**:
   - **📅 Escala**: Tag com contorno azul `📅 Escala` (`participa_escala !== false`) sinaliza que o colaborador atua na grade de turnos diários e plantões da Central de Escala; tag suave `📅 Off` sinaliza consultores não escalados.
   - **🎯 Metas & KPIs**: Tag com contorno roxo `🎯 Metas` (`participa_metricas !== false`) indica que o usuário compete nos rankings comerciais, campanhas da agência e gamificação/XP; tag `🎯 Off` para diretores ou perfis de teste isentos de metas.
   - **💰 Financeiro**: Tag com contorno esmeralda `💰 Fin` (`podeAcessarFinanceiro(perfil)`) indica liberação para operação do Contas a Pagar, Conciliação e Fluxo de Caixa; tag `💰 Off` para operadores e administradores com acesso financeiro revogado.
3. **Persistência Completa no Cadastro e Edição**:
   - Checkboxes de ativação/desativação sincronizados em tempo real no Supabase (`profiles`), disponíveis tanto no formulário de cadastro de novos consultores quanto no modal de edição de agentes existentes.

### 3.55 Unificação do Módulo Financeiro & Submenu Indentado na Barra Lateral

Com o crescimento das rotinas contábeis da agência, o módulo de **Conciliação Bancária** foi oficialmente integrado ao **Financeiro**, unificando sob uma mesma arquitetura os 4 submódulos contábeis essenciais do PaxFlow e substituindo a antiga organização por abas horizontais internas por um menu expansível (accordion) com indentação elegante na Sidebar:

1. **Eliminação de Abas Internas & 100% de Área Útil**:
   - A barra horizontal de abas do topo de `Financeiro.ts` foi removida, liberando espaço vertical e horizontal contínuo para tabelas extensas, grade mensal de fluxo de caixa e o painel de conciliação bancária.
   - O cabeçalho da página se adapta dinamicamente ao submódulo ativo, apresentando título contextual, subtítulo, ícone semântico, `helpIcon` e botões de ação específicos (ex: `+ Nova Conta`, `📦 Agrupar Nova Remessa`, `📥 Exportar DRE`).
   - Os cards de indicadores de liquidez (A Pagar no Mês, Total Liquidado, Títulos em Atraso e Próximos 7 Dias) permanecem focados no topo da visão de Contas a Pagar, mantendo as demais telas despoluídas.

2. **Menu Expansível (Accordion) com Indentação na Sidebar (`src/main.ts`)**:
   - **Botão Pai `Financeiro`**: Exibe o ícone contábil, chevron rotativo `▾` e badge reativa de alertas de títulos pendentes/atrasados.
   - **Submenu Indentado com Borda Conectora**: Contêiner visualmente conectado pela margem esquerda (`border-l-2 border-indigo-200/80 dark:border-indigo-900/60 ml-5`), agrupando os 4 submódulos objetivos:
     - `📋 Contas a Pagar` (`#financeiro?sub=contas-pagar`): Tela única e central de liquidez, englobando títulos avulsos, parcelamentos e remessas agrupadas em lote via alternador visual (`Todos`, `Apenas Avulsos` e `Lotes de Remessa`).
     - `📈 Fluxo de Caixa & DRE` (`#financeiro?sub=fluxo-caixa`)
     - `🪙 Conciliação` (`#financeiro?sub=conciliacao`)
     - `⚙️ Plano de Contas` (`#financeiro?sub=plano-contas`)
   - **Interação Inteligente**:
     - Clicar no botão pai quando a página atual já for Financeiro alterna o estado de abertura/fechamento do accordion e memoriza a preferência no `localStorage`.
     - Clicar no botão pai vindo de outra tela expande o accordion automaticamente e abre o último submódulo selecionado.
     - Clicar com a barra lateral em modo colapsado (mini-barra) expande a sidebar e navega diretamente para o financeiro.
     - Cada subitem ativo é destacado com fundo suave e borda semântica em tom índigo (`bg-indigo-50 dark:bg-indigo-950/60`).

3. **Matriz de Governança & Controle de Acesso Estrito (RBAC)**:
   - **Controle Explícito por Usuário (`podeAcessarFinanceiro`)**: Usuários com perfil `financeiro` ou com a flag `acesso_financeiro: true` têm acesso liberado. **Administradores com a flag `acesso_financeiro: false` têm o acesso estritamente revogado**, não visualizando o menu lateral, não recebendo badges/alertas e sendo barrados nas rotas do financeiro.
   - **Ação Exclusiva de Administrador**: A operação crítica de **Fechar Mês** (trancamento de competências contábeis na Conciliação) e as ações de **Estornar Pagamento** e **Cancelar Título** continuam restritas a administradores autorizados (`role === 'admin' && podeAcessarFinanceiro`).

4. **Sincronização de Rotas na SPA & Retrocompatibilidade Total**:
   - A barra de endereços reflete o submódulo ativo via querystring (ex: `#financeiro?sub=conciliacao`).
   - Requisições legadas para `#conciliacao` ou `#financeiro?sub=remessas` são automaticamente redirecionadas para seus destinos unificados (`#financeiro?sub=conciliacao` e `#financeiro?sub=contas-pagar`) sem qualquer quebra de fluxo.

### 3.56 Polimento Visual, UX Responsiva Mobile-First & Scorecards do Financeiro

Para assegurar consistência estética absoluta com os Design Tokens do PaxFlow e garantir usabilidade fluida tanto em notebooks quanto em tablets e smartphones:

1. **Tokens Oficiais PaxFlow nos Indicadores Superiores (KPIs)**:
   - Os cards de indicadores (`FinResumoLiquidez`) utilizam preenchimento respirável `p-5 sm:p-6` com cantos arredondados `rounded-3xl` e faixas temáticas superiores de acento (`h-1 bg-amber-500`, `bg-emerald-500`, `bg-rose-500`, `bg-indigo-500`).
   - Pílulas com borda e fundo suave (`px-2.5 py-1 rounded-full text-[10px] whitespace-nowrap`), eliminando esmagamento de dados e colagem em bordas.
   - Valores monetários destacados com tipografia forte `text-2xl sm:text-3xl font-black` e legendas operacionais no rodapé.

2. **Trilha de Navegação (Breadcrumb) Elegante**:
   - Inclusão de indicador sutil no cabeçalho unificado (`Financeiro › Contas a Pagar`, `Financeiro › Conciliação Bancária`, etc.), permitindo reconhecimento imediato do submódulo ativo quando o drawer lateral estiver recolhido em smartphones.

3. **Modo Adaptativo Mobile (Cards de Pagamento Ergonômicos)**:
   - Em telas `< 768px`, as tabelas tabulares densas são substituídas por uma lista vertical de cartões ergonômicos (`block md:hidden`).
   - Cada cartão exibe: Vencimento operacional/nominal, badge colorido de status, Favorecido e descrição, tags de Categoria e Tipo de Custo, e rodapé com valores e botões confortáveis ao toque do polegar (Baixar, Editar, Comprovante e Estornar).

4. **Rolagem Defensiva no Calendário Diário de Desembolsos**:
   - A matriz de 7 colunas (Domingo a Sábado) foi envolvida em contêiner com rolagem horizontal suave (`overflow-x-auto min-w-[680px] lg:min-w-0`), protegendo células diárias contra compressão excessiva em telas verticais de smartphones.

5. **DRE Enriquecido com Barras de Progresso Visuais**:
   - Inclusão da coluna `% Executado` na tabela do DRE gerencial com barra de progresso horizontal semântica (verde se dentro da margem, âmbar entre 85% e 100%, e vermelha se estourado).

6. **Scorecards Executivos em Remessas Agrupadas**:
   - 3 cartões no topo da visão de remessas: _Lotes Pendentes_, _Total Liquidado_ e _Média por Lote_.
   - Inclusão da ação de **Desfazer / Desagrupar Lote** (`FinRemessasService.desagruparRemessa`), permitindo devolver contas ao estado avulso pendente com segurança e integridade referencial.

7. **Reset Rápido de Filtros e Exportação de Contas a Pagar**:
   - Botão dinâmico `✕ Limpar Filtros` exibido quando houver filtros aplicados e atalhos diretos `📥 Exportar CSV` em Contas a Pagar e DRE.

8. **Gestão Interativa do Plano de Contas & Resiliência Defensiva a Erro 400**:
   - **Modal de Nova Categoria & Edição (`FinPlanoContasService.salvarCategoria`)**: Permite cadastrar categorias associando-as ao Grupo de Custo (Nível 1) e subcategorias iniciais (Nível 3), bem como renomear ou reorganizar categorias existentes via botão de edição (`✏️`).
   - **Modal de Contas Bancárias (`FinPlanoContasService.salvarContaBancaria`)**: Cadastro e edição de bancos, caixas físicos e saldos iniciais.
   - **Correção da Query PostgREST**: Remoção da coluna inexistente `codigo` na relação `categoria:fin_categorias(id, nome)` e implementação de fallback defensivo de consulta direta em `obterContasCriticasAlerta`, eliminando retornos de status HTTP 400 Bad Request no console.

9. **Gestão de Títulos em Atraso, Busca Rápida de Categorias & Máscaras Financeiras**:
   - **Filtro de Atrasadas Históricas**: Ao selecionar o status `atrasado`, a consulta em `FinContasPagarService.listarContas` suspende as travas de primeiro e último dia do mês, trazendo todas as contas em atraso da história da agência. O seletor de mês é desabilitado temporariamente com a indicação `📅 Todas em Atraso (Histórico)`, eliminando a necessidade do gestor tentar adivinhar em qual mês a dívida foi contraída.
   - **Card KPI de Títulos em Atraso Global e Interativo**: O terceiro card superior de Contas a Pagar exibe de forma permanente o passivo total acumulado da agência em atraso via `FinContasPagarService.obterMetricasAtrasoGlobais()`, independente do mês que estiver selecionado no filtro. Clicar sobre o card aplica imediatamente o filtro de atrasadas históricas.
   - **Ordenação Alfabética Estrita (A-Z)**: Tipos de custo, categorias e subcategorias são ordenados alfabeticamente tanto no retorno das consultas (`FinPlanoContasService`) quanto nos fallbacks locais via `localeCompare('pt-BR')`.
   - **Busca Rápida de Categorias**: Nos modais de Novo Lançamento e Edição de Contas a Pagar, o campo `🔍 Filtrar categoria...` permite filtrar instantaneamente as opções de categoria em tempo real conforme a digitação, integrado ao Tipo de Custo selecionado.
   - **Máscaras Monetárias em Tempo Real**: Todos os formulários contábeis (lançamento, edição, liquidação na baixa com juros/desconto e saldo inicial de contas bancárias) contam com formatação assistida `R$ 0,00` via `attachCurrencyMask` e conversão decimal segura via `parsePastedCurrency`, prevenindo erros de digitação e inconsistências de ponto versus vírgula no Supabase.

10. **Aprimoramentos de Usabilidade, Inativação de Bancos & Governança no Financeiro**:
    - **Inativação & Exclusão Segura de Contas Bancárias (`FinPlanoContasService`)**:
      - Suporte ao campo booleano `ativo` na tabela `fin_contas_bancarias`.
      - Inativação em 1-clique via botão `⏸️ Inativar` / `▶️ Reativar` e switch toggle dentro do modal de edição da instituição bancária.
      - Contas inativas são mantidas na aba de Plano de Contas com badge cinza `Inativo`, mas são filtradas automaticamente nos formulários de novos lançamentos de despesas.
      - Ao solicitar exclusão (`🗑️`), o sistema executa verificação de integridade referencial cruzando `fin_contas_pagar` e `fin_remessas`. Caso haja títulos históricos vinculados, a conta é automaticamente inativada (Soft Delete) com notificação amigável, garantindo a consistência contábil. Se não houver vínculos, a exclusão física é executada.
    - **Configuração Global de Notificações do Financeiro (`GlobalSettings`)**:
      - Adição do parâmetro booleano `notificacoes_financeiro_ativas` em `global_settings`.
      - Interruptor dedicado na aba **SLAs & Automações** em `Configuracoes.ts` permitindo habilitar ou silenciar avisos reativos.
      - Quando desativado, o sistema oculta proativamente o badge numérico pulsante no menu lateral (`main.ts`) e suprime os cards de contas críticas no feed da Caixa de Entrada (`inboxService.ts`), preservando o foco operacional da agência.
    - **Filtro de Múltiplos Meses de Referência no Contas a Pagar**:
      - Expansão da interface `FinFiltrosContas` com a propriedade `meses?: number[]`.
      - Implementação de cláusula `or` com intervalos combinados de data no Supabase em `FinContasPagarService.listarContas` quando múltiplos meses forem selecionados.
      - Componente ergonômico com popover flutuante no filtro de Contas a Pagar, contendo atalhos rápidos (`Mês Atual`, `Trimestre`, `Ano Todo`), chips de seleção para os 12 meses e contador de meses ativos.
      - Download de CSV dinâmico em `exportarCSV` incluindo as siglas dos meses selecionados no nome do arquivo (ex: `contas_a_pagar_2026_out_nov.csv`).

11. **Apresentação Comercial Oficial & Vitrine de Produto (`/conheca`)**:
    - **Reestruturação Narrativa**: Reformulação integral da página pública do PaxFlow com foco em apresentação comercial clara, descontraída e madura, eliminando gatilhos de urgência, cronômetros regressivos e tabelas de planos agressivas de e-commerce.
    - **Jornada Cronológica em 5 Etapas com Telas Reais Integradas**:
      1. *01. Na Criação da Proposta (PaxFlow Studio™)*: Montagem de propostas de luxo e itinerários vivos com galeria de fotos integrada, visualização lado a lado e links interativos para o passageiro abrir no celular.
      2. *02. Antes do Embarque (PaxFlow Risk Score™)*: Auditoria contínua de passaportes, vistos, exigências sanitárias (Tratado de Schengen, febre amarela, visto americano) e vouchers aéreos/hoteleiros com ações em lote para resolução em massa.
      3. *03. Durante a Viagem & no Plantão (Escalas & App Mobile)*: Grade semanal de plantões para finais de semana e feriados com controle automático de banco de compensação de folgas e notificações push nativas no celular.
      4. *04. No Pós-Venda & no Caixa (Reembolsos & Financeiro)*: Monitoramento de prazos de reembolso de cias aéreas com cronômetro de SLA, contas a pagar/receber de turismo e conciliação bancária por extratos em PDF e CSV com baixa automática.
      5. *05. No Próximo Ciclo (Next Trip Engine™)*: Radar preditivo de recompra baseado na análise de 5 vetores (sazonalidade, histórico, NPS, perfil e SLA) com geração de abordagens personalizadas para o WhatsApp em 1 clique.
    - **Painel Matinal das 08:00 AM**: Simulação executiva da rotina matinal da agência exibindo o índice de saúde da carteira (87/100), totalizadores de viagens validadas e alertas críticos do dia.
    - **Fechamento Comercial em Dose Dupla**: Substituição de tabelas de preços por dois cards claros: convite para testar no Modo Demonstração (sandbox isolado) ou bater um papo no WhatsApp com o time de especialistas.
    - **Unificação de Rotas**: Centralização definitiva da vitrine comercial na rota `/conheca`, expurgando a rota legada `/landing` e unificando o código no componente `LandingPage.ts`.

---

### 3.57 Apresentação Comercial Oficial & Vitrine de Produto (/conheca)

A página pública de apresentação do PaxFlow (`src/pages/LandingPage.ts`) foi consolidada como o ponto de contato institucional do produto com donos e gestores de agências de turismo.

#### Características Arquiteturais & Diretrizes de Copy Comercial:
- **Títulos Vendedores Focados em Benefício Direto**: Em vez de expor termos técnicos frios em destaque primário (`PaxFlow Studio™`, `PaxFlow Risk Score™`, `Next Trip Engine™`), os títulos das seções vendem a funcionalidade e o ganho real para a agência (*"CRIE PROPOSTAS VISUAIS DE CINEMA E ACELERE O FECHAMENTO"*, *"CONTROLE O RISCO DAS VIAGENS E BLINDE SUA OPERAÇÃO"*, *"TRANSFORME CLIENTES QUE JÁ VIAJARAM EM NOVAS VENDAS"*), posicionando os nomes das tecnologias como selos e citações de endosso secundário.
- **Remoção Total de Menções a Precificação**: Ausência de tabelas de preços, custos ou perguntas de cobrança por consultor no FAQ e comparativos, concentrando o foco na união e produtividade de toda a equipe da agência.
- **Rota Única e Exclusiva (`/conheca`)**: O roteador central em `src/main.ts` intercepta acessos diretos via pathname ou query string (`window.location.search.includes('conheca')`) direcionando o visitante para a apresentação.
- **Isolamento Completo do Modo Demonstração (Sandbox)**: Ao acionar o botão de demonstração, o sistema sinaliza a flag de sessão `paxflowSandbox = true` e limpa chaves de dados operacionais sem tocar em dados de autenticação ou preferências globais de tema.
- **Renderização Subcutânea Testável (`LandingPage.renderHtml()`)**: O template HTML da página é desacoplado do ciclo de vida do DOM do navegador, permitindo validações automatizadas de alta velocidade via Vitest em ambiente Node puro.
- **Design Tokens e Responsividade**: Conformidade estrita com o padrão de cores dark mode (`#06070f`), animações de aceleração por hardware e rolagem defensiva otimizada para dispositivos móveis.

---

### 3.58 Arquitetura de Alta Performance da Central de Relatórios & Cache por Competência

Para resolver o gargalo de carregamento de dados em agências com anos de emissão, a Central de Relatórios (`src/pages/Relatorios.ts`) foi reestruturada com uma arquitetura de alta velocidade baseada em corte temporal no banco de dados e cache de competência:

1. **Corte Temporal de Competência no PostgreSQL**:
   - Eliminação da varredura irrestrita de tabelas inteiras: consultas a `viagens`, `orcamentos`, `reembolsos`, `loc_pagamentos` e `loc_conferencias` agora recebem cláusulas `.gte` no PostgreSQL.
   - Padrão de inicialização: o sistema restringe a carga aos registros do ano corrente ou últimos 180 dias com margem de segurança para faturamentos futuros (+30 dias), impedindo o download de gigabytes de JSON histórico não solicitado.
   - Para o Relatório de Embarques, a janela automática abrange desde 7 dias atrás até 120 dias adiante no calendário.

2. **Projeções Cirúrgicas de Colunas**:
   - Remoção completa de `select('*')`: a requisição de viagens traz exclusivamente atributos analíticos essenciais (`id`, `codigo_ref`, `consultor_id`, datas, valores, status, tags e produtos sumarizados), descartando campos pesados como roteiros extensos, logs de sistema e históricos descartáveis.
   - Tabela de clientes projetada em formato enxuto (`id, nome, telefone, email, consultor_responsavel_id, tags`), reduzindo drasticamente o payload trafegado na rede.

3. **Cache de Competência em Memória & Navegação Instantânea**:
   - Implementação do mecanismo `estaPeriodoEmCache(inicio, fim)`: se o operador aplicar filtros de datas contidos dentro da janela já carregada em memória, o sistema filtra os dados localmente em menos de 10ms, com zero chamadas à rede.
   - Caso o operador selecione um período anterior (ex: auditoria de anos passados), o sistema detecta que o intervalo extrapola o cache e requisita apenas o lote temporal selecionado.

4. **Desacoplamento Assíncrono de Alertas da Inbox**:
   - O construtor de alertas da Inbox (`InboxService.loadAndBuildAlerts`) foi desacoplado das abas financeiras e comerciais (`desempenho`, `faturamento`, `campanhas`), sendo ativado exclusivamente sob demanda se o usuário acessar as abas operacionais de controle de prazos e pós-venda.

5. **Transparência e Governança Estrita de Banco**:
   - Tratamento de exceções transparente para garantir que inconsistências de schema sejam reportadas com clareza ao operador, sem carregar dados fictícios ou mascarar erros.

### 3.59 Arquitetura de Alta Performance do Painel Comercial & Otimização de Competência

Para garantir abertura instantânea (< 400ms) das taxas de conversão, metas e volume de negócios sem sobrecarregar a agência com requisições pesadas, o Painel Comercial (`src/pages/ComercialDashboard.ts`) foi otimizado com corte temporal dinâmico e projeções cirúrgicas:

1. **Competência Inicial Padrão no PostgreSQL (Mês Vigente)**:
   - Eliminação de `supabase.from('orcamentos').select('*')` e `supabase.from('viagens').select('*')` irrestritos.
   - Aplicação de cláusula temporal `.gte('created_at', dataCorteIso)` em orçamentos e `.or('created_at.gte.YYYY-MM-DD,data_financeiro.gte.YYYY-MM-DD')` em viagens com formatação nativa de data para conformidade estrita com colunas do tipo `DATE`, filtrando no PostgreSQL exatamente a competência ativa (padrão: mês corrente).
   - Ao alterar o seletor no topo da tela ("Últimos 30 Dias", "Últimos 90 Dias", "Ano Atual" ou "Todo o Período"), a query é disparada sob demanda com recarregamento ágil e feedback visual na interface.

2. **Projeções Cirúrgicas de Colunas & Alinhamento Estrito de Schema**:
   - Em `orcamentos`, a query requisita exclusivamente os atributos essenciais de status, cliente, consultor, valor de proposta e datas, descartando históricos textuais densos.
   - Em `viagens`, traz apenas identificadores, destino, status, datas, valor total e produtos sumarizados conforme o schema oficial do banco (`id, tipo, valor_venda, comissao, markup, rav`), expurgando roteiros longos e anotações operacionais sem solicitar nomes de colunas fantasmas (`tipo_produto`, `comissao_total`).

3. **Carga Sob Demanda de Pagamentos & Deduções**:
   - A tabela `loc_pagamentos` é consultada apenas para as viagens faturadas na competência (`.in('viagem_id', viagemIds)`), restringindo a projeção a `viagem_id, valor, formas_recebimento(nome)`.

4. **Widget do Next Trip Engine com Carga Enxuta**:
   - A chamada integrada ao radar preditivo no painel comercial busca exclusivamente os campos de perfil e status em `clientes` e `orcamentos`, eliminando varreduras redundantes de tabelas completas.

5. **Governança Estrita & Fail-Fast Transparente**:
   - Expurgados quaisquer blocos de tratamento silencioso de erro ou schema drift (42703/42P01) em `viagens_divisoes` e no `loadData()`. Se a comunicação com o banco falhar, o erro é propagado de forma visível ao operador por meio de banner explicativo ou tela de erro, prevenindo a exibição de métricas zeradas fictícias.

### 3.60 Arquitetura de Alta Performance da Central de Reembolsos & Gestão de SLAs

Para atender aos rigorosos prazos de atendimento das companhias aéreas e fornecedores sem gargalos de rede ou consumo residual de CPU no navegador, a Central de Reembolsos (`src/pages/Reembolsos.ts`) adota os seguintes padrões:

1. **Paralelização Concorrente de Consultas (`Promise.all`)**:
   - As consultas à tabela `reembolsos` (com joins enxutos em `viagens`, `clientes` e `produtos_viagem`) e a busca de viagens órfãs (`buscarViagensOrfasReembolso`) rodam simultaneamente em uma única viagem de rede, reduzindo o tempo de abertura da página para menos de 350ms.

2. **Mutações Cirúrgicas em Memória (Zero Roundtrip)**:
   - Alterações de status da tratativa, edições de valores aprovados ou exclusões de protocolos atualizam o estado local no array `this.reembolsos` e re-renderizam a tabela diretamente, sem invocar novas requisições de recarga completa (`loadReembolsos`) ao servidor.

3. **Cronômetro Suave de SLA (30s)**:
   - O temporizador de atualização visual dos tempos decorridos opera com intervalo de 30 segundos (`setInterval(..., 30000)`), eliminando o estresse de repintura do DOM a cada 1 segundo e contendo destruição defensiva no desmonte da página para evitar vazamentos de memória.

4. **Expurgo de Schema Drift Mascarado**:
   - Tratamento de erro 42703 expurgado do salvamento de status e edições de valores, mantendo integridade com as colunas físicas oficiais do Supabase.

### 3.61 Arquitetura de Alta Performance da Conciliação Bancária & Smart Match Indexado

O módulo de Conciliação Bancária (`src/pages/Conciliacao.ts` e `src/services/conciliacaoService.ts`) opera com processamento acelerado e delimitação temporal dinâmica:

1. **Delimitação Temporal Inteligente de Lançamentos Pendentes**:
   - A consulta de recebimentos pendentes (`loc_pagamentos`) e de contas a pagar ativas é delimitada pela janela de datas das transações do extrato bancário selecionado (+/- 45 dias de margem para compensação) ou pelos últimos 90 dias por padrão, eliminando downloads irrestritos de anos anteriores.
   - Aplicação de filtro nativo no Supabase para registros pendentes (`conciliado.is.null,conciliado.eq.false`).

2. **Algoritmo de Smart Match Indexado em Tempo Constante O(1)**:
   - Indexação prévia dos recebimentos e contas a pagar em mapas de buckets de valor arredondado (`Map<number, LocPagamentoPendente[]>`).
   - A análise de correspondência de cada transação do extrato avalia apenas candidatos situados nos buckets de tolerância monetária estreita (até 6% de margem), reduzindo o tempo de processamento em 95% e eliminando travamentos de interface em extratos densos.

3. **Casamento 1-Clique em Memória**:
   - Ações de conciliação assistida e confirmações de Smart Match atualizam o status das transações e contadores em memória (`aplicarConciliacaoEmMemoria`), removendo a pendência pareada e recalculando as taxas locais sem refazer requisições de listagem completa.


---

### 3.62 Arquitetura de Alta Performance do Módulo de Viagens e Modal de Detalhes

Otimização estrutural de latência de rede e processamento no módulo operacional de Viagens (`Dashboard.ts`, `EditTravelModal.ts` e `balcaoService.ts`):

1. **Paralelização em Rodada Única (`Promise.all`)**:
   - Abertura de viagens desacoplada do modelo sequencial: todas as consultas independentes (dados da viagem, localizadores, divisões de consultores, formas de recebimento e pagamentos) são disparadas simultaneamente via `Promise.all`.
   - Redução drástica do tempo de espera de rede de ~2,5s para ~250ms na abertura da ficha da viagem.

2. **Eliminação de Consultas Redundantes**:
   - Reutilização dos produtos e conferências de localizador já recebidos no payload mestre da viagem, suprimindo requisições repetidas a `produtos_viagem` e `loc_conferencias`.

3. **Carga Inteligente de Clientes (Lazy Loading)**:
   - Eliminação do download irrestrito da tabela inteira de clientes (`SELECT id, nome FROM clientes`) a cada clique.
   - O modal inicializa apenas com o cliente titular da viagem selecionado, ativando busca paginada com limite de 200 registros sob demanda exclusivamente se o operador focar no seletor para alteração de titularidade.

4. **Abertura Direta de Viagens Pesquisadas**:
   - Supressão do pré-fetch redundante no clique dos resultados da busca global/balcão, transferindo a responsabilidade diretamente para o modal otimizado.

5. **Atualização Cirúrgica em Memória (`atualizarViagemEmMemoria`)**:
   - Ao salvar alterações ou atualizar produtos no modal de viagens, o sistema atualiza cirurgicamente a entidade correspondente na lista local em memória (`this.viagens`), re-renderizando a interface de forma instantânea sem disparar o download de toda a base de viagens.

---

### 3.63 Evolução Visual PaxFlow: Tipografia Tabular, Paleta Mineral & Microinterações

#### 3.63.1 Fundação Tipográfica Numérica Tabular (`tnum`)
Para erradicar a instabilidade visual causada por números dançantes em tabelas de faturamento, DRE, conciliação e rateio de RAV, foi adotada a fundação OpenType `tnum` (Tabular Numbers) associada ao conjunto estilístico alternativo `cv05`.
- **Comportamento**: Todos os algarismos de 0 a 9 compartilham milimetricamente a mesma largura de avanço horizontal.
- **Escopo**: Ativado nativamente em `src/index.css` para elementos `table td`, `.kpi-value`, `[data-mask="currency"]` e classes `.tabular-nums`.

#### 3.63.2 Paleta Mineral de 4 Níveis & Elevação de 1px
Substituição da base escura plana por uma estratificação física mineral de quatro camadas projetada para anular o cansaço ocular de operadores contínuos:
1. **Nível 0 — Fundação (`#090d16` / `#fafbfc`)**: Tela de fundo base mineral sem pretos absolutos.
2. **Nível 1 — Estrutura (`#0f1523` / `#ffffff`)**: Cards principais com borda fina de `1px` (`rgba(255, 255, 255, 0.07)` no dark).
3. **Nível 2 — Elevação Superior (`#161e31`)**: Modais, gavetas de risco e popovers com micro-reflexo superior `inset 0 1px 0 0 rgba(255, 255, 255, 0.08)`.
4. **Nível 3 — Ativação & Hover (`#1e293f`)**: Células ativas e estados de foco.

#### 3.63.3 Status Dots & Revelação Elegante
Nas listagens densas de viagens e orçamentos, caixas retangulares pesadas foram substituídas por indicadores pontuais iluminados:
- **Status Dots**: `🟢 Fechado`, `🟡 Pós-Venda`, `🟠 Pré-Embarque`, `🔵 Pós-Viagem`, `🔴 Reembolso Solicitado`.
- **Revelação Elegante**: Botões operacionais mantêm repouso com opacidade atenuada em `75%`, acendendo suavemente para `100%` ao passar o mouse sobre a linha da tabela (`group-hover:opacity-100` em 150ms).

---

### 3.64 Governança Estrita de Banco de Dados, Saneamento de Schema & Padrão Fail-Fast

#### 3.64.1 Eliminação do Mascaramento "Zero-Drift"
Historicamente, alguns módulos continham tratamentos defensivos que capturavam erros de código `42703` (coluna inexistente) e `42P01` (relação inexistente) do PostgreSQL, empacotando dados oficiais em campos de texto livre (`observacoes`, `_paxflow_meta`) ou gerando identificadores temporários em memória.
Essa prática foi **100% expurgada**:
1. **Padrão Fail-Fast Transparente**: Se uma coluna ou tabela oficial não estiver presente no banco remoto, a aplicação emite aviso claro de schema desatualizado em vez de falhar silenciosamente ou renderizar dados zerados.
2. **Schema Real Consolidado**: Todas as entidades do PaxFlow (`studio_propostas`, `documentos_anexos`, `viagens_divisoes`, `origens_lead`, `campanhas_presets`, `gamification_celebrations`, `profiles.participa_metricas`, `profiles.acesso_financeiro`, etc.) possuem colunas físicas oficiais formalizadas em migração DDL.
3. **Alinhamento do Painel Comercial e Dashboard**: As consultas do Dashboard de Resultados foram corrigidas para consultar estritamente as colunas existentes de `produtos_viagem` (`tipo`, `comissao`, `markup`, `rav`, `valor_venda`) com formatação temporal ISO `YYYY-MM-DD`, garantindo que todas as vendas e faturamento de períodos correntes e históricos sejam apurados e exibidos com precisão cirúrgica.

#### 3.64.2 Erradicação de Dados Mockados, Fallbacks Locais e Migração de Anexos
1. **Expurgo Total de Mocks e Fallbacks Inventados**:
   - `metasService`: Eliminada a rotina de simulação em memória (`initialMetas`) e CRUD local em `localStorage` (`sandbox-meta-periodos`). Metas e faixas de premiação são persistidas e lidas estritamente do banco de dados remoto (`campaigns` / `faixas_premiacao`).
   - `finPlanoContasService`: Eliminadas as constantes estáticas (`TIPOS_CUSTO_FALLBACK`, `CATEGORIAS_FALLBACK`, `CONTAS_BANCARIAS_FALLBACK`). Se o banco estiver vazio, o sistema exibe estado limpo em vez de inventar contas fictícias.
   - `main.ts`: Eliminado perfil demonstrativo fictício (`Consultor Demonstrativo / admin`) no fluxo de autenticação.
   - `avatars.ts` e `supabase.ts`: Expurgo de `paxflow-user-avatars` em `localStorage`. A fonte exclusiva para imagem ou ícone de consultor é a coluna `profiles.avatar_url`.
2. **Recuperação e Migração de Anexos Legados**:
   - Resgate dos metadados de 11 documentos reais armazenados no legado de `viagens.observacoes` (`<!-- PAXFLOW_ANEXOS -->`), migrando-os diretamente para a tabela física `documentos_anexos`.
   - Ajuste de políticas de segurança (RLS) em `storage.objects` para o bucket `documentos-clientes`, garantindo autorização de leitura e upload para consultores autenticados e eliminando o erro de `Object not found`.

### 3.65 Desacoplamento Total dos Filtros de Conferência (Financeiro e Processo)
1. **Independência Operacional Absoluta**:
   - Os filtros de conferência (`⏳ Fin. Pendente`, `✅ Fin. OK`, `⏳ Proc. Pendente`, `✅ Proc. OK`) foram 100% desacoplados do status ou etapa da viagem (seja Fechado, Pós-Venda, Pré-Embarque ou Pós-Viagem).
2. **Fidelidade da Conferência Financeira (`isFinanceiroConferido`)**:
   - Uma viagem é considerada com `isFinanceiroConferido = true` exclusivamente quando possui produtos cadastrados e todos os seus Localizadores (LOCs) únicos possuem auditoria confirmada (`loc_conferencias` com `conferido = true`), refletindo com exatidão o indicador visual `💸 FINANCEIRO (N/N)` do modal de viagem.
3. **Fidelidade da Conferência de Processo (`isProcessoConferido`)**:
   - Uma viagem é considerada com `isProcessoConferido = true` exclusivamente com base no valor real do campo `processo_conferido = true` da viagem.
4. **Sincronização Reativa em Tempo Real**:
   - As ações de marcar ou desmarcar a conferência de um LOC ou do processo disparam a atualização imediata em memória no Dashboard (`onUpdate`), garantindo que listagens e filtros reflitam o estado auditado em tempo real sem demandar recarregamento de página.

### 3.66 Harmonização e Integridade de Fechamento Contábil & Rateio de Divisões de Vendas
1. **Rateio Proporcional em Relatórios de Faturamento (`calcularFaturamentoLucratividade`)**:
   - O cálculo financeiro de Faturamento e Lucratividade do Painel de Relatórios Gerenciais passa a integrar obrigatoriamente o `ViagensDivisoesService`.
   - Ao filtrar por consultor específico, as métricas de Venda, Taxas, Comissão, Markup, RAV e Rentabilidade Líquida são rigorosamente multiplicadas pelas respectivas fatias de participação (`fatiaVenda` e `fatiaRav`), erradicando a soma de 100% indevida em viagens compartilhadas.
2. **Competência Financeira Estrita em Relatórios & Desativação de Conflito de Mês Corrente**:
   - Nas abas financeiras de faturamento e auditoria, a agregação temporal respeita exclusivamente o campo `data_financeiro`, impedindo que viagens sem competência financeira fechada poluam o resultado contábil do mês.
   - Quando o operador aplica um filtro de período explícito (ex: Data Financeira no menu Avançado do Dashboard), a trava de Mês Corrente é automaticamente desativada, evitando que viagens da competência solicitada sejam excluídas por não terem sido criadas no mês de calendário atual.
3. **Unificação Integral do Motor Financeiro (Comissão, Markup e RAV)**:
   - Em todos os módulos (`calcularFinanceiroProduto`, Painel Operacional, Relatórios e Exportação CSV), a rentabilidade líquida consolida de forma unificada: `Rentabilidade = Comissão + Markup + (RAV × 0.88)` para qualquer tipo de produto cadastrado. Se uma passagem aérea ou pacote possuir Markup ou RAV, estes valores são computados com fidelidade ao centavo em todas as visões.
4. **Desmembramento de Cotas na Exportação Geral CSV para Excel**:
   - Na exportação geral consolidada do Dashboard (`DashboardExportManager`), viagens que possuem divisão de vendas entre múltiplos consultores são desdobradas em linhas dedicadas por consultor participante, estampando o nome do respectivo parceiro, a cota percentual no identificador (`VIA-XXXX (50%)`) e os valores rateados de venda e rentabilidade.
   - Isso garante que a Tabela Dinâmica do Excel agrupando por `Consultor Responsável` coincida rigorosamente ao centavo com o Dashboard Operacional e o Painel de Relatórios Gerenciais.
5. **Propagação de LOC no Pré-Embarque e Auto-Recuperação de Tipos de Produto**:
   - O serviço de contatos de pré-embarque reconhece variações de tipos aéreos (`Cias aéreas`, `Passagem aérea`, etc.) e propaga o LOC do lote/aéreo para trechos de ida e volta, impedindo a exibição de "S/ LOC".
   - O modal de edição de viagem e produtos (`EditTravelModal`) executa auto-recuperação direta do banco caso a lista de tipos chegue vazia, impedindo que o seletor fique em branco.

### 3.67 Blindagem de Projeções Relacionais e Consistência de Dados em Tempo Real
1. **Auditoria Cirúrgica de Projeções do Supabase**:
   - Varredura e enriquecimento de consultas em todos os módulos onde selects restritivos causavam omissão de dados no frontend.
   - **Central de Reembolsos e Relatórios Financeiros**: Inclusão mandatória de `codigo_localizador` de viagens e `descricao, codigo_reserva, status` de produtos em selects diretos e de viagens órfãs, eliminando campos em branco nas tabelas e no modal de edição de reembolsos.
   - **Relatório de Embarque e Contatos Pré-Embarque**: Seleção explícita de `contatos_embarque` e priorização absoluta do código localizador (`codigo_reserva` do produto aéreo) sobre o localizador geral da viagem, garantindo fidelidade operacional por trecho.
   - **Relatório de Inteligência e Origem de Aquisição**: Inclusão de `origem` e `valor_viagem` no select de orçamentos e viagens, permitindo a classificação precisa dos canais de captação de clientes sem agrupamento indevido em "Outros".
   - **Validação de Transição para Pós-Venda**: Adição do campo `tipo` no select de validação de `produtos_viagem` em `EditTravelModal`, assegurando que produtos com RAV ou Markup não bloqueiem a transição por cálculo financeiro incompleto.
   - **Normalização Snake-Case & Compatibilidade**: Ajuste em `ViagensTableView` e `BalcaoCopilotoSection` para ler consistentemente `codigo_ref` e `consultor_id`, eliminando discrepâncias visuais de tags e duplicações no co-piloto.

### 3.68 Rolagem Natural Mobile & Modo Foco na Busca (iPhone / Smartphones)
1. **Erradicação de Contêineres Presos e Rolagens Duplas**:
   - **Viagens (`Dashboard.ts`, `ViagensTableView.ts`)**: No mobile (`< 768px`), `.dashboard-container` utiliza `min-height` e `height: auto` sem `overflow-hidden`, e a listagem de cards mobile flui naturalmente na página sem `overflow-y-auto` aninhado.
   - **Orçamentos (`Orcamentos.ts`)**: Limites `max-h-[700px] overflow-y-auto` das colunas foram restritos ao desktop (`md:overflow-y-auto md:max-h-[700px]`).
   - **Reembolsos (`Reembolsos.ts`)**: Removido `max-h-[600px] overflow-y-auto` da lista mobile e compactados os 4 cards de KPIs para grade `2x2` no celular.
   - **Inbox (`AlertsFeed.ts`, `CalendarView.ts`)**: Travas `max-h-[calc(100vh-310px)] overflow-y-auto` restritas a `md:`.
   - **Clientes (`Clientes.ts`)**: A lista lateral utiliza altura dinâmica `max-h-[calc(100dvh-230px)]` no mobile para preservar o evento de scroll infinito com máximo aproveitamento vertical.
   - **Next Trip Engine (`NextTripPage.ts`)**: Grade de KPIs compactada para `2x2` no celular e rolagem unificada na página.
2. **Modo Foco na Pesquisa & Correção da Busca Global (`GlobalHeaderSearch.ts`)**:
   - Ao acionar `Enter` ou clicar na lupa na barra global, o dropdown do Co-Piloto é fechado e `input.blur()` recolhe o teclado virtual no celular.
   - Com termo de busca ativo no mobile, o widget Next Trip e os indicadores secundários em Viagens, além dos KPIs em Reembolsos e Next Trip, são ocultados/compactados automaticamente (`hidden md:...` / `hidden sm:flex`) para priorizar os resultados filtrados.
   - `DashboardFilterStateManager` passou a limpar corretamente `#global-search-input`, `#btn-clear-global-search` e `#global-search-dropdown` ao remover o chip de busca ou limpar todos os filtros.
3. **Rolagem Horizontal Defensiva nas Tabelas no Mobile (`ComercialDashboard`, `Relatorios`, `Configuracoes`, `Cadastros`, `index.css`)**:
   - Corrigida a tabela `👥 Desempenho e Ranking da Equipe` do Console Comparativo (`ComercialDashboard.ts`), removendo `min-w-[700px]` da `<div>` externa e aplicando `min-w-[760px]` diretamente na `<table>` interna com `w-full max-w-full overflow-x-auto` no contêiner pai; o mesmo padrão foi aplicado na tabela `👥 Rendimento e Performance da Equipe` da Visão Mensal.
   - Padronizada a largura mínima (`min-w-[620px]` a `min-w-[820px]`) diretamente nas tags `<table>` dos módulos de Relatórios (Financeiro, Comercial, Operações e Inteligência), Configurações e Cadastros, garantindo que o arraste lateral funcione sem cortes em smartphones.
   - Em `src/index.css`, o bloco `@media (max-width: 768px)` passou a exibir uma barra de rolagem fina (`4px`) em `.custom-scrollbar` para sinalizar visualmente a disponibilidade de rolagem horizontal.

### 3.69 Polimento Global de UX, Fluxos, Atalhos & Ergonomia 1366×768
1. **Fundação Global (`main.ts`, `GlobalHeaderSearch.ts`, `dialog.ts`, `modalHelper.ts`)**:
   - **Sincronização de Rotas & Busca Global**: Deduplicação do listener `hashchange` e sincronização automática de `window.location.hash` em `navigate()`. A Busca Global passou a suportar `Ctrl+K` / `/`, navegação por teclado (`↑`, `↓`, `Enter`, `Esc`), seção de comandos rápidos (`⚡ Ir rápido para...`), e integração direta nas telas de Clientes e Inbox.
   - **Modais, Loading & Toasts Unificados**: `attachModalDismiss` padroniza fechamento por `Esc` e clique no backdrop (com guarda contra arrasto e confirmação de alterações não salvas) em Viagens, Orçamentos, Reembolsos, Conciliação, Financeiro, Studio, Cadastros e Configurações; `withButtonLoading` previne cliques duplos em operações assíncronas; `showPaxFlowToast` (`z-[100010]`) unifica o feedback visual em todo o app.
2. **Correções de Fluxo e Consistência Operacional**:
   - **Financeiro & Relatórios**: Correção de `data-id` na baixa rápida do fluxo de caixa, filtro de ano, exportação DRE consolidada no padrão PT-BR (`gerarCsvDreConsolidado` em `csvFormatHelper.ts`), ocultação do botão CSV em abas sem exportação tabular, CSV de embarques/satisfação respeitando filtros ativos e preservação de `periodoGerencial` e estado da barra lateral.
   - **Next Trip, Comercial, Studio, Orçamentos, Clientes, Reembolsos, Inbox, Cadastros e Configurações**: Remoção de snooze prematuro no Next Trip; exposição do widget Next Trip e clique em linhas de meta no Comercial; sincronização de título Hotel/Passeio, auto-save antes do PDF e `destroy()` no Studio; correção de ícones de temperatura, máscara/autocomplete na edição e busca local no Kanban de Orçamentos; guarda de formulário sujo em Clientes/Cadastros/Configurações; SLA imediato, link clicável para Viagens e resolução unificada de localizador (`locHelper.ts`: `produto.codigo_reserva`, `dados_adicionais` e `viagem.produtos`) em Reembolsos, Remarcação, Linha do Tempo do Cliente e Agregação em Orçamentos; busca com debounce sem perda de foco/scroll no Inbox, enriquecimento automático do título de menções `@` e persistência de referência na thread de mensagens, e vigência automática das novas faixas de escala (`10:00-16:30`, `11:00-17:30`, `12:00-18:30` e `16:30-22:00`) a partir de `01/01/2027` preservando integralmente o histórico até 2026; preservação de formulário ao selecionar emoji em Cadastros; correção dos IDs/seletores e botão cancelar do importador CSV em Configurações.
3. **Ergonomia 1366×768, Memória de Filtros (`uiFilterSession.ts`) & Empty States**:
   - Remoção de alturas rígidas que geravam rolagem dupla (`Dashboard.ts`, `Orcamentos.ts`, `StudioPage.ts`, `Conciliacao.ts`).
   - Persistência de filtros de UI na sessão (`sessionStorage`) com escopo isolado por usuário (`paxflow_ui_filter_<modulo>:<userId>`, ex.: `'viagens-filtros:<userId>'`, `'orcamentos-filtros:<userId>'`, `'relatorios-filtros:<userId>'`) e limpeza automática (`limparTodosFiltrosSessao()`) ao trocar de conta, entrar/sair do modo Sandbox ou efetuar logout.
   - Botões `✕` para limpeza rápida de buscas locais e estados vazios acionáveis (`Limpar filtros` / CTA principal) em Viagens, Orçamentos, Clientes e Reembolsos.

---

## 4. Diferenciais Competitivos

| Característica | PaxFlow | CRM Genérico | Planilha |
| --- | --- | --- | --- |
| SLA de passaporte | Nativo, com alertas visuais | Não possui | Manual |
| Pipeline de orçamentos com lembretes | Integrado com Inbox | Requer configuração | Frágil |
| Kanban de viagens com produtos | Por cliente/viagem | Genérico | Inexistente |
| Upload e armazenamento por cliente | Automático via Supabase Storage | Não integrado | Manual |
| Reembolsos com cronômetro | Tempo real | Não possui | Planilha separada |
| Modo offline | Nativo (localStorage) | Raramente | Sempre offline |
| Preço | Competitivo SaaS Brasil | USD, caro | Baixo custo, alto risco |
| Idioma | PT-BR nativo | Tradução parcial | — |

---

## 5. Arquitetura Tecnológica

### Stack

| Camada | Tecnologia | Benefício para o Cliente |
| --- | --- | --- |
| Frontend | TypeScript + Vite | Aplicação rápida, SPA sem recarregamento |
| Estilo | Tailwind CSS 3 | Design moderno, responsivo, tema claro/escuro |
| Backend/Database | Supabase (PostgreSQL) | Escalável, seguro, sem servidor para gerenciar |
| Autenticação | Supabase Auth | Login seguro por e-mail/senha com recuperação |
| Realtime | Supabase Realtime (WebSocket) | Colaboração em tempo real entre consultores |
| Armazenamento & Upload | Supabase Storage + Canvas API | Documentos seguros com compactação inteligente automática |
| Drag-and-drop | SortableJS | UX intuitiva nos Kanbans |
| Testes Automatizados | Vitest + MSW | Testes subcutâneos ultra-rápidos (~1s) com zero consumo indevido de tokens |
| Hospedagem | Qualquer CDN (Cloudflare Pages, Vercel, Netlify) | Deploy em minutos |

### 5.1 Engenharia de Testes Subcutâneos (Regra Formal)

O PaxFlow adota testes **subcutâneos** rigorosos para garantir integridade contínua e economia de tokens:

- **Tecnologia**: Vitest com MSW e mocks puros do banco de dados (Supabase).
- **Zero DOM**: Não são executados testes de renderização de interface visual (DOM), concentrando a validação nas regras de negócio, persistência, cálculos de SLA, filtragens e fluxos de dados.
- **Estrutura Padronizada**: Testes organizados nos blocos `// Setup`, `// Action` e `// Assert`.
- **Regressão Zero & Execução Automática**: Toda alteração em componentes, regras de negócio ou serviços dispara obrigatoriamente a execução dos testes subcutâneos correspondentes via Vitest antes de ser considerada concluída. Nenhuma alteração é entregue sem validação automatizada prévia.
- **Cobertura Integral & Blindagem Operacional**: 100% dos serviços de lógica de negócio e motores analíticos cobertos (`inbox`, `escala`, `orcamentos`, `balcao`, `riskScore`, `metas`, `gamification`, `nextTrip`, `comments`, `upsell`, `pushNotification`, `csvImporter`, `googleDrive`, `studioGaleria`, `versionChecker` e `anexos`), totalizando mais de 720 testes subcutâneos de alta confiabilidade em mais de 90 suítes cobrindo casos de borda, integridade de schema do Supabase e build 100% validado.

### Por que Supabase?

- **Substitui Firebase** com código aberto e PostgreSQL real
- **Modelo Agência Colaborativa & RLS (Row Level Security)**: permite leitura e edição colaborativa de registros no PostgreSQL entre usuários autenticados da agência, eliminando perdas de dados em joins relacionais. O controle de isolamento de privacidade por consultor é gerenciado na camada de aplicação (Software-Level RBAC), mantendo a navegação local privada e a Pesquisa Global (Modo Co-Piloto) totalmente funcional para atendimento colaborativo de balcão.
- **Realtime nativo**: alterações refletem instantaneamente em todos os usuários
- **Storage Buckets**: para armazenamento seguro de arquivos e imagens com suporte a links assinados seguros
- **Custo previsível**: plano gratuito generoso; plano pago apenas quando escalar

---

## 6. Segurança e Conformidade

- **Autenticação**: Supabase Auth com hash bcrypt, sessões JWT, recuperação de senha
- **Autorização & Governança**: controle por perfil (admin vs consultor) em toda a aplicação
- **Modelo Agência Colaborativa & RLS (Row Level Security)**: políticas no PostgreSQL garantem acesso seguro para usuários autenticados da agência. A privacidade individual de cada consultor é gerenciada no nível de software (filtro por consultor por padrão nas telas locais), enquanto a Pesquisa Global Co-Piloto atua no suporte colaborativo em toda a base.
- **Dados em trânsito**: todas as comunicações via HTTPS
- **Armazenamento Seguro**: Supabase Storage com RLS restrito. Documentos e imagens do passageiro só podem ser acessados via links assinados (Signed URLs) expiráveis gerados sob demanda
- **Modo offline**: dados sensíveis nunca saem do navegador sem criptografia; o fallback localStorage é temporário
- **Senhas**: mínimo 6 caracteres, armazenadas com hash no Supabase Auth

---

## 7. Integrações

### Disponíveis

| Integração | Tipo | Descrição |
| --- | --- | --- |
| Supabase Storage | Unidirecional | Armazenamento de passaportes, comprovantes e propostas. Os arquivos de imagem são comprimidos no client-side para economia de cota e performance. |
| Supabase Auth | Autenticação | Login, recuperação de senha, gerenciamento de consultores. |
| Supabase Realtime | WebSocket | Sincronização ao vivo de orçamentos, viagens e Cockpit Kanban. |

### Roteiro (futuro)

- **Google Calendar**: agendamento de lembretes e follow-ups
- **WhatsApp Business API**: notificações automáticas de SLA para clientes
- **E-mail transacional (Supabase/Resend)**: confirmações e alertas por e-mail
- **Pagamentos**: integração com sistemas de pagamento para reembolsos
- **API REST**: expor dados do PaxFlow para integrações externas

---

## 8. Modelos de Implantação

### 8.1 PaxFlow Cloud (SaaS — Recomendado)

- Hospedagem gerenciada pela equipe PaxFlow
- Infraestrutura em Cloudflare Pages + Supabase
- Atualizações automáticas
- Suporte técnico incluso
- SLA de disponibilidade 99,9%

### 8.2 Self-Hosted

- O cliente implanta em sua própria infraestrutura
- Código-fonte fornecido para implantação
- Banco de dados Supabase próprio do cliente
- Personalizações permitidas
- Ideal para agências com políticas de dados restritivas

### 8.3 Híbrido

- Frontend hospedado pelo PaxFlow
- Banco de dados Supabase do cliente (isolamento total de dados)
- Melhor custo-benefício para médias agências

### Requisitos Mínimos

- Navegador moderno (Chrome, Firefox, Edge, Safari — 2 últimas versões)
- Conexão com internet
- Conta no Supabase (plano gratuito é suficiente para até 50 consultores)

---

## 9. Fluxo de Implantação para Novos Clientes

### Fase 1: Descoberta (1 dia)

1. Reunião de levantamento de requisitos
2. Mapeamento de processos atuais (planilhas, ferramentas usadas)
3. Definição de SLAs e parâmetros da agência
4. Identificação de integrações necessárias

### Fase 2: Setup (2-3 dias)

1. Criação do projeto Supabase (ou uso da infra PaxFlow)
2. Execução do script de modelagem do banco de dados (utilizando as DDLs e políticas RLS fornecidas no arquivo [schema.sql](../supabase/schema.sql)), com suporte ao detalhamento financeiro e operacional de produtos de viagem já consolidado no schema oficial.
3. Configuração de autenticação e criação dos consultores no Supabase Auth
4. Criação dos Buckets de Storage e respectivas políticas de RLS restritas no painel do Supabase
5. Deploy do frontend (Cloudflare Pages ou similar)
6. _(Opcional)_ Limpeza de dados transacionais e de teste em lote para inicialização limpa do ambiente de produção.

### Fase 3: Migração de Dados (2-5 dias)

1. Importação de clientes ativos (planilha → Supabase)
2. Importação de viagens em andamento
3. Importação de orçamentos abertos
4. Importação de reembolsos pendentes

### Fase 4: Treinamento (1-2 dias)

1. Treinamento com administradores (configurações, relatórios)
2. Treinamento com consultores (uso diário)
3. Criação de manual de uso interno

### Fase 5: Go-Live (1 dia)

1. Corte do sistema legado
2. Início oficial da operação no PaxFlow
3. Suporte intensivo na primeira semana

### Fase 6: Acompanhamento (30 dias)

1. Reunião semanal de feedback
2. Ajustes finos de processo
3. Relatório de adoção

---

## 10. FAQ Comercial

### Quanto custa o PaxFlow?

_Estrutura de precificação a ser definida conforme modelo de negócio (assinatura mensal por consultor, plano fixo por agência, etc.). Entre em contato para consultar._

### Preciso ter conhecimento técnico para usar?

Não. O PaxFlow foi projetado para ser usado por consultores de viagem sem qualquer conhecimento técnico. O administrador da agência precisa apenas de acesso à internet e um navegador.

### O PaxFlow funciona offline?

O sistema foi projetado para uso online com Supabase. No entanto, os módulos de Orçamentos e Todo Kanban possuem fallback para localStorage, permitindo operação limitada quando a rede falha.

### Os dados dos meus clientes estão seguros?

Sim. A autenticação é feita por Supabase Auth (bcrypt + JWT). No banco de dados, o PaxFlow opera sob o Modelo Agência Colaborativa com RLS flexível para integridade no PostgreSQL e isolamento de privacidade gerenciado no nível de software (Software-Level RBAC). Documentos e fotos são armazenados no Supabase Storage e acessados de forma isolada através de links assinados (Signed URLs) expiráveis.

### Posso personalizar o PaxFlow?

Na versão Self-Hosted, sim. O código-fonte em TypeScript permite personalizações. Na versão Cloud, personalizações podem ser contratadas como serviço.

### Como é feito o suporte?

Suporte por e-mail e WhatsApp durante o horário comercial. Planos premium incluem suporte 24h e SLA de resposta de 2 horas.

### Quantos consultores podem usar simultaneamente?

Não há limite definido. O Supabase Realtime permite dezenas de consultores operando simultaneamente com sincronização instantânea.

### O PaxFlow emite notas fiscais ou gerencia finanças?

Não. O PaxFlow é focado em CRM operacional e pós-venda. Recomendamos integração com sistemas financeiros especializados (Conta Azul, Omie, etc.) via API futura.

---

---

### 3.62 Conciliação Bancária N:N (Entradas × Vendas, Dois Medidores & Fechamento Auditável)

Evolução do **PaxFlow FinRecon™** para relacionamento muitos-para-muitos (N:N) entre entradas bancárias e viagens (`VIA-XXXX`):

1. **Tabelas e Colunas Oficiais (`supabase/migrations/20261209_conciliacao_entradas_vendas_nn.sql`)**:
   - `extratos_conciliacoes_vendas`: tabela pivô N:N registrando `extrato_transacao_id`, `viagem_id` (`ON DELETE RESTRICT`), `produto_viagem_id` (`ON DELETE SET NULL`), `codigo_localizador`, `natureza_alocacao` (`recebimento_cliente` | `repasse_comissao`), `valor_alocado` e `valor_taxa_retencao`.
   - `fin_categorias_entrada_conciliacao`: cadastro gerenciável de categorias não-venda (com flag `aguardando_venda` para entradas recebidas antes da liberação da venda no PaxFlow).
   - `formas_recebimento.entra_no_banco`: define quais formas compõem o **Medidor 1 (Cliente)**.
   - `profiles.acesso_conciliacao_movimentar`: permissão granular restrita aos usuários autorizados a movimentar a conciliação.
   - `competencias_financeiras_fechadas.status`: controle de trava (`fechado` | `reaberto`) com auditoria de reabertura.
2. **Parsers & Antiduplicidade**: leitores dedicados para **Santander (`.xlsx`)** (`src/services/xlsxExtratoParser.ts`), **XP (`.csv`)** e **Getnet (`.csv`)** (`src/services/csvExtratoParser.ts`), com `hash_deduplicacao` por conta bancária.
3. **Dois Medidores Apartados (`src/utils/conciliacaoVendasHelper.ts`)**:
   - **Medidor 1 (Cliente/Agência)**: compara recebimentos alocados (`recebimento_cliente` + taxas) contra `loc_pagamentos` com `entra_no_banco = true`.
   - **Medidor 2 (Comissão/Operadora)**: compara repasses alocados (`repasse_comissao` + retenções) contra `comissao + rav + markup` dos produtos ativos.
4. **Visão na Viagem (`EditTravelModal.ts`)**: card somente-leitura (restrito aos usuários com `acesso_financeiro`) exibindo os dois medidores e depósitos vinculados sem alterar `processo_conferido`, com atualização automática após edição de pagamentos/produtos.
5. **Escalabilidade, Filtros & Fechamento Real**: filtro de período/competência com paginação em lotes na listagem de extratos, busca remota no banco para localizar viagens antigas durante a conciliação e cálculo automático do total conciliado, taxas e aviso de pendências ao fechar competências.

---

> **PaxFlow** — Gestão de Pós-Venda e Fluxo de Passageiros
>
> _Thiago Costa — 2026_
>
> Para propostas comerciais, demonstrações ou dúvidas técnicas, entre em contato.