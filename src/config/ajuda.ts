export interface HelpItem {
  id: string;
  modulo: string;
  label: string;
  description: string;
  details?: string;
}

export interface HelpCategory {
  id: string;
  title: string;
  icon: string;
}

export const HELP_CATEGORIES: HelpCategory[] = [
  { id: 'onboarding', title: 'Como Começar (Onboarding)', icon: '🚀' },
  { id: 'processos', title: 'Fluxos de Trabalho & SLAs', icon: '🔄' },
  { id: 'escala', title: 'Escala de Funcionários', icon: '📅' },
  { id: 'geral', title: 'Conceitos Gerais & Gamificação', icon: '💡' },
  { id: 'cadastros', title: 'Cadastros & Módulos', icon: '📋' },
  { id: 'dashboard', title: 'Dashboard & Metas', icon: '🏆' },
  { id: 'viagens', title: 'Gestão de Viagens', icon: '✈️' },
  { id: 'orcamentos', title: 'Orçamentos & CRM', icon: '📄' },
  { id: 'reembolsos', title: 'Reembolsos & Operacional', icon: '💰' },
  { id: 'financeiro', title: 'Contas a Pagar & Gestão Financeira', icon: '💵' },
  { id: 'conciliacao', title: 'Conciliação Bancária (FinRecon™)', icon: '🪙' },
  { id: 'clientes', title: 'Clientes & Relatórios', icon: '👥' },
  { id: 'copiloto', title: 'Co-piloto de IA & Governança', icon: '🤖' },
  { id: 'realtime', title: 'Mensageria & Tempo Real', icon: '⚡' }
];

