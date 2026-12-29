/**
 * Role/Papel do usuário consultor no sistema.
 * 'admin': Acesso total ao sistema e configurações.
 * 'consultor': Acesso restrito a clientes, viagens e reembolsos próprios ou gerais de consultores.
 */
export type UserRole = 'admin' | 'consultor' | 'financeiro';

/**
 * Representa o perfil de um consultor associado à autenticação do Supabase.
 */
export interface PerfilConsultor {
  id: string; // ID correspondente ao auth.uid() do Supabase
  nome: string;
  email: string;
  role: UserRole;
  ativo: boolean;
  acesso_financeiro?: boolean; // Controla se o usuário tem liberação para o módulo Financeiro
  acessoFinanceiro?: boolean; // Suporte camelCase
  acesso_conciliacao_movimentar?: boolean; // Controla se pode movimentar a Conciliação Bancária
  acessoConciliacaoMovimentar?: boolean; // Suporte camelCase
  participa_escala?: boolean; // Controla se o funcionário participa e aparece na escala
  participaEscala?: boolean; // Suporte camelCase
  participa_metricas?: boolean; // Controla se o funcionário participa de rankings, metas e gamificação
  participaMetricas?: boolean; // Suporte camelCase
  avatar_url?: string; // ID do avatar selecionado (panda, lion, fox, etc.)
  avatarUrl?: string; // Suporte camelCase
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
  xp?: number;
  nivel?: number;
}

/**
 * Configurações globais do sistema de pós-venda da agência.
 */
export interface GlobalSettings {
  id: string;
  agencyName: string;
  taxaCancelamentoPadrao: number; // Percentual ou valor fixo
  prazoReembolsoDias: number; // Prazo padrão em dias para conclusão de reembolsos
  notificacoesAtivas: boolean;
  emailSuporte: string;
  googleRefreshToken?: string; // Token de renovação persistido para integração com o Google Drive
  googleParentFolderId?: string; // ID da pasta mãe no Google Drive para armazenamento centralizado
  slaPreEmbarqueDias?: number; // Dias de SLA para alertas de embarque
  slaCruzeiroPreEmbarqueDias?: number; // Dias de SLA para alertas de pré-embarque de cruzeiros/navios
  sla_cruzeiro_pre_embarque_dias?: number;
  slaPosViagemDias?: number; // Dias de SLA para contatos de pós-viagem
  limiteUploadMb?: number; // Limite de tamanho para upload de arquivos em MB
  enviarNpsAutomatico?: boolean; // Habilita o envio automático de pesquisas de NPS
  agency_logo_url?: string;
  agencyLogoUrl?: string;
  agency_primary_color?: string;
  agencyPrimaryColor?: string;
  digisac_token?: string;
  digisacToken?: string;
  digisac_domain?: string;
  digisacDomain?: string;
  digisac_service_id?: string;
  digisacServiceId?: string;
  digisac_enable_manual_send?: boolean;
  digisacEnableManualSend?: boolean;
  digisac_enable_chat_history?: boolean;
  digisacEnableChatHistory?: boolean;
  digisac_enable_vouchers?: boolean;
  digisacEnableVouchers?: boolean;
  digisac_enable_routing?: boolean;
  digisacEnableRouting?: boolean;
  digisac_enable_bot_triggers?: boolean;
  digisacEnableBotTriggers?: boolean;
  digisac_enable_webhooks?: boolean;
  digisacEnableWebhooks?: boolean;
  tempoDesistenciaOrcamentoDias?: number;
  tempo_desistencia_orcamento_dias?: number;
  permitir_consultor_criar_viagem?: boolean;
  permitirConsultorCriarViagem?: boolean;
  copiloto_ativo?: boolean;
  copilotoAtivo?: boolean;
  antecedencia_risco_operacional_dias?: number;
  antecedenciaRiscoOperacionalDias?: number;
  habilitar_risk_score?: boolean;
  habilitarRiskScore?: boolean;
  risk_score_janela_carencia_dias?: number;
  riskScoreJanelaCarenciaDias?: number;
  risk_score_limite_critico?: number;
  riskScoreLimiteCritico?: number;
  pesos_pilares_risk_score?: {
    pilar1_documental: number;
    pilar2_vouchers: number;
    pilar3_governanca: number;
    pilar4_roteiro: number;
    pilar5_cadastro: number;
  };
  habilitar_next_trip_engine?: boolean;
  habilitarNextTripEngine?: boolean;
  next_trip_janela_sazonalidade_meses?: number;
  nextTripJanelaSazonalidadeMeses?: number;
  next_trip_nps_minimo?: number;
  nextTripNpsMinimo?: number;
  next_trip_corte_prontidao_alta?: number;
  nextTripCorteProntidaoAlta?: number;
  next_trip_snooze_dias?: number;
  nextTripSnoozeDias?: number;
  habilitar_upsell_preditivo?: boolean;
  habilitarUpsellPreditivo?: boolean;
  upsell_config?: Record<string, boolean>;
  upsellConfig?: Record<string, boolean>;
  habilitar_studio_pro?: boolean;
  habilitarStudioPro?: boolean;
  studio_moeda_padrao?: string;
  studioMoedaPadrao?: string;
  studio_validade_dias?: number;
  studioValidadeDias?: number;
  studio_permitir_aceite_formal?: boolean;
  studioPermitirAceiteFormal?: boolean;
  notificacoes_financeiro_ativas?: boolean;
  notificacoesFinanceiroAtivas?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Representa uma oportunidade de recompra identificada pelo Next Trip Engine.
 */
export interface NextTripOpportunity {
  clienteId: string;
  clienteNome: string;
  clienteTelefone?: string;
  clienteEmail?: string;
  consultorId: string;
  consultorNome: string;
  scoreProntidao: number; // 0 a 100
  nivelProntidao: 'alto' | 'medio' | 'baixo';
  destinoRecomendado: string;
  categoriaDestino: 'europa' | 'resort' | 'disney' | 'cruzeiro' | 'nacional' | 'geral';
  ultimaViagemData: string;
  ultimoDestino: string;
  npsNota?: number;
  motivoSugestao: string;
  statusAbordagem: 'pendente' | 'em_abordagem' | 'snoozed';
  snoozeAte?: string;
  totalPassageirosGrupo?: number;
  origemOportunidade?: 'viagem' | 'orcamento_recusado';
  destinoComplementarSugerido?: string;
  motivoComplementar?: string;
  scriptAbordagemComplementar?: string;
  vetoresDetalhamento?: {
    sazonalidade: { score: number; max: number; detalhe: string };
    nps: { score: number; max: number; detalhe: string };
    perfil: { score: number; max: number; detalhe: string };
    mesHabitual: { score: number; max: number; detalhe: string };
    conformidadeSla: { score: number; max: number; detalhe: string };
  };
}

/**
 * Representa uma oportunidade de aumento de ticket médio (Upsell / Experiência) identificada pelo PaxFlow Upsell Engine.
 */
export interface UpsellOpportunity {
  id: string;
  tipo: 'seguro_saude' | 'passes_experiencias' | 'transfer_privativo' | 'upgrade_hotel' | 'cancel_flex' | 'esim_internacional' | 'sala_vip' | 'locacao_veiculo' | 'bagagem_assento';
  titulo: string;
  descricao: string;
  produtoSugerido: string;
  categoriaProduto: 'seguro' | 'transfer' | 'passeio' | 'hotel' | 'esim' | 'sala_vip' | 'carro' | 'aereo' | 'outro';
  valorEstimado: number;
  badgeTexto: string;
  corBadge: string;
  mensagemWhatsApp?: string;
  comissaoEstimada?: number;
  percentualComissao?: number;
}

/**
 * Representa um registro do histórico temporal de evolução do Risk Score.
 */
export interface RiskTimelineEntry {
  id: string;
  viagem_id: string;
  score_anterior: number;
  score_novo: number;
  nivel_anterior: 'verde' | 'amarelo' | 'vermelho';
  nivel_novo: 'verde' | 'amarelo' | 'vermelho';
  descricao_acao: string;
  autor_nome: string;
  created_at: string;
}

/**
 * Representa um item individual de risco/pendência detectado no diagnósticos.
 */
export interface RiskItem {
  id: string;
  pilar: 1 | 2 | 3 | 4 | 5;
  pilarNome: string;
  titulo: string;
  descricaoHumana: string;
  penalidadePontos: number;
  resolvido: boolean;
  acaoTipo: 'anexar_voucher' | 'anexar_voucher_geral' | 'preencher_passaporte' | 'preencher_visto' | 'vincular_loc' | 'conferir_operacional' | 'notificar_consultor' | 'justificar_risco' | 'abrir_pre_embarque' | 'cobrar_passaporte_whatsapp' | 'cobrar_voucher_whatsapp' | 'lembrete_embarque_whatsapp' | 'orientar_visto_vacina';
  acaoRotulo: string;
  acaoWhatsAppTexto?: string;
  produtoId?: string;
  justificativa?: string;
}

/**
 * Exigências Sanitárias, Vacinas e Vistos mapeadas para o destino da viagem.
 */
export interface ExigenciaDestinoViagem {
  destinoDetectado: string;
  categoria: 'eua' | 'schengen' | 'mercosul' | 'febre_amarela' | 'internacional_geral' | 'nacional';
  vistoExigido: boolean;
  vistoDescricao: string;
  seguroObrigatorio: boolean;
  seguroMinimoEur?: number;
  seguroMinimoDescricao?: string;
  vacinaObrigatoria: boolean;
  vacinaDescricao?: string;
  docExigido: string;
  orientacaoGeral: string;
}

/**
 * Resultado completo do cálculo do PaxFlow Risk Score™ para uma viagem.
 */
export interface RiskScoreResult {
  score: number;
  nivel: 'verde' | 'amarelo' | 'vermelho';
  corHex: string;
  badgeClass: string;
  fraseStatus: string;
  isGracePeriod: boolean;
  gracePeriodMensagem?: string;
  itens: RiskItem[];
  historico: RiskTimelineEntry[];
  exigenciasDestino?: ExigenciaDestinoViagem;
}
export interface ClientePassaporte {
  id?: string;
  nome: string;
  numero: string;
  validade: string; // YYYY-MM-DD
}

/**
 * Representa um cliente (passageiro ou comprador) cadastrado no CRM.
 */
export interface Cliente {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  documento: string; // CPF, RG ou Passaporte
  dataNascimento: string; // YYYY-MM-DD
  endereco?: string;
  observacoes?: string;
  consultorResponsavelId: string; // ID do consultor que cadastrou/atende
  passaporteNumero?: string; // Número do passaporte (titular / legado)
  passaporteValidade?: string; // Data de validade (YYYY-MM-DD)
  passaportes?: ClientePassaporte[]; // Lista de passaportes da família/passageiros
  vistosInformacoes?: string; // Detalhes sobre vistos ativos do cliente
  googleDriveFolderUrl?: string; // URL da pasta dedicada criada no Google Drive da agência
  classificacoes?: string[];
  next_trip_snooze_until?: string | null;
  nextTripSnoozeUntil?: string | null;
    codigo_ref?: string;
  codigoRef?: string;
  documento_limpo?: string;
  telefone_limpo?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Representa uma viagem ou pacote de viagem vendido a um cliente.
 */
export interface Viagem {
  id: string;
  clienteId?: string; // ID do cliente comprador/passageiro principal
  cliente_id?: string;
  consultorId?: string; // ID do consultor responsável pela venda
  consultor_id?: string;
  destino: string;
  dataIda?: string; // YYYY-MM-DD
  data_ida?: string;
  dataVolta?: string; // YYYY-MM-DD
  data_volta?: string;
  valorTotal?: number;
  valor_total?: number;
  status: 'planejamento' | 'confirmada' | 'em_andamento' | 'concluida' | 'cancelada' | 'fechado' | 'pos_venda' | 'pre_embarque' | 'em_viagem' | 'pos_viagem' | 'reembolso_solicitado';
  codigoLocalizador?: string; // Código de reserva geral
  codigo_localizador?: string;
  origem?: string;
  rentabilidade?: number;
  observacoes?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  data_financeiro?: string;
  dataFinanceiro?: string;
  destino_id?: string;
  destinoId?: string;
  destino_ref?: Destino;
  destinoRef?: Destino;
  codigo_ref?: string;
  codigoRef?: string;
  processo_conferido?: boolean;
  isFinanceiroConferido?: boolean;
  orcamentoId?: string;
  orcamento_id?: string;
  isProcessoConferido?: boolean;
  voucher_geral_pacote?: string; // URL do PDF do voucher unificado
  voucher_geral_anexado?: boolean;
  risk_score_override?: number;
  risk_score_justificativa?: string;
  risk_score_justificado_por?: string;
  risk_score_justificado_em?: string;
  nps_nota?: number;
  npsNota?: number;
  nps_respondido?: boolean;
  nps_respondido_em?: string;
  pos_contato_concluido?: boolean;
  contatos_embarque?: Record<string, ContatoEmbarqueRegistro>;
  upsell_dispensados?: string[];
  upsellDispensados?: string[];
  divisoes?: ViagemDivisao[];
}

/**
 * Registro de divisão percentual de viagem e comissões entre consultores/parceiros.
 */
export interface ViagemDivisao {
  id?: string;
  viagem_id?: string;
  viagemId?: string;
  consultor_id: string;
  consultorId?: string;
  consultor_nome?: string;
  consultorNome?: string;
  percentual: number;
  percentual_rav?: number | null;
  percentualRav?: number | null;
  is_titular?: boolean;
  isTitular?: boolean;
  created_at?: string;
  updated_at?: string;
}

/**
 * Registro de contato pré-embarque por trecho/embarque específico.
 */
export interface ContatoEmbarqueRegistro {
  feito: boolean;
  data_contato?: string;
  consultor_id?: string;
  consultor_nome?: string;
  validado_gestor?: boolean;
  validado_gestor_em?: string;
  gestor_id?: string;
  gestor_nome?: string;
}


/**
 * Representa um destino cadastrado no PaxFlow.
 */
export interface Destino {
  id: string;
  nome: string;
  pais: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Representa um produto específico dentro de uma viagem (ex: voo, hotel, seguro, passeio).
 */
export interface CampoAdicional {
  id: string;
  label: string;
  tipo: 'text' | 'number' | 'select';
  opcoes?: string[];
  obrigatorio: boolean;
  alvo: 'fornecedor' | 'descricao' | 'dados_adicionais';
}

export interface TipoProduto {
  id: string;
  nome: string;
  icone: string;
  campos_adicionais: CampoAdicional[];
  ativo: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProdutoViagem {
  id: string;
  viagemId: string; // ID da viagem à qual o produto pertence
  tipo: string;
  fornecedor: string; // Nome da companhia aérea, hotel, seguradora, etc.
  descricao: string; // Detalhes (ex: Voo GRU-MCO, Hotel XYZ Quarto Luxo)
  codigoReserva?: string; // Código de reserva ou bilhete individual
  valorCusto: number; // Valor pago ao fornecedor
  valor_custo?: number;
  valorVenda: number; // Valor vendido ao cliente
  valor_venda?: number;
  viagem_id?: string;
  status: 'reservado' | 'emitido' | 'cancelado' | 'reembolsado';
  dataServico: string; // Data da prestação do serviço
  datasAdicionais?: { data: string; rotulo: string }[];
  datas_adicionais?: { data: string; rotulo: string }[];
  dados_adicionais?: Record<string, any>;
  dadosAdicionais?: Record<string, any>;
  tarifa?: number;
  taxa?: number;
  comissao?: number;
  markup?: number;
  rav?: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Interface representativa de mensagem/item na Caixa de Entrada
 */
export interface InboxMessage {
  id: string;
  titulo?: string;
  cliente_nome?: string;
  remetente_nome?: string;
  solicitante_nome?: string;
  destinatario_id?: string;
  solicitante_id?: string;
  motivo?: string;
  lido?: boolean;
  arquivado?: boolean;
  createdAt?: string;
}

/**
 * Representa uma solicitação de reembolso no fluxo de pós-venda.
 */
export interface Reembolso {
  id: string;
  viagemId?: string; // ID da viagem relacionada
  viagem_id?: string;
  produtoViagemId?: string; // ID do produto específico
  produto_viagem_id?: string;
  consultorSolicitanteId?: string; // ID do consultor que iniciou o reembolso
  consultor_solicitante_id?: string;
  valorProduto?: number; // Valor original do produto na venda
  valor_produto?: number;
  valorSolicitado?: number;
  valor_solicitado?: number;
  valorAprovado?: number; // Preenchido após análise do financeiro/fornecedor
  valor_aprovado?: number;
  valorUtilizadoPax?: number; // Valor utilizado pelo passageiro como crédito/reutilização
  valor_utilizado_pax?: number;
  taxaRetencao?: number; // Taxa cobrada pelo fornecedor/agência
  taxa_retencao?: number;
  status: 'solicitado' | 'em_analise' | 'aprovado' | 'recusado' | 'pago' | 'cancelado' | 'Aguardando Fornecedor';
  statusTratativa?: 'pendente_agencia' | 'pendente_fornecedor' | 'pendente_agaxtur' | 'concluido' | string;
  status_tratativa?: 'pendente_agencia' | 'pendente_fornecedor' | 'pendente_agaxtur' | 'concluido' | string;
  motivoCancelamento?: string;
  motivo_cancelamento?: string;
  formaDevolucao?: string;
  forma_devolucao?: string;
  observacoesFinanceiras?: string;
  observacoes_financeiras?: string;
  dataSolicitacao?: string; // ISO String ou YYYY-MM-DD
  data_solicitacao?: string;
  dataResolucao?: string; // ISO String ou YYYY-MM-DD
  data_resolucao?: string;
  createdAt?: string;
  created_at?: string;
  codigo_ref?: string;
  codigoRef?: string;
  updatedAt?: string;
  updated_at?: string;
}

/**
 * Representa um orçamento no fluxo de prospecção.
 */
export interface Orcamento {
  id: string;
  consultorId: string;
  clienteId?: string;
  cliente_id?: string;
  nomeCliente: string;
  contato: string;
  destino: string;
  dataViagem?: string; // YYYY-MM-DD
  temperatura: 'Frio' | 'Normal' | 'Quente';
  tags: string[];
  status: 'SOLICITADO' | 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO';
  subStatus?: 'ACEITO' | 'DESISTENCIA';
  notasNegociacao?: string;
  valorProposta?: number;
  valorViagem?: number;
  origem?: string;
  documentosUrl?: string[];
  createdAt?: string;
  updatedAt?: string;
  destino_id?: string;
  destinoId?: string;
  codigo_ref?: string;
  codigoRef?: string;
  destino_ref?: Destino;
  destinoRef?: Destino;
  contatoRealizado?: boolean;
  contato_realizado?: boolean;
  contatoRealizadoPor?: string;
  contato_realizado_por?: string;
  contatoRealizadoPorNome?: string;
  contatoRealizadoEm?: string;
  contato_realizado_em?: string;
}

/**
 * Representa um lembrete manual agendado para um orçamento ("Me Lembre Depois").
 */
export interface Lembrete {
  id: string;
  orcamentoId?: string;
  orcamento_id?: string;
  viagemId?: string;
  viagem_id?: string;
  criadorId?: string;
  criador_id?: string;
  consultorId: string;
  consultor_id?: string;
  dataLembrete: string; // YYYY-MM-DD
  data_lembrete?: string;
  periodo: 'manha' | 'tarde' | 'noite';
  descricao?: string;
  arquivado: boolean;
  createdAt?: string;
  created_at?: string;
}

/**
 * Representa um comentário ou anotação em um item.
 */
export interface Comentario {
  id: string;
  tipo_item: 'orcamento' | 'viagem' | 'produto';
  item_id: string;
  autor_id: string;
  texto: string;
  created_at: string;
  // Campos populados via JOIN
  autor?: PerfilConsultor;
}

export interface MensagemDireta {
  id: string;
  remetente_id: string;
  assunto: string;
  conteudo: string;
  created_at: string;
  parent_id?: string;
  thread_id?: string;
  remetente?: PerfilConsultor;
  mensagem_destinatarios?: MensagemDestinatario[];
}

export interface MensagemDestinatario {
  id: string;
  mensagem_id: string;
  destinatario_id: string;
  tipo: 'para' | 'cc';
  created_at: string;
  destinatario?: PerfilConsultor;
}

/**
 * Representa uma notificação/alerta de menção ou mensagem direta.
 */
export interface Notificacao {
  id: string;
  user_id: string;
  comentario_id?: string;
  mensagem_id?: string;
  tipo_item: 'orcamento' | 'viagem' | 'produto' | 'mensagem';
  item_id: string;
  parent_id: string;
  lida: boolean;
  arquivada: boolean;
  created_at: string;
  // Campos populados via JOIN
  comentario?: Comentario;
  mensagem?: MensagemDireta;
}

/**
 * Representa um item de alerta na Caixa de Entrada (manual, SLA ou mensagem direta)
 */
export interface AlertItem {
  id: string; // Chave combinada única
  type: 'manual' | 'passport' | 'refund' | 'mention' | 'direct_message' | 'campaign_notification' | 'pre-embarque' | 'pos-viagem-nps' | 'escala_solicitacao' | 'escala_lembrete' | 'atendimento_balcao' | 'financeiro' | 'risk_alerta';
  title: string;
  sender: string;
  senderAvatar?: string;
  dateStr: string;
  periodText?: string;
  subject: string;
  body: string;
  targetId: string; // Para links e navegação profunda
  arquivado: boolean;
  consultorId: string;
  consultorNome: string;
  createdAt: string;
  eventDate: string; // Data alvo do evento (YYYY-MM-DD)
  recipientsHtml?: string; // HTML com lista de Para e Cc
  isSent?: boolean; // Se foi enviada pelo próprio usuário
  isDecision?: boolean; // Se é um registro de decisão/aprovação finalizada pelo Admin
  criadorId?: string;
  isDelegated?: boolean;
  isCreatedByMe?: boolean;
  isReceivedByMe?: boolean;
  senderId?: string; // ID do remetente original
  parentId?: string;
  threadId?: string;
  referenciaTipo?: 'viagem' | 'orcamento';
  referenciaId?: string;
  referenciaLabel?: string;
  solicitacaoStatus?: 'pendente_colega' | 'pendente_admin' | 'pendente_consultor' | 'aprovado' | 'recusado';
  calendarOnly?: boolean;
  calendarCategory?: 'embarque_agenda' | 'sla_acao' | 'retorno_agenda';
}

/**
 * Parâmetros para fechar negócio e converter orçamento em viagem/produto.
 */
export interface ConvertToTripOptions {
  cNome: string;
  cEmail: string;
  cTelefone: string;
  cDoc: string;
  cDataNascimento?: string;
  folderDriveUrl?: string;
  isNovaViagem: boolean;
  vValor: number;
  origem?: string;
  // Se for nova viagem:
  vDestino?: string;
  vDestinoId?: string;
  vLoc?: string;
  vIda?: string; // YYYY-MM-DD
  vVolta?: string; // YYYY-MM-DD
  vDataFinanceiro?: string; // YYYY-MM-DD
  vStatus?: string;
  vObs?: string;
  prodTipo: string;
  prodFornecedor: string;
  prodDescricao: string;
  prodTarifa?: number;
  prodTaxa?: number;
  prodComissao?: number;
  prodMarkup?: number;
  prodRav?: number;
  prodCodigoReserva?: string;
  prodDataServico?: string;
  // Se for viagem existente:
  viagemId?: string;
  existingTripValorTotal?: number;
  existingTripDataIda?: string;
}

/**
 * Parâmetros para execução do assistente de remarcação de viagem
 */
export interface RemarcacaoViagemParams {
  viagemId: string;
  novaDataIda: string; // YYYY-MM-DD
  novaDataVolta?: string | null; // YYYY-MM-DD
  novosTrechos?: Array<{
    origem: string;
    destino: string;
    dataIda: string;
    dataVolta?: string;
    horaIda?: string;
    horaVolta?: string;
  }>;
  temTaxaRemarcacao: boolean;
  taxaValor?: number;
  taxaFornecedor?: string;
  taxaTarifa?: number;
  taxaTaxaEmbarque?: number;
  taxaComissao?: number;
  taxaMarkup?: number;
  taxaRav?: number;
  taxaTipo?: string;
  motivoRemarcacao?: string;
  consultorId: string;
  consultorNome?: string;
}

export interface MetaPeriodo {
  id: string;
  nome: string;
  data_inicio: string;
  dataInicio?: string;
  data_fim: string;
  dataFim?: string;
  tipo_calculo: 'bruto' | 'lucro' | 'orcamentos' | 'vendas' | string;
  tipoCalculo?: 'bruto' | 'lucro' | 'orcamentos' | 'vendas' | string;
  is_campanha: boolean;
  isCampanha?: boolean;
  is_meta_loja?: boolean;
  isMetaLoja?: boolean;
  valor_meta?: number;
  valorMeta?: number;
  created_at?: string;
  updated_at?: string;
  faixas?: MetaFaixa[];
}

export interface MetaFaixa {
  id: string;
  periodo_id: string;
  periodoId?: string;
  nome: string;
  valor_minimo: number;
  valorMinimo?: number;
  bonus_xp: number;
  bonusXp?: number;
  recompensa?: string;
  cor: string;
  corHex?: string;
  created_at?: string;
}

/**
 * Representa um turno pré-configurado com legenda e cores.
 */
export interface TurnoConfig {
  codigo: string; // Ex: '10-17', '12-19', '14-21', '15-22', 'Folga', 'Férias', 'Reunião', 'F'
  label: string;  // Ex: '10:00 - 17:00'
  corClass: string; // Ex: 'c10', 'c12', 'c14', 'c15', 'folga', 'ferias', 'event', 'off'
  descricao?: string;
}

/**
 * Representa o turno de um consultor em uma data específica.
 */
export interface EscalaDiaria {
  id?: string;
  consultor_id: string;
  consultor_nome?: string;
  equipe?: string;
  data: string; // YYYY-MM-DD no banco, exibido obrigatoriamente como DD/MM/AAAA na UI
  turno_codigo: string; // ex: '10-17', 'Folga', 'Férias', etc.
  observacao_custom?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CelulaEscalaItem {
  turno: string;
  observacao?: string;
}

/**
 * Representa uma solicitação de alteração de escala ou folga/férias.
 */
export interface SolicitacaoEscala {
  id: string;
  tipo: 'troca' | 'folga' | 'ferias' | 'atendimento_balcao';
  solicitante_id: string;
  solicitante_nome?: string;
  destinatario_id?: string; // Preenchido no caso de troca entre consultores
  destinatario_nome?: string;
  data_origem: string; // YYYY-MM-DD no banco, exibido obrigatoriamente como DD/MM/AAAA na UI
  turno_origem?: string;
  data_destino?: string; // YYYY-MM-DD (para trocas de data), exibido obrigatoriamente como DD/MM/AAAA na UI
  turno_destino?: string;
  motivo?: string;
  status: 'pendente_colega' | 'pendente_admin' | 'pendente_consultor' | 'aprovado' | 'recusado';
  resposta_admin?: string;
  respondido_por?: string;
  respondido_em?: string;
  created_at: string;
  updated_at?: string;
}

/**
 * Representa o saldo e histórico do Banco de Folgas de um consultor.
 */
export interface BancoFolgasItem {
  id?: string;
  consultor_id: string;
  consultor_nome: string;
  equipe?: string;
  saldo_dias: string | number; // Ex: "1", "10", "2", "—"
  detalhes_historico: string; // Ex: "Meta Jun", "8mar26 - Folga ref 22/03..."
  updated_at?: string;
}

/**
 * Representa um evento, treinamento ou reunião na escala.
 */
export interface EventoEscalaItem {
  id?: string;
  data: string; // YYYY-MM-DD ou DD/MM
  consultor_nome: string; // Nome do consultor ou 'Equipe'
  titulo: string; // Ex: "SACFLOW às 14:30"
  descricao?: string;
  created_at?: string;
}

/**
 * Representa o histórico de plantões de consultores nos últimos feriados.
 */
export interface FeriadoPlantaoInfo {
  id?: string;
  data: string; // Ex: "09/07"
  dataIso?: string;
  nome: string; // Ex: "Revolução Constitucionalista (SP)"
  nomeCurto: string; // Ex: "09/07 Rev. SP"
  consultoresTrabalharam: string[]; // Nomes dos consultores que efetivamente trabalharam
  updated_at?: string;
}

// ============================================================================
// PAXFLOW STUDIO™ - TIPOS DE PROPOSTAS, CADERNOS E EXTRAÇÃO DE PDFs
// ============================================================================

export interface StudioItemItinerario {
  id: string;
  tipo: 'voo' | 'hotel' | 'passeio' | 'seguro' | 'transfer' | 'nota';
  titulo: string;
  subtitulo?: string;
  horario?: string;
  dataInicio?: string;
  dataFim?: string;
  horaInicio?: string;
  horaFim?: string;
  origem?: string;
  destino?: string;
  companhia?: string;
  numeroVoo?: string;
  quarto?: string;
  regime?: string;
  terminal?: string;
  bagagem?: string;
  status?: 'confirmado' | 'pendente' | 'solicitado';
  localizador?: string;
  fornecedor?: string;
  endereco?: string;
  linkMaps?: string;
  linkAcao?: string;
  rotuloLink?: string;
  observacoes?: string;
  valor?: number;
}

export interface StudioDiaItinerario {
  diaNumero: number;
  dataStr: string; // YYYY-MM-DD
  data?: string; // alias para dataStr
  tituloDia: string;
  itens: StudioItemItinerario[];
}

export interface StudioAceiteFormal {
  data_aceite: string; // ISO
  ip?: string;
  cliente_nome: string;
  documento?: string;
  dispositivo?: string;
  termos_versao?: string;
}

export interface StudioCruzeiroEscala {
  dia: string;
  porto: string;
  chegada?: string;
  partida?: string;
  ancorado?: boolean;
}

export interface StudioCruzeiroExtraido {
  navio: string;
  reserva?: string;
  cabine?: string;
  deck?: string;
  categoria?: string;
  experiencia?: string;
  portoEmbarque: string;
  dataEmbarque: string;
  horaCheckIn?: string;
  portoDesembarque?: string;
  dataDesembarque?: string;
  itinerarioEscalas?: StudioCruzeiroEscala[];
  servicosAdicionais?: string[];
  contatoEmergencia?: {
    nome: string;
    telefone?: string;
  };
}

export interface StudioDadosExtraidos {
  arquivosProcessados?: string[];
  voos?: Array<{
    companhia: string;
    voo: string;
    origem: string;
    destino: string;
    dataIda: string;
    horaIda?: string;
    dataVolta?: string;
    horaVolta?: string;
    localizador?: string;
    bilhete?: string;
  }>;
  hospedagens?: Array<{
    hotel: string;
    cidade?: string;
    checkIn: string;
    checkOut: string;
    noites?: number;
    quarto?: string;
    regime?: string;
    voucher?: string;
    taxas?: string;
  }>;
  cruzeiros?: StudioCruzeiroExtraido[];
  servicos?: Array<{
    tipo: string;
    descricao: string;
    data?: string;
    dataFim?: string;
    fornecedor?: string;
    voucher?: string;
    valor?: number;
  }>;
  cliente?: {
    nome: string;
    email?: string;
    telefone?: string;
  };
  passageiros?: Array<{
    nome: string;
    tipo?: string;
    nascimento?: string;
  }>;
  bilhetes?: Array<{
    numero: string;
    passageiro?: string;
    localizador?: string;
  }>;
  valores?: {
    total: number;
    moeda: string;
    condicoesPagamento?: string;
  };
}

export interface StudioProposta {
  id: string;
  agencia_id?: string;
  consultor_id?: string;
  consultor_nome?: string;
  consultor_avatar?: string;
  consultor_whatsapp?: string;
  consultor_telefone?: string;
  consultor_email?: string;
  titulo_cabecalho?: string;
  cliente_nome: string;
  cliente_whatsapp?: string;
  cliente_email?: string;
  destino: string;
  data_ida?: string;
  data_volta?: string;
  valor_total: number;
  moeda: string;
  foto_capa_url?: string;
  dados_extraidos?: StudioDadosExtraidos;
  itinerario_dias: StudioDiaItinerario[];
  status: 'RASCUNHO' | 'ENVIADO' | 'APROVADO' | 'EFETIVADO' | 'EFETIVADA';
  aceite_formal?: StudioAceiteFormal | null;
  visualizacoes_count?: number;
  ultima_visualizacao_em?: string;
  orcamento_origem_id?: string;
  created_at?: string;
  updated_at?: string;
}

// ============================================================================
// DOCUMENTOS E ANEXOS (MÚLTIPLOS ANEXOS COM IDENTIFICADOR)
// ============================================================================

export type TipoDocumentoAnexo =
  | 'PASSAPORTE'
  | 'RG'
  | 'CNH'
  | 'VISTO'
  | 'VOUCHER_AEREO'
  | 'VOUCHER_HOTEL'
  | 'INGRESSO'
  | 'VOUCHER_TRANSPORTE'
  | 'SEGURO'
  | 'CONTRATO'
  | 'ROTEIRO'
  | 'OUTROS';

export interface DocumentoAnexo {
  id: string;
  agencia_id?: string;
  viagem_id?: string;
  cliente_id?: string;
  rotulo: string; // Ex: "Passaporte João", "Voucher Fasano", "CNH Titular"
  tipo_documento: TipoDocumentoAnexo;
  numero_documento?: string;
  data_validade?: string;
  nome_original: string;
  storage_path: string;
  mime_type?: string;
  tamanho_bytes?: number;
  passageiro_nome?: string; // Nome do passageiro (titular ou dependente)
  created_at?: string;
  created_by?: string;
}

/**
 * Canal de captação e origem do lead/orçamento (cadastrável dinamicamente)
 */
export interface OrigemLead {
  id: string;
  nome: string;
  icone: string;
  ativo: boolean;
  ordem?: number;
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
}

// ============================================================================
// MÓDULO FINANCEIRO — CONTAS A PAGAR, REMESSAS E PLANO DE CONTAS
// ============================================================================

export interface FinTipoCusto {
  id: string;
  codigo: number;
  nome: string;
  ativo: boolean;
  ordem?: number;
  created_at?: string;
}

export interface FinCategoria {
  id: string;
  tipo_custo_id: string;
  nome: string;
  ativo: boolean;
  ordem?: number;
  tipo_custo?: FinTipoCusto;
  created_at?: string;
}

export interface FinSubcategoria {
  id: string;
  categoria_id: string;
  nome: string;
  ativo: boolean;
  created_at?: string;
}

export interface FinContaBancaria {
  id: string;
  nome_banco: string;
  tipo: 'corrente' | 'poupanca' | 'caixa';
  saldo_inicial?: number;
  ativo: boolean;
  created_at?: string;
}

export type FinStatusRemessa = 'aberta' | 'parcial' | 'paga' | 'cancelada';

export interface FinRemessa {
  id: string;
  favorecido: string;
  data_prevista: string;
  valor_total: number;
  status: FinStatusRemessa;
  forma_pagamento?: FinFormaPagamento;
  conta_bancaria_id?: string;
  conta_bancaria?: FinContaBancaria;
  data_pagamento?: string;
  baixado_por?: string;
  comprovante_url?: string;
  observacoes?: string;
  criado_por?: string;
  created_at?: string;
  updated_at?: string;
  itens?: FinContaPagar[];
}

export interface FinFornecedor {
  id: string;
  nome: string;
  cpf_cnpj?: string;
  observacoes?: string;
  ativo: boolean;
  created_at?: string;
  updated_at?: string;
}

export type FinFormaPagamento = 'pix' | 'boleto' | 'transferencia' | 'debito' | 'dinheiro';
export type FinStatusConta = 'pendente' | 'pago' | 'atrasado' | 'cancelado';
export type FinPeriodicidade = 'mensal' | 'anual' | 'semanal';

export interface FinContaPagar {
  id: string;
  remessa_id?: string;
  tipo_custo_id: string;
  categoria_id: string;
  subcategoria_id?: string;
  conta_bancaria_id?: string;
  viagem_id?: string;
  contrato_recorrente_id?: string;
  favorecido: string;
  descricao?: string;
  valor_nominal: number;
  valor_estimado?: boolean;
  juros_multa?: number;
  desconto?: number;
  valor_pago?: number;
  data_vencimento: string; // YYYY-MM-DD nominal
  data_vencimento_operacional?: string; // YYYY-MM-DD ajustada por dias úteis
  data_pagamento?: string; // YYYY-MM-DD
  forma_pagamento?: FinFormaPagamento;
  status: FinStatusConta;
  parcela_numero?: number;
  parcela_total?: number;
  recorrente?: boolean;
  periodicidade?: FinPeriodicidade;
  comprovante_url?: string;
  observacoes?: string;
  criado_por?: string;
  baixado_por?: string;
  created_at?: string;
  updated_at?: string;
  // Joins opcionais
  fornecedor_id?: string;
  tipo_custo?: FinTipoCusto;
  categoria?: FinCategoria;
  subcategoria?: FinSubcategoria;
  conta_bancaria?: FinContaBancaria;
  remessa?: FinRemessa;
  viagem?: {
    id: string;
    destino?: string;
    status?: string;
    codigo_localizador?: string;
    data_financeiro?: string | null;
    processo_conferido?: boolean;
  };
}

export interface FinAuditoria {
  id: string;
  conta_id: string;
  usuario_id: string;
  usuario_nome?: string;
  acao: 'criacao' | 'edicao' | 'baixa' | 'estorno' | 'cancelamento';
  detalhes: Record<string, any>;
  created_at: string;
}

export interface FinFiltrosContas {
  periodoTipo: 'mes' | 'personalizado';
  mes?: number;
  meses?: number[];
  ano?: number;
  dataInicio?: string;
  dataFim?: string;
  tipoDataFiltro?: 'vencimento' | 'pagamento';
  status: 'todos' | FinStatusConta;
  tipoCustoId?: string;
  categoriaId?: string;
  contaBancariaId?: string;
  formaPagamento?: string;
  buscaFavorecido?: string;
  buscaGeral?: string;
  valorMin?: number;
  valorMax?: number;
  naturezaLancamento?: 'todos' | 'avulso' | 'recorrente' | 'parcelado' | 'remessa' | 'estimado';
  ignorarMes?: boolean;
}

export interface FinResumoLiquidez {
  totalAPagarMes: number;
  totalPagoMes: number;
  totalAtrasadas: number;
  totalProximos7Dias: number;
  qtdPendentes: number;
  qtdAtrasadas: number;
}

export interface FinPrevistoVsRealizadoItem {
  tipoCustoId: string;
  tipoCustoNome: string;
  categoriaId: string;
  categoriaNome: string;
  valorPrevisto: number;
  valorRealizado: number;
  variacao: number;
  percentualVariacao: number;
}

export interface FinDiaCalendario {
  dia: number;
  dataIso: string;
  diaSemana: number; // 0 (Dom) a 6 (Sáb)
  diaSemanaLabel: string; // 'Dom', 'Seg', etc.
  ehFimDeSemana: boolean;
  ehDiaPico: boolean; // Dias 1, 5, 10, 15, 20 e 30
  totalNominal: number;
  totalPago: number;
  qtdTitulos: number;
  qtdPendentes: number;
  qtdAtrasadas: number;
  qtdPagas: number;
  titulos: FinContaPagar[];
}

export interface FinCalendarioMensalResumo {
  dias: FinDiaCalendario[];
  diaMaiorDesembolso?: { dia: number; total: number };
  mediaDiariaDesembolso: number;
  diasComVencimento: number;
}

// ============================================================================
// PAXFLOW CLAUDIA™ — TRIAGEM AUTÔNOMA, GOVERNANÇA & SIMULADOR (FASE 1)
// ============================================================================

export type ClaudiaModoOperacao = 'desligada' | 'homologacao_whitelist' | 'producao';
export type ClaudiaTomDeVoz = 'acolhedor' | 'consultivo_executivo' | 'concierge_luxury';
export type ClaudiaNivelEmojis = 'nenhum' | 'moderado' | 'expressivo';
export type ClaudiaRegimeHorario = '24x7' | 'apenas_fora_expediente';
export type ClaudiaRegraDistribuicao = 'roleta_escala' | 'mesa_unica' | 'especialista_destino' | 'fila_gestor';
export type ClaudiaRegraAbandono = 'silencioso' | 'criar_lead_incompleto';
export type ClaudiaStatusAtendimento =
  | 'em_triagem'
  | 'qualificado'
  | 'humano_assumiu'
  | 'transferido_pos_venda'
  | 'limite_turnos_atingido'
  | 'arquivado';

export type ClaudiaModoTravaPosHandoff = 'desligado' | 'cooldown_telefone' | 'trava_departamento';

export interface ClaudiaConfig {
  id?: string;
  modo_operacao: ClaudiaModoOperacao;
  canal_whatsapp_ativo: boolean;
  canal_instagram_dm_ativo: boolean;
  canal_instagram_comentarios_ativo: boolean;
  transcricao_audio_ativa: boolean;
  regime_horario: ClaudiaRegimeHorario;
  horario_expediente_inicio: string;
  horario_expediente_fim: string;

  whitelist_telefones: string[];
  whitelist_instagram: string[];
  whitelist_ignorar_travas_teste: boolean;

  nome_assistente: string;
  tom_de_voz: ClaudiaTomDeVoz;
  nivel_emojis: ClaudiaNivelEmojis;
  msg_boas_vindas: string;
  msg_handoff_comercial: string;
  msg_handoff_pos_venda: string;
  msg_fora_expediente: string;
  instrucoes_extras_prompt?: string;

  max_turnos_triagem: number;
  janela_contexto_mensagens: number;
  limite_diario_atendimentos: number;
  tempo_lembrete_abandono_min: number;
  tempo_arquivar_abandono_horas: number;
  tempo_followup_proposta_horas: number;

  guardrail_proibir_perguntar_budget: boolean;
  guardrail_proibir_estimar_precos: boolean;
  guardrail_bloquear_viagem_ativa: boolean;
  guardrail_detectar_pos_venda: boolean;
  guardrail_desmembrar_multiplos_destinos: boolean;
  guardrail_checagem_documental_risk_score: boolean;
  palavras_gatilho_humano: string[];
  produtos_nao_operados: string[];

  regra_distribuicao: ClaudiaRegraDistribuicao;
  regra_abandono: ClaudiaRegraAbandono;
  modo_trava_pos_handoff: ClaudiaModoTravaPosHandoff;
  cooldown_pos_handoff_horas: number;
  digisac_departamento_triagem_id?: string;
  digisac_departamento_vendas_id?: string;
  digisac_departamento_pos_venda_id?: string;

  updated_by?: string;
  updated_at?: string;
}

export interface ClaudiaDadosColetados {
  nome?: string;
  telefone?: string;
  destino?: string;
  destinos_multiplos?: string[];
  periodo_estimado?: string;
  quantidade_adultos?: number;
  quantidade_criancas?: number;
  idade_criancas?: number[];
  tem_flexibilidade?: boolean;
  intencao_detectada?: 'nova_venda' | 'pos_venda' | 'produto_nao_operado' | 'humano';
  gatilho_humano_acionado?: boolean;
  dados_faltantes: string[];
  cheat_sheet?: {
    ocasiao?: string;
    perfil_compra?: string;
    alerta_documental?: string;
  };
}

export interface ClaudiaMensagemItem {
  autor: 'cliente' | 'claudia' | 'sistema';
  texto: string;
  timestamp: string;
  guardrail?: string;
}

export interface ClaudiaSimulacaoEstado {
  turnos_ia_count: number;
  status: ClaudiaStatusAtendimento;
  dados_coletados: ClaudiaDadosColetados;
  historico_mensagens: ClaudiaMensagemItem[];
  ultimo_guardrail_acionado?: string;
  motivo_transbordo?: string;
}

export interface ClaudiaAtendimentoRecord {
  id: string;
  canal: 'whatsapp' | 'instagram' | 'simulador_interno';
  is_teste: boolean;
  identificador_cliente: string;
  digisac_ticket_id?: string | null;
  digisac_contact_id?: string | null;
  nome_identificado?: string | null;
  turnos_ia_count: number;
  dados_coletados: ClaudiaDadosColetados;
  historico_mensagens: ClaudiaMensagemItem[];
  status: ClaudiaStatusAtendimento;
  motivo_transbordo?: string | null;
  orcamento_id?: string | null;
  consultor_atribuido_id?: string | null;
  lembrete_abandono_enviado_em?: string | null;
  followup_proposta_enviado_em?: string | null;
  origem_campanha?: string | null;
  meta_referral?: Record<string, any> | null;
  created_at?: string;
  updated_at?: string;
}

export interface ClaudiaDiagnosticoCliente {
  tipo: 'novo_lead' | 'viagem_ativa' | 'vip_recorrente';
  deveBloquearIA: boolean;
  motivo: string;
  cliente?: { id: string; nome: string; telefone?: string; consultor_responsavel_id?: string | null };
  viagemAtiva?: { id: string; destino: string; status: string; consultor_id?: string | null };
  consultorSugeridoId?: string | null;
  tagSugerida?: string;
}

export interface ClaudiaDepartamentoDigisac {
  id: string;
  name: string;
}

export interface ClaudiaMetricasExecutivas {
  totalContatos: number;
  totalQualificados: number;
  taxaConversaoPct: number;
  curiososOuAbandonos: number;
  posVendaTransferidos: number;
  assumidosHumanos: number;
  totalOrcamentosVinculados: number;
  vendasFechadasCount: number;
  receitaFaturada: number;
  atendimentosFiltrados: ClaudiaAtendimentoRecord[];
}

export interface ClaudiaAiUsageMeta {
  model: string;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  custoEstimadoUsd: number;
  bypassedLlm?: boolean;
}

// ============================================================================
// CONCILIAÇÃO BANCÁRIA N:N (ENTRADAS x VENDAS)
// ============================================================================

export type OrigemLancamentoBancario = 'extrato_importado' | 'manual';

export type OrigemTipoEntradaBancaria =
  | 'cliente_direto'
  | 'maquininha_cartao'
  | 'operadora_comissao'
  | 'transferencia_interna'
  | 'outros';

export type NaturezaAlocacaoVenda = 'recebimento_cliente' | 'repasse_comissao';

export type StatusMedidorConciliacao =
  | 'nao_aplicavel'
  | 'sem_entrada'
  | 'parcial'
  | 'conciliado'
  | 'excedente';

export interface FormaRecebimentoConfig {
  id: string;
  nome: string;
  icone?: string;
  ativo: boolean;
  entra_no_banco?: boolean;
}

export interface FinCategoriaEntradaConciliacao {
  id: string;
  nome: string;
  descricao?: string | null;
  aguardando_venda: boolean;
  ativo: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ConciliacaoVendaVinculo {
  id: string;
  extrato_transacao_id: string;
  viagem_id: string;
  produto_viagem_id?: string | null;
  codigo_localizador?: string | null;
  natureza_alocacao: NaturezaAlocacaoVenda;
  valor_alocado: number;
  valor_taxa_retencao: number;
  observacoes?: string | null;
  criado_por?: string | null;
  created_at?: string;
  viagem?: {
    id: string;
    codigo_ref?: string;
    destino?: string;
    data_ida?: string;
    valor_total?: number;
    cliente?: { nome?: string } | null;
  } | null;
  transacao?: {
    id: string;
    data_transacao: string;
    descricao: string;
    pagador_nome?: string | null;
    valor: number;
    banco_origem?: string | null;
    conta_bancaria_id?: string | null;
    origem_tipo?: OrigemTipoEntradaBancaria | null;
  } | null;
}

export interface MedidorConciliacaoVenda {
  valorEsperado: number;
  valorRecebidoLiquido: number;
  valorTaxasRetencoes: number;
  valorLiquidado: number;
  saldoPendente: number;
  percentual: number;
  status: StatusMedidorConciliacao;
}

export interface ResumoConciliacaoVenda {
  viagemId: string;
  codigoRef: string;
  clienteNome: string;
  destino: string;
  dataIda: string;
  valorTotalViagem: number;
  medidorCliente: MedidorConciliacaoVenda;
  medidorComissao: MedidorConciliacaoVenda;
  vinculos: ConciliacaoVendaVinculo[];
  produtos: Array<{
    id: string;
    tipo: string;
    fornecedor: string;
    descricao: string;
    codigo_reserva?: string;
    status?: string;
    comissao?: number;
    rav?: number;
    markup?: number;
  }>;
  localizadores: string[];
}