export const HELP_ITEMS: HelpItem[] = [
  // ==================== 0. Guia de Onboarding / Como Começar ====================
  {
    id: 'onboarding-passo-a-passo',
    modulo: 'onboarding',
    label: 'Passo a Passo de Boas-Vindas para Novos Consultores',
    description: 'Um guia rápido para você configurar seu perfil e começar a operar no PaxFlow.',
    details: 'Seja bem-vindo ao PaxFlow! Se você está migrando de outra ferramenta, siga estes passos iniciais:\n\n1. **Ajuste seu Perfil**: No rodapé do menu lateral, clique no seu nome. Selecione um avatar ou envie sua foto, confira seus dados e atualize sua senha.\n2. **Explore a Caixa de Entrada**: Vá no menu "Inbox" para ver suas tarefas e notificações pendentes. É aqui que você gerencia seu dia a dia.\n3. **Entenda o Dashboard**: Veja suas metas ativas e faixas de premiação na página inicial.\n4. **Cadastre seu primeiro Cliente**: Vá em "Clientes" e crie uma ficha de teste para se familiarizar com os campos.'
  },
  {
    id: 'primeiro-orcamento',
    modulo: 'onboarding',
    label: 'Criando e Conduzindo seu Primeiro Orçamento',
    description: 'Como cadastrar um lead, pesquisar tarifas, anexar cotações e conduzir a negociação no Kanban de 3 colunas.',
    details: 'Para iniciar uma nova prospecção de vendas:\n\n1. Acesse o menu **Orçamentos** e clique em `+ Novo Orçamento`.\n2. **Busca e Recomendação de Clientes**: Digite o **Nome**, **CPF**, **E-mail** ou **Telefone**. Ao clicar em um cliente cadastrado, o sistema preenche os dados e exibe a badge `✔️ Cliente Cadastrado`.\n3. **Destino com Sigla IATA**: Digite o nome da cidade ou a sigla IATA do aeroporto (ex: `MCO`, `GRU`, `LIS`) para sugestão imediata.\n4. **Negociação Completa na Abertura**: Informe o Valor Estimado (R$), Temperatura (❄️ Frio, ⚡ Normal, 🔥 Quente), Resumo ampliado da negociação e anexe PDFs opcionais.\n5. **Entrada Direta em Em Andamento**: Ao clicar em `Salvar Orçamento` (ou `✨ Salvar e Abrir Studio™`), o card já inicia na primeira coluna ativa **Em Andamento**.\n6. **Avanço no Funil**: Use os botões `Enviar Proposta 📤` -> `Vender 🏆` / `Desistência 🚫`.'
  },
  {
    id: 'fechar-primeira-venda',
    modulo: 'onboarding',
    label: 'Fechando uma Venda e Criando a Viagem',
    description: 'Como formalizar a aprovação do orçamento e gerar o registro operacional da viagem.',
    details: 'Quando o cliente aprova uma proposta:\n\n1. No card do orçamento (estágio "Aguardando"), clique em **Aceitar / Vender**.\n2. **Dados Cadastrais Obrigatórios**: O PaxFlow exige que o cliente tenha CPF ou CNPJ cadastrado. Para pessoas físicas (CPF), a Data de Nascimento é obrigatória; já para pessoas jurídicas (CNPJ), o campo torna-se opcional. Se faltar algum dado, um modal abrirá para você preencher imediatamente.\n3. **Geração Automática**: Assim que você confirma, o orçamento é finalizado e o sistema cria automaticamente uma **Viagem** correspondente no menu operacional, importando os dados e notas da negociação. Você não precisa redigitar nada!'
  },
  {
    id: 'dicas-atalhos',
    modulo: 'onboarding',
    label: 'Dicas Práticas de Produtividade e Navegação',
    description: 'Pequenos truques para otimizar sua rotina operacional e ganhar tempo.',
    details: 'Aproveite estes recursos para navegar mais rápido:\n\n- **Busca Global e Comandos Rápidos (`Ctrl+K` ou `/`)**: Pressione `Ctrl+K` (ou `/`) em qualquer tela para focar na Busca Global. Você pode navegar nos resultados com as setas `↑`/`↓`, confirmar com `Enter` ou usar os comandos rápidos (`⚡ Ir rápido para...`) para saltar entre módulos sem usar o mouse.\n- **Fechamento Seguro de Modais (`Esc` ou Clique Fora)**: Pressione `Esc` ou clique fora de qualquer modal para fechá-lo. Quando houver alterações não salvas no formulário, o PaxFlow solicita confirmação antes de descartar seus dados.\n- **Memória de Filtros na Sessão**: Os filtros aplicados em Viagens, Orçamentos e Relatórios são lembrados automaticamente durante a sua sessão de navegação ao alternar entre telas.\n- **Links Rápidos (Contacts)**: Na visualização de orçamentos e viagens, clique nos botões de contato ao lado do nome do cliente para abrir diretamente o WhatsApp Web com o número dele pré-preenchido, ou iniciar um e-mail.\n- **Notificações Integradas**: Se você enviar um e-mail interno para um colega, pode marcar a caixa "Agendar Lembrete" para inserir automaticamente uma tarefa no calendário dele.'
  },
  {
    id: 'busca-global-header',
    modulo: 'onboarding',
    label: 'Busca Global Rápida & Modo Balcão (Atalho por Código, Nome, CPF, LOC e Datas)',
    description: 'Como localizar qualquer registro do sistema instantaneamente pelo cabeçalho superior e operar no modo balcão.',
    details: 'No topo da barra de navegação, o PaxFlow fornece um campo de busca unificado (`Ctrl+K` ou `/`) que lê todo o banco de dados em milissegundos:\n\n- **Comandos Rápidos de Navegação**: Ao digitar o nome de um módulo (ex.: Financeiro, Relatórios, Studio, Conciliação), a seção `⚡ Ir rápido para...` permite abrir a tela diretamente pelo teclado (`↑`/`↓` + `Enter`).\n- **Busca por Código Sequencial**: Digite `CLI-0012`, `ORC-0402`, `VIA-0118` ou `RBS-0091` para ir direto para a ficha correspondente.\n- **Busca por Localizador (LOC)**: Digite o código da reserva da cia aérea ou fornecedor (ex: `PAX-8840` ou `590285`) para filtrar as viagens.\n- **Busca por Dados do Cliente**: Digite o nome, e-mail, telefone ou CPF do cliente. O PaxFlow agrupa e exibe os resultados organizados em formato compacto (acordeão) por cliente.\n- **Isolamento Estrito por Cliente**: Cada card de cliente exibe exclusivamente as viagens e orçamentos que pertencem legitimamente a ele. Se um cliente possui 2 viagens e 1 orçamento, o PaxFlow exibirá exatamente esses registros, sem misturar viagens de terceiros ou acumular dados de outros passageiros.\n- **Agrupamento Inteligente & Acordeão**: Quando a busca retorna múltiplos clientes, cada card inicia colapsado com contadores de viagens e orçamentos para economizar espaço. Basta clicar no nome do cliente para abrir ou utilizar o botão superior `[Expandir Todos / Recolher Todos]`.\n- **Desambiguação por Datas**: Cada viagem exibe o período formatado (`🗓️ 15/10/2026 a 25/10/2026` ou `🗓️ Ida: 15/10/2026`) e cada orçamento exibe a data de criação (`📅 12/09/2026`), permitindo identificar com precisão o registro correto.\n- **Atendimento Instantâneo 🤝**: Clicar no botão "Atender 🤝" abre imediatamente o registro no dashboard/orçamentos e notifica o consultor titular no Inbox.'
  },
  {
    id: 'landing-page-apresentacao',
    modulo: 'onboarding',
    label: 'Página de Apresentação Comercial (/conheca) & Modo Demonstração',
    description: 'Como apresentar o PaxFlow para novos consultores e parceiros da agência sem expor dados reais.',
    details: 'O PaxFlow conta com uma página de apresentação institucional e comercial acessível pela rota `/conheca`:\n\n- **Apresentação em 5 Etapas**: Estruturada no ciclo real da agência de turismo: Criação de Proposta (Studio™), Blindagem Pré-Embarque (Risk Score™), Operação & Escala da Equipe, Pós-Venda & Conciliação Financeira, e Próxima Viagem (Next Trip Engine™).\n- **Prévias Visuais Reais**: Mostra capturas interativas das telas do sistema (editor de itinerário, matriz de risco, conciliação bancária por extrato e radar de recompra).\n- **Modo Demonstração (Sandbox)**: Novos consultores e visitantes podem clicar em "Navegar no Modo Demonstração" para explorar a ferramenta com dados e viagens simuladas de teste, sem risco de alterar ou visualizar os clientes reais da sua agência.\n- **Transição Segura**: Para voltar ao sistema real, basta clicar em "Entrar" no topo da página ou desativar o modo de teste.'
  },

  // ==================== 1. Fluxos de Trabalho & SLAs ====================
  {
    id: 'conferencia-loc',
    modulo: 'processos',
    label: 'Processo de Quitação, Conferência e Cópia Rápida de LOC',
    description: 'Como funciona a gestão, cópia operacional e validação financeira de reservas por Localizador.',
    details: 'Para garantir a agilidade operacional e a segurança financeira das vendas, o PaxFlow estrutura os serviços por Localizador (LOC):\n\n1. **Colapso Padrão Inicial & Visão Panorâmica**: Ao abrir os detalhes da viagem, todos os grupos de localizadores iniciam colapsados por padrão, evitando rolagens excessivas. O cabeçalho exibe o código do LOC, valores financeiros e o badge de contagem de itens (ex: `📦 2 produtos`).\n2. **Ações Rápidas de Massa**: No topo da lista de serviços, utilize os botões `Expandir Todos` ou `Recolher Todos` para alternar a visualização completa em um único clique.\n3. **Cópia Rápida em 1-Clique (📋)**: Todos os códigos de reserva (LOC) exibidos nos detalhes da viagem (no cabeçalho geral, nos grupos de produtos, nos cards de serviços e no formulário de edição) possuem botões de cópia instantânea para a área de transferência.\n4. **Detalhamento Financeiro**: Cada produto ou serviço (voo, hotel, etc.) inserido em uma viagem exige que seu valor total de venda seja quitado por meio de formas de recebimento cadastradas (dinheiro, pix, cartão, etc.). O sistema valida se a soma dos pagamentos fecha exatamente com o total do produto.\n5. **Bloqueio Inteligente de Recebimento em Edição**: Se um produto estiver com alterações pendentes não salvas no editor lateral, o botão de pagamento daquele LOC fica bloqueado até que as alterações sejam salvas com sucesso. Ao salvar, o grupo do produto em edição é auto-expandido e a conferência liberada.\n6. **Botão CONFERIR no Cabeçalho do LOC**: Administradores contam com o botão dedicado `⚙️ Conferir` posicionado diretamente ao lado do código da reserva (LOC). Ao clicar, o sistema valida a quitação integral (100% pago) e grava a conferência financeira, alternando para o botão verde `✔️ Conferido`. Caso o gestor deseje remover a conferência, um modal de segurança solicita confirmação para prevenir desbloqueios acidentais. Consultores comuns visualizam apenas o selo informativo `✔️ Conferido` quando o grupo estiver auditado pelo gestor.\n7. **Bloqueio de Segurança**: A conferência do LOC trava todas as edições, adições, exclusões e modificações financeiras daquele produto específico. Apenas a inserção de notas operacionais permanece aberta.\n8. **Badge ✔️ PAGO na Coluna Financeiro**: Na visualização em lista do painel de viagens, a coluna FINANCEIRO estampa um badge verde `✔️ PAGO` ao lado do valor de venda caso todos os produtos de cada LOC da viagem estejam 100% quitados, omitindo o badge se houver qualquer saldo em aberto.'
  },
  {
    id: 'detalhes-viagem-abas',
    modulo: 'processos',
    label: 'Organização em 5 Abas do Gerenciador de Viagem',
    description: 'Como navegar com foco e agilidade entre os módulos da viagem.',
    details: 'A tela de Gerenciar Viagem adota uma arquitetura em 5 abas independentes com rolagem única (sem múltiplas barras concorrentes), proporcionando conforto visual e máxima velocidade operacional:\n\n1. **📝 Geral & Passageiro**: Dados cadastrais da viagem, destino, datas (ida, retorno e data financeiro), consultor responsável, divisão de vendas/parcerias, alertas de SLA e atalhos de WhatsApp e remarcação de datas. Qualquer alteração de valor total salva aqui é recalculada instantaneamente na aba de produtos.\n2. **🛍️ Produtos & Serviços (Dividida em 2 Colunas no Desktop)**: À esquerda (`lg:col-span-7`), totalizadores financeiros, lista de produtos agrupados por LOC colapsados por padrão (com botões Expandir/Recolher Todos e badge de contagem), menu de ações (`⋮`) e bloco preditivo PaxFlow Upsell Engine™. À direita (`lg:col-span-5`), formulário dinâmico embutido (por padrão para adicionar novo serviço; ao clicar em Editar em qualquer item da lista, alterna para o formulário de edição com botão de retorno e auto-expansão do LOC correspondente). O campo **Fornecedor** é 100% opcional, permitindo lançar serviços locais ou taxas sem exigir operadora cadastrada.\n3. **🎫 Vouchers & Documentos**: Módulo dedicado para anexar, visualizar e baixar vouchers de voos, hotéis, seguros e passaportes vinculados à viagem.\n4. **💬 Linha do Tempo & Comentários**: Histórico auditado de todas as ocorrências, comentários da equipe e registros de remarcação e alterações.\n5. **💸 Reembolsos**: Painel de solicitações de reembolso com contador numérico de pendências no próprio badge da aba.'
  },
  {
    id: 'importacao-vouchers-multimodelo',
    modulo: 'processos',
    label: '⚡ Importação Inteligente de Vouchers (Cruzeiros MSC, Hotéis Infotera, Krooze e GOL)',
    description: 'Como funciona a ingestão automática de PDFs e textos de vouchers multimodelo para alimentar produtos e o itinerário do Studio.',
    details: 'O PaxFlow conta com um motor de inteligência e processamento de linguagem natural capaz de ler vouchers de operadoras (em PDF ou texto colado) e estruturar viagens completas sem digitação manual:\n\n1. **🚢 MSC Cruzeiros (Formulários de Embarque)**:\n   - Identifica a Reserva oficial, Navio (ex: MSC Virtuosa), Cabine, Deck, Categoria e Experiência.\n   - Captura os nomes completos dos hóspedes, horários de abertura de check-in e contatos de emergência.\n   - Desmembra automaticamente o itinerário porto a porto em programação dia a dia no PaxFlow Studio™ (Santos, Búzios ancorado, Salvador, Copacabana Réveillon, Ilhabela e desembarque), além de pacotes de bebidas (Easy Package), Wi-Fi e taxas de serviço.\n2. **🏨 Multi-Hospedagem Infotera**:\n   - Quando um mesmo voucher reúne múltiplos hotéis (ex: Pestana CR7 Lisboa e Hotel Acta Atrium Palace Barcelona), o PaxFlow desmembra cada hotel em um produto independente.\n   - Extrai localizadores individuais, datas de check-in/out, configuração de quartos, regimes de alimentação e taxas municipais em moeda estrangeira.\n3. **🛳️ Confirmações Multisserviço Krooze**:\n   - Lê o Identificador Krooze (CR-...) e desmembra automaticamente o pacote marítimo (ex: MSC Seaview Yacht Club), taxas de serviço de hotelaria e seguro viagem (Europ Assistance), alocando os valores de custo e venda exatos.\n4. **✈️ Bilhetes Aéreos Travellink / GOL**:\n   - Extrai o Localizador PNR, bilhete eletrônico IATA (127-...), passageiros e todos os voos de ida e volta estruturados com horários e aeroportos de conexão.\n5. **Onde Usar**:\n   - **No PaxFlow Studio™**: Ao carregar o PDF na criação de proposta, o roteiro é construído automaticamente dia a dia.\n   - **No Gerenciador de Viagens**: No botão `⚡ Importar Voucher / PNR` da aba de Produtos, permitindo preencher instantaneamente fornecedor, localizador, descrição e datas com 1 clique.'
  },
  {
    id: 'conferencia-viagem',
    modulo: 'processos',
    label: 'Conferência Geral de Processo de Viagem',
    description: 'O fechamento operacional do dossiê da viagem pelo administrador.',
    details: 'Quando todas as reservas e quitações financeiras de uma viagem estão concluídas, realiza-se a conferência do processo:\n\n1. O administrador aciona o botão `Conferir Processo` no topo direito da viagem.\n2. Isso bloqueia a edição dos campos cadastrais gerais (passageiro, destino, datas, valor, observações e exclusão da viagem).\n3. **Itens que permanecem editáveis**: O status de trânsito (ex: mudar de Pós-Venda para Pré-Embarque), uploads e downloads de documentos (vouchers), histórico de comentários e produtos pertencentes a LOCs que ainda não foram conferidos financeiramente.\n4. **Filtros Puros de Conferência no Dashboard**: No menu de filtros (`Conf.`), `Fin. OK` avalia exclusivamente se todos os LOCs da viagem foram conferidos pelo financeiro (conforme o badge `💸 FINANCEIRO (N/N)`), e `Proc. OK` avalia estritamente se o processo foi conferido, com total independência do status operacional da viagem.'
  },
  {
    id: 'inbox-alta-performance-acoes-instantaneas',
    modulo: 'processos',
    label: '⚡ Caixa de Entrada (Inbox) de Alta Performance & Ações Instantâneas',
    description: 'Como o Inbox carrega todos os alertas em milissegundos e atualiza estados em tempo real sem recargas desnecessárias.',
    details: 'A Caixa de Entrada (Inbox) do PaxFlow foi desenhada para operação fluida e sem atritos de rede:\n\n1. **Carregamento Paralelo em Bloco (`Promise.all`)**: Todas as fontes de dados (lembretes manuais, vencimento de passaportes, prazos de reembolso, solicitações de escala, menções e contas financeiras) rodam simultaneamente. A tela abre em menos de 400ms mesmo em conexões modestas.\n2. **Zero Varredura Desnecessária**: A checagem de passaportes é filtrada diretamente pelo banco de dados (trazendo apenas clientes com vencimento nos próximos 180 dias ou vencidos), sem baixar a base cadastral inteira.\n3. **Feedback Instantâneo (< 50ms)**: Ao marcar uma mensagem como lida, não lida ou arquivada, o visual e os contadores numéricos mudam no mesmo instante em memória, enquanto o salvamento ocorre de forma segura no Supabase em segundo plano.'
  },
  {
    id: 'alerta-sla-funcionamento',
    modulo: 'processos',
    label: 'Como funcionam os SLAs e Alertas Operacionais',
    description: 'Condições de disparo de alertas no Inbox, calendário e listas.',
    details: 'O PaxFlow monitora a operação 24/7 e sinaliza pendências com base nas configurações da agência:\n\n- **Validade de Passaporte (🚨 Crítico)**: Dispara um alerta no Inbox com 180 dias de antecedência do vencimento do documento do cliente.\n- **SLA de Reembolso (⚠️ Atenção)**: Notifica quando uma solicitação de reembolso excede o prazo limite de dias configurado (Data da Solicitação + SLA da Agência).\n- **Pré-Embarque (⚠️ Atenção)**: Viagens cuja partida esteja dentro da janela configurada (ex: <= 7 dias).\n- **Em Viagem (✈️)**: Identifica automaticamente clientes que já embarcaram e cuja data de retorno ainda não chegou.\n- **Pós-Viagem (🚨 Crítico)**: Viagens finalizadas onde o retorno já ocorreu e o consultor não registrou contato de pós-viagem/NPS dentro do prazo configurado.'
  },
  {
    id: 'fluxo-reembolso-completo',
    modulo: 'processos',
    label: 'Fluxo de Cancelamento, Tratativa e Reembolso',
    description: 'Passo a passo operacional para cancelamento de itens, controle de valores e tratativa.',
    details: 'Ao receber uma solicitação de cancelamento de serviço ou produto da viagem:\n\n1. **Abertura Direta no Produto (`💸`)**: No modal da viagem (aba "Produtos e Serviços"), cada item cadastrado possui o botão `💸 Solicitar Reembolso`. Ao clicar nele, o sistema já pré-seleciona o produto, insere o valor original de venda como sugestão e abre a ficha detalhada.\n2. **Abertura via Mudança de Status da Viagem**: Ao alterar o status da viagem para "Reembolso Solicitado" no formulário de detalhes ou na tabela operacional, o modal de reembolso é acionado automaticamente para que a ficha financeira seja criada sem ficar órfã. Caso o modal seja cancelado, a seleção de status é revertida automaticamente.\n3. **Campos da Solicitação e Atualização Direta na Viagem**:\n   - **Produto a Cancelar**: Item do pacote ou serviço individual.\n   - **Valor Solicitado (R$)**: Editável com máscara de moeda.\n   - **Forma de Devolução**: `Estorno Cartão de Crédito`, `Pix / Transferência Bancária` ou `Carta de Crédito / Voucher Fornecedor` (com filtro dedicado na Central de Reembolsos).\n   - **Justificativa/Motivo**: Explicação obrigatória para documentação interna.\n   - **Edição na Própria Viagem**: Através do botão `✏️ Atualizar Tratativa` no card de reembolso dentro do modal da viagem, é possível alterar o estágio da tratativa, valor aprovado e saldo utilizado pelo passageiro sem sair do contexto da viagem.\n4. **Desacoplamento de Ciclos (A Viagem Acontece)**:\n   - Cancelamentos de itens parciais (ex: um aéreo ou passeio cancelado) alteram apenas o produto para `reembolsado`. A viagem não é bloqueada e continua seu ciclo operacional normal (`fechado` -> `pos_venda` -> `pre_embarque` -> `em_viagem` -> `pos_viagem`). O avanço e conclusão de uma viagem nunca são barrados por reembolsos em aberto.\n5. **Exclusão Segura e Restauração de Produtos**:\n   - Ao excluir um processo de reembolso na Central de Reembolsos, o status do produto vinculado é restaurado automaticamente para `confirmado` e, caso não restem outros reembolsos pendentes, o sistema sugere retornar a viagem para o status operacional apropriado.\n6. **Visibilidade 360° em Passageiros e Alertas de SLA**:\n   - Passageiros com reembolsos em aberto recebem o badge destacado `💸 Reembolso Aberto` tanto na listagem de clientes quanto na ficha de detalhes, sendo possível filtrar digitando "reembolso" na barra de busca.\n   - O SLA do Dashboard e do Inbox monitora todas as solicitações simultâneas de uma viagem, garantindo que a conclusão de um reembolso não silencie pendências de outros itens em aberto.\n7. **Os 4 Status da Tratativa Operacional na Central de Reembolsos**:\n   - 🏢 **Reembolso pendente ação agência**: Aguarda envio de documentação ou conferência interna da equipe.\n   - ✈️ **Reembolso pendente ação fornecedor**: Em análise direta junto à companhia aérea, rede hoteleira ou consolidadora.\n   - 🌐 **Reembolso pendente ação Agaxtur**: Aguarda retorno ou repasse pela operadora Agaxtur.\n   - ✅ **Reembolso concluido**: Tratativa e liquidação financeira finalizadas com registro de data de conclusão.\n8. **Identificação Automática de Localizador (LOC)**:\n   - A fila de reembolsos, viagens órfãs, remarcações, linha do tempo do cliente e agregação em orçamentos resolvem automaticamente o LOC a partir do produto vinculado (`codigo_reserva` / `dados_adicionais`) ou dos demais produtos da viagem, inclusive na busca textual.'
  },
  {
    id: 'upload-documentos-passageiro',
    modulo: 'processos',
    label: 'Upload Inteligente de Documentos: Viagem vs. Passageiro',
    description: 'Como funciona a vinculação de anexos a passageiros específicos ou à viagem como um todo.',
    details: 'Ao anexar arquivos no modal da viagem (Vouchers, Passaportes, Vistos, Apólices):\n\n1. **Pergunta de Triagem**: O sistema abre o diálogo inteligente perguntando a abrangência do arquivo:\n   - **Documento do Cliente / Passageiro**: Selecione esta opção para documentos individuais (Passaporte, Visto, RG/CPF, Autorização de Menor).\n   - **Documento da Viagem**: Selecione esta opção para comprovantes gerais da viagem (Voucher de hotel conjunto, recibo de pagamento global, contrato da agência).\n2. **Seleção de Passageiro em Viagens com Múltiplos Pax**: Se a viagem possuir 2 ou mais passageiros cadastrados, um seletor dropdown é exibido para que você aponte com exatidão a quem o documento pertence (ex: Titular ou Dependente).\n3. **Visibilidade e Integração**: O nome do passageiro fica estampado em badge identificador no anexo, permitindo busca rápida e sincronização instantânea com a ficha de clientes.'
  },
  {
    id: 'calendario-delegacao',
    modulo: 'processos',
    label: 'Uso do Calendário e Delegação de Lembretes',
    description: 'Como funciona o calendário de alertas e o controle de tarefas delegadas.',
    details: 'O Calendário do Inbox oferece três visões (Mês, Semana, Agenda) e categoriza os alertas graficamente:\n\n- **Verde**: Lembretes e atividades criadas para você mesmo.\n- **Laranja/Âmbar**: Lembretes delegados a você por colegas de equipe.\n- **Azul**: Lembretes que você criou e delegou para outros consultores.\n\n**Acompanhamento Reativo**: Se você delegar uma tarefa a um consultor e ele a concluir (arquivar), o evento aparecerá no seu calendário com estilo riscado (`line-through`) e 50% de opacidade, indicando visualmente que a pendência foi resolvida.'
  },

  {
    id: 'paxflow-risk-score',
    modulo: 'processos',
    label: 'PaxFlow Risk Score™ (Diagnóstico Inteligente de Risco Operacional)',
    description: 'Como funciona o cálculo de 0 a 100 de Saúde Operacional e a prevenção de erros em viagens.',
    details: 'O PaxFlow Risk Score™ é o algoritmo de inteligência preditiva que monitora 24/7 a saúde operacional de todas as viagens cadastradas na agência.\n\n1. **Pontuação de Saúde (0 a 100)**: Toda viagem inicia com score 100 (Saúde Total). Conforme o sistema detecta inconsistências operacionais na janela de carência pré-embarque, aplica penalidades no score.\n2. **Os 5 Pilares Auditados**:\n   - **Documental & Vistos (Peso 30%)**: Audita passaportes, SLAs de validade (> 180 dias) e agora integra o **Guia Sanitário & Vistos de Entrada**: alerta se o destino exige visto consular (EUA: B1/B2/ESTA), vacina internacional de Febre Amarela (CIVP Anvisa para Tailândia, África do Sul, etc.) ou se é Mercosul (exigência estrita de RG < 10 anos ou passaporte, alertando que CNH não é aceita).\n   - **Vouchers & Fornecedores (Peso 25%)**: Audita se os vouchers dos fornecedores (voos, hotéis, traslados) foram anexados e se há LOCs preenchidos.\n   - **Governança & Financeiro (Peso 20%)**: Audita a conferência operacional de processos e o contato pré-embarque de voos a menos de 24 horas.\n   - **Cobertura de Roteiro (Peso 15%)**: Audita gaps de hospedagem ou seguro viagem internacional. Para destinos do **Espaço Schengen (Europa)**, o sistema aplica penalidade severa (25 pts) caso falte apólice com cobertura mínima de 30.000€ exigida por lei pelo Tratado de Schengen.\n   - **Qualidade Cadastral (Peso 10%)**: Verifica se telefone, e-mail e documento do passageiro estão devidamente preenchidos.\n3. **Guia Sanitário & Vistos por País na Gaveta de Diagnóstico**: Clicar no badge 🛡️ abre a gaveta com um cartão dedicado indicando as regras oficiais de entrada do destino (documento exigido, vacinas e seguro) com botão de 1-clique para orientar o passageiro no WhatsApp.\n4. **Isenções Inteligentes**: Viagens nacionais não são penalizadas por vistos ou passaportes ausentes, e passeios bate-volta são isentos de exigência de vouchers de hospedagem.\n5. **Alertas Proativos na Barra Lateral & Inbox**: Viagens a menos de 15 dias do embarque com score crítico (< 60) disparam badge vermelho pulsante no menu de Viagens e alertas automáticos no Inbox com checklist operacional.\n6. **Configurações Globais**: Administradores podem ativar ou desativar o recurso e personalizar a janela de carência e limite crítico no menu Configurações -> Automações.'
  },
  {
    id: 'relatorio-embarque-contato',
    modulo: 'processos',
    label: 'Relatório de Embarque e Controle de Contato Pré-Embarque',
    description: 'Como auditar embarques, trechos de voo e marcar o contato pré-embarque realizado.',
    details: 'O Relatório de Embarque (menu Relatórios -> Operações & SLAs -> Relatório de Embarque) consolida todos os eventos de partida de passageiros no período selecionado:\n\n1. **Filtro Padrão Contextual Inteligente (Hoje + 30 Dias)**: Ao abrir o Relatório de Embarque, o filtro global superior se adapta automaticamente para exibir do dia atual até 30 dias à frente (`Hoje até Hoje + 30d`). Ao retornar para abas gerenciais/financeiras (ex: Faturamento, Desempenho), o filtro restaura sozinho o padrão de fechamento contábil (`01 do mês até Hoje`).\n2. **Atalhos Rápidos de Janela (7d, 15d, 30d, 60d)**: No cabeçalho da tabela de embarques, botões de 1-clique permitem alternar rapidamente a janela operacional (próximos 7, 15, 30 ou 60 dias), sincronizando bidirecionalmente as datas com a barra de filtros global superior.\n3. **Botão "Limpar" Contextual**: Ao clicar em "Limpar" estando na aba de Embarques, o sistema redefine o intervalo para a janela operacional padrão (`Hoje até Hoje + 30d`), mantendo o operador focado nos embarques iminentes.\n4. **Eventos Rastreados e Consolidação Inteligente**: Se a viagem possuir produtos aéreos com trechos cadastrados, o sistema prioriza e lista exclusivamente os trechos de voo (com Cia aérea, rota e localizador). O código localizador exibido na coluna **CÓDIGO (LOC)** reflete prioritariamente o código de reserva do produto aéreo cadastrado em cada trecho da viagem, eliminando ambiguidades. Se não possuir produtos aéreos (ex: reservas apenas de hotel ou rodoviário), lista as datas gerais de Ida e Volta da viagem com o localizador geral, eliminando duplicações.\n5. **Coluna CONTATO**: Permite ao consultor ou atendente de plantão alternar em 1-clique o status entre `⏳ Pendente` e `✅ Feito`.\n6. **Auditoria em Tempo Real**: Ao passar o cursor sobre o botão `Feito`, um aviso suspenso (tooltip) exibe o nome do consultor responsável e a data/hora exata em que o contato foi confirmado.\n7. **Filtro de Contatos**: O cabeçalho da tabela permite filtrar instantaneamente por "Todos os Embarques", "✅ Contato Feito" ou "⏳ Contato Pendente".\n8. **Persistência Confiável**: Todas as marcações são salvas diretamente no banco de dados central (Supabase) por trecho individual, ficando visíveis em tempo real para toda a equipe.'
  },
  {
    id: 'risk-score-pre-embarque-24h',
    modulo: 'processos',
    label: 'Alerta Crítico de Embarque < 24h no Risk Score',
    description: 'Regra de penalidade severa para viagens próximas sem confirmação de contato pré-embarque.',
    details: 'A integridade da experiência do passageiro exige que todo cliente viaje com informações reconfirmadas (horários, terminais e vouchers):\n\n1. **A Janela Crítica de 24 Horas**: Quando faltam menos de 24 horas para qualquer embarque (ida principal, volta ou trecho de voo), o PaxFlow audita se o contato correspondente foi marcado como `Feito`.\n2. **Penalidade Crítica (-25 Pontos)**: Caso o contato esteja pendente, o PaxFlow Risk Score™ deduz 25 pontos no Pilar de Governança Operacional, disparando alerta visual de urgência no Dashboard.\n3. **Resolução Imediata**: Assim que o consultor realiza o contato (via WhatsApp ou Digisac) e marca como `Feito`, a pendência é instantaneamente resolvida e os 25 pontos são recuperados na pontuação da viagem.'
  },
  {
    id: 'remarcacao-viagens-blindagem',
    modulo: 'processos',
    label: 'Assistente de Remarcação de Viagens e Blindagem Contábil',
    description: 'Como remarcar datas e voos de uma viagem sem gerar duplicidade nem distorcer o financeiro.',
    details: 'Ao remarcar uma viagem (mudança de data de ida, volta ou reemissão de voos), utilize o botão `🔁 Remarcar Viagem` dentro do modal Gerenciar Viagem:\n\n1. **Blindagem Contábil Estrita**: A `Data Financeiro` da venda original (mês da compra e comissões) permanece 100% intocada. O DRE, ranking e fechamento contábil do mês original não sofrem discrepâncias fiscais.\n2. **Sincronização do Relatório de Embarques**: As novas datas de ida, volta e trechos de voos são atualizadas no banco de dados. A data antiga é automaticamente desvinculada do relatório de embarques, eliminando duplicidades.\n3. **Taxa de Remarcação / Diferença Tarifária**: Se a cia aérea ou fornecedor cobrar multa ou diferença de tarifa, marque a opção "Houve cobrança de taxa de remarcação?". O sistema cadastra um novo produto complementar com data do dia atual e recalcula o valor total da viagem de forma transparente.\n4. **Auditoria e Timeline**: Cada remarcação registra automaticamente um comentário auditado na linha do tempo da viagem, contendo as datas anteriores, as novas datas, o motivo e as taxas cobradas.'
  },
  {
    id: 'faq-contatos-pre-embarque',
    modulo: 'processos',
    label: 'Perguntas Frequentes (FAQ): Contatos e Plantão de Embarques',
    description: 'Respostas para as principais dúvidas de consultores e gestores sobre contatos e embarques.',
    details: 'Respostas rápidas para evitar chamados e alinhar o time operacional:\n\n- **Por que o status da viagem não mudou sozinho para "Pré-Embarque" ao marcar o contato como Feito?**\n  O status da viagem controla o ciclo de vida comercial e etapas de atendimento da agência. Marcar o contato confirma a comunicação operacional sem interferir no controle manual ou nas automações de transição de fase da viagem.\n\n- **Cliquei em "Feito" por engano. Como desfaço?**\n  Basta clicar novamente sobre o botão `✅ Feito` no Relatório de Embarque. O sistema alterna de volta para `⏳ Pendente` e atualiza o banco de dados imediatamente.\n\n- **Se a viagem tiver múltiplos trechos (ida, volta e conexão), como funciona?**\n  Cada trecho possui seu próprio botão e registro independente no Relatório de Embarque. Na tela de Gerenciar Viagem, o marcador inteligente foca no próximo trecho cronológico pendente.\n\n- **Qualquer consultor pode marcar o contato de outro colega?**\n  Sim! Em situações de plantão, finais de semana ou pausas de almoço, qualquer consultor logado pode confirmar o contato, e o nome de quem realizou a marcação ficará registrado na auditoria.\n\n- **A marcação depende do envio pelo Digisac?**\n  Não. O sistema não exige nenhuma validação externa ou webhook. O consultor tem total autonomia para marcar manualmente como feito quer tenha falado por WhatsApp, ligação telefônica ou mensagem rápida.'
  },

  // ==================== 2. Conceitos Gerais ====================
  {
    id: 'nps',
    modulo: 'geral',
    label: 'NPS (Net Promoter Score)',
    description: 'Métrica padrão de satisfação e fidelidade do cliente pós-viagem.',
    details: 'Após o retorno da viagem, os clientes respondem a uma pesquisa de nota de 0 a 10. As respostas são classificadas em:\n\n- **Promotores (9 ou 10)**: Clientes extremamente satisfeitos que recomendam a agência.\n- **Neutros (7 ou 8)**: Clientes satisfeitos, mas não entusiasmados.\n- **Detratores (0 a 6)**: Clientes insatisfeitos.\n\nO índice é calculado subtraindo o percentual de detratores do percentual de promotores (varia de -100 a +100).'
  },
  {
    id: 'xp-gamificacao',
    modulo: 'geral',
    label: 'XP, Sistema de Níveis e Pontuação Operacional',
    description: 'Como funciona o acúmulo de pontos de experiência (XP) nas rotinas diárias da agência.',
    details: 'O PaxFlow recompensa a produtividade e a qualidade dos dados inseridos pelos consultores. Cada ação executada no sistema concede pontos de experiência (XP):\n\n- **👤 Ficha de Cliente Completa (Nome, E-mail, Telefone e CPF/CNPJ)**: +30 XP\n- **🛂 Passaporte Cadastrado com SLA Válido**: +50 XP\n- **📄 Orçamento Convertido em Venda (Status "Aceito")**: +100 XP\n- **⭐ Venda de Alta Performance (Primeira Classe > R$ 20.000)**: +200 XP\n- **💸 Reembolso Concluído sem estouro de SLA**: +75 XP\n- **🎯 Conclusão de Campanhas de Metas**: Bônus extra de +500 a +2.000 XP por meta batida.\n- **👑 Coleção de Medalhas (Badges)**: Até 30 medalhas exclusivas conquistadas por marcos da carreira.'
  },
  {
    id: 'patentes-evolucao-mochileiro',
    modulo: 'geral',
    label: 'Evolução de Patentes: De Mochileiro a Embaixador do Turismo',
    description: 'Níveis necessários e a escala de patentes da carreira no PaxFlow.',
    details: 'Todos os novos consultores iniciam na patente de **Mochileiro** e sobem na hierarquia à medida que acumulam XP e sobem de nível:\n\n1. 🎒 **Mochileiro** (Níveis 1 a 4 | 0 a 2.499 XP acumulados):\n   - Nível 1: 0 a 249 XP\n   - Nível 2: 250 a 749 XP (+500 XP para evoluir)\n   - Nível 3: 750 a 1.499 XP (+750 XP para evoluir)\n   - Nível 4: 1.500 a 2.499 XP (+1.000 XP para evoluir)\n\n2. 🗺️ **Explorador** (Níveis 5 a 9 | 2.500 a 7.499 XP acumulados):\n   - Conquistada ao atingir o Nível 5. Exige 1.000 XP por cada nível subsequente.\n\n3. 🧭 **Navegador** (Níveis 10 a 14 | 7.500 a 12.499 XP acumulados):\n   - Patente atribuída aos consultores de alta consistência operacional.\n\n4. 🌟 **Guia de Elite** (Níveis 15 a 19 | 12.500 a 17.499 XP acumulados):\n   - Reservada para consultores com grande bagagem de vendas e qualidade cadastral.\n\n5. 👑 **Embaixador do Turismo** (Nível 20+ | 17.500+ XP acumulados):\n   - O grau máximo de honra e senioridade no PaxFlow.'
  },
  {
    id: 'inbox-alertas',
    modulo: 'geral',
    label: 'Inbox e Alertas de Pós-Venda',
    description: 'Central de notificações e tarefas operacionais automatizadas.',
    details: 'O Inbox do PaxFlow centraliza a operação e avisa o consultor em momentos críticos do ciclo da viagem:\n\n1. Envio de vouchers antes do embarque (Pré-embarque).\n2. Verificação de validade de passaporte e SLAs de reembolso.\n3. Disparo automático de NPS pós-viagem.\n4. Atendimentos presenciais de balcão e solicitações de escala.\n5. Mensagens diretas e menções (@) entre a equipe.'
  },
  {
    id: 'inbox-filtros-leitura',
    modulo: 'geral',
    label: 'Navegação Unificada do Inbox, Filtros de Leitura e Contadores',
    description: 'Como alternar entre Lista e Calendário, usar o filtro de não lidas e entender os contadores.',
    details: 'A interface do Inbox foi projetada para produtividade máxima no gerenciamento de mensagens:\n\n- **Navegação Principal Unificada no Topo**: O alternador entre visualizações fica nas abas de topo da página: **"Lista de Mensagens"**, **"Calendário"** e **"Escala de Funcionários"**. Em celulares e tablets, essa barra possui rolagem horizontal tátil suave para alternância instantânea.\n- **Botão "Apenas Não Lidas"**: Localizado na barra de ferramentas da pasta ativa junto ao campo de busca, permite filtrar com 1 clique apenas as pendências não lidas com badge numérico em tempo real.\n- **Contador Dinâmico**: Exibe a proporção exata de mensagens filtradas no formato "Mostrando xx de yy".\n- **Persistência em Nuvem & Resolução Canônica de IDs (Supabase)**: Ao abrir qualquer mensagem, solicitação de escala, atendimento de balcão ou alerta operacional, o status de lido é gravado diretamente no Supabase com reconciliação canônica (`isAlertRead`). O motor reconhece identificadores compostos (como pré-embarque por múltiplos trechos e alertas financeiros de contas a pagar), garantindo que mensagens marcadas como lidas nunca sofram regressão ou voltem a aparecer como não lidas ao recarregar a tela ou navegar entre módulos.\n- **Badge do Menu Lateral**: O contador vermelho na sidebar (ao lado de "Inbox & Escala") reflete com exatidão as pendências não lidas ativas da sua Caixa de Entrada principal, ignorando decisões já concluídas para evitar contagens divergentes.'
  },
  {
    id: 'comentarios-mencoes',
    modulo: 'geral',
    label: 'Comentários, Anotações e Agendamento Integrado (Visual e Texto)',
    description: 'Como colaborar com colegas, registrar notas e agendar lembretes com datas inteligentes.',
    details: 'Dentro de qualquer orçamento, viagem ou produto, você pode colaborar através de anotações e agendamentos inteligentes:\n\n- **Agendamento Visual Integrado**: Clique no botão "📅 Agendar Alerta / Lembrete" abaixo da nota para abrir o painel de agendamento. O botão de ação no rodapé se ajusta dinamicamente para "Enviar Nota e Agendar".\n- **Campo de Descrição do Lembrete**: Permite descrever exatamente do que se trata o alerta (ex: "Ligar para confirmar hotel", "Cobrar feedback da proposta"). Se deixado em branco, o sistema gera automaticamente uma descrição baseada no contexto ou nota.\n- **Identificação Precisa do Passageiro**: Os lembretes são associados diretamente ao nome do passageiro titular da viagem/orçamento, garantindo identificação clara no Inbox e no Calendário.\n- **Datas Inteligentes e Flexíveis**: Você pode selecionar a data pelo calendário integrado ou digitar abreviado:\n  * Apenas o dia (ex: `27`): O sistema completa automaticamente com o mês e ano correntes.\n  * Dia e mês (ex: `27/09`): O sistema completa com o ano corrente.\n  * Data completa (ex: `27/09/2026`).\n- **Agendamento com Nota Opcional**: Se você preencher o agendador e não digitar uma mensagem na caixa de texto, o PaxFlow cria automaticamente uma nota descritiva para documentar o agendamento no histórico do item.\n- **Agendamento Automático por Texto**: Digite uma menção (`@Nome`) com a data e período no comentário (ex: `@Fernanda verificar passagens para o dia 27 tarde`) para agendar automaticamente na agenda do colega.\n- **Identificação Contextual e Respostas Vinculadas**: Toda menção exibe automaticamente no título e no leitor de mensagens o código, destino e cliente da viagem ou orçamento. Ao clicar em **Responder**, o vínculo permanece preservado em toda a conversa (`referencia_tipo`, `referencia_id`, `referencia_label`), exibindo um cartão com botão direto **Abrir Viagem** / **Abrir Orçamento**.\n- **Sincronização em Tempo Real e Badges**: O agendamento é sincronizado instantaneamente com o Inbox e a Central de Alertas/Calendário da agência, e as notas com lembrete exibem uma etiqueta destacada ("📅 Lembrete Agendado").'
  },
  {
    id: 'codigo-sequencial',
    modulo: 'geral',
    label: 'Códigos de Referência Sequenciais (CLI, ORC, VIA, RBS)',
    description: 'Códigos simplificados legíveis para rápida identificação de dados.',
    details: 'Para evitar o uso de identificadores complexos (como UUIDs), o PaxFlow atribui códigos curtos e sequenciais:\n\n- `CLI-XXXX`: Ficha de Cliente (ex: `CLI-0120`)\n- `ORC-XXXX`: Orçamento no CRM (ex: `ORC-0402`)\n- `VIA-XXXX`: Viagem/Venda Fechada (ex: `VIA-0118`)\n- `RBS-XXXX`: Processo de Reembolso (ex: `RBS-0091`)\n\nEsses códigos podem ser digitados em qualquer barra de busca global para localizar o registro instantaneamente.'
  },
  {
    id: 'rbac-seguranca',
    modulo: 'geral',
    label: 'Permissões de Acesso (RBAC - Admin vs Consultor)',
    description: 'Regras de governança sobre quem pode ler, editar e excluir informações.',
    details: 'O PaxFlow adota o Modelo Agência Colaborativa com Controle de Acesso por Software (Role-Based Access Control):\n\n- **Consultor**: Por padrão na navegação local das telas (Orçamentos, Viagens, Clientes e Reembolsos), enxerga apenas seus próprios registros. Quando precisa apoiar um colega de equipe ou atuar em regime de balcão (Modo Co-Piloto), pode utilizar a Pesquisa Global no topo (`/`) para consultar a base inteira da agência de forma ágil e segura, sem bloqueios indevidos de banco de dados (RLS flexível no PostgreSQL).\n- **Administrador**: Tem visão consolidada e completa da agência, gerencia cadastros dinâmicos, configurações de equipe, auditorias financeiras e é o único autorizado a realizar exclusões permanentes no sistema.'
  },
  {
    id: 'busca-global-header',
    modulo: 'geral',
    label: 'Caixa de Pesquisa Global (Atalho /)',
    description: 'Localização rápida em toda a base da agência e filtro direto em tela.',
    details: 'A Caixa de Pesquisa Global no topo permite:\n\n- **Modo Co-Piloto Instantâneo**: Ao digitar, abre dropdown com resultados de clientes, orçamentos e viagens de toda a agência em tempo real.\n- **Filtro Direto na Tela (Enter ou Lupa)**: Estando nas telas de **Viagens**, **Orçamentos** ou **Reembolsos**, pressionar `ENTER` ou clicar na **Lupa** aplica o filtro imediatamente na listagem/quadro abaixo, sincronizando os campos locais e fechando o dropdown suspenso.\n- **Limpeza Sincronizada (✕)**: Clicar no botão limpar restaura instantaneamente a visão completa dos dados da tela atual.'
  },
  {
    id: 'gamificacao-celebracoes-globais',
    modulo: 'geral',
    label: 'Gamificação, Medalhas e Celebrações Globais em Tempo Real',
    description: 'Como funciona o sistema de XP, conquistas de medalhas e comemorações de metas para toda a equipe.',
    details: 'O PaxFlow conta com um motor completo de gamificação e celebrações para engajar a agência:\n\n1. **Níveis e Patentes**: Conforme você atua no sistema (cadastra clientes, avança orçamentos, detalha produtos e fecha vendas), você ganha XP e sobe de patente (Mochileiro, Explorador, Navegador, Guia de Elite e Embaixador do Turismo).\n2. **Celebração Coletiva em Tempo Real**: Quando qualquer consultor bate uma meta de campanha ou conquista uma medalha, o sistema dispara instantaneamente confetes, som triunfal e um modal de celebração para todos os usuários online no momento.\n3. **Reconhecimento no Próximo Login**: Usuários que estavam offline no momento da conquista recebem a celebração automaticamente assim que entrarem no sistema, garantindo que o sucesso do time seja visto e comemorado por todos.\n4. **Campanhas Ativas & Status Atingido**: Ao bater a meta de uma campanha, ela continua visível no painel lateral e no perfil até o término de sua vigência, exibindo com destaque o status de "100% • Meta Atingida! 🏆".'
  },
  {
    id: 'traducao-erros',
    modulo: 'geral',
    label: 'Tradução Automática de Erros do Sistema (I18n)',
    description: 'Como o PaxFlow amortece erros técnicos para torná-los legíveis.',
    details: 'Mensagens de banco de dados, falhas de autenticação do Supabase ou restrições de rede que costumam aparecer em inglês técnico são capturadas pelo interceptador global do PaxFlow e convertidas em alertas claros em português (ex: convertendo erros de integridade em alertas amigáveis).'
  },

  // ==================== 3. Dashboard & Metas ====================
  {
    id: 'tipo-calculo-meta',
    modulo: 'dashboard',
    label: 'Cálculo da Meta (Faturamento Bruto vs Rentabilidade)',
    description: 'Forma como o progresso das metas financeiras é medido (Faturamento Bruto ou Rentabilidade).',
    details: 'As campanhas de metas podem ser configuradas de duas formas:\n\n1. **Faturamento Bruto**: Soma de todos os valores totais de venda das viagens menos descontos e prejuízos.\n2. **Rentabilidade**: Soma do lucro estimado e rentabilidade real da operação (Markup + Comissões + 88% do RAV/taxa de serviço).'
  },
  {
    id: 'acumulado-equipe',
    modulo: 'dashboard',
    label: 'Acumulado da Equipe',
    description: 'A soma de todo o progresso (faturamento bruto ou rentabilidade) atingido por todos os consultores ativos.',
    details: 'É o valor consolidado de produção da agência inteira na campanha selecionada. Permite comparar o resultado coletivo atual com a última faixa de metas da agência.'
  },
  {
    id: 'faixas-premiacao',
    modulo: 'dashboard',
    label: 'Faixas de Premiação & Meta Global Loja (Opcionais)',
    description: 'Níveis de metas a serem atingidos durante a campanha comercial ou metas globais da loja.',
    details: 'As metas financeiras no PaxFlow suportam dois formatos operacionais:\n\n- **Campanhas com Faixas de Premiação**: Definem níveis progressivos de faturamento/rentabilidade (ex: Bronze, Prata, Ouro) com premiações e bônus de XP.\n- **Meta Global de Loja**: Permite cadastrar uma meta global unificada para a agência por período sem a obrigatoriedade de inserir faixas de premiação fracionadas.'
  },
  {
    id: 'weighted-pipeline',
    modulo: 'dashboard',
    label: 'Previsão de Fechamentos (Weighted Pipeline)',
    description: 'Estimativa estatística de receita com base no funil de vendas.',
    details: 'A aba de previsão de fechamento pondera os valores em negociação segundo a probabilidade estatística de conclusão de cada fase:\n\n- **Solicitado**: 15% de probabilidade de conversão.\n- **Em Andamento**: 45% de probabilidade de conversão.\n- **Aguardando**: 75% de probabilidade de conversão.\n\nIsso permite aos gestores estimar o caixa futuro real com base no volume atual de propostas.'
  },
  {
    id: 'timezone-datas',
    modulo: 'dashboard',
    label: 'Consistência de Datas e Fusos Horários (Timezones)',
    description: 'Como o PaxFlow resolve desvios de datas nos relatórios de fechamento de mês.',
    details: 'Diferente de sistemas que registram datas em UTC puro (fazendo com que vendas lançadas no início da noite caiam no faturamento do dia anterior), o PaxFlow trata strings date-only (`YYYY-MM-DD`) fixadas no fuso horário local (`T00:00:00`). Isso garante precisão absoluta no cálculo de comissões e fechamento mensal.'
  },
  {
    id: 'fechamento-unificado-rentabilidade',
    modulo: 'dashboard',
    label: '📊 Fechamento Unificado & Consistência de Rentabilidade (Painel, Relatórios e Excel)',
    description: 'Entenda como o PaxFlow sincroniza faturamento, comissão, markup e RAV ao centavo em todas as visões.',
    details: 'Para garantir integridade contábil e eliminar divergências entre telas:\n\n1. **Unificação do Motor de Rentabilidade**: Todos os produtos cadastrados (inclusive aéreos, hotéis e pacotes) acumulam com precisão `Comissão + Markup + RAV Líquido (RAV × 0,88)`. Se uma passagem aérea possuir Markup ou RAV, o montante é somado tanto no Painel Operacional quanto no Relatório Gerencial e na Exportação CSV para o Excel.\n2. **Prioridade de Filtros de Período**: Ao definir um intervalo de datas explícito (ex: Data Financeira no menu Avançado), o PaxFlow desativa automaticamente a trava do filtro de Mês Corrente, garantindo que todas as viagens da competência selecionada sejam exibidas e somadas.\n3. **Propagação Inteligente de LOC no Pré-Embarque**: Viagens com múltiplos produtos ou lotes aéreos propagam automaticamente seu código de reserva para trechos de ida e volta, impedindo a exibição de "S/ LOC" na volta.\n4. **Auto-Recuperação de Tipos de Produto**: O modal de edição de viagem e produtos sempre carrega diretamente os tipos cadastrados no Supabase, assegurando que o seletor de tipo nunca fique vazio.'
  },
  {
    id: 'filtros-conferencia-popover',
    modulo: 'dashboard',
    label: 'Filtros de Conferência (Financeiro e Processo com Pills)',
    description: 'Menu popover no cabeçalho do Dashboard para auditoria e filtragem de pendências.',
    details: 'O botão `Conf.` no cabeçalho permite aos administradores auditar viagens de forma combinada e precisa:\n\n- **Financeiro (`Fin. Pendente` / `Fin. OK`)**: Filtra viagens onde os produtos ainda não estão quitados/detalhados ou que já estão 100% conciliadas.\n- **Processo (`Proc. Pendente` / `Proc. OK`)**: Filtra viagens com conferência de processo pendente ou confirmada.\n- **Atalhos Rápidos**: Botões `✨ 100% OK` e `⏳ Nenhum OK` para aplicar filtros comuns com 1 clique.\n- **Interseção Lógica**: Permite combinar múltiplos pills (ex: buscar viagens com Financeiro Pendente e Processo OK ao mesmo tempo).'
  },
  {
    id: 'chips-filtros-ativos',
    modulo: 'dashboard',
    label: 'Barra de Chips de Filtros Ativos e Limpeza Rápida',
    description: 'Visualização instantânea de todos os filtros ativos com remoção individual ou geral em 1 clique.',
    details: 'Sempre que você aplica uma busca por texto, filtro de datas, consultor, conferência ou status, uma barra de tags (chips) elegantes aparece abaixo das abas.\n\n- **Remoção Individual**: Clique no `✕` de qualquer chip para desativar apenas aquele critério sem perder os demais filtros.\n- **Limpar Todos**: O botão `Limpar Todos` restaura a visualização padrão instantaneamente.\n- **Total Transparência**: Você nunca mais terá dúvidas sobre o motivo de uma viagem não aparecer na lista.'
  },
  {
    id: 'console-comparativo-pacing',
    modulo: 'dashboard',
    label: '⚡ Console Comparativo de Performance & Curva S de Pacing',
    description: 'Como alternar entre a visão mensal e o console comparativo de períodos para análise de ritmo de vendas da loja.',
    details: 'No topo do Dashboard Comercial, o botão toggle `[📊 Visão Mensal / ⚡ Console Comparativo]` ativa o console de pacing da loja:\n\n1. **Presets Automáticos de Ritmo (Pacing)**:\n   - **Mês até hoje vs. Mês Anterior (mesmo dia)**: Compara a receita acumulada do dia 1 até a data atual contra rigorosamente o mesmo intervalo do mês passado (MoM Same-Period).\n   - **Mês até hoje vs. Mesmo Mês do Ano Passado**: Mede o crescimento anual homólogo (YoY Same-Period).\n   - **Trimestre até hoje vs. Média do Trimestre**: Compara o ritmo acumulado do trimestre corrente.\n   - **Intervalo Customizado Livre**: Permite selecionar períodos De/Até personalizados.\n2. **Curva S Diária & Projeção Linear (Run-Rate)**:\n   - **Linha Azul Sólida**: Vendas acumuladas do período atual dia a dia.\n   - **Linha Cinza Tracejada**: Vendas acumuladas do período anterior no mesmo dia de corte.\n   - **Linha Pontilhada Clara**: Benchmark do fechamento total do mês passado.\n   - **Linha Esmeralda Pontilhada**: Projeção de onde a loja chegará se mantiver o ritmo diário atual.\n3. **Governança Estrita & Rateio Fiel**:\n   - Vendas são apuradas exclusivamente pela data de fechamento financeiro (`data_financeiro`), sem fallbacks silenciosos.\n   - Vendas em parceria (`viagens_divisoes`) têm seus valores e comissões rateados exatamente conforme os percentuais oficiais dos consultores, batendo 100% com o total da loja.\n4. **Controle de Acesso (RBAC)**:\n   - Administradores visualizam o consolidado da loja e a tabela de toda a equipe.\n   - Consultores têm modo focado em auto-gestão, comparando apenas seus próprios resultados.\n5. **Exportação & Impressão**:\n   - Botão `📥 Exportar CSV` baixa a planilha formatada para Excel Brasil (UTF-8 com BOM e `;`).\n   - Botão `🖨️ Imprimir / PDF` gera relatório executivo limpo para reuniões de diretoria.'
  },
  {
    id: 'search-highlighting',
    modulo: 'geral',
    label: 'Realce Visual de Busca (Search Highlighting)',
    description: 'Destaque em amarelo dos termos pesquisados nas listagens de Viagens, Orçamentos e Reembolsos.',
    details: 'Ao digitar qualquer termo na caixa de busca global ou nos filtros de tela, o PaxFlow realça automaticamente as correspondências encontradas com uma marcação visual destacada. Isso permite bater o olho instantaneamente no motivo pelo qual o card ou linha foi retornado, seja pelo nome do passageiro, código localizador, destino ou fornecedor.'
  },
  {
    id: 'agendamento-rapido-inbox',
    modulo: 'realtime',
    label: 'Atalhos Rápidos de Agendamento no Inbox (1-Toque)',
    description: 'Pills inteligentes para definir lembretes e tarefas no calendário sem digitação manual.',
    details: 'Ao compor uma mensagem com lembrete no Inbox, você conta com botões de 1-toque:\n\n- **⚡ Hoje 17h**: Preenche a data de hoje no turno da tarde.\n- **☀️ Amanhã 09h**: Define o próximo dia útil no turno da manhã.\n- **🗓️ Em 3 dias**: Salta automaticamente 3 dias no calendário.\n- **💼 Próx. Segunda**: Identifica a próxima segunda-feira útil para início de semana comercial.'
  },
  {
    id: 'calculadora-reativa-produtos',
    modulo: 'viagens',
    label: 'Calculadora Reativa & Barra de Status do Detalhamento Financeiro',
    description: 'Barra visual em tempo real para conferência de Tarifa, Taxas, Comissão, Markup e RAV.',
    details: 'Ao editar os valores de um produto ou serviço na viagem, a calculadora reativa atualiza instantaneamente:\n\n- **Total Distribuído vs Valor de Venda**: Comparativo automático entre o valor cobrado do cliente e o rateio de custos.\n- **Barra de Status do Detalhamento**: Exibe percentual de progresso (ex: `100% OK` em verde quando totalmente conciliado ou `⏳ 80% Detalhado` em âmbar com o saldo pendente restante).\n- **Feedback Visual no Botão Salvar**: O botão transiciona temporariamente para `✅ Salvo com Sucesso!` com fundo esmeralda para confirmar a persistência sem ambiguidades.'
  },
  {
    id: 'painel-financeiro-viagem',
    modulo: 'viagens',
    label: 'Painel Financeiro & Totalizadores da Viagem',
    description: 'Acompanhamento claro entre Valor da Viagem, Total em Produtos, Alocação e Rentabilidade.',
    details: 'Na aba "Produtos e Serviços" do gerenciamento da viagem, o painel financeiro superior consolida em tempo real:\n\n- **Valor da Viagem**: O valor comercial total da viagem definido no cabeçalho pelo consultor.\n- **Total em Produtos**: A soma real dos valores de venda de todos os serviços cadastrados.\n- **Alocação de Produtos**: Indica de forma transparente se o valor está 100% alocado (R$ 0,00), se há saldo aguardando novos produtos ou se há excedente.\n- **Rentabilidade Líquida**: Totalização da margem da agência considerando Comissões + Markups + RAV Líquido (88%).\n\nO sistema mantém a autonomia total do consultor na definição dos valores, sem sobreposições ou ajustes forçados.'
  },
  {
    id: 'atalho-cadastro-cliente-venda',
    modulo: 'viagens',
    label: 'Atalho Rápido para Cadastro do Cliente no Detalhe da Venda',
    description: 'Botão integrado ao campo de passageiro para visualização e edição instantânea da ficha cadastral.',
    details: 'Ao abrir o detalhe de uma venda ou viagem, os consultores contam com o botão **👤 Ver Ficha** ao lado do seletor de cliente:\n\n- **Acesso Imediato**: Abre um modal sobreposto com todos os dados cadastrais (contato, endereço, CPF/CNPJ, passaportes com alerta de SLA de validade, preferências e observações).\n- **Edição Sem Sair da Venda**: Permite atualizar e salvar os dados do cliente diretamente no Supabase sem fechar nem perder o progresso da edição da viagem.\n- **Sincronização Automática**: Ao salvar, o nome e dados do cliente são atualizados em tempo real no formulário da venda.'
  },

  // ==================== 4. Gestão de Viagens ====================
  {
    id: 'markup',
    modulo: 'viagens',
    label: 'Markup',
    description: 'Valor de rentabilidade adicionado sobre o custo fornecido pelos parceiros.',
    details: 'O Markup representa a margem agregada diretamente ao valor de custo do produto para compor o preço final de venda ao passageiro. No PaxFlow, ele é configurado individualmente em cada produto da viagem.'
  },
  {
    id: 'data-financeiro',
    modulo: 'viagens',
    label: 'Data Financeiro',
    description: 'Data de competência para o fechamento financeiro e apuração de metas.',
    details: 'Por padrão, o PaxFlow usa a data de criação do registro para fins de relatórios. No entanto, ao preencher a "Data Financeiro", essa data específica passa a ser utilizada como referência de competência, permitindo o lançamento retroativo ou futuro de faturamentos.'
  },
  {
    id: 'comissao',
    modulo: 'viagens',
    label: 'Comissão',
    description: 'Percentual ou valor fixo recebido de fornecedores/consolidadoras parceiras.',
    details: 'A comissão representa a receita gerada a partir da intermediação de serviços (como hotéis, passagens aéreas e receptivos). Ela é somada ao cálculo da Rentabilidade de cada viagem.'
  },
  {
    id: 'rav',
    modulo: 'viagens',
    label: 'RAV (Remuneração de Agente de Viagens)',
    description: 'Taxa de serviço cobrada diretamente do cliente pela emissão ou consultoria.',
    details: 'A RAV é a taxa de emissão de passagens ou taxa de serviço cobrada do cliente. No cálculo da Rentabilidade do PaxFlow, a RAV é contabilizada com um fator de 88% para descontar taxas fiscais e administrativas padrão (ex: impostos e taxas de cartão).'
  },
  {
    id: 'pax',
    modulo: 'viagens',
    label: 'PAX (Passageiro / Passageiros)',
    description: 'Termo da aviação utilizado para designar a quantidade de passageiros da viagem.',
    details: 'PAX é a abreviação internacional para passageiros. No PaxFlow, refere-se ao número de pessoas incluídas em um orçamento ou viagem.'
  },
  {
    id: 'status-viagem',
    modulo: 'viagens',
    label: 'Status da Viagem',
    description: 'Ciclo de vida operacional de uma viagem ativa.',
    details: 'As viagens podem assumir os seguintes status:\n\n- **Agendada**: Viagem fechada e paga, com datas futuras de embarque.\n- **Em Andamento**: Passageiros atualmente no destino ou em trânsito.\n- **Concluída**: Viagem finalizada com retorno dos passageiros.\n- **Cancelada**: Contrato desfeito ou cancelamento de reserva.'
  },
  {
    id: 'detalhamento-servicos',
    modulo: 'viagens',
    label: 'Detalhamento Financeiro de Produtos e Especialização por Tipo',
    description: 'Como ratear os custos e a venda dos itens de uma viagem conforme o tipo de produto.',
    details: 'Na aba "Produtos e Serviços", ao clicar em um item cadastrado, o formulário de detalhamento se adapta automaticamente ao tipo de produto selecionado:\n\n- **Produto "RAV - 12%" / "RAV"**: Apresenta exclusivamente os campos **Venda** e **RAV**. O sistema calcula a rentabilidade líquida considerando 88% do valor da taxa.\n- **Produto "MARKUP"**: Apresenta exclusivamente os campos **Venda** e **MARKUP**. O sistema calcula a rentabilidade considerando 100% do valor do markup adicionado.\n- **Demais Produtos (Aéreo, Hotel, Carro, Seguro, etc.)**: Apresentam os campos **Venda**, **Taxas (Embarque/Serviço)**, **Comissão da Agência** e **Tarifa (Custo Líquido)** calculada automaticamente (`Tarifa = Venda - (Taxa + Comissão)`). Os campos de Markup e RAV são ocultados para simplificar o preenchimento.\n\nO sistema valida que o total distribuído corresponda a 100% do valor de venda antes de autorizar o avanço para fases posteriores do fluxo operacional.'
  },
  {
    id: 'itinerario-digital',
    modulo: 'viagens',
    label: 'Itinerário Digital Público para Clientes',
    description: 'A página móvel externa para o passageiro acompanhar a viagem.',
    details: 'O PaxFlow gera um link exclusivo sem autenticação (`#itinerario?id=UUID`) para o cliente final. Na tela, o cliente tem acesso a um cronograma de reservas com contagem regressiva para o embarque. Por segurança, informações como custos internos, markups e comissões são 100% ocultadas.'
  },
  {
    id: 'filtros-avancados-painel',
    modulo: 'viagens',
    label: 'Painel de Filtros Avançados Combináveis & Resumo Financeiro',
    description: 'Como filtrar viagens combinando múltiplos critérios simultâneos e visualizar totais em tempo real.',
    details: 'No topo da tela de Viagens, o botão **🎛️ Avançado** abre um painel completo de filtros combináveis:\n\n- **Abertura Inteligente (Ver Tudo & Todos os Status)**: Ao clicar em **🎛️ Avançado**, o sistema comuta automaticamente o modo de período para **🌐 Ver Tudo** e a aba de status para **Todos**, garantindo que a busca avance sobre toda a base histórica da agência e eliminando restrições invisíveis do mês corrente ou abas restritas.\n- **Botão ✓ OK - Aplicar Filtros & Tecla Enter**: Após selecionar critérios, clique no botão destacado **✓ OK - Aplicar Filtros** (ou pressione **Enter** em qualquer campo de texto, data ou valor) para recolher o painel e focar instantaneamente na tabela de resultados atualizada. No celular/mobile, o painel se abre como uma sobreposição dedicada com rodapé fixo de largura total e botão de aplicação rápida no topo, evitando cortes de tela e facilitando o toque.\n- **Produtos / Serviços**: Selecione múltiplos tipos (Aéreo, Hotel, Seguro, Carro, etc.) e escolha a lógica: **Contém TODOS [E]** (exige que a viagem tenha todos os produtos marcados simultaneamente) ou **Contém QUALQUER [OU]** (traz viagens que tenham ao menos um dos selecionados).\n- **Filtros de Markup & RAV por Produto**: Pills dinâmicas para filtrar a rentabilidade das vendas (`Todos`, `💎⚡ Markup + RAV (e/ou)` [viagens com produtos de Markup ou RAV], `💎 Com Markup` [viagens com Markup > 0], `⚡ Com RAV` [viagens com RAV > 0], `✨ Ambos (MKP e RAV)` [viagens que possuem simultaneamente produtos com Markup e RAV], `💼 Apenas Comissão` [comissão pura sem markup nem rav] e `🚫 Sem MKP/RAV`).\n- **Filtro por Todos os Valores Financeiros do Produto (R$)**: Permite filtrar com precisão os valores monetários mínimos e máximos de cada componente dos produtos da viagem: **Tarifa Base Líquida (Custo)**, **Taxas de Embarque/Serviço**, **Comissão de Fornecedor**, **Markup / Margem Própria**, **RAV Bruta**, além da **Rentabilidade Líquida Total** (`Comissão + Markup + 88% RAV`) e **Valor Total de Venda**.\n- **Consultores (Usuários)**: Pills com avatar/iniciais e seleção múltipla simultânea para supervisão de consultores ou equipes.\n- **Formas de Recebimento**: Pills com os meios de quitação da agência (Pix, Cartão, Boleto, Faturado, Dinheiro, TED).\n- **Origem do Lead**: Filtre por canais de captação (WhatsApp, Instagram, Indicação, Google, Site, Loja, etc.).\n- **Qtd de Passageiros (PAX)**: Faixas operacionais rápidas (1 PAX Individual, 2 PAX Casal, 3 a 5 PAX Família, 6+ PAX Grupo).\n- **Tags / Classificações**: Multi-select de etiquetas livres e classificações (VIP, Corporativo, Família, Lua de Mel, Resort, etc.).\n- **Período e Atalho Mês/Ano**: Filtre por competência no seletor rápido `YYYY-MM` (ex: `2026-02`) ou informe datas personalizadas de Início e Fim por Criação, Data Financeiro, Embarque (Ida) ou Retorno (Volta).\n- **Destinos & Fornecedores**: Selecione múltiplos destinos cadastrados e filtre por fornecedor, consolidadora ou cia aérea (busca textual instantânea).\n- **Vouchers e Anexos**: Filtre viagens com anexos pendentes ou já emitidos (`Com Vouchers`, `Sem Vouchers`, `Todos`).\n- **Conferência & SLA**: Filtre por status de conferência de processo (`Conferidos`, `Pendentes`), conferência financeira e alertas de SLA / Risk Score.\n- **Resumo Financeiro em Tempo Real**: Conforme você ajusta os filtros, uma barra no topo do grid exibe o **Total de Vendas**, **Rentabilidade Total**, **Ticket Médio** e a contagem de viagens do recorte atual.\n- **Chips de Filtros Ativos**: Cada critério aplicado vira um chip visual com botão de remoção individual (`✕`) e atalho `Limpar Todos`.'
  },
  {
    id: 'exportacao-viagens-csv',
    modulo: 'viagens',
    label: 'Exportação de Viagens para CSV (Compatível com Excel Brasil)',
    description: 'Como exportar o recorte filtrado de viagens com formatação brasileira e colunas detalhadas.',
    details: 'Ao aplicar qualquer combinação de filtros ou visualizar a listagem completa de viagens, clique no botão **📥 Exportar CSV** no cabeçalho:\n\n- **Respeita os Filtros**: O arquivo gerado exporta exatamente o conjunto de viagens filtradas no momento.\n- **Padrão Brasileiro para Excel**: O arquivo é codificado em UTF-8 com BOM e usa ponto e vírgula (`;`) como delimitador, garantindo que o Excel no Brasil abra os dados diretamente em colunas corretas sem necessidade de conversão.\n- **Formatação Monetária e Datas**: Valores monetários são exportados com vírgula decimal (ex: `2500,00`) e datas no formato nacional `DD/MM/AAAA`.\n- **Colunas Incluídas**: Código (`VIA-XXXX`), Passageiro, Destino, Data Criação, Data Financeiro, Data Ida, Data Volta, Valor Total (R$), Rentabilidade (R$), Quantidade de Produtos, Tipos de Produtos, Conferência de Processo, Status e Consultor Responsável.'
  },

  // ==================== 5. Orçamentos & CRM ====================
  {
    id: 'busca-clientes-orcamento',
    modulo: 'orcamentos',
    label: 'Busca Inteligente de Clientes por Nome, CPF, E-mail ou Telefone',
    description: 'Como funciona o autocomplete multi-critério para agilizar o cadastro de propostas e evitar duplicidades.',
    details: 'Ao cadastrar um Novo Orçamento (`+ Novo Orçamento`), você não precisa memorizar a grafia exata do nome do passageiro:\n\n- **Busca por Qualquer Dado**: Digite o **Nome**, **CPF** (com ou sem pontos/traço), **E-mail** ou **Telefone** (com DDD, DDI ou apenas os números finais).\n- **Desconsideração de Acentos**: Termos como "Erica" encontram "Érica", e "João" encontra "Joao".\n- **Identificação Visual Completa**: Cada recomendação exibe o Nome do passageiro, Código de Referência (`CLI-XXXX`), Documento/CPF (`🆔`), Telefone (`📞`) e E-mail (`✉️`).\n- **Preenchimento Simultâneo**: Ao clicar no cliente sugerido, o PaxFlow preenche de uma vez o Nome Completo, Telefone (com DDI configurado) e E-mail, além de fixar o selo `✔️ Cliente Cadastrado`.\n- **Proteção Anti-Duplicidade**: Caso você cole o CPF ou telefone no campo de nome e envie o formulário, o sistema identifica o cliente no banco, restaura o nome original e vincula a proposta ao cadastro existente, prevenindo cadastros duplicados.'
  },
  {
    id: 'temperatura-crm',
    modulo: 'orcamentos',
    label: 'Temperatura do Orçamento',
    description: 'Classificação visual do interesse e probabilidade de fechamento da proposta.',
    details: 'Os orçamentos são classificados em:\n\n- ❄️ **Frio**: Contato inicial ou pouca interação/interesse demonstrado.\n- ⚡ **Normal**: Fluxo padrão de negociação, com interesse mútuo.\n- 🔥 **Quente**: Alta probabilidade de fechamento, proposta alinhada e aprovação iminente.'
  },
  {
    id: 'funil-vendas',
    modulo: 'orcamentos',
    label: 'Funil de Vendas de Orçamentos',
    description: 'Etapas de negociação pelas quais passa uma solicitação de orçamento.',
    details: 'As etapas padrão do funil no PaxFlow são:\n\n- **Solicitado**: Pedido do cliente recebido, aguardando cotação.\n- **Em Andamento**: Consultor pesquisando tarifas ou enviando proposta.\n- **Aguardando**: Proposta enviada, aguardando resposta/feedback do cliente.\n- **Concluído**: Negociação encerrada (Aceito ou Desistência).\n\n### ⚡ Arquitetura de Alta Performance:\n- **Abertura Ultrarrápida (< 300ms)**: O funil abre instantaneamente sem varredura pesada de clientes na carga inicial.\n- **Busca de Clientes Sob Demanda**: No formulário de novo orçamento, a digitação a partir de 3 caracteres aciona busca remota assíncrona com `debounce` de 300ms, exibindo os resultados mais relevantes sem sobrecarregar a memória.\n- **Controle de Propostas Concluídas**: A coluna *Concluído* exibe por padrão as propostas recentes dos últimos 30 dias. Para carregar o histórico completo acumulado da agência, basta clicar no ícone `👁️` ou no link de expansão de histórico.\n- **Interações Instantâneas**: Transições de status, alterações de temperatura e registros de contato do gestor mutam os cartões na tela de forma instantânea sem recarga destrutiva da rede.'
  },
  {
    id: 'substatus-orcamento',
    modulo: 'orcamentos',
    label: 'Sub-status de Conclusão',
    description: 'Resultado final da proposta de orçamento.',
    details: 'Quando um orçamento avança para o status **Concluído**, ele deve receber um dos sub-status:\n\n- **Aceito**: O cliente fechou o contrato (dará origem a uma nova Viagem).\n- **Desistência**: O cliente optou por não fechar (pode exigir registro do motivo de perda no CRM).'
  },
  {
    id: 'importacao-csv-atendentes',
    modulo: 'orcamentos',
    label: 'Importação de Leads em Lote (CSV) & Fuzzy Matching',
    description: 'Como trazer contatos em massa e o mapeamento automático de consultores.',
    details: 'Administradores podem carregar listas de outras plataformas na aba de Importações:\n\n1. O sistema faz o parse automático do arquivo CSV.\n2. Você correlaciona os campos do arquivo com o PaxFlow ("Mapeador De-Para").\n3. **Fuzzy Matching**: O motor lê os nomes de atendentes no arquivo e busca os consultores correspondentes cadastrados por aproximação fonética/nominal, reduzindo a necessidade de atribuição manual.'
  },
  {
    id: 'whatsapp-hub-modelos',
    modulo: 'orcamentos',
    label: 'Hub de Modelos de Mensagens do WhatsApp',
    description: 'Disparo de comunicações automatizadas utilizando tags reativas.',
    details: 'Para agilizar o contato, administradores podem cadastrar modelos de WhatsApp com variáveis dinâmicas (como `{{cliente}}` e `{{link_itinerario}}`). Na ficha de orçamentos e viagens, clicar no ícone do WhatsApp abre o aplicativo com a mensagem pronta substituindo as variáveis automaticamente.'
  },
  {
    id: 'upsell-engine-preditivo',
    modulo: 'orcamentos',
    label: 'PaxFlow Upsell Engine™ (Recomendações Preditivas & Simulador de Ganhos)',
    description: 'Sugestões inteligentes de adicionais, scripts persuasivos de WhatsApp e comissão estimada da equipe.',
    details: 'O PaxFlow Upsell Engine™ analisa automaticamente os destinos e produtos cadastrados em uma cotação e gera sugestões de adicionais de alta margem (Seguros Saúde Internacional, Passes & Ingressos VIPs, Transfer Privativo, Upgrades de Hotelaria, Chip eSIM e Seguro Cancel Flex):\n\n1. **Simulador de Comissão Imediata (`💰 + R$ XX comissão`)**: Cada card exibe a projeção do ganho real que o consultor adiciona ao seu fechamento ao incluir o upgrade.\n2. **Scripts Comerciais Persuasivos em 1-Clique (`💬 WhatsApp`)**: Botão direto que copia mensagem elegante e personalizada com o nome do cliente e destino, abrindo o WhatsApp ou Digisac imediatamente.\n3. **Inclusão em 1-Toque (`+ Incluir`)**: Preenche instantaneamente o formulário do produto ou as anotações comerciais da proposta sem redigitação.'
  },
  {
    id: 'edicao-completa-orcamento',
    modulo: 'orcamentos',
    label: 'Edição Completa de Orçamento (Data da Viagem, Valor, Destino e Tags)',
    description: 'Como atualizar dados de um orçamento ativo em qualquer etapa do Kanban.',
    details: 'No rodapé dos cards de orçamento, clique no ícone de lápis (✏️). O modal de edição permite alterar:\n\n- **Data da Viagem**: Digite a nova data (com validação e conversão automática no banco).\n- **Valor da Proposta (R$)**: Atualize o valor cotado com máscara de moeda.\n- **Destino e Nome do Cliente**: Ajuste informações do passageiro ou rota.\n- **Contato e Temperatura**: Modifique o telefone e a classificação do lead (Frio, Normal, Quente).\n- **Tags**: Adicione palavras-chave separadas por vírgula.\n\nTodas as alterações são salvas no banco de dados e refletidas no Kanban em tempo real.'
  },
  {
    id: 'reatribuicao-consultor-avatar',
    modulo: 'orcamentos',
    label: 'Reatribuição Rápida de Consultor pelo Avatar',
    description: 'Como transferir a responsabilidade de um orçamento clicando na foto.',
    details: 'No rodapé dos cards de orçamento, clicar diretamente sobre a foto/avatar do consultor responsável abre a janela de "Reatribuir Consultor Responsável". Selecione o novo membro da equipe na lista para transferir a gestão do lead imediatamente. O avatar exibe um tooltip explicativo ao passar o mouse.'
  },

  // ==================== 6. Reembolsos & Financeiro ====================
  {
    id: 'status-reembolso',
    modulo: 'reembolsos',
    label: 'Status de Reembolso',
    description: 'Etapas do processo de devolução de valores por cancelamento ou alteração de viagem.',
    details: 'O fluxo de reembolso no PaxFlow é composto por:\n\n- **Solicitado**: Registrada a solicitação junto à operadora/fornecedor.\n- **Em Análise**: Operadora analisando taxas e multas de contrato.\n- **Aprovado**: Valor de direito confirmado pelo fornecedor.\n- **Pago**: Dinheiro creditado na conta do passageiro ou agência.\n- **Recusado**: Reembolso negado conforme as regras tarifárias.'
  },
  {
    id: 'taxas-multas-cancelamento',
    modulo: 'reembolsos',
    label: 'Taxas e Multas de Cancelamento',
    description: 'Valores retidos pelas companhias aéreas ou hotéis no cancelamento.',
    details: 'No módulo de reembolsos, o consultor deve preencher as taxas retidas pelos fornecedores. O PaxFlow calcula automaticamente o valor líquido final a ser devolvido ao cliente com base nos descontos aplicados.'
  },

  // ==================== 7. Clientes & Relatórios ====================
  {
    id: 'tipo-pessoa-cliente',
    modulo: 'clientes',
    label: 'Tipo de Cliente (Pessoa Física vs Jurídica)',
    description: 'Diferenciação cadastral entre clientes individuais ou corporativos.',
    details: 'No PaxFlow, os clientes podem ser cadastrados como CPF (Pessoa Física) ou CNPJ (Pessoa Jurídica/Corporativo). Isso ajuda no agrupamento de relatórios de faturamento por empresa parceira.'
  },
  {
    id: 'historico-paxflow',
    modulo: 'clientes',
    label: 'Histórico Consolidado do Cliente',
    description: 'Painel que agrega todas as viagens, orçamentos e NPS de um passageiro específico.',
    details: 'Ao consultar a ficha do cliente, o PaxFlow exibe uma linha do tempo com todas as interações financeiras e operacionais passadas, facilitando o atendimento personalizado e estratégias de remarketing.'
  },
  {
    id: 'upload-compressao-canvas',
    modulo: 'clientes',
    label: 'Upload e Compactação de Documentos de Clientes e Viagens',
    description: 'Como funciona o envio de fotos de passaporte, CNH, RG e vouchers com otimização automática.',
    details: 'Ao anexar imagens (JPEG/PNG) na ficha do cliente ou nas viagens, o PaxFlow realiza um pré-processamento via Canvas API no navegador. Ele redimensiona a imagem para resoluções ideais e a compacta, reduzindo arquivos pesados de celulares de ~5MB para blobs levíssimos de <50KB antes de subir ao Supabase Storage. Isso garante economia drástica de espaço, uploads instantâneos e carregamento ultra-rápido na galeria de documentos.'
  },
  {
    id: 'upload-multiplos-anexos-lote',
    modulo: 'clientes',
    label: '📎 Envio de Documentos e Anexos (Viagem vs. Passageiro)',
    description: 'Como enviar vários documentos de uma só vez, separando o que pertence à viagem do que pertence ao passageiro.',
    details: 'O PaxFlow conta com um modal inteligente de upload em lote com separação estrita de destinos:\n\n1. **Seleção Múltipla ou Arrastar**: Na seção de documentos da viagem ou do cliente, clique em "Anexar Arquivos" ou arraste múltiplos arquivos diretamente para a área indicada.\n2. **Definição de Destino (Viagem vs. Passageiro)**: Para cada arquivo enviado na viagem, escolha se ele é:\n   - ✈️ **Para a Viagem**: Ficará salvo exclusivamente na viagem (ex: vouchers de hotel, passagens aéreas gerais, transfers, seguro, ingressos). Não polui o cadastro do cliente no CRM.\n   - 👤 **Para o Passageiro**: Ficará salvo no cadastro do passageiro e também visível na viagem com a identificação de quem é o documento.\n3. **Sugestão Inteligente Automática**: Ao ler o nome do arquivo, o sistema pré-seleciona a categoria e o destino adequado (ex: arquivos com "passaporte", "rg" ou "cnh" sugerem Passageiro; arquivos com "hotel", "voo" ou "voucher" sugerem Viagem).\n4. **Suporte a Viagens com Múltiplos Passageiros (PAX)**: Em viagens com mais de um passageiro (titular + dependentes cadastrados), ao escolher Passageiro, abre-se a lista com os membros da viagem para selecionar a quem o documento pertence.\n5. **Viagens com Apenas 1 Passageiro**: O sistema associa diretamente ao titular, sem exibir seletores desnecessários.\n6. **Fim do Ruído no CRM**: A ficha do cliente exibe estritamente documentos pessoais permanentes (Passaportes, RGs, CNHs e Vistos), mantendo o histórico de vouchers reservado à viagem correspondente.'
  },
  {
    id: 'otimizacao-automatica-pdf-pesado',
    modulo: 'clientes',
    label: '📄 Otimização Automática de PDFs Pesados (> 25MB)',
    description: 'Como o PaxFlow comprime e adequa automaticamente PDFs pesados ou escaneados ao limite do sistema.',
    details: 'Para documentos extensos ou digitalizações de alta resolução que ultrapassam o limite de 25MB (como contratos, passaportes escaneados e vouchers pesados de 50MB a 100MB+):\n\n1. **Identificação Instantânea**: Ao selecionar ou arrastar o arquivo, o sistema identifica se o PDF tem mais de 25MB e exibe a etiqueta "⚡ Otimização Automática" na lista de anexos.\n2. **Processamento no Próprio Navegador**: O documento é otimizado diretamente no seu navegador antes do envio. Isso evita o tráfego de arquivos pesados pela internet e impede erros de tempo limite de conexão.\n3. **Rasterização em Alta Resolução (150 DPI)**: Cada página é renderizada em resolução nítida de 150 DPI com compressão visual balanceada, mantendo assinaturas, carimbos e textos perfeitamente legíveis para impressão e auditoria.\n4. **Acompanhamento em Tempo Real**: Durante o envio, você acompanha o progresso página por página ("Otimizando documento: Página X de Y...").\n5. **Documentos Muito Extensos**: Se mesmo após a compressão o PDF ainda superar 25MB (como catálogos de centenas de páginas), o sistema informará o tamanho alcançado e sugerirá o desmembramento do arquivo.'
  },
  {
    id: 'taxonomia-documentos-categorias',
    modulo: 'clientes',
    label: '📋 Taxonomia das 12 Categorias de Documentos do PaxFlow',
    description: 'Conheça a classificação oficial de identificações pessoais e vouchers operacionais.',
    details: 'Para acabar com a limitação de tratar todo arquivo como passaporte, o PaxFlow adota 12 categorias universais:\n\n**Identificação Pessoal do Passageiro:**\n- 🛂 **Passaporte**: Documento para viagens internacionais com monitoramento de SLA de 180 dias.\n- 🪪 **RG**: Carteira de Identidade oficial para voos e viagens nacionais.\n- 🚗 **CNH**: Carteira Nacional de Habilitação aceita em embarques nacionais e locação de veículos.\n- 📋 **Visto Consular**: Visto de turismo/negócios ou autorização eletrônica (ETA).\n\n**Vouchers & Logística da Viagem:**\n- ✈️ **Voucher Aéreo**: Bilhetes emitidos, e-tickets e confirmações de voo.\n- 🏨 **Voucher Hotel**: Confirmações de reserva, vouchers de hospedagem e resorts.\n- 🎟️ **Ingressos**: Entradas para parques temáticos, shows e atrações turísticas.\n- 🚐 **Voucher Transporte**: Traslados (transfers), vouchers de locação de automóveis ou bilhetes de trem.\n- 🛡️ **Seguro Viagem**: Apólices e certificados de assistência médica internacional/nacional.\n\n**Governança & Roteiro:**\n- 📑 **Contrato**: Termos de intermediação e contratos de prestação de serviços assinados.\n- 🗺️ **Roteiro**: Programação detalhada dia a dia e cadernos de viagem.\n- 📎 **Outros**: Demais comprovantes financeiros ou operacionais.'
  },
  {
    id: 'lightbox-documentos',
    modulo: 'clientes',
    label: 'Visualizador de Documentos Incorporado (Lightbox)',
    description: 'Leitura inline de passaportes, CNHs, vouchers e PDFs sem sair da tela.',
    details: 'Documentos em PDF ou imagem anexados podem ser visualizados diretamente na interface do PaxFlow com o modal glassmorphic de Lightbox. O visualizador conta com rotação de páginas, zoom e download direto, sem abrir novas abas desnecessárias no navegador. Para links legados do Google Drive, o sistema dispõe de botão de redirecionamento imediato.'
  },
  {
    id: 'exclusao-documentos-anexos',
    modulo: 'clientes',
    label: '🗑️ Exclusão e Gerenciamento de Documentos e Passaportes',
    description: 'Como remover documentos anexados, passaportes únicos e arquivos legados com segurança.',
    details: 'Você pode remover anexos e documentos cadastrados diretamente na ficha do cliente ou no modal de gerenciamento de viagem:\n\n1. **Permissão de Exclusão**: Apenas o consultor que enviou o arquivo ou usuários com perfil de Administrador podem excluir documentos.\n2. **Exclusão Segura**: Ao clicar no ícone de lixeira, uma janela de confirmação é exibida para evitar cliques acidentais.\n3. **Passaportes e Documentos Legados**: O sistema remove de forma unificada tanto arquivos novos do Supabase quanto passaportes legados vinculados à ficha do passageiro, limpando a referência no cadastro e liberando o espaço no Storage imediatamente.\n4. **Atualização Imediata**: A galeria de documentos anexados e a ficha detalhada do cliente se atualizam instantaneamente na tela após a exclusão.'
  },
  {
    id: 'higienizacao-anexos-observacoes',
    modulo: 'clientes',
    label: '🛡️ Persistência de Anexos, Armazenamento Seguro e Políticas RLS',
    description: 'Como o PaxFlow armazena anexos em tabela dedicada, gerencia o Supabase Storage com RLS e mantém as observações 100% limpas.',
    details: 'Para garantir organização visual, segurança de arquivos e integridade de dados operacionais:\n\n1. **Tabela Dedicada (`documentos_anexos`)**: Todos os arquivos enviados (passagens, vouchers, contratos) são registrados em tabela própria no banco de dados e vinculados aos respectivos arquivos no Supabase Storage (bucket `documentos-clientes`).\n2. **Segurança de Linha (RLS)**: Consultores autenticados possuem permissão completa de envio, visualização e exclusão asseguradas por políticas de RLS no banco de dados e no Supabase Storage.\n3. **Fim de Textos Técnicos em Observações**: O campo de observações da viagem é reservado exclusivamente para anotações humanas e operacionais da equipe. Códigos como `<!-- PAXFLOW_ANEXOS:[...] -->` são automaticamente filtrados e higienizados na visualização e no salvamento.\n4. **Migração Transparente**: Quaisquer referências antigas gravadas em observações são convertidas de forma limpa para a tabela oficial de documentos assim que a viagem é consultada.'
  },
  {
    id: 'identidade-visual-branding',
    modulo: 'clientes',
    label: 'Configurações de Marca da Agência (White-Label & Open Graph)',
    description: 'Como personalizar as telas públicas e compartilhamentos com logotipo e cores da sua agência.',
    details: 'Administradores podem acessar a aba de Configurações para enviar a logomarca da agência, favicon (.svg e .png) e definir a cor primária hexadecimal corporativa. Isso atualiza automaticamente as páginas do Itinerário Digital, Pesquisa NPS e os cartões de compartilhamento social (WhatsApp / Facebook / LinkedIn).'
  },
  {
    id: 'relatorios-exportacao-dados',
    modulo: 'clientes',
    label: 'Exportação de Relatórios Financeiros e Comerciais (Excel, CSV e PDF)',
    description: 'Como extrair dados de vendas, faturamento e comissões para auditoria externa.',
    details: 'No menu **Relatórios** e no **Dashboard de Viagens**, administradores e consultores (com permissão) contam com conciliação contábil 100% harmonizada ao centavo:\n\n1. **Filtros Avançados e Competência Financeira**: O fechamento contábil e apuração de comissões consideram estritamente a Data Financeira (`data_financeiro`) da venda.\n2. **Rateio Perfeito de Viagens Divididas**: Quando uma viagem possui cotas compartilhadas entre múltiplos consultores (co-venda), o sistema rateia proporcionalmente tanto o faturamento de venda quanto a rentabilidade (comissões, markup e RAV) de acordo com o percentual cadastrado.\n3. **Exportação Desdobrada para Excel (CSV)**: Na exportação geral do Dashboard, viagens com divisão são desdobradas em linhas dedicadas para cada consultor participante, estampando o indicador `(Parceria: Nome)` e o valor exato da cota. Isso garante que tabelas dinâmicas no Excel coincidam centavo por centavo com os KPIs da tela e do Painel de Relatórios.\n4. **Impressão de Dossiê**: É possível gerar versões em PDF com o logotipo da agência para envio e arquivo.'
  },
  {
    id: 'auditoria-extrato-recebimentos',
    modulo: 'clientes',
    label: '🪙 Extrato Detalhado de Recebimentos por Meio de Pagamento & Drilldown',
    description: 'Como auditar detalhadamente quais viagens e produtos foram recebidos em cada meio de pagamento.',
    details: 'Na aba **Recebimentos & Auditoria** (menu Relatórios -> Grupo 2: Financeiro & Auditoria):\n\n1. **Drilldown em 1-Clique nas Barras**: Cada barra do card "Entradas por Meio de Pagamento" (Pix, Cartão, Boleto, etc.) é interativa. Clicar sobre ela abre o modal analítico com o extrato específico daquela modalidade financeira.\n2. **Botão "Extrato Completo ↗"**: No topo do card de entradas, permite visualizar de forma consolidada todos os lançamentos financeiros de todos os meios de uma só vez.\n3. **Mapeamento de Produtos por LOC**: Cada lançamento exibe o cliente, a viagem de destino, o Localizador (LOC copiável 📋) e a lista dos produtos/serviços específicos cobertos por aquele recebimento (ex: Voo, Hotel, Transfer) com seus respectivos valores.\n4. **Filtros e Busca em Tempo Real**: Permite filtrar por consultor titular, alternar a forma de recebimento e buscar por cliente, destino ou fornecedor diretamente no modal.\n5. **Exportação de Planilha CSV**: Gera um arquivo CSV (.csv compatível com Excel com acentuação UTF-8) com todas as colunas de auditoria contábil e conciliação bancária.'
  },
  {
    id: 'relatorio-faturamento-lucratividade',
    modulo: 'clientes',
    label: '💰 Relatório de Faturamento e Rentabilidade (Filtros por Produto & RAV)',
    description: 'Como auditar faturamento, taxas, comissão, markup, RAV líquido e rentabilidade discriminados por produto ou RAV.',
    details: 'Na aba **Faturamento e Rentabilidade** (menu Relatórios -> Grupo 2: Financeiro & Auditoria):\n\n1. **Filtro de Produto / Linha de Serviço**: Permite selecionar um produto específico (ex: `AÉREO OPERADORA`, `HOTEL`, `CRUZEIRO`, etc.) ou a visão consolidada `Todos os Produtos`. Os cartões de topo (Faturamento Venda, Taxas, Comissão, Markup, RAV, Rentabilidade Total e Margem Média) recalculam imediatamente apenas para os serviços filtrados.\n2. **Filtro de RAV (<> 0)**: Permite auditar receitas com Remuneração Adicional de Venda escolhendo `⚡ Apenas com RAV (RAV <> 0)`, visualizar itens sem RAV (`Sem RAV (RAV = 0)`) ou todos (`Todos`).\n3. **Cálculo de Rentabilidade Total Real & Retenção de RAV**: O RAV exibido já aplica a retenção líquida de 12% (RAV * 0.88), e a rentabilidade total real consolida comissões + markup + RAV líquido deduzindo eventuais descontos e prejuízos cadastrados. Em viagens divididas com filtro por consultor, as cotas são apuradas rigorosamente pela fatia de cada consultor.\n4. **Exportação CSV Dinâmica**: O botão "Exportar CSV" exporta a tabela respeitando rigorosamente os filtros de Produto e RAV ativos na tela.'
  },
  {
    id: 'relatorio-origem-leads-rentabilidade',
    modulo: 'clientes',
    label: '📢 Origem de Leads e Eficiência de Funil (com Coluna de Rentabilidade)',
    description: 'Como auditar a conversão, faturamento, rentabilidade líquida e tíquete médio por canal de captação.',
    details: 'Na aba **Origem de Leads** (menu Relatórios -> Grupo 1: Gestão Comercial):\n\n1. **Performance por Canal de Entrada**: Apura os leads cadastrados pelos canais WhatsApp, Instagram, Indicação, Google, Site e Outros.\n2. **Coluna de Rentabilidade Real**: Posicionada estrategicamente entre *Faturamento Realizado* e *Tíquete Médio*, consolida a margem líquida (comissões + markup + 88% do RAV) de todas as propostas ganhas originadas em cada canal.\n3. **Métricas de Funil**: Avalia Total de Leads, Ganhos, Taxa de Conversão %, Faturamento, Rentabilidade e Tíquete Médio em uma tabela única com cabeçalho congelado.\n4. **Exportação CSV**: Permite baixar a planilha completa estruturada com a nova coluna de Rentabilidade.'
  },
  {
    id: 'relatorio-metas-campanhas',
    modulo: 'clientes',
    label: '🎯 Relatório de Metas Comerciais, Campanhas de Incentivo & Auditoria',
    description: 'Acompanhamento executivo de metas ativas, encerradas e futuras com auditoria analítica por consultor.',
    details: 'Na aba **Metas & Campanhas** (menu Relatórios -> Grupo 1: Gestão Comercial):\n\n1. **Seletor de Metas & Status Temporal**: Escolha qualquer meta ou campanha cadastrada. O seletor agrupa visualmente por `🟢 Ativas`, `⏳ Encerradas` e `📅 Futuras` com base na data atual.\n2. **4 Tipos de Métricas Suportadas**: Além de metas financeiras (`Faturamento Bruto R$` e `Rentabilidade / Lucro R$`), o sistema apura campanhas de volume como `Qtd. de Orçamentos Criados (Unidades)` (ex: Campanha "Boa viagem! - 40 orçamentos") e `Qtd. de Vendas Fechadas (Unidades)`.\n3. **KPIs Executivos da Agência**: Exibe a Meta Total Global, o Realizado pela Agência, a Taxa de Atingimento % e o Top Consultor da campanha.\n4. **Ranking & Desempenho da Equipe**: Tabela com barra de progresso visual, percentual atingido, valor/quantidade faltante e badge de faixa conquistada (Bronze, Prata, Ouro).\n5. **Auditoria Analítica com 1 Clique (🔍 Auditar)**: Administradores podem auditar cada consultor para visualizar a lista completa de orçamentos ou vendas que compõem o número apurado, com cliente, destino, data e valor.'
  },
  {
    id: 'controle-participacao-metricas',
    modulo: 'configuracoes',
    label: '👥 Participações & Módulos no Cadastro de Usuários (Escala, Metas e Financeiro)',
    description: 'Como auditar instantaneamente na tabela quem participa da Escala, Metas/Rankings e Módulo Financeiro.',
    details: 'No menu **Configurações -> Aba Equipe de Consultores**, a tabela exibe a coluna unificada **Participações & Módulos** com um trio de tags informativas para auditoria rápida em um só relance de olhos:\n\n1. **📅 Escala**: Tag azul `📅 Escala` se o colaborador participa dos turnos e plantões na grade mensal; tag cinza `📅 Off` se o usuário não atua na escala.\n2. **🎯 Metas & KPIs**: Tag roxa `🎯 Metas` se concorre a rankings, campanhas e pontuação de XP; tag cinza `🎯 Off` para diretores, testes ou gestores isentos de metas comerciais.\n3. **💰 Financeiro**: Tag esmeralda `💰 Fin` se o usuário tem liberação de acesso ao módulo financeiro (Contas a Pagar, Remessas e Fluxo de Caixa); tag cinza `💰 Off` para operadores restritos ao comercial/operacional.\n4. **Configuração em 1-Clique**: Administradores podem alternar essas permissões tanto no formulário de cadastro de novos consultores quanto no modal de edição de perfil.'
  },

  {
    id: 'busca-e-navegacao-mobile',
    modulo: 'dashboard',
    label: '📱 Busca Rápida e Navegação no Celular (Modo Foco)',
    description: 'Como pesquisar viagens, orçamentos e reembolsos no celular com aproveitamento total da tela.',
    details: 'No celular (iPhone e Android), o PaxFlow adapta automaticamente o layout durante a pesquisa:\n\n1. **Modo Foco Automático**: Ao digitar um nome ou localizador e pressionar **Enter** (ou tocar na lupa), o teclado é recolhido e os blocos pesados do topo são compactados ou ocultados temporariamente para que os resultados fiquem imediatamente visíveis.\n2. **Rolagem Natural de Tela**: As listas de Viagens, Orçamentos, Reembolsos, Inbox e Next Trip rolam de forma contínua junto com a página, sem caixas internas apertadas.\n3. **Rolagem Lateral nas Tabelas**: Em tabelas extensas de Relatórios, Painel Comercial, Configurações e Cadastros, deslize o dedo lateralmente sobre a tabela para visualizar todas as colunas.\n4. **Limpar Busca**: Toque no `✕` da barra de busca ou no chip de filtro ativo para restaurar todos os painéis instantaneamente.'
  },
  {
    id: 'auto-status-em-andamento',
    modulo: 'orcamentos',
    label: 'Fluxo Unificado em "Em Andamento" (Orçamentos)',
    description: 'Todo novo orçamento inicia diretamente na etapa Em Andamento, eliminando etapas redundantes.',
    details: 'O funil Kanban opera com 3 colunas objetivas: **Em Andamento**, **Aguardando** e **Concluído**.\n\nAo criar um orçamento pelo modal unificado, o consultor já informa os dados iniciais, valor estimado, notas completas e anexos, entrando imediatamente em **Em Andamento** para que o cronômetro de atendimento meça o tempo real até o envio da proposta comercial (`Aguardando`).'
  },
  {
    id: 'lead-aging-reinicio',
    modulo: 'orcamentos',
    label: '⏱️ Lead Aging & Reinício de Tempo na Etapa (Orçamentos)',
    description: 'Como funciona o contador visual de tempo na etapa e o retorno para revisão em Em Andamento.',
    details: 'Cada card de orçamento exibe um badge visual de **Lead Aging** indicando o tempo decorrido desde a última movimentação:\n\n1. **Faixas Visuais**: `🟢 Recente` (até 2 dias na etapa, ex: "Hoje" ou "1d na etapa"), `🟡 Moderado` (3 a 5 dias) e `🔴 Crítico` (acima de 5 dias parado, com efeito pulsante).\n2. **Reinício ao Revisar Proposta**: Ao retornar um orçamento de "Aguardando" para "Em Andamento" para ajustes (via botão `🔄` ou menu de ações rápidas `⋮`), o timestamp é renovado para reiniciar o contador na etapa.'
  },
  {
    id: 'localizadores-grid-viagens',
    modulo: 'viagens',
    label: '📋 Localizadores (LOCs) dos Produtos no Grid e Tabela de Viagens',
    description: 'Visualização direta dos códigos de reserva e localizadores vinculados aos serviços da viagem.',
    details: 'Tanto na visualização em Tabela quanto na visualização em Cards/Grid do painel de **Viagens**:\n\n1. **Listagem de LOCs**: Em vez de ícones genéricos, o sistema exibe os códigos de reserva / localizadores cadastrados nos produtos (ex: `AF9988`, `TRF123`, `MSC4411`).\n2. **Pesquisa Inteligente**: Os localizadores participam da busca em tempo real do cabeçalho com realce amarelo automático (`highlight`).\n3. **Ausência de Localizador**: Viagens com produtos sem localizador preenchido exibem a tag `SEM LOC` para fácil identificação da pendência operacional.'
  },
  {
    id: 'auto-status-desistencia',
    modulo: 'orcamentos',
    label: 'Automação: Desistência por Inatividade (Orçamentos)',
    description: 'Cancelamento automático de propostas antigas após o prazo de inatividade (ex: 30 dias).',
    details: 'Para manter o funil de vendas limpo e focado em leads quentes, o sistema monitora orçamentos que estão estacionados no estágio "Aguardando" (geralmente após o envio da proposta comercial ao cliente).\n\nSe o orçamento não receber nenhuma nova interação (alteração de dados, preenchimento de campos ou nova anotação nos comentários) dentro do limite configurado na aba "Automações" (o padrão recomendado é de 30 dias), o PaxFlow arquivará o card como "Concluído" com o sub-status "Desistência" (Lead Perdido).\n\n💡 **Dica para o Consultor:** Se você ainda estiver negociando com o cliente e quiser evitar o arquivamento automático, basta adicionar um comentário de acompanhamento no orçamento (ex: "Aguardando retorno do cliente sobre o hotel"). Isso renovará o cronômetro de inatividade por mais 30 dias.'
  },
  {
    id: 'auto-status-pre-embarque',
    modulo: 'viagens',
    label: 'Automação: Transição para Pré-Embarque (Viagens)',
    description: 'Viagens em pós-venda mudam para "Pré-Embarque" automaticamente próximo à data de embarque.',
    details: 'Quando a data do voo ou do primeiro serviço da viagem se aproxima, o sistema altera o status operacional da viagem de "Pós-Venda" para "Pré-Embarque" de forma autônoma e sincronizada.\n\n* **Janela Baseada em SLA Dinâmico**: A transição e os alertas obedecem às configurações da agência: `sla_pre_embarque_dias` (padrão 7 dias para voos/pacotes) e `sla_cruzeiro_pre_embarque_dias` (padrão 20 dias para cruzeiros e roteiros marítimos, ideal para web check-in de navios).\n* **Inteligência de Trechos, Siglas IATA e Rodapé Fixo**: O sistema analisa datas de trechos com suporte a siglas IATA (`GRU`, `MCO`, `LIS`), permite salvar rapidamente com `Ctrl+S` pelo rodapé fixo do modal e exibe o badge `📎` para viagens com anexos.\n* **Visão Dupla no Calendário**: Mesmo viagens futuras agendadas para os próximos anos já aparecem no Calendário do Inbox destacando tanto o dia do SLA (`📞 Ação Pré-Embarque`) quanto a data real do embarque (`✈️ Embarque`).'
  },
  {
    id: 'auto-status-pos-viagem',
    modulo: 'viagens',
    label: 'Automação: Conclusão e Pós-Viagem (Viagens)',
    description: 'Viagens ativas mudam para "Pós-Viagem" automaticamente no dia seguinte ao retorno dos passageiros.',
    details: 'Assim que a data de retorno (data de volta) da viagem é concluída (ou seja, quando o dia atual passa da data cadastrada no retorno), o sistema encerra a fase operacional física e move o status da viagem automaticamente para "Pós-Viagem".\n\nEsta mudança aciona a esteira de pós-venda, onde o consultor recebe a tarefa de coletar feedbacks e, se configurado, dispara a pesquisa eletrônica de NPS (Net Promoter Score) de satisfação para o e-mail/WhatsApp do cliente.'
  },
  {
    id: 'auto-reembolso-solicitado',
    modulo: 'reembolsos',
    label: 'Automação: Vínculo de Solicitação de Reembolso',
    description: 'Opção de mover a viagem para "Reembolso Solicitado" em cancelamentos integrais.',
    details: 'Quando um cliente solicita o cancelamento de serviços de uma viagem contratada:\n\n1. **Cancelamento Parcial (Padrão Recomendado)**: Se apenas parte dos serviços foi cancelada (ex: uma diária de hotel ou um aéreo cancelado), o checkbox "Atualizar status da viagem" permanece desmarcado. Apenas o produto fica com status "Reembolsado", e a viagem prossegue normalmente em seu fluxo operacional (Pós-Venda, Pré-Embarque e Pós-Viagem) sem ser bloqueada.\n2. **Cancelamento Total**: Caso a viagem inteira tenha sido cancelada pelo passageiro, o consultor marca o checkbox "Atualizar status da viagem para Reembolso Solicitado". A viagem é movida na coluna do Kanban para sinalizar aos gestores que todo o pacote está sob tratativa de devolução.\n3. **Alertas Cross-Viagem 24/7**: Mesmo que a viagem continue ocorrendo no mundo real, o PaxFlow estampa avisos em todas as viagens do cliente e na Ficha Cadastral, mantendo SLAs e notificações ativas no Inbox até o encerramento do processo financeiro.\n\n🛡️ **Blindagem contra Schema Drift**: O sistema conta com tratamento nativo para atualizações de status e timestamps da viagem (`updated_at`), garantindo que o registro financeiro seja concluído sem erros de coluna inexistente (42703) mesmo em ambientes em atualização.'
  },
  {
    id: 'auto-reembolso-concluido',
    modulo: 'reembolsos',
    label: 'Automação: Retorno após Conclusão do Reembolso',
    description: 'A viagem retorna para sua fase correta automaticamente assim que o financeiro realiza o pagamento.',
    details: 'Quando o departamento financeiro conclui o processo de reembolso e atualiza o status na Central de Reembolsos para "💸 Concluído / Pago" (anexando o comprovante), o sistema analisa a data da viagem para tomar a decisão correta:\n\n1. **Se a data de retorno da viagem já passou**: O status geral da viagem é alterado automaticamente para "Pós-Viagem" para que o pós-venda possa ser finalizado.\n2. **Se a viagem ainda não aconteceu**: O status da viagem retorna para "Pós-Venda" para que continue seu ciclo operacional normal até o embarque.\n\nEssa regra elimina o risco de viagens ficarem esquecidas na coluna de reembolso após a devolução dos valores.'
  },
  {
    id: 'editor-templates-drag-drop',
    modulo: 'cadastros',
    label: 'Modelos de Mensagem: Editor de Variáveis Drag & Drop',
    description: 'Como configurar templates usando as pílulas de clicar e arrastar.',
    details: 'Ao cadastrar ou editar um modelo de mensagem na aba "Modelos de Mensagem", você pode utilizar variáveis dinâmicas que o sistema substitui na hora do envio. O editor fornece 11 pílulas de variáveis reativas (como {{cliente}}, {{destino}}, {{valor_total}}, etc.) localizadas acima do campo de texto.\n\nPara usá-las, você pode:\n1. **Clicar sobre a pílula**: Insere o texto da variável exatamente onde o seu cursor estiver no campo de texto.\n2. **Arrastar e soltar (Drag & Drop)**: Permite arrastar a pílula de variável com o mouse e soltá-la na posição desejada do conteúdo da mensagem.\n\n💡 O PaxFlow sincroniza o campo "Variáveis do Sistema Utilizadas" automaticamente para você na inserção, facilitando a gravação.'
  },
  {
    id: 'historico-conversas-digisac',
    modulo: 'cadastros',
    label: 'Histórico de Conversas com o Cliente no Digisac',
    description: 'Como visualizar o andamento das conversas diretamente na janela de disparos.',
    details: 'Se a sua agência possui a integração do Digisac habilitada (com token, domínio e ID de serviço configurados), a tela de disparo de mensagens de templates exibe um painel lateral em tela dividida (Split-screen) com o histórico de mensagens.\n\n* **Identificação Precisa do Contato**: O sistema localiza o contato correspondente ao número de telefone do cliente no Digisac e carrega exclusivamente o histórico de mensagens trocadas com ele, em ordem cronológica.\n* **Contatos sem Histórico Prévio**: Caso seja um novo passageiro que ainda não possua histórico no Digisac, o sistema informa com clareza que nenhuma mensagem anterior foi registrada, sem exibir conversas de outros clientes.\n* **Atualização Manual**: Você pode clicar em "Atualizar 🔄" no canto superior do histórico de conversas a qualquer momento para buscar novas mensagens enviadas ou recebidas.'
  },
  {
    id: 'origens-lead-modulo',
    modulo: 'cadastros',
    label: '📣 Gestão de Origens de Lead (Canais de Captação)',
    description: 'Como cadastrar, ativar/desativar e gerenciar canais de captação de clientes.',
    details: 'A aba "Origens de Lead" permite que a agência cadastre canais de entrada de forma dinâmica (ex: TikTok, Google Ads, Feiras, WhatsApp, Indicação):\n\n1. **Cadastro com Emojis**: Crie novos canais definindo o nome e selecionando um emoji representativo.\n2. **Ativação / Desativação (Soft-Delete)**: Origens inativas não aparecem na criação de novos orçamentos, mas são preservadas para consulta em orçamentos antigos e relatórios de inteligência.\n3. **Bloqueio de Exclusão Física**: Se uma origem já tiver sido utilizada em orçamentos, o sistema bloqueia sua exclusão permanente para manter a integridade dos dados históricos, sugerindo a desativação.'
  },
  {
    id: 'central-de-cadastros-modulo',
    modulo: 'cadastros',
    label: 'Estrutura da Central de Cadastros (7 Módulos / Navegação Lateral)',
    description: 'Conheça o menu unificado de Cadastros com navegação em barra lateral para administradores.',
    details: 'A Central de Cadastros reúne todas as definições operacionais da agência em 7 módulos organizados na barra lateral (Sidebar):\n\n1. **📦 Tipos de Serviços**: cadastro dinâmico de produtos, cores e campos extras.\n2. **📍 Gestão de Destinos**: cadastro e higienização de cidades e países de viagens.\n3. **💰 Formas de Recebimento**: gestão de opções de pagamento (Pix, Cartão, Dinheiro).\n4. **📣 Origens de Lead**: cadastro dinâmico de canais de captação (WhatsApp, Instagram, Loja, Google, etc.).\n5. **🎯 Campanhas de Vendas**: criação e controle de campanhas internas de incentivo por período.\n6. **🏆 Metas Financeiras**: parametrização de metas (Faturamento Bruto ou Rentabilidade) e faixas de premiação.\n7. **💬 Modelos de Mensagem**: templates para WhatsApp com variáveis reativas, pílulas interativas e histórico Digisac.'
  },
  // ==================== 10. Escala de Funcionários ====================
  {
    id: 'escala-visao-geral',
    modulo: 'escala',
    label: 'Central Administrativa: Escala Mensal da Equipe',
    description: 'Como consultar, filtrar e acompanhar os turnos dos funcionários da agência.',
    details: 'A aba "Escala de Funcionários" no Inbox reúne o planejamento de trabalho da equipe em uma grade dinâmica:\n\n- **Visualização Mensal**: Exibe os dias do mês (1 a 31) com badges coloridos por turno (histórico até 2026: 10-17, 12-19, 14-21, 15-22; a partir de 01/01/2027: 10:00-16:30, 11:00-17:30, 12:00-18:30, 16:30-22:00, além de Folga, Férias, Reunião, F).\n- **Rolagem e Destaque**: A coluna de funcionários é fixada à esquerda enquanto você navega horizontalmente pelos dias. O dia atual recebe destaque automático ("Hoje").\n- **Edição da Gestão**: Administradores podem clicar em qualquer célula para alterar o turno selecionando opções predefinidas ou inserindo horários/observações customizadas.'
  },
  {
    id: 'escala-solicitacoes-troca',
    modulo: 'escala',
    label: 'Solicitações de Troca de Turno e Folga Semanal',
    description: 'Fluxo de aceite duplo e aprovação da gestão no Inbox.',
    details: 'Consultores podem solicitar trocas de horário ou folga pelo sistema:\n\n1. **Troca de Turno (Consultores)**: O consultor A seleciona a data e o colega B com quem deseja trocar. O pedido gera um card no Inbox do colega B.\n2. **Aceite do Colega**: Ao aceitar no PaxFlow, a solicitação avança para o Inbox dos Administradores.\n3. **Aprovação Final da Gestão**: O Administrador aprova a troca com 1 clique, e o PaxFlow atualiza automaticamente os turnos da grade e notifica ambos.'
  },
  {
    id: 'escala-banco-folgas-eventos',
    modulo: 'escala',
    label: 'Banco de Folgas e Agenda de Treinamentos/Eventos',
    description: 'Controle de saldos de folgas compensatórias e compromissos da equipe.',
    details: 'Na parte inferior da tela de Escala, o PaxFlow disponibiliza dois painéis integrados:\n\n- **Banco de Folgas**: Acompanhe o saldo numérico de dias acumulados de cada funcionário com o histórico de justificativas e metas atingidas.\n- **Treinamentos · Coffee · Eventos**: Registre reuniões, treinamentos corporativos e eventos de franqueados especificando a data e o consultor ou equipe responsável.'
  },
  {
    id: 'escala-feriados-plantoes',
    modulo: 'escala',
    label: 'Feriados e Plantões: Automação dos Últimos 3 Feriados',
    description: 'Preenchimento automático a partir da escala e suporte a ajustes manuais pelo gestor.',
    details: 'O card "Feriados" no topo da Central de Escala oferece monitoramento contínuo da distribuição de plantões:\n\n- **Automação Inteligente dos Últimos 3 Feriados Ocorridos**: O sistema calcula dinamicamente os 3 feriados mais recentes que já se concretizaram até a data atual de hoje (ex.: em 04 de novembro exibe 07/09, 12/10 e 02/11, mantendo feriados futuros como 15/11 e 20/11 fora da grade até suas respectivas datas passarem). Preenche automaticamente o status de cada consultor ("Sim" se trabalhou ou "Folga") consultando os turnos reais da escala diária no Supabase.\n- **Sem Trabalho Manual Repetitivo**: Conforme novos feriados ocorrem ou o mês avança, as 3 colunas são recalculadas e populadas automaticamente sem exigir preenchimento manual repetitivo.\n- **Botão Ajustar (Flexibilidade da Gestão)**: Caso haja necessidade de ajustes pontuais, permutas ou exceções, o gestor pode clicar em "Ajustar", marcar/desmarcar os consultores participantes e salvar as alterações com persistência imediata na nuvem.'
  },

  // ==================== 11. Co-piloto de IA & Governança ====================
  {
    id: 'copiloto-visao-geral',
    modulo: 'copiloto',
    label: 'Visão Geral do Co-piloto de IA e Assistência Operacional',
    description: 'Como a Inteligência Artificial auxilia no pós-venda, CRM e sugestão de ações.',
    details: 'O Co-piloto de IA do PaxFlow é o assistente inteligente integrado ao sistema projetado para apoiar consultores e gestores em tarefas de alta produtividade:\n\n1. **Sugestão de Respostas e Comunicação**: Geração de rascunhos inteligentes para mensagens de WhatsApp, e-mails de acompanhamento e lembretes de pré-embarque.\n2. **Triagem e Resumo de Viagens**: Leitura rápida de observações complexas, itinerários e ocorrências de pós-venda para gerar resumos de 1 parágrafo.\n3. **Análise de SLAs e Riscos**: Sinalização preventiva de pendências de passaportes, vistos e prazos limite de reembolsos.'
  },
  {
    id: 'copiloto-ativacao-desativacao',
    modulo: 'copiloto',
    label: 'Ativação e Desativação Global do Co-piloto (Controle do Admin)',
    description: 'Como o administrador da agência pode ligar ou desligar o Co-piloto de IA.',
    details: 'Para atender às preferências de compliance ou custos de cada agência, o Co-piloto possui um controle global de ligar/desligar:\n\n- **Acesso Restrito ao Admin**: Apenas usuários com papel de Administrador (`role === "admin"`) podem visualizar e alterar a chave nas Configurações.\n- **Onde Configurar**: Acesse o menu **Configurações -> aba Geral / Sistema**, localize o card **Recursos & Inteligência Artificial** e altere o botão de alternância (Toggle Switch).\n- **Comportamento quando Desativado (`false`)**: O PaxFlow oculta 100% dos botões, ícones, modais e atalhos de teclado do Co-piloto em toda a interface para todos os usuários da agência.'
  },
  {
    id: 'copiloto-seguranca-monitoramento',
    modulo: 'copiloto',
    label: 'Segurança, Monitoramento de Logs e Proteção de Dados (Privacy & Security)',
    description: 'Garantias de segurança, auditoria de requisições e isolamento de requisições da IA.',
    details: 'A arquitetura do Co-piloto de IA no PaxFlow segue rígidos padrões de segurança e privacidade:\n\n- **Monitoramento e Audit Log de Requisições**: Cada interação com a IA registra uma entrada de log auditável com ID do usuário, timestamp, ID da agência e escopo da solicitação.\n- **Validação de Segurança no Backend**: As Edge Functions e endpoints de IA validam obrigatoriamente a sessão do usuário e o status da chave `copiloto_ativo` no banco de dados. Caso uma agência desative o recurso, qualquer chamada direta é rejeitada com `HTTP 403 Forbidden` no servidor.\n- **Comentários e Sanitização de Código**: Trechos de chamadas à IA possuem marcadores explícitos de auditoria de código (`// SECURITY GUARD: Copiloto feature flag check`). Dados sensíveis de pagamento (como números de cartão de crédito) são higienizados e nunca trafegam para provedores de inteligência artificial.'
  },

  // ==================== 12. Mensageria & Tempo Real ====================
  {
    id: 'realtime-mensageria-instantanea',
    modulo: 'realtime',
    label: 'Recepção de Mensagens e Solicitações de Escala em Tempo Real (< 1s)',
    description: 'Como funciona a sincronização instantânea via WebSockets sem recarregar a página.',
    details: 'O PaxFlow conta com uma infraestrutura de mensageria em tempo real conectada via WebSockets Supabase:\n\n- **Atualização Dinâmica na Inbox**: Quando um colega solicita troca de turno, o administrador responde ou um cliente é atendido no balcão, a notificação surge na Inbox em menos de 1 segundo, sem necessidade de dar F5 ou recarregar a página.\n- **Alerta Sonoro e Toast Flutuante**: A recepção de novos alertas dispara um tom harmônico cortês (Web Audio API) e um Toast no topo da tela indicando o tipo da mensagem.\n- **Desempenho Otimizado**: Consumo zero de dados quando ocioso e reconexão automática em segundo plano.'
  },
  {
    id: 'padronizacao-datas-mensagens',
    modulo: 'realtime',
    label: 'Padronização Global de Datas e Linguagem Cortês',
    description: 'Padrão brasileiro dd/mm/aaaa em todos os alertas, solicitações e relatórios.',
    details: 'Todas as datas no PaxFlow seguem rigorosamente o formato nacional **dd/mm/aaaa** (ex: `30/08/2026` ou `30/08/2026 às 14:30`).\n\n- **Eliminação de Jargões**: Termos técnicos de banco de dados (como `ATENDIMENTO_BALCAO`, `solicitado_fornecedor`, `troca`) são traduzidos automaticamente em português fluido (`Atendimento no Balcão`, `Troca de Turno`, `Aguardando Fornecedor`).'
  },
  {
    id: 'pwa-push-celular-notificacoes',
    modulo: 'realtime',
    label: 'Notificações Push Nativas no Celular (PWA no Android & iOS)',
    description: 'Como receber alertas na tela de bloqueio do celular mesmo com o aplicativo fechado.',
    details: 'O PaxFlow suporta Notificações Push Nativas para celulares (Android e iOS 16.4+):\n\n- **Como Ativar**: Acesse seu perfil (clicando na sua carinha no rodapé da barra lateral) e clique no botão **📱 Notificações no Celular (PWA)** ➔ **Ativar**.\n- **Requisito no iPhone (iOS)**: No Safari do iPhone, toque no botão de Compartilhar e selecione **"Adicionar à Tela de Início"**. Ao abrir o aplicativo pelo ícone da tela inicial, ative as notificações no perfil.\n- **Funcionamento com App Fechado**: O celular vibrará e tocará exibindo a notificação com o ícone do PaxFlow na tela de bloqueio. Ao tocar na notificação, o aplicativo abrirá diretamente na mensagem ou solicitação correspondente.'
  },
  {
    id: 'gestao-viagens-mobile',
    modulo: 'viagens',
    label: 'Navegação e Recursos Nativos no Celular (Gestão Mobile)',
    description: 'Botão flutuante FAB (+ Nova Viagem), compartilhamento nativo e modal full-screen.',
    details: 'A tela de Gestão de Viagens do PaxFlow foi 100% redesenhada para uso fluido em smartphones:\n\n- **Botão Flutuante (FAB)**: No canto inferior direito da tela do celular, o botão circular **`[+ Nova Viagem]`** permite cadastrar novas viagens com o polegar de forma rápida.\n- **Compartilhamento Nativo (`🔗`)**: Toque no ícone de corrente no card da viagem para acionar a folha de compartilhamento nativa do celular (iOS/Android), enviando o itinerário público direto para o cliente via WhatsApp, Telegram ou Mensagem.\n- **Modal Full-Screen no Celular**: O modal de detalhes da viagem ocupa 100% da altura da tela no smartphone com os botões de ação fixados no rodapé para salvamento sem esforço.'
  },
  {
    id: 'como-instalar-app-celular-android-ios',
    modulo: 'realtime',
    label: 'Como Instalar o PaxFlow no Celular (Android & iPhone / iOS)',
    description: 'Guia passo a passo de como adicionar o aplicativo à tela inicial do smartphone sem baixar na loja.',
    details: 'O PaxFlow é um aplicativo Web PWA (Progressive Web App) que não precisa ser baixado pela Google Play Store ou Apple App Store. Ele funciona com visual e velocidade nativos diretamente no seu celular:\n\n📱 **COMO INSTALAR NO IPHONE (iOS - Safari):**\n1. Abra o navegador **Safari** no seu iPhone e acesse a URL do sistema (ex: `https://paxflow.com.br`).\n2. Toque no botão de **Compartilhar** (ícone do quadrado com a seta para cima `⎋` no menu inferior do Safari).\n3. Role a lista de opções para baixo e toque em **"Adicionar à Tela de Início"** (`➕`).\n4. Toque em **"Adicionar"** no canto superior direito.\n5. O ícone do PaxFlow aparecerá na sua tela inicial como um aplicativo nativo!\n\n🤖 **COMO INSTALAR NO ANDROID (Google Chrome / Edge):**\n1. Abra o navegador **Google Chrome** no seu celular Android e acesse o PaxFlow.\n2. Toque no banner automático **"Adicionar PaxFlow à tela inicial"** ou toque no menu de 3 pontinhos (`⋮`) no canto superior direito.\n3. Selecione **"Instalar aplicativo"** ou **"Adicionar à tela inicial"**.\n4. Confirme clicando em **"Instalar"**. Pronto! O PaxFlow aparecerá na sua gaveta de aplicativos e na tela inicial.'
  },
  {
    id: 'alerta-passaporte-validade',
    modulo: 'clientes',
    label: 'Alerta e Gestão de Validade de Passaportes',
    description: 'Regras de antecedência (SLA de 180 dias) para viagem internacional e visto.',
    details: 'Muitos países exigem que o passaporte do passageiro tenha no mínimo 6 meses (180 dias) de validade a partir da data de entrada ou retorno.\n\n- O PaxFlow calcula automaticamente o prazo de expiração do documento cadastrado na ficha do cliente e sinaliza no Inbox e nos cards com alertas visuais amarelos (Atenção) ou vermelhos (Crítico/Vencido).'
  },
  {
    id: 'upload-google-drive',
    modulo: 'clientes',
    label: 'Upload Seguro de Documentos (Google Drive Agência)',
    description: 'Armazenamento seguro e organizado de documentos, passaportes e vouchers.',
    details: 'Os arquivos e anexos de clientes são processados e enviados diretamente para o armazenamento seguro da agência.\n\n- Imagens enviadas passam por compilação e otimização local via Canvas API, garantindo arquivos leves e visualização rápida no Lightbox inline.'
  },
  {
    id: 'importador-pnr-1clique',
    modulo: 'viagens',
    label: '⚡ Importador de PNR e E-mails de Emissão (1-Clique)',
    description: 'Como importar reservas de voos e hotéis colando o e-mail de confirmação da cia aérea ou GDS.',
    details: 'No formulário de inclusão de novos produtos da viagem, clique no botão "⚡ Importar PNR / E-mail". Cole o texto completo da confirmação recebida (Gol, Azul, LATAM, Amadeus, Sabre) e clique em "Processar Dados". O PaxFlow fará a leitura inteligente do Localizador (LOC), Fornecedor e trechos do voo, preenchendo os campos automaticamente sem digitação manual.'
  },
  {
    id: 'documentos-nacionais-risk-score',
    modulo: 'viagens',
    label: '🛡️ Documentos Nacionais (RG/CNH) e Abatimento no Risk Score™',
    description: 'Como os anexos de vouchers e identidades impactam a nota de saúde operacional da viagem.',
    details: 'O PaxFlow Risk Score™ avalia a conformidade documental e logística da viagem em tempo real:\n\n- **Viagens Nacionais e Mercosul**: Passageiros que apresentarem RG ou CNH anexados têm sua conformidade documental validada, sem sofrer penalidades por ausência de passaporte internacional.\n- **Abatimento Automático de Pendências**: Ao anexar vouchers de hotéis, passagens aéreas ou apólices de seguro, o sistema reconhece automaticamente os comprovantes e remove os alertas de pendência de voucher, elevando a nota de saúde operacional da viagem rumo aos 100 pontos.'
  },
  {
    id: 'compartilhamento-whatsapp-documentos',
    modulo: 'viagens',
    label: '💬 Compartilhamento de Vouchers e Ingressos via WhatsApp',
    description: 'Como enviar links seguros de vouchers e bilhetes para o passageiro com 1 clique.',
    details: 'Em cada card de documento anexado na viagem ou no passageiro, você encontra o botão com o ícone do **WhatsApp**:\n\n1. Clique no botão de WhatsApp do documento desejado.\n2. O PaxFlow gera uma mensagem educada e personalizada com o nome do passageiro, a identificação do voucher/ingresso e o link seguro de acesso.\n3. O WhatsApp Web (ou o app no celular) é aberto automaticamente com a conversa pronta para envio com apenas um "Enter".'
  },
  {
    id: 'painel-preditivo-risco',
    modulo: 'processos',
    label: '🚨 Painel Preditivo de Risco de Cancelamento & Churn',
    description: 'Como a inteligência do PaxFlow detecta e previne perda de cotações e problemas no embarque.',
    details: 'Disponível no menu Relatórios (aba "Previsão de Risco & Churn") e no Dashboard. O algoritmo varre o sistema 24/7 e sinaliza:\n- **Risco Comercial**: Orçamentos com leads esfriando por falta de contato (Quente > 48h, Morno > 5d, Frio > 10d), ordenados pelo ticket financeiro.\n- **Risco Operacional**: Viagens prestes a embarcar nos próximos N dias com pendências de conferência de LOC, passaportes a vencer no SLA ou ausência de vouchers.\n- **Ações de 1-Clique**: Cada card de risco possui botões rápidos para disparar mensagens no WhatsApp, agendar lembretes urgentes no Inbox ou abrir a ficha do cliente/viagem.'
  },
  {
    id: 'acoes-massa-clientes',
    modulo: 'clientes',
    label: '🏷️ Seleção e Ações em Massa (Batch Operations)',
    description: 'Como selecionar múltiplos clientes para aplicar tags ou enviar comunicados de uma só vez.',
    details: 'Na página de Clientes, marque a caixa de seleção (checkbox) ao lado de cada cliente desejado. Uma barra de ações flutuante surgirá na parte inferior da tela permitindo aplicar etiquetas/tags em massa (ex: "VIP", "Disney 2027") para todo o grupo de 1 só vez.'
  },
  {
    id: 'trava-alteracoes-nao-salvas',
    modulo: 'processos',
    label: '🛡️ Trava de Segurança para Alterações Não Salvas',
    description: 'Proteção automática contra descarte acidental de formulários em edição.',
    details: 'Ao preencher ou editar fichas de clientes, orçamentos ou viagens, o PaxFlow detecta se houver modificações pendentes. Caso tente fechar o modal ou sair da página sem salvar, o sistema exibirá uma tela de alerta solicitando sua confirmação antes de descartar os dados.'
  },
  {
    id: 'paxflow-next-trip-engine',
    modulo: 'processos',
    label: '🎯 Next Trip Engine™ — Motor Heurístico & Estatístico de Recompra',
    description: 'Central preditiva que monitora o ciclo de vida dos clientes da agência e identifica a janela ideal para nova abordagem comercial com base em 5 vetores matemáticos transparentes.',
    details: 'O **Next Trip Engine™** é a central preditiva do PaxFlow que identifica oportunidades de recompra e reativação comercial na janela ideal de contato, operando sob lógica estatística determinística e auditável (sem caixas pretas ou falsas menções a IA).\n\n### ⚡ Otimização de Performance & Carregamento Sob Demanda:\n- **Janela de Recompra Cirúrgica**: Consultas delimitadas no Supabase (últimos 24 meses para viagens e 12 meses para orçamentos), eliminando o tráfego de dados arcaicos fora da esteira de recompra.\n- **Consultas Enxutas**: Expurgados joins pesados desnecessários com produtos e destinos, economizando banda de rede e reduzindo o tempo de resposta para milissegundos.\n- **Lazy Rendering em Blocos de 20**: A interface exibe os 20 melhores clientes ranqueados com o botão `[ 🔄 Carregar Mais Oportunidades ]`, mantendo a navegação instantânea e fluida.\n\n### ⚡ Ações Comerciais em Lote com Presets:\n- **Seleção Múltipla & Seletor Mestre**: Marque clientes individualmente ou clique em `Selecionar Todos` para manipular oportunidades filtradas em massa.\n- **💬 Roteiro WhatsApp (Texto)**: Gera e faz download de arquivo consolidado com os dados dos passageiros, telefones, destinos recomendados e scripts persuasivos prontos para envio no WhatsApp.\n- **📊 Exportar Planilha (CSV)**: Exporta em 1-toque todos os leads selecionados para importação em CRMs, disparadores ou planilhas de SDR.\n- **📋 Copiar Telefones**: Copia uma lista limpa de contatos sanitizados para transmissões em grupo.\n- **⏸️ Snooze em Bloco (30 Dias)**: Aplica adiamento de 30 dias em lote diretamente no banco de dados (Supabase), limpando a mesa de trabalho sem recorrer a localStorage.\n\n### 🧠 Os 5 Vetores Preditivos (Transparência Total):\n1. **Sazonalidade & Janela Temporal (Até 30 pts)**: Calcula o tempo decorrido desde a última viagem ou cotação. A janela de **10 a 14 meses (~1 ano)** confere pontuação máxima de 30 pts, coincidindo com o ciclo de férias.\n2. **Histórico de Satisfação NPS (Até 25 pts)**: Clientes Promotores (NPS 9 e 10) recebem 25 pts. Clientes neutros (NPS >= 8 ou sem avaliação) recebem pontuação neutra de 15 pts. Clientes Detratores (NPS < 8) são descartados preventivamente para evitar ruídos de relacionamento.\n3. **Perfil de Destino & Passageiros (Até 20 pts)**: Reconhece afinidade com categorias de destino (Europa, Resorts All-Inclusive, Cruzeiros, Disney ou Nacional) e sugere roteiros compatíveis com o histórico familiar do cliente.\n4. **Mês Habitual de Férias (Até 15 pts)**: Concede 15 pts de bônus caso o mês atual ou o mês subsequente coincidam com a época habitual de embarque do cliente.\n5. **Conformidade Operacional & SLA (Até 10 pts)**: Garante 10 pts se o cliente estiver 100% regular, sem reembolsos pendentes ou contestações financeiras abertas.\n\n### 🧭 Radar de Destinos Complementares ("Próximo Passo Natural"):\nO motor mapeia automaticamente o próximo destino ideal para o cliente de acordo com a sua viagem anterior (ex: Disney → Universal Studios & Epic Universe; Paris → Itália Clássica; Cancún → Punta Cana/Aruba; Gramado → Mendoza/Bariloche; Resorts → Bahia/Trancoso), acompanhado de script consultivo persuasivo para o WhatsApp.\n\n### 🔍 Auditoria Individual (Botão 🧠 no Card):\nCada card de oportunidade dispõe de um botão **🧠** que abre o modal de auditoria detalhada, exibindo a pontuação exata atingida pelo cliente em cada um dos 5 vetores.\n\n### 🚫 Governança Defensiva:\n- **Viagem Futura Ativa**: Se o cliente já possui viagem agendada no sistema, ele é automaticamente protegido e não aparece na fila de abordagem.\n- **Orçamento Ativo no Funil**: Clientes com cotações em andamento são preservados para não gerar atendimento concorrente.\n- **Snooze (⏸️)**: Permite adiar a abordagem por 30 dias diretamente no Supabase.\n- **Acesso Irrestrito para Administradores**: Usuários com perfil Admin visualizam a totalidade das oportunidades da agência sem restrição de carteira.'
  },
  {
    id: 'studio-propostas',
    modulo: 'processos',
    label: '✨ PaxFlow Studio™ — Roteiros & Propostas Digitais de Luxo',
    description: 'Central em Split Screen para criação ágil de propostas com Live Preview em tempo real, lâminas de caderno em PDF e aprovação online.',
    details: 'O **PaxFlow Studio™** é a ferramenta de ponta a ponta do PaxFlow para elaboração de propostas comerciais e cadernos de viagem de alto impacto visual e rigor documental.\n\n### 🚀 Recursos & Inovações da Interface:\n1. **Galeria Própria da Agência & Upload de Imagens (NOVO)**: O modal de fotos agora dispõe de duas abas: `🌐 Catálogo Unsplash™` e `📁 Minha Galeria & Upload`. Permite enviar fotos locais do seu computador com compactação automática e inteligente via Canvas API (< 250KB) e armazenar imagens institucionais da agência para reuso em qualquer proposta futura com persistência direta no Supabase.\n2. **Geração em 1-Clique a partir de Orçamento (✨)**: Na tela de Orçamentos, clique em *✨ Criar Proposta no Studio* para gerar instantaneamente uma proposta digital completa com preenchimento automático de cliente, datas, valor e fotografia em alta definição do destino.\n3. **Rastreamento de Leitura em Tempo Real (Viewer Analytics)**: Monitoramento automático de visualizações da proposta pública (`visualizacoes_count` e `ultima_visualizacao_em`), permitindo ao consultor saber quando o cliente está lendo o itinerário para um contato comercial no momento exato.\n4. **Galeria Unsplash™ Resiliente & URL Direta**: Catálogo expandido de fotos de destinos mundiais e nacionais em altíssima resolução com campo para colar links diretos da web.\n5. **Ingestão Inteligente de PDFs de Operadoras**: Motor nativo com `pdfjs-dist` capaz de ler PDFs de bilhetes e reservas (Agaxtur, LATAM NDC, GDS, etc.). Extrai trechos aéreos de ida e volta, horários, voos, passageiros e PNRs reais, montando o itinerário dia a dia de forma automática.\n6. **Máscaras e Padrão Brasileiro**: Todos os campos de data utilizam digitação direta e máscara `DD/MM/AAAA` (com conversão transparente para ISO), e o campo de valor monetário adota separador decimal por vírgula no padrão brasileiro (`R$ 1.234,56`), prevenindo erros de digitação de centavos.\n7. **Customização de Branding / Tagline**: Altere livremente o título da capa (padrão *"PAXFLOW LUXURY TRAVEL"*) para o nome da sua agência, slogan ou título de campanha exclusiva, refletindo instantaneamente no Live Preview, Proposta Pública e Caderno PDF.\n8. **Card do Consultor Dedicado**: Vincule o consultor responsável pela proposta com auto-preenchimento de foto/avatar, cargo e botões de ação rápida com 1-toque direcionando para os canais institucionais oficiais da loja.\n9. **Modo Split Screen (Tela Dividida)**: Editor estruturado à esquerda e **Live Preview em Tempo Real** à direita. Qualquer alteração em dados do passageiro, capa ou atividades reflete imediatamente na proposta visual de luxo, sem refresh e sem perda de foco do teclado.\n10. **Controles de Visualização (Desktop & Mobile)**: Alterne no topo do Live Preview entre a visão de tela cheia ou o simulador de smartphone para garantir uma experiência perfeita ao cliente.\n11. **Barra Inferior Fixa & Atalho [Ctrl+S]**: Barra sempre visível no rodapé com indicador de status em tempo real, botão em destaque para salvar, impressão de Caderno PDF, cópia do Link do Cliente e efetivação direta em viagem confirmada.\n12. **Gaveta Lateral de Propostas (Drawer)**: Acesso instantâneo a todas as propostas salvas na agência com busca rápida por cliente ou destino pelo botão **Minhas Propostas**.\n14. **Aprovação Online & Ciclo Automático de Venda**: Quando o cliente clica em "Confirmar e Aprovar Viagem" no link público, o PaxFlow registra o aceite formal (IP, documento, navegador e timestamp) e executa automaticamente o fluxo completo da agência:\n    - **Cria a Viagem Confirmada**: Gera a viagem diretamente na operação (`status: confirmada`) com destino, datas e cliente vinculado;\n    - **Move o Orçamento no Kanban**: Atualiza o orçamento de origem para o estágio de *Venda Fechada (CONCLUÍDO / ACEITO)*;\n    - **Alerta no Inbox & Web Push**: Cria um lembrete comemorativo no Inbox do consultor e envia uma notificação Web Push instantânea no dispositivo do consultor;\n    - **Atualiza a Proposta**: Marca a proposta como *EFETIVADA* com schema oficial no banco de dados.\n15. **Persistência Estruturada no Banco de Dados (Supabase)**: Salvamento contínuo com schema relacional oficial, auditoria transacional e tipagem estrita no Supabase.'
  },
  {
    id: 'lead-aging-quick-actions',
    modulo: 'orcamentos',
    label: '⏱️ Lead Aging e Menu de Ações Rápidas (⋮) nos Cards',
    description: 'Como identificar leads estagnados por tempo na etapa e realizar ações de 1-toque no card.',
    details: 'O Kanban de Orçamentos traz dois recursos para elevar a produtividade comercial:\n\n- **Lead Aging (Tempo na Etapa)**: Badges visuais calculam os dias corridos em que a oportunidade permanece no estágio atual: 🟢 **Recente** (até 2 dias), 🟡 **Moderado** (3 a 5 dias) e 🔴 **Crítico** (mais de 5 dias parado, com efeito pulsante).\n- **Menu de Ações Rápidas (⋮)**: No topo direito de cada card, o botão de três pontinhos abre um menu de atalhos rápidos: alteração de temperatura com 1-toque (🔥 Quente, ⚡ Normal, ❄️ Frio), disparo direto de WhatsApp, agendamento de lembrete automático para daqui a 2 dias e visualização de notas.'
  },
  {
    id: 'abas-status-reembolsos',
    modulo: 'reembolsos',
    label: '📊 Abas de Status com Contadores Dinâmicos em Reembolsos',
    description: 'Como filtrar processos de cancelamento e acompanhar volumetrias por etapa com 1-clique.',
    details: 'A Central de Reembolsos conta com uma barra superior de abas dinâmicas que exibem a contagem em tempo real de cada estágio operacional:\n\n- **Todos (N)**: Visão consolidada de todas as solicitações da agência.\n- **⏳ Solicitados (N)**: Processos em abertura ou aguardando resposta inicial do fornecedor.\n- **🔍 Em Análise (N)**: Processos sob auditoria de tarifas, no-show ou multas de contrato.\n- **✅ Aprovados / Pagos (N)**: Reembolsos autorizados e liquidados financeiramente.\n- **❌ Recusados / Cancelados (N)**: Processos indeferidos ou cancelados.\n\nBasta clicar na aba desejada para filtrar a tabela instantaneamente, com suporte conjunto à barra de pesquisa em tempo real.'
  },
  {
    id: 'studio-sync-scroll',
    modulo: 'processos',
    label: '🔄 Sync Scroll Espelhado no PaxFlow Studio™',
    description: 'Rolagem sincronizada e suave entre o editor estruturado e o Live Preview em tempo real.',
    details: 'Ao editar roteiros no PaxFlow Studio™ em telas amplas (desktop), o container do **Live Preview** espelha automaticamente a rolagem vertical da coluna de edição.\n\nConforme você rola a página para baixo para cadastrar o Dia 2, Dia 3 ou novos serviços, a prévia visual acompanha a mesma proporção de rolagem, permitindo inspecionar o resultado visual do caderno sem precisar alternar o foco manualmente.'
  },
  {
    id: 'drag-drop-vouchers-produtos',
    modulo: 'viagens',
    label: '📂 Drag & Drop de Vouchers Diretamente sobre o Produto',
    description: 'Como anexar bilhetes, apólices e confirmações arrastando arquivos sobre os cards de serviços.',
    details: 'No modal de edição e gestão de produtos da viagem, você pode anexar documentos de forma imediata:\n\n1. Arraste qualquer arquivo PDF ou imagem do seu computador diretamente para o card do produto correspondente.\n2. O card exibirá uma borda tracejada em destaque índigo confirmando a zona de soltura.\n3. Ao soltar o arquivo, o PaxFlow abre imediatamente a janela de identificação com o produto e o passageiro pré-vinculados, permitindo salvar o voucher no Google Drive em 1-toque.'
  },
  {
    id: 'atalho-ctrl-enter',
    modulo: 'geral',
    label: '⌨️ Atalho Universal [Ctrl + Enter] para Envio Rápido',
    description: 'Economize tempo enviando comentários, mensagens da inbox, notas e salvando formulários pelo teclado.',
    details: 'Em qualquer campo de texto ou formulário de notas e mensagens do PaxFlow, utilize o atalho de teclado:\n\n- **Windows/Linux**: `Ctrl + Enter`\n- **macOS**: `Cmd + Enter`\n\nDisponível na **Caixa de Comentários** (produtos, orçamentos e viagens), no modal de **Nova Mensagem da Inbox**, nos **Detalhes de Orçamento** e no formulário de **Edição de Viagem**.'
  },
  {
    id: 'completude-cadastral-cliente',
    modulo: 'clientes',
    label: '📊 Barra de Completude Cadastral (Profile Completeness)',
    description: 'Auditoria proativa de dados e documentos dos viajantes com checklist de pendências.',
    details: 'Na Ficha do Cliente, um indicador visual exibe o percentual de preenchimento dos dados cadastrais:\n\n- 🔴 **< 50% (Baixo)**: Faltam dados essenciais como documento ou telefone.\n- 🟡 **50% a 79% (Médio)**: Contatos básicos preenchidos, mas faltam dados como passaporte ou data de nascimento.\n- 🟢 **80%+ (Alto/Completo)**: Ficha com governança completa pronta para emissão internacional.\n\nPasse o mouse sobre o badge para visualizar a lista detalhada do que já foi concluído e quais itens estão pendentes de preenchimento.'
  },
  {
    id: 'customer-360-timeline',
    modulo: 'clientes',
    label: '⏱️ Linha do Tempo Unificada do Cliente (Customer 360°)',
    description: 'Histórico cronológico completo com todas as interações, orçamentos, viagens e documentos do passageiro.',
    details: 'Na Ficha do Cliente, acesse a aba **Linha do Tempo 360°** para visualizar a jornada completa do viajante com a agência em ordem cronológica reversa:\n\n- 👤 **Cadastro Inicial**: Data de entrada do cliente na base.\n- 📋 **Orçamentos Criados**: Propostas solicitadas e status de negociação.\n- ✈️ **Viagens Operacionais**: Vendas confirmadas, localizadores (LOCs) e valores.\n- 🪪 **Documentos Anexados**: Passaportes, vistos e vouchers arquivados no Google Drive.\n- ⭐ **Avaliações NPS**: Notas e depoimentos recebidos no pós-viagem.'
  },
  {
    id: 'wizard-conversao-orcamento',
    modulo: 'orcamentos',
    label: '🏆 Mini-Wizard de Conversão de Orçamento em Viagem',
    description: 'Assistente passo a passo em 2 etapas intuitivas para formalização de vendas e emissão operacional.',
    details: 'Ao clicar em **Vender 🏆** no card de orçamento em fase "Aguardando", o assistente passo a passo divide o processo em 2 etapas guiadas:\n\n1. **Passo 1 — Validação do Passageiro**: Valida e formata nome, e-mail, telefone/WhatsApp, CPF/CNPJ com máscara e data de nascimento.\n2. **Passo 2 — Dados de Roteiro & Finanças**: Define destino com busca inteligente, datas de embarque/retorno, valor da venda e notas operacionais (ou vinculação a viagem existente).\n\nAo concluir, a ficha única do passageiro e a viagem são emitidas automaticamente no sistema com zero retrabalho.'
  },
  {
    id: 'studio-reordenacao-dias',
    modulo: 'processos',
    label: '🗺️ Reordenação Drag & Drop de Dias do Roteiro no Studio',
    description: 'Como reorganizar a sequência dos dias de viagem arrastando os blocos pelo mouse.',
    details: 'No editor do **PaxFlow Studio™**, cada bloco de dia do itinerário conta com uma alça de arraste (`⋮⋮`):\n\n1. Clique e segure na alça do dia que deseja mover (ex: Dia 3).\n2. Arraste até a nova posição desejada (ex: antes do Dia 1) e solte.\n3. O PaxFlow renumera automaticamente todos os dias sequencialmente (`diaNumero`), mantendo todas as atividades e refletindo a nova ordem no Live Preview em tempo real.'
  },
  {
    id: 'swipe-actions-mobile',
    modulo: 'dashboard',
    label: '📱 Gestos de Deslizar nos Cards Mobile (Swipe Actions)',
    description: 'Atalhos por gestos nativos de toque para atendimento rápido no smartphone.',
    details: 'Ao acessar o PaxFlow no celular ou tablet, utilize gestos de toque sobre os cards de viagens:\n\n- 👉 **Deslizar para a Direita**: Abre imediatamente o atalho de mensagem de WhatsApp para o passageiro.\n- 👈 **Deslizar para a Esquerda**: Abre a gaveta de detalhes completos da viagem operacional.'
  },
  {
    id: 'conciliacao-bancaria',
    modulo: 'conciliacao',
    label: '🪙 Visão Geral da Conciliação Bancária N:N (FinRecon™)',
    description: 'Casamento N:N de extratos e lançamentos manuais com vendas (Cliente & Comissão), taxas e fechamento mensal.',
    details: 'O módulo **PaxFlow FinRecon™ N:N** substitui planilhas manuais ao conciliar entradas bancárias com vendas executadas (`VIA-XXXX`), além de despesas de contas a pagar:\n\n- 📁 **Importação Especializada + Antiduplicidade**: Suporte nativo para **Santander (`.xlsx`)**, **XP (`.csv`)**, **Getnet (`.csv`)**, **OFX** e **PDF**, vinculados obrigatoriamente às contas oficiais (`fin_contas_bancarias`) com bloqueio automático de lançamentos duplicados.\n- ➕ **Lançamento Manual**: Registre entradas avulsas com data, valor, conta, tipo de origem e pagador.\n- 🔗 **Relacionamento N:N Bidirecional + Busca Remota**: Uma venda pode receber N entradas parciais e 1 depósito em lote pode ser rateado em N vendas, com busca remota por viagens antigas, campo dedicado para **Taxa / Retenção** e estorno cirúrgico unitário.\n- 📊 **Dois Medidores Apartados (`Vendas × Banco`)**: Separa **Medidor 1 — Recebimento Cliente (Agência)** (calculado apenas sobre Formas de Recebimento marcadas como *Entra no banco*) do **Medidor 2 — Comissão / Repasse Operadora**. Também visível em modo somente leitura dentro da viagem para a equipe financeira.\n- 🏷️ **Categorias Gerenciáveis & Aguardando Venda**: Classifique entradas que ainda não tiveram a venda liberada no PaxFlow ou repasses consolidados da Getnet.\n- 🔒 **Permissões, Filtro de Período & Reabertura de Mês**: Movimentação restrita aos usuários autorizados, filtro por período/competência e fechamento contábil com cálculo real de totais e opção auditável de **Reabrir Mês**.'
  },
  {
    id: 'importar-extrato-bancario',
    modulo: 'conciliacao',
    label: '📥 Como Importar Extratos Bancários (OFX, CSV e PDF)',
    description: 'Passo a passo para baixar e enviar o extrato do Internet Banking para o PaxFlow.',
    details: '1. Acesse seu banco online (Santander, XP Empresas, Itaú, Bradesco, Inter, etc.) e exporte o extrato no formato **OFX**, **CSV** ou baixe o **PDF** da conta corrente/digital PJ.\n2. No PaxFlow, acesse **Conciliação** no menu lateral e clique em **📁 Importar Extrato**.\n3. Selecione o banco de origem (ex: XP Empresas, Santander, Itaú, Cora) e arraste o arquivo para a área de upload.\n4. O motor FinRecon™ fará o mapeamento automático das colunas de data, histórico, documento e valor monetário, apresentando a prévia com o total de entradas e saídas antes de gravar no banco de dados com resiliência nativa a variações de schema e arquivamento seguro no Storage.'
  },

  {
    id: 'justificar-entradas-bancarias',
    modulo: 'conciliacao',
    label: '🏷️ Justificar Entradas e Saídas Não Operacionais',
    description: 'Como classificar aportes de sócios, rendimentos de investimentos e transferências entre contas.',
    details: 'Nem toda entrada no banco é oriunda de vendas de viagens:\n\n1. Na aba **Pendentes no Extrato**, clique no botão **🏷️ (Justificar)** ao lado do lançamento.\n2. Escolha a categoria correspondente: *Aporte de Capital*, *Rendimento de Aplicação*, *Transferência entre Contas*, *Empréstimo* ou *Estorno de Fornecedor*.\n3. Insira uma breve observação explicativa e salve. O lançamento será conciliado e computado no saldo resolvido da agência.'
  },
  {
    id: 'relatorio-desistencias-orcamento',
    modulo: 'clientes',
    label: '📉 Desistências: Acesso Direto a Orçamentos, WhatsApp & Reabertura',
    description: 'Acesso imediato ao orçamento com abertura sobreposta sem travamentos, interação completa e fechamento por Esc, botão Fechar ou clique fora.',
    details: 'Na aba **Desistências e Perdas** do módulo de Relatórios:\n\n- **Link Clicável & Botão 📄 Orçamento**: Clique sobre o nome do cliente ou no botão de orçamento para abrir instantaneamente o modal completo da proposta em modo sobreposto, sem perder os filtros ou a posição da tela. O modal opera com escopo isolado e controle ativo de ponteiro, permitindo interagir livremente com anotações, histórico, campos de destino, uploads e status. Você pode fechar o modal a qualquer momento clicando no botão **Fechar**, no botão **✕**, no fundo escuro da tela ou pressionando a tecla **Esc**.\n- **Falamos c/ Cliente (Check Exclusivo Gestores/Admins)**: Permite que administradores registrem se a agência realizou contato ativo com o cliente desistente, gravando data/hora e autor com tooltip explicativo.\n- **Botão 🔄 Reabrir**: Permite reabrir o orçamento diretamente da tabela ou de dentro do modal com inserção opcional de motivo, movendo o card de volta para a etapa **Solicitado** e preservando todo o histórico anterior.\n- **Botão 💬 WhatsApp**: Abre a tela de conversa no Digisac com o passageiro em modo de visualização e controle.'
  },
  {
    id: 'orcamentos-reabertura-historico',
    modulo: 'orcamentos',
    label: '🔄 Reabertura de Orçamentos Desistidos',
    description: 'Como reativar um orçamento perdido de volta para a etapa Solicitado mantendo o histórico de negociação.',
    details: 'Quando um cliente que havia desistido retoma o interesse na viagem:\n\n1. Localize o card de desistência no Kanban (coluna Concluído), no Modal de Detalhes ou no Relatório de Desistências.\n2. Clique no botão **🔄 Reabrir Orçamento**.\n3. Opcionalmente, informe o motivo da reabertura (ex: *"Cliente decidiu remarcar a viagem para o segundo semestre"*).\n4. O PaxFlow moverá o orçamento de volta para a etapa **Solicitado**, limpando o sub-status de desistência e registrando no histórico e nos comentários da proposta a data, a hora, o autor e a justificativa.'
  },
  {
    id: 'orcamentos-check-contato-desistencia',
    modulo: 'orcamentos',
    label: '🛡️ Gestão de Desistências: Check de Contato do Gestor',
    description: 'Controle de auditoria restrito a administradores para checar se a equipe falou com o cliente.',
    details: 'Nos cards de desistência do Kanban, no Modal de Detalhes e na tabela de Relatórios:\n\n- **Exclusividade Admin**: Apenas usuários com perfil de Administrador podem marcar e desmarcar a confirmação *"Falamos c/ Cliente"*.\n- **Transparência Operacional**: Usuários consultores visualizam o status da verificação (`✅ Sim` ou `⏳ Pendente`) de forma transparente.\n- **Rastreabilidade**: Ao passar o cursor sobre a verificação, o sistema exibe quando e quem realizou a conferência do contato.'
  },
  {
    id: 'relatorios-alta-performance-cache',
    modulo: 'clientes',
    label: '⚡ Relatórios: Carregamento Ultrarrápido por Competência & Cache em Memória',
    description: 'Como funciona a aceleração de dados por período e o cache inteligente de relatórios.',
    details: 'Para garantir que agências com anos de histórico abram seus relatórios em fração de segundo sem travar o navegador, o PaxFlow adota arquitetura de alta velocidade:\n\n1. **Corte Temporal de Competência**: Ao entrar na tela, o sistema requisita apenas os dados relevantes da competência atual (ano corrente e últimos meses), sem baixar gigabytes de informações históricas arquivadas.\n2. **Cache em Memória Instantâneo**: Filtros aplicados dentro da janela já carregada (ex: alternar entre semanas ou meses recentes) são calculados localmente em menos de 10ms, sem nova ida ao servidor.\n3. **Carga Sob Demanda para Períodos Antigos**: Caso selecione um período de anos anteriores para auditoria, o sistema detecta a necessidade e busca cirurgicamente apenas o intervalo solicitado.\n4. **Desacoplamento Inteligente**: Alertas e lembretes pesados só são consultados se você acessar as abas operacionais correspondentes, liberando as abas comerciais e financeiras para carregarem instantaneamente.'
  },
  {
    id: 'relatorios-menu-lateral-retratil',
    modulo: 'clientes',
    label: '📊 Relatórios: Menu Lateral Retrátil, Área Expandida & Navegação Mobile',
    description: 'Como alternar entre o menu completo, a mini-barra compacta e usar o seletor rápido agrupado no celular.',
    details: 'Para garantir máxima legibilidade em tabelas de auditoria, embarques e gráficos gerenciais, o módulo de Relatórios conta com navegação adaptativa inteligente:\n\n- **Navegação Responsiva Mobile**: Em smartphones e dispositivos móveis, as barras verticais são ocultadas automaticamente para evitar espaços vazios na tela. Um seletor de topo moderno (`h-[42px]`) com categorias agrupadas permite alternar para qualquer relatório com apenas 1 toque, mantendo os dados e gráficos visíveis na primeira dobra.\n- **Botão de Colapso `[ ❮ ]` / `[ ❯ ]` no Desktop**: Localizado no topo da barra lateral de relatórios. Com um clique, recolhe a barra lateral para o modo mini-barra (`w-16`) ou expande de volta para o menu completo (`w-64`).\n- **Modo Mini-Barra com Ícones & Tooltips**: No modo recolhido, o menu exibe os ícones representativos de cada relatório com separadores sutis entre os 4 grupos (Gestão Comercial, Financeiro, Operações e Equipe). Ao passar o mouse sobre qualquer ícone, um balão (tooltip) exibe o nome do grupo e o relatório correspondente.\n- **Área de Dados com Expansão Automática**: Ao recolher a barra lateral, a área do relatório ativo ganha automaticamente mais de 220px a 400px de largura horizontal livre (`flex-1 min-w-0`), acomodando tabelas volumosas e dashboards sem exigir rolagem horizontal.'
  },
  {
    id: 'relatorio-embarques-ergonomia-acoes',
    modulo: 'clientes',
    label: '✈️ Embarques: Arquitetura Enxuta com LOC e Primeiro Nome',
    description: 'Tabela fluida com Código LOC, primeiro nome do consultor, destino e trecho unificados e ações rápidas.',
    details: 'Na aba **Embarques e Trechos de Voo** do módulo de Relatórios:\n\n- **Zero Scroll Horizontal & Máxima Leitura**: Tabela em 7 colunas perfeitamente balanceadas (`Data`, `Passageiro`, `Destino & Trecho`, `Código (LOC)`, `Consultor`, `Contato` e `Ações`).\n- **Primeiro Nome do Consultor**: Identificação direta e elegante pelo primeiro nome (ex: `Eduardo`, `Rafael`), garantindo clareza sem poluição visual.\n- **Código (LOC) Fidedigno ao Produto Aéreo**: Exibição rigorosa do localizador (`codigo_reserva`) cadastrado diretamente nos produtos aéreos da viagem, priorizando o código real do bilhete emitido na companhia aérea para cada trecho.\n- **Destino e Trecho Unificados**: Exibe o destino em destaque com o trecho limpo logo abaixo (ex: `✈️ Ida` ou `✈️ Volta`), sem termos redundantes.\n- **Alerta 🚨 Integrado**: Notificações programadas aparecem como um ícone interativo discreto ao lado do passageiro.\n- **Navegação em 1-Clique**: Clicar no nome do passageiro ou no destino abre imediatamente a ficha detalhada da venda, além dos botões rápidos de ação (`🔍 Detalhes`, `📄 Orçamento` e `💬 WhatsApp`).'
  },
  {
    id: 'fechamento-conciliacao-e-resiliencia-produtos',
    modulo: 'financeiro',
    label: '📊 Conciliação de Fechamento & Catálogo Resiliente de Produtos',
    description: 'Como funciona a conciliação entre Relatórios Gerenciais, Painel Operacional e os Tipos de Produtos.',
    details: 'Para garantir total transparência no fechamento contábil e operacional:\n\n- **Competência Contábil Estrita (`data_financeiro`)**: Os Relatórios de Faturamento e Auditoria consideram com exclusividade a `data_financeiro` como critério contábil de competência. Viagens sem data financeira não são empurradas para relatórios por aproximação.\n- **Painel Operacional vs. Relatórios**: No Painel Operacional de Viagens, o filtro por período permite escolher `Data Fin`, `Data Ida` ou `Data Volta`. Ao aplicar `Data Fin`, a lista exibe exatamente as viagens fechadas no intervalo contábil, permitindo exportar o CSV em 1-clique para bater item a item com o fechamento manual do consultor.\n- **Catálogo Resiliente de Tipos de Serviço**: O formulário de Adicionar Produto conta com proteção resiliente contra oscilações de banco de dados ou bloqueios de RLS, garantindo que o catálogo oficial de serviços (Aéreo Facial, Aéreo Operadora, Hotel, Carro, Seguro, Transfer, Cruzeiro, etc.) esteja sempre disponível para preenchimento imediato.\n- **Envio de WhatsApp Resiliente**: Caso o navegador bloqueie a chamada de API de integrações externas como Digisac por políticas de CORS, o PaxFlow aciona automaticamente o link oficial do WhatsApp Web com a mensagem preenchida, concedendo o XP e garantindo o contato com o passageiro sem falhas.'
  },
  {
    id: 'lembretes-descricao-detalhada',
    modulo: 'processos',
    label: '🔔 Lembretes: Campo de Descrição & Nome Fidedigno',
    description: 'Como detalhar os motivos dos lembretes e identificar com precisão os passageiros titulares.',
    details: 'No Mission Control e modais de agendamento:\n\n- **Campo de Descrição**: Permite inserir textos explicativos detalhando a ação a ser realizada (ex: "Confirmar assentos marcados e enviar voucher atualizado").\n- **Resolução de Nome Fidedigna**: O sistema localiza o nome real e completo do passageiro vinculado à viagem ou orçamento, eliminando nomenclaturas genéricas (como "CLIENTE VIAGEM").'
  },
  {
    id: 'push-notificacoes-seguranca',
    modulo: 'realtime',
    label: '📱 Notificações Push Server-Side & Ativação sob Demanda',
    description: 'Como funciona o recebimento seguro de notificações em segundo plano no celular e computador.',
    details: 'O PaxFlow utiliza arquitetura de Web Push moderna e server-side:\n\n- **Ativação Não Intrusiva**: O aplicativo não dispara popups intrusivos ao entrar no sistema. Você pode ativar voluntariamente suas notificações no seu perfil ou nas configurações.\n- **Disparo Seguro Server-Side**: O despacho de alertas é processado de forma criptografada diretamente pelas Edge Functions do Supabase com validação de token JWT, sem expor chaves privadas no seu navegador.\n- **Sincronização em Segundo Plano**: Se você já concedeu permissão de notificações em um dispositivo, o PaxFlow sincroniza silenciosamente seu usuário ao fazer login.'
  },
  {
    id: 'viagens-exclusao-cascata',
    modulo: 'viagens',
    label: '🗑️ Exclusão de Viagens em Cascata & Gestão de Pendências',
    description: 'Como administradores podem remover viagens operacionais com integridade atômica.',
    details: 'Ao excluir uma viagem no Dashboard operacional (ação restrita a Administradores):\n\n- **Limpeza Ordenada em Cascata**: O motor do PaxFlow remove automaticamente todas as entidades vinculadas à viagem (comentários, notificações, lembretes, reembolsos, pesquisas NPS, tarefas e produtos/serviços).\n- **Proteção contra Violações de Vínculo**: Caso existam dependências operacionais ou financeiras bloqueantes no Supabase, o sistema emite um aviso claro ao operador, preservando a integridade contábil da agência.'
  },
  {
    id: 'agregacao-produtos-viagem-segura',
    modulo: 'orcamentos',
    label: '📦 Agregação de Produtos & Junção Segura de Viagens',
    description: 'Regras de integridade contábil, trava de segurança para Pós-Venda e detalhamento de margem.',
    details: 'Ao fechar um orçamento ou vincular uma nova venda a um passageiro que já possui viagens cadastradas no PaxFlow:\n\n1. **Trava de Segurança Financeira**: Viagens que já avançaram para a etapa **Pós-Venda** ou que possuem conferência financeira/processos concluída **NÃO podem receber produtos adicionais**. Nesses casos, a opção de vinculação é bloqueada com badge explicativo (`🔒 Financeiro Fechado / Pós-Venda`), forçando a criação de uma nova viagem independente para preservar a competência fiscal e a data do faturamento original.\n2. **Detalhamento Financeiro Mandatório**: Em viagens elegíveis em aberto, o consultor preenche os dados completos do produto agregado (Tipo, Fornecedor, Localizador, Tarifa, Taxa, Comissão, Markup/RAV e Data do Serviço), garantindo que nenhum item entre com margem zerada ou descaracterizada.\n3. **Sincronização e Formas de Pagamento**: O valor total da viagem é recalculado e atualizado de forma atômica pela soma real dos produtos, e o consultor é orientado a registrar a nova condição de pagamento/parcelamento nos detalhes da viagem.'
  },
  {
    id: 'viagem-divisao-parceria',
    modulo: 'viagens',
    label: '🤝 Divisão de Viagens & Comissões entre Consultores (Parcerias & RAV Customizada)',
    description: 'Como funciona o rateio de vendas, comissões, metas e regras exclusivas de RAV entre consultores.',
    details: 'Muitas vezes, uma venda ou operação de viagem é realizada em conjunto por dois ou mais consultores (ex: um prospecta e o outro emite o aéreo):\n\n1. **Soma Rígida Obrigatória de 100,00% (Venda & RAV)**: O sistema exige e valida que tanto a soma das fatias de Venda quanto a soma das fatias de RAV fechem exatamente em 100,00%, com barras visuais em tempo real.\n2. **Rateio Independente de RAV (Aéreo)**: Cada consultor possui campos lado a lado para `% Venda` e `% RAV`. Isso permite casos onde a venda é dividida 50/50, mas a RAV do aéreo é atribuída 100% ao emissor (ex: Rafael) e 0% ao parceiro (ex: Guto). No cálculo de metas e lucro, a receita líquida da RAV segue a fatia da RAV e as demais comissões seguem a fatia da venda.\n3. **Incremento Amigável de 1% em 1%**: Os campos numéricos pulam de 1 em 1 por cento ao usar as setas de ajuste, agilizando o preenchimento diário.\n4. **Atalhos Rápidos de 1-Clique**: O modal conta com botões rápidos como `50/50`, `80/20`, `70/30`, `[⚡ Igualar RAV à Venda]` e `[✈️ RAV 100% Titular]`.\n5. **Rateio Proporcional no Dashboard & Barra de Resumo**: Viagens com parceria aparecem no Kanban e na tabela de ambos os consultores. Quando a visualização estiver no contexto de um consultor específico, o Total de Vendas, Rentabilidade, Markup e especialmente a **RAV** são rateados pela respectiva porcentagem dele, sem somar o valor integral 100% para os dois consultores. A linha da tabela e os cards mobile indicam a cota atribuída (ex: `(50%)` ou `(100% RAV)`).\n6. **Consistência Contábil Sem Duplicação**: No consolidado da agência, o faturamento conta apenas 1 vez (100%). Nos relatórios individuais e metas, as comissões e fatias de vendas são ponderadas proporcionalmente.'
  },
  {
    id: 'viagem-divisao-trava-conferencia',
    modulo: 'viagens',
    label: '🔒 Governança & Trava Pós-Conferência na Divisão de Vendas',
    description: 'Proteção contra alterações indevidas de comissões após a conferência financeira da viagem.',
    details: 'Para proteger a contabilidade da agência e evitar alterações arbitrárias de comissão:\n\n1. **Trava Automática de Auditoria**: Assim que o processo da viagem ou seus LOCs financeiros são marcados como **Conferidos** por um administrador, a divisão de vendas é automaticamente trancada com ícone de cadeado (`🔒 Divisão Bloqueada`).\n2. **Privilégio Exclusivo de Administrador**: Consultores comuns não conseguem alterar as porcentagens de uma viagem conferida. Apenas usuários com perfil de **Administrador** têm permissão para reabrir ou reajustar a divisão.\n3. **Abertura na Venda ou a Qualquer Momento**: A parceria pode ser definida no fechamento do orçamento (marcando "Venda em parceria") ou a qualquer momento nos detalhes da viagem pelo botão `🤝 Dividir Venda` no cabeçalho.'
  },
  {
    id: 'reembolsos-performance-slas',
    modulo: 'viagens',
    label: '⚡ Alta Performance & Cronômetro de SLAs na Central de Reembolsos',
    description: 'Como a Central de Reembolsos abre em milissegundos com paralelismo e atualizações instantâneas.',
    details: 'A Central de Reembolsos adota arquitetura de alta performance:\n\n1. **Paralelização de Consultas**: Os protocolos de reembolso e viagens órfãs são obtidos simultaneamente em uma única viagem de rede via `Promise.all`.\n2. **Mutações Cirúrgicas em Memória**: Ao alterar status de tratativa ou excluir processos, a interface é atualizada instantaneamente sem recarregar o banco de dados.\n3. **Cronômetro de SLA Suave (30s)**: A contagem de tempo decorrido roda em ciclos suaves a cada 30 segundos, economizando processamento e bateria em notebooks.'
  },
  {
    id: 'conciliacao-performance-smart-match',
    modulo: 'financeiro',
    label: '⚡ Alta Performance & Smart Match Indexado na Conciliação Bancária',
    description: 'Como o módulo de conciliação processa extratos e sugere correspondências instantaneamente.',
    details: 'A Conciliação Bancária opera com alta eficiência através de dois pilares:\n\n1. **Delimitação Temporal Inteligente**: Busca apenas recebimentos e contas a pagar dentro da janela do extrato analisado (+/- 45 dias) ou últimos 90 dias, sem varrer todo o histórico da agência.\n2. **Smart Match Indexado O(1)**: O algoritmo de pareamento agrupa pendências por valores arredondados em memória, comparando transações apenas contra candidatos potenciais e calculando scores em milissegundos.\n3. **Casamento 1-Clique em Memória**: Ao aceitar sugestões de Smart Match, a transação é conciliada no Supabase e atualizada de imediato na tela sem recarregar a página.'
  },
  {
    id: 'painel-comercial-performance-competencias',
    modulo: 'clientes',
    label: '⚡ Alta Performance & Janela de Competência no Painel Comercial',
    description: 'Como o Painel Comercial abre instantaneamente operando na competência ativa ou período sob demanda.',
    details: 'O Painel Comercial conta com arquitetura de alta performance concebida para carregamento em menos de 400ms:\n\n1. **Competência Padrão no Mês Vigente**: Ao abrir a tela, o sistema consulta diretamente no banco apenas os orçamentos e viagens criados ou faturados no mês atual, eliminando o tráfego de toda a base histórica da agência.\n2. **Projeção Cirúrgica de Colunas**: Apenas as colunas essenciais para o funil, conversão e métricas financeiras são baixadas, expurgando regras tarifárias, textos longos, propostas pesadas e descrições desnecessárias.\n3. **Carga Sob Demanda de Períodos**: Ao trocar o seletor rápido no topo para "Últimos 30 Dias", "Últimos 90 Dias", "Ano Atual" ou "Todo o Período", o PaxFlow dispara a consulta cirúrgica do intervalo selecionado sem travar a interface.\n4. **Deduções e Pagamentos Focados**: Descontos e prejuízos que afetam o faturamento são apurados exclusivamente para as viagens do período ativo, economizando banda e processamento.'
  },
  {
    id: 'relatorios-rateio-parcerias',
    modulo: 'clientes',
    label: '📊 Rateio de Parcerias e RAV no Módulo de Relatórios e Dashboard Comercial',
    description: 'Como o PaxFlow apura as fatias de consultores e a taxa de RAV nas visões analíticas.',
    details: 'Nos relatórios gerenciais e no painel comercial, a contabilidade das vendas em parceria funciona com precisão matemática rigorosa:\n\n1. **Inclusão Automática para Não-Administradores**: Quando um consultor acessa o sistema, ele visualiza tanto as viagens em que é o titular quanto aquelas em que foi cadastrado como consultor parceiro, garantindo que nenhum faturamento passe despercebido.\n2. **Ponderação Real de Vendas & RAV**: Na tabela de Desempenho e no ranking da equipe, cada consultor recebe rigorosamente sua cota proporcional de faturamento (`calcularParticipacaoConsultor`) e sua cota específica de RAV aérea (`calcularParticipacaoRavConsultor`), sem dobrar o valor da viagem.\n3. **Exportação CSV Fidedigna**: As planilhas geradas para Excel/CSV trazem a nova coluna "RAV Rateada", permitindo conferências de comissão limpas e auditadas.\n4. **Metas Proporcionais**: Metas brutas e líquidas no Dashboard Comercial computam exclusivamente as fatias atribuídas ao consultor avaliado.'
  },
  {
    id: 'ergonomia-rolagem-telas',
    modulo: 'geral',
    label: '🖥️ Ergonomia Visual e Barras de Rolagem em Monitores Convencionais',
    description: 'Recursos para navegação confortável em telas padrão Full HD e notebooks sem transbordo oculto.',
    details: 'Para eliminar problemas de corte lateral e conteúdos escondidos em telas convencionais:\n\n1. **Barras de Rolagem Nítidas (8px)**: O sistema adota barras universais com 8px de largura, trilho visível e alto contraste para que o usuário sempre identifique quando há rolagem horizontal ou vertical.\n2. **Efeito Visual Scroll-Fade**: As tabelas de relatórios, extrato de recebimentos, Kanban de orçamentos e listas operacionais possuem um gradiente suave nas laterais (`scroll-indicator-fade`), sinalizando de relance que há colunas adicionais para rolar.\n3. **Gutter Estável**: O Kanban de orçamentos utiliza espaçamento estável para evitar saltos visuais na tela ao carregar novos cartões.'
  },
  {
    id: 'relatorios-campanhas-segmentacao',
    modulo: 'clientes',
    label: '🚀 Campanhas & Segmentação de Base Comercial',
    description: 'Como filtrar orçamentos e viagens por destinos, fornecedores, ticket e NPS para ações ativas e Digisac.',
    details: 'O PaxFlow disponibiliza no menu Relatórios a aba **Campanhas & Segmentação**, voltada para o time de gestão e consultores ativarem suas bases de clientes:\n\n1. **Matriz de Filtros Estratégicos**: É possível cruzar Orçamentos e Viagens Confirmadas, filtrando por Fonte da Base (Ambos, Viagens Fechadas ou Orçamentos), Origem do Lead (canal de captação como WhatsApp, Instagram, Google, Loja, Indicação, etc.), Tipo de Destino (Nacional/Internacional), destinos múltiplos (ex: "Cuba, Cancun"), janelas de 3 a 24 meses, faixas de valor financeiro (R$ mín e máx), fornecedores/operadoras envolvidas, sazonalidade (mês previsto de embarque), status do orçamento e notas do NPS (Promotores, Neutros e Detratores).\n2. **Alternador de Modos de Visão**: Permite alternar entre *Visão por Oportunidade* (cada orçamento ou viagem linha a linha) e *Visão por Cliente Único* (deduplica contatos, consolida o histórico e soma o ticket financeiro de todas as viagens).\n3. **Integração com Digisac**: Cada linha conta com o botão verde `💬 Digisac`, que abre instantaneamente a tela de conversa no PaxFlow vinculada ao consultor responsável pelo atendimento.\n4. **Governança e Permissões (RBAC)**: Administradores possuem acesso total a toda a equipe, com permissão para **Exportar CSV**, **Copiar Telefones em Lote** e **Salvar Modelos de Campanhas (Presets)**. Já os consultores acessam a ferramenta com filtros travados exclusivamente em sua própria carteira e com ações em lote desabilitadas, garantindo total segurança de dados.'
  },
  {
    id: 'relatorios-pesquisa-satisfacao-nps',
    modulo: 'clientes',
    label: '⭐ Pesquisa de Satisfação & NPS Oficial',
    description: 'Como acompanhar o termômetro de lealdade, ranking de consultores e feedbacks qualitativos pós-viagem.',
    details: 'Na aba **⭐ Pesquisa de Satisfação (NPS)** em Relatórios, a gestão e a equipe contam com um painel completo de percepção de clientes:\n\n1. **Score NPS & Zonas de Mercado**: O sistema consolida automaticamente o índice oficial (% Promotores - % Detratores) e identifica se a agência está na Zona de Excelência (≥75), Qualidade (≥50), Aperfeiçoamento (≥0) ou Crítica (<0).\n2. **Mural de Depoimentos**: Visualize na íntegra as críticas e elogios deixados pelos clientes no formulário pós-viagem, com notas destacadas por badges coloridos (🟢 9-10, 🟡 7-8, 🔴 0-6).\n3. **Ranking por Atendente**: Acompanhe o desempenho de cada consultor com média de notas individual e total de avaliações recebidas.\n4. **Tratamento Rápido no Digisac**: Para qualquer nota baixa ou elogio, clique no botão `💬 Digisac` ao lado da avaliação para iniciar um contato imediato de acolhimento com o passageiro.\n5. **Exportação CSV**: Baixe relatórios tabulares completos para reuniões de alinhamento e auditorias de qualidade.'
  },
  {
    id: 'design-tokens-paxflow',
    modulo: 'geral',
    label: '🎨 Design Tokens & Padronização Visual Global PaxFlow',
    description: 'Conheça o padrão visual unificado do PaxFlow para botões, filtros, cabeçalhos de tabela e alinhamentos.',
    details: 'O PaxFlow adota um sistema estrito de Design Tokens para assegurar máxima ergonomia e elegância em todas as telas:\n\n1. **Altura Padrão de 42px (`h-[42px]`)**: Todos os controles de topo (botões de ação, inputs de busca, seletores de filtros, seletores de equipe e abas de navegação) possuem rigorosamente 42px de altura e alinhamento pela linha de base, evitando botões desalinhados ou com alturas conflitantes.\n2. **Cabeçalhos Congelados no Topo (`sticky thead`)**: Todas as tabelas extensas e relatórios operacionais possuem cabeçalhos travados no topo (`sticky top-0 z-10/z-20 bg-slate-50 dark:bg-slate-950 shadow-xs`) com contêiner de rolagem vertical interna (`max-h-[600px]` ou `max-h-[650px]`). As linhas rolam livremente enquanto as colunas e títulos permanecem 100% visíveis.\n3. **Cabeçalhos de Tabela Unificados**: Todas as tabelas do sistema contam com estilo tipográfico homogêneo (`text-[9px] font-black uppercase tracking-widest text-slate-400 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800`), garantindo legibilidade imediata dos dados.\n4. **Colunas de Ação Centralizadas**: As colunas de ação possuem largura fixa (`w-28` ou `w-32`) e botões centralizados, eliminando o desalinhamento visual ("efeito serrote").\n5. **Proteção de Transbordo**: Tabelas amplas contam com barra de rolagem estilizada (`custom-scrollbar`) e efeito de fade lateral (`scroll-indicator-fade`), permitindo navegação fluida sem truncar dados.'
  },
  {
    id: 'fin-contas-pagar',
    modulo: 'financeiro',
    label: '💰 Contas a Pagar Unificado: Títulos Avulsos & Lotes de Pagamento',
    description: 'Gestão integral de despesas em tela única: títulos avulsos, parcelamentos, agrupamento em lote, baixa unificada de banco/forma e reversão.',
    details: 'O submódulo de Contas a Pagar unifica integralmente o controle de despesas avulsas e lotes de pagamento em uma só tela integrada:\n\n1. **Visualização Mestre-Detalhe (Accordion) com Transparência Bancária**:\n   - `📋 Todos`: Exibe tanto despesas avulsas quanto lotes consolidados em uma única linha mestre (`📦 LOTE: [Nome]`). Ao clicar na seta de expansão (`▶`/`▼`), todos os lançamentos filhos pertencentes ao lote são revelados indentados com a identificação clara `↳ LOTE \'XYZ\'`.\n   - `📄 Apenas Avulsos`: Filtra exclusivamente os lançamentos individuais soltos para facilitar a seleção de novos pagamentos.\n   - **Identificação Visual do Banco**: Tanto o lote mestre quanto os títulos filhos e os títulos avulsos pagos exibem uma tag compacta (`🏦 Nome do Banco • FORMA`) junto à categoria, garantindo visibilidade imediata de onde saiu cada pagamento.\n2. **Baixa Avulsa e em Lote com Conta Bancária Obrigatória**: Não é permitido dar baixa em nenhum pagamento (avulso ou em lote) sem selecionar a **Conta Bancária de Saída** e a **Forma de Pagamento**. Caso o título já esteja pago, também não é permitido limpar o banco na edição. Se ainda não houver banco cadastrado, utilize o atalho `+ Cadastrar Banco` no próprio modal de baixa.\n3. **Reversão Completa de Lotes**: Caso seja necessário estornar um lote baixado, o botão `↩ Reverter` reabre o lote mestre e retorna TODOS os itens filhos de volta para o status `Pendente`, limpando data de pagamento, banco e forma com registro completo de auditoria.\n4. **Agrupamento Ágil com Checkboxes**: Selecione múltiplos títulos avulsos pendentes e utilize o botão flutuante para criar novos lotes de pagamento em 1-clique.'
  },
  {
    id: 'fin-fornecedores-favorecidos',
    modulo: 'financeiro',
    label: '🏢 Cadastro e Gestão de Fornecedores / Favorecidos',
    description: 'Cadastro simples com Nome, CPF/CNPJ e Observações para credores, parceiros e autocompletar em novas despesas.',
    details: 'Para agilizar o lançamento de despesas e padronizar o relacionamento financeiro da agência:\n\n1. **Gestão Visual Centralizada**: Na aba **Plano de Contas**, a seção **Fornecedores & Favorecidos** lista todos os credores cadastrados com busca instantânea, documento e dados para pagamento.\n2. **Cadastro Simples & Objetivo**: Campos essenciais para operação ágil: **Nome / Razão Social** (obrigatório), **CPF / CNPJ** (opcional) e **Observações / Chave PIX** (opcional).\n3. **Autocompletar Inteligente**: Nos modais de **Nova Conta** e **Editar Conta**, o campo de Favorecido conta com lista de sugestões automáticas baseada nos fornecedores cadastrados, além do botão de atalho `+ Fornecedor` para cadastrar credores na hora sem sair do fluxo financeiro.'
  },
  {
    id: 'fin-plano-contas',
    modulo: 'financeiro',
    label: '⚙️ Plano de Contas Hierárquico, Categorias & Contas Bancárias',
    description: 'Entenda os 5 macro grupos de custo, criação/edição de categorias e cadastro de contas bancárias.',
    details: 'A matriz de contas do PaxFlow organiza todas as despesas da agência em 5 macro grupos de custos:\n\n1. **Custos Diretos**: Comissões, Premiações, Royalties, Taxa de Marketing e Impostos.\n2. **Despesas Fixas**: Aluguel, Condomínio, Salários, Contabilidade, Energia Elétrica, Limpeza, Plano de Saúde e Tarifas.\n3. **Despesas Variáveis**: Brindes a Clientes, Benfeitorias, Comemorações, Medicina do Trabalho, Prejuízos, Uniformes e REPASSE AGAXTUR.\n4. **Investimentos**: Social Media, Patrocínio Digital, Cursos e Treinamentos.\n5. **Gastos Não Operacionais**: Despesas MKP e despesas extraordinárias.\n\n### Gestão Interativa de Categorias & Bancos:\n- **+ Nova Categoria**: Botão no cabeçalho ou atalho direto no card do grupo de custo (`+ Adicionar`) que abre o modal para classificar novas despesas (Nível 2) e opcionalmente subcategorias (Nível 3).\n- **Edição em Linha (`✏️`)**: Permite ajustar o nome ou grupo de custo de qualquer categoria existente com persistência instantânea no banco de dados.\n- **Contas Bancárias & Caixas**: Modal para cadastrar e atualizar instituições (`+ Adicionar Banco`), definindo o tipo de conta (Corrente, Poupança ou Caixa Interno) e o saldo inicial para conciliação.'
  },
  {
    id: 'fin-calendario-fluxo',
    modulo: 'financeiro',
    label: '🗓️ Calendário Visual de Vencimentos & Picos de Caixa',
    description: 'Como funciona a visualização diária do fluxo de caixa e os dias de pico financeiro.',
    details: 'Na aba **Fluxo de Caixa & DRE**, o PaxFlow exibe uma grade mensal completa (domingo a sábado), painel de pendências vencidas e demonstrativo gerencial para monitorar a liquidez da agência:\n\n1. **Regra de Regime de Datas**: O que já foi realizado (`pago`) é alocado e filtrado pela **Data de Pagamento** efetiva; o que ainda está em aberto (`pendente`, `atrasado` ou `parcial`) utiliza a **Data de Vencimento Operacional**.\n2. **Painel de Títulos em Atraso Pendentes**: Sempre que houver contas vencidas e não pagas (inclusive de meses anteriores), um bloco de alerta vermelho no topo lista essas pendências com botão de baixa rápida (`✓ Baixar`), além de somá-las na coluna dedicada `Em Atraso` e no `Previsto / Orçado` do DRE.\n3. **Picos Estratégicos (Dias 1, 5, 10, 15, 20 e 30)**: As datas com grande concentração de compromissos contratuais recebem badge destacada `⚡ Pico` e contorno visual âmbar para facilitar o provisionamento de saldo.\n4. **Totalizadores & Maior Desembolso**: O topo do painel identifica automaticamente o dia de maior concentração financeira do mês, a quantidade de dias com movimentação ativa e a média de desembolso por dia.\n5. **Células Interativas & Modal de Detalhes**: Cada dia exibe o somatório nominal em reais e pílulas de status (🟢 Verde para pagas, 🟡 Âmbar para pendentes e 🔴 Vermelho para atrasadas). Ao clicar, o modal lista os títulos da data indicando se a referência é `Pago em` ou `Venc` com ação de liquidação imediata.'
  },
  {
    id: 'fin-alertas-badge',
    modulo: 'financeiro',
    label: '🔔 Alertas Reativos de Contas a Pagar & Badge na Sidebar',
    description: 'Como o PaxFlow notifica o operador sobre contas vencendo e pendências críticas.',
    details: 'Para que nenhum pagamento seja esquecido ou pague juros por atraso, o PaxFlow monitora os compromissos em tempo real:\n\n1. **Badge Reativo no Menu Lateral**: No botão \"Financeiro\" da barra de navegação, um indicador numérico informa a quantidade de pendências críticas imediatas. Se houver contas em atraso, a badge pulsa em vermelho vivo (`🔴`); se não houver atrasos mas houver contas vencendo hoje ou nas próximas 48 horas, a badge permanece em tom âmbar (`🟡`).\n2. **Notificações Integradas ao Inbox**: Operadores e administradores recebem cards prioritários com a badge `Financeiro 💰` em sua Caixa de Entrada com todos os dados da conta (fornecedor, valor, vencimento operacional e forma de pagamento).\n3. **Navegação em 1-Clique**: No modal de leitura da notificação no Inbox, o botão `💰 Abrir no Financeiro` direciona instantaneamente o gestor para a tela de pagamentos.\n4. **Sincronização Automática**: Qualquer baixa, cancelamento, estorno ou criação de conta atualiza o contador do menu lateral imediatamente sem necessidade de recarregar a página.'
  },
  {
    id: 'fin-edicao-cascata',
    modulo: 'financeiro',
    label: '🔁 Edição em Cascata de Contas Recorrentes e Parcelamentos',
    description: 'Como reajustar valores ou datas de contratos fixos para o mês atual ou parcelas futuras.',
    details: 'Ao clicar no ícone de lápis (`✏️`) para editar qualquer título que pertença a um contrato contínuo ou parcelamento:\n\n1. **Detecção Automática**: O PaxFlow identifica o vínculo da série (`contrato_recorrente_id`) e apresenta um bloco informativo com duas alternativas de aplicação.\n2. **📌 Apenas este mês**: Atualiza os dados (valor, categoria, dia ou descrição) exclusivamente para a parcela selecionada, mantendo as demais inalteradas.\n3. **🔄 Esta e futuras pendentes**: Propaga as alterações em lote para a parcela atual e todas as próximas parcelas pendentes daquela série contábil (ex: reajuste de aluguel ou troca de plano de saúde a partir de determinado mês).\n4. **Proteção Histórica**: Títulos já liquidados (`pago`) ou cancelados são blindados contra alterações acidentais, garantindo a integridade dos relatórios contábeis passados.\n5. **Recálculo de Dias Úteis**: Se o dia do vencimento for alterado (ex: do dia 5 para o dia 10), cada mês futuro recebe o novo dia e passa automaticamente pelo crivo de dias úteis com antecipação tributária.'
  },
  {
    id: 'fin-conciliacao-contas-pagar',
    modulo: 'financeiro',
    label: '🏦 Integração de Contas a Pagar na Conciliação Bancária (FinRecon™)',
    description: 'Como casar débitos de extratos OFX/CSV com despesas e efetuar a baixa assistida em 1-clique.',
    details: 'A conciliação bancária do PaxFlow agora opera em via de mão dupla, processando créditos (entradas de clientes) e débitos (saídas de despesas):\n\n1. **Smart Matching Inteligente para Débitos**: Ao importar um extrato bancário (OFX ou CSV), o algoritmo FinRecon™ cruza as saídas com as contas a pagar da agência, avaliando proximidade de valor (score +60), tolerância de juros residuais (score +40), mesma data (score +30) e proximidade textual do nome do fornecedor ou categoria (score +25).\n2. **Sugestões com 1-Clique**: Para correspondências com score alto (≥ 50%), o sistema exibe o card destacado `💰 Despesa: [Favorecido]` e o botão `⚡ Conciliar Saída`, permitindo a liquidação imediata.\n3. **Vinculação Manual e Baixa Assistida**: Na tabela de transações do extrato, débitos contam com o botão `💰 Vincular Conta`, que abre um modal inteligente filtrável com todas as contas da agência. Ao confirmar a vinculação, o sistema executa automaticamente a baixa no módulo financeiro (se o título ainda estiver pendente), preenche a data de pagamento com base no extrato e reconcilia a transação bancária.\n4. **Sincronização em Tempo Real**: Toda baixa assistida na conciliação atualiza instantaneamente os indicadores e badges do módulo financeiro sem necessidade de refresh.'
  },
  {
    id: 'fin-unificacao-submenu',
    modulo: 'financeiro',
    label: '📂 Submenu Indentado do Financeiro (4 Submódulos)',
    description: 'Como navegar pelo menu expansível do Financeiro e operar os 4 submódulos integrados.',
    details: 'Para simplificar a governança contábil e eliminar redundâncias de navegação, Remessas Agrupadas foi unificada diretamente dentro de Contas a Pagar, resultando em 4 submódulos objetivos na sidebar:\n\n1. **Menu Lateral Expansível (Accordion)**: No menu lateral, o botão pai `Financeiro` exibe um chevron indicador `▾`. Ao clicar, ele desce um contêiner indentado com borda conectora contendo os 4 submódulos contábeis:\n   - `📋 Contas a Pagar`: Gestão completa de despesas avulsas, recorrentes (com ajuste automático para meses de 28/30 dias), botão rápido `📄 Duplicar Título`, badge de status da viagem vinculada (`🚨 Viagem Cancelada/Reembolso`, `⚠️ Fin. Viagem Pendente`, `✈️ Viagem Quitada`) e lotes de remessa agrupados (com estorno restrito a administradores).\n   - `📈 Fluxo de Caixa & DRE`: Calendário diário de vencimentos e demonstrativo por competência.\n   - `🪙 Conciliação`: Importação de extratos (OFX/CSV/PDF), Smart Match e conciliação de entradas e saídas.\n   - `⚙️ Plano de Contas`: Estrutura de categorias, tipos de custo e contas bancárias da loja.\n2. **Fim das Abas Internas**: A barra horizontal de abas do topo de `Financeiro.ts` foi removida, liberando 100% da área da tela para tabelas densas, gráficos e painéis de conciliação.\n3. **Atalhos Diretos & URLs na SPA**: Cada submódulo possui rota direta na barra de endereços (ex: `#financeiro?sub=contas-pagar`, `#financeiro?sub=conciliacao`), com redirecionamento automático de links antigos de `#conciliacao` e `#financeiro?sub=remessas`.\n4. **Acesso Unificado e Perfis de Segurança (RBAC)**: O Financeiro e a Conciliação estão liberados para toda a equipe financeira (`admin`, `financeiro` ou colaboradores com `acesso_financeiro: true`). Apenas a ação crítica de Fechamento de Mês e trancamento de competências continua restrita a administradores.'
  },
  {
    id: 'fin-polimento-ux-mobile',
    modulo: 'financeiro',
    label: '📱 Polimento Visual, UX Mobile & Cards no Módulo Financeiro',
    description: 'Conheça o modo responsivo mobile-first, cartões de liquidação, trilha de navegação e scorecards do Financeiro.',
    details: 'O módulo Financeiro foi inteiramente polido para oferecer a mesma ergonomia no smartphone e no computador:\n\n1. **Padrão Oficial de Tokens PaxFlow nos KPIs**: Os cartões de indicadores superiores adotam padding respirável (`p-5 sm:p-6`), cantos `rounded-3xl` e pílulas sem corte de dados ou proximidade indevida das bordas.\n2. **Trilha de Navegação (Breadcrumb)**: No topo de todos os submódulos, uma linha sutil exibe `Financeiro › Contas a Pagar`, `Financeiro › Conciliação Bancária`, orientando o operador mesmo com o drawer lateral fechado no mobile.\n3. **Modo Adaptativo Mobile (Cards de Pagamento)**: Em telas menores que 768px, as tabelas densas dão lugar a cartões ergonômicos compactos com toque direto para Baixar, Editar, Ver Comprovante e Estornar, evitando rolagem lateral desconfortável.\n4. **Calendário Diário com Rolagem Defensiva**: A matriz de 7 dias da semana possui proteção contra esmagamento de células em telas verticais de smartphones.\n5. **DRE com Absorção Visual (% Executado)**: Cada macro grupo de custo conta com barra de progresso visual colorida por margem de gasto e exportação de CSV.\n6. **Ação de Desagrupar Remessa**: Gestores podem desfazer lotes de remessa com 1 clique antes do pagamento, devolvendo as contas para o fluxo avulso.'
  },
  {
    id: 'fin-atrasadas-mascaras-categorias',
    modulo: 'financeiro',
    label: '⏳ Gestão de Títulos em Atraso, Busca Rápida e Máscaras Monetárias',
    description: 'Como funciona o filtro histórico de atrasadas, o card global de passivo e o filtro rápido de categorias.',
    details: 'Recursos avançados para agilidade e precisão no Contas a Pagar:\n\n1. **Filtro de Atrasadas Históricas**: Ao selecionar o status "Em Atraso (Histórico)", o sistema ignora a trava de mês/ano e traz **todas as contas atrasadas da história da agência**, eliminando a necessidade de adivinhar o mês de vencimento.\n2. **Card KPI Global de Títulos em Atraso**: O terceiro card superior exibe permanentemente o passivo real acumulado de todas as contas em atraso da agência. Clicar sobre ele aplica imediatamente o filtro histórico de atrasadas.\n3. **Ordenação Alfabética A-Z & Busca Rápida**: Tipos de custo e categorias são listados em ordem alfabética estrita em filtros e modais. Nos modais de lançamento e edição, o campo `🔍 Filtrar categoria...` permite encontrar qualquer categoria digitando apenas as primeiras letras.\n4. **Máscaras Monetárias em Tempo Real**: Todos os inputs de valor (lançamento, edição, baixa com juros/desconto e contas bancárias) formatam automaticamente em padrão brasileiro `R$ 0,00` e protegem contra caracteres inválidos.'
  },
  {
    id: 'fin-inativar-excluir-bancos',
    modulo: 'financeiro',
    label: '🏦 Inativação, Reativação & Exclusão Segura de Contas Bancárias',
    description: 'Como inativar contas bancárias descontinuadas (ex: Cora) ou excluir contas sem lançamentos históricos.',
    details: 'No submódulo **Plano de Contas**, a seção **Contas Bancárias & Caixas** conta com governança contábil completa:\n\n1. **Inativação sem Perda de Histórico**: Contas que a agência não utiliza mais para novos pagamentos (como Banco Cora) podem ser inativadas pelo botão `⏸️ Inativar` ou pelo interruptor dentro do modal de edição da conta. A conta recebe o badge cinza `Inativo` e deixa de aparecer como opção nos formulários de novos lançamentos de despesas.\n2. **Reativação em 1-Clique**: Contas inativas podem ser reativadas a qualquer momento pelo botão `▶️ Reativar`.\n3. **Exclusão Segura (Soft Delete Contábil)**: Ao clicar no botão de lixeira (`🗑️`), o PaxFlow verifica automaticamente se a conta bancária possui despesas ou remessas vinculadas. Se houver histórico, a conta é automaticamente inativada com aviso amigável, garantindo a integridade dos relatórios contábeis passados. Se não houver nenhum lançamento vinculado, a conta é removida fisicamente do banco de dados.'
  },
  {
    id: 'fin-configurar-notificacoes',
    modulo: 'financeiro',
    label: '🔔 Configuração de Alertas do Financeiro (Ativar/Desativar Notificações)',
    description: 'Como ligar ou desligar avisos de contas a pagar no Inbox e badge numérico no menu lateral.',
    details: 'Para evitar excesso de avisos e garantir conforto aos operadores da agência:\n\n1. **Ajuste Global em Configurações**: No menu **Configurações -> Aba SLAs & Automações**, o painel conta com a opção **Notificações do Módulo Financeiro** (`input-notificacoes-financeiro-ativas`).\n2. **Desativação Total de Ruído**: Ao desmarcar a opção e salvar as configurações, o sistema oculta imediatamente o badge pulsante no menu lateral (`Financeiro`) e para de gerar alertas diários de contas a vencer no feed da Caixa de Entrada (Inbox).\n3. **Preservação de Métricas**: O desligamento afeta apenas as notificações reativas da equipe; os relatórios, scorecards e cards de liquidez dentro da tela do Financeiro continuam operando normalmente.'
  },
  {
    id: 'fin-filtro-multi-meses',
    modulo: 'financeiro',
    label: '🗓️ Filtro de Múltiplos Meses de Referência & Exportação Consolidada',
    description: 'Como selecionar múltiplos meses simultâneos no Contas a Pagar e exportar CSV do período.',
    details: 'Para análises de médio prazo, trimestres ou ano completo no Contas a Pagar:\n\n1. **Seletor de Múltiplos Meses com Popover Flutuante**: O campo de mês conta com um menu flutuante ergonômico que permite marcar múltiplos meses simultâneos em chips interativos.\n2. **Atalhos Rápidos em 1-Clique**: Botões instantâneos para `Mês Atual`, `Trimestre` (Q1, Q2, Q3 ou Q4) e `Ano Todo` (todos os 12 meses selecionados).\n3. **Resumo e Indicadores Dinâmicos**: O rótulo do filtro exibe o período de forma concisa (ex: `Out, Nov`, `Ano Todo (12 meses)`), e os cards de liquidez recalculam os totais somando todo o intervalo escolhido.\n4. **Download de CSV Dinâmico**: Ao clicar em `📥 Exportar CSV`, o arquivo gerado traz os meses selecionados no próprio nome do arquivo (ex: `contas_a_pagar_2026_out_nov.csv`).'
  },
  {
    id: 'claudia-governanca-simulador',
    modulo: 'geral',
    label: '🤖 PaxFlow Claudia™: Governança, Kanban, Escala e Relatórios',
    description: 'Como configurar a Claudia, sincronizar filas do Digisac, assumir atendimentos no Kanban e acompanhar métricas em Relatórios.',
    details: 'No menu **Configurações -> Aba Claudia (Triagem IA)**, administradores controlam todo o comportamento da assistente autônoma:\n\n1. **Modo de Operação em 3 Estados**:\n   - `🔴 Desligada`: Kill Switch geral.\n   - `🧪 Homologação (Whitelist)`: responde **exclusivamente** aos números e `@perfis` cadastrados na Whitelist de testes, ignorando 100% dos clientes reais (com botão **🔄 Liberar Sessões da Whitelist** e opção para liberar travas durante os testes).\n   - `🟢 Produção`: ativa para todos os novos leads nos canais habilitados.\n2. **Tom de Fala, Limites & Guardrails**: escolha o estilo de voz, edite mensagens padrão, defina o limite de turnos e ative travas contra pergunta de budget, estimativa de preços, viagem ativa e pós-venda.\n3. **Sincronização de Filas Digisac, Proteção Pós-Transferência, Follow-up & Meta Ads**: use o botão **🔍 Sincronizar Filas do Digisac** para selecionar os departamentos (`Triagem`, `Consultores`, `Operacional`), escolha como evitar reinício da conversa após o transbordo (**Desligado**, **Janela de Silêncio (Cooldown)** ou **Trava por Departamento**), conecte o Webhook `claudia-webhook` (texto/áudio, pausa automática quando humano responde, roteamento apenas para consultores **ONLINE** e rastreamento automático de campanhas **Meta Ads / Click-to-WhatsApp**), ative a `claudia-followup-cron` para lembretes automáticos (120 min / 24h / 48h) e teste cenários no **Playground Simulador Interno**.\n4. **Experiência no Kanban de Orçamentos**: os cards criados pela Claudia exibem o **Cheat Sheet** do cliente, o botão **📜 Histórico** (conversa completa) e o botão **🙋 Assumir** para pausar a IA e assumir manualmente.\n5. **Painel Executivo em Relatórios**: na aba **🤖 Claudia (Triagem IA)** (exclusiva para administradores), acompanhe volume triado, taxa de qualificação, curiosos filtrados, receita faturada e alterne a exibição de testes do simulador.'
  },
  {
    id: 'visual-tipografia-tabular-mineral',
    modulo: 'geral',
    label: '💎 Padrão Visual PaxFlow: Tipografia Tabular, Paleta Mineral e Status Dots',
    description: 'Conheça os aprimoramentos de legibilidade, ausência de números dançantes e tabelas calmas.',
    details: 'O PaxFlow conta com uma fundação de design construída para produtividade máxima em jornadas prolongadas:\n\n1. **Tipografia Numérica Tabular (`tnum`)**: Todos os números de tabelas, relatórios e moedas utilizam largura monospaçada para dígitos (OpenType `tnum`). Isso significa que `1.111,11` e `8.888,88` mantêm prumo vertical perfeito, eliminando o efeito de números dançantes.\n2. **Paleta Mineral de 4 Níveis**: Fundo mineral profundo (`#090d16` no dark e `#fafbfc` no light) acompanhado de micro-bordas iluminadas de 1px com reflexo suave superior, reduzindo em até 70% a fadiga visual.\n3. **Status Dots e Tabelas Calmas**: A tabela operacional de viagens adota pontos cromáticos discretos com micro-pulso (`🟢 Fechado`, `🟡 Pós-Venda`, `🟠 Pré-Embarque`, `🔵 Pós-Viagem`, `🔴 Reembolso Solicitado`) e botões de ação com revelação elegante no hover da linha.'
  },
  {
    id: 'performance-abertura-viagens',
    modulo: 'viagens',
    label: '⚡ Aceleração & Abertura Instantânea de Viagens e Produtos',
    description: 'Como funciona a arquitetura paralela de alta velocidade para carregar e editar viagens sem lentidão.',
    details: 'Para garantir agilidade máxima no atendimento diário da agência:\n\n1. **Abertura em Paralelo (Promise.all)**: Ao clicar para gerenciar qualquer viagem, todos os dados essenciais (serviços, produtos, conferências de localizadores, formas de recebimento e divisão de parceiros) são solicitados simultaneamente em uma única rodada de rede, abrindo a ficha em fração de segundo.\n2. **Seleção de Passageiro Otimizada**: A viagem abre imediatamente com o titular selecionado. Caso deseje alterar ou transferir o passageiro responsável, basta focar no seletor para carregar a lista sob demanda.\n3. **Atualização Instantânea ao Salvar**: Ao editar um produto ou alterar qualquer campo da viagem, a alteração é sincronizada cirurgicamente na tela sem precisar recarregar o quadro inteiro de viagens do zero.'
  },
  {
    id: 'viagens-split-rav-editor',
    modulo: 'viagens',
    label: '✈️ Divisão de Viagens e Rateio de RAV Aérea (ViagemSplitEditor)',
    description: 'Como configurar a divisão de comissão e rateio de RAV entre consultores parceiros com validação de 100%.',
    details: 'Para viagens operadas em parceria entre consultores:\n\n1. **Editor Unificado em Altura Padrão**: Todos os inputs de porcentagem e seletores seguem o padrão oficial `h-[42px]` com cantos `rounded-xl` e formatação tabular.\n2. **Dupla Barra de Validação**: O sistema audita em tempo real a soma de 100% da Venda Geral e da RAV Aérea separadamente, exibindo gradiente esmeralda (100% válido), vermelho (estouro >100%) ou âmbar (pendente <100%).\n3. **Atalhos Rápidos de 1-Clique**: Botões instantâneos para `50/50`, `60/40`, `70/30`, `100% Titular` e sincronização automática de RAV com a Venda.'
  },
  {
    id: 'governanca-fail-fast-schema',
    modulo: 'copiloto',
    label: '🛡️ Governança Estrita de Banco de Dados & Padrão Fail-Fast Transparente',
    description: 'Como o PaxFlow protege a integridade dos dados e previne erros silenciosos no sistema.',
    details: 'Para garantir integridade transacional absoluta e zero dados fantasmas:\n\n1. **Banco de Dados como Única Fonte da Verdade**: Nenhuma regra de negócio, status ou alerta utiliza localStorage. Toda a persistência é gravada diretamente no Supabase.\n2. **Expurgo Total de Zero-Drift Mascarado**: O sistema não silencia falhas de banco nem esconde dados em campos genéricos (como empacotar JSONs em observações). Se uma coluna ou tabela oficial não existir no PostgreSQL, o sistema aciona o padrão Fail-Fast transparente.\n3. **Avisos Claros ao Operador**: Em vez de telas vazias ou falhas silenciosas, banners visuais e mensagens amigáveis orientam o administrador caso alguma migração DDL oficial precise ser aplicada no Supabase.\n4. **Governança de DDL pelo Administrador**: As migrações oficiais de schema são sempre disponibilizadas em scripts SQL documentados para execução segura no SQL Editor do Supabase.'
  }
];





