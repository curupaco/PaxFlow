import { supabase, getSessaoAtual } from '../services/supabase';
import { Orcamento, Viagem, PerfilConsultor, MetaPeriodo, MetaFaixa } from '../types';
import { getAvatarSvg, mesclarAvataresLocais } from '../services/avatars';import { MetasService } from '../services/metasService';
import { parseBrFloat } from '../services/csvImporter';
import { renderHelpIcon } from '../utils/helpHelper';
import { escapeHtml } from '../utils/textHelper';
import { NextTripDashboardWidget } from '../components/dashboard/NextTripDashboardWidget';
import { NextTripEngineService } from '../services/nextTripEngineService';
import { SendTemplateMessageModal } from '../components/dashboard/SendTemplateMessageModal';import { ViagensDivisoesService } from '../services/viagensDivisoesService';
import { showPaxFlowToast } from '../services/dialog';
import { 
  PerformanceComparativaService, 
  PresetPacingTipo, 
  CurvaSResult, 
  LinhaConsultorComparativo 
} from '../services/performanceComparativaService';

// Injeta estilos específicos premium para o Dashboard de Relatórios
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    .dashboard-glass {
      background: rgba(255, 255, 255, 0.7);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(226, 232, 240, 0.8);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    html.dark .dashboard-glass {
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(51, 65, 85, 0.5);
    }
    .dashboard-glass:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 20px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.03);
    }
    html.dark .dashboard-glass:hover {
      box-shadow: 0 12px 24px -3px rgba(0, 0, 0, 0.35), 0 4px 8px -2px rgba(0, 0, 0, 0.25);
    }
    @media print {
      body * {
        visibility: hidden !important;
      }
      #dashboard-metrics-container, #dashboard-metrics-container * {
        visibility: visible !important;
      }
      #dashboard-metrics-container {
        position: absolute;
        left: 0;
        top: 0;
        width: 100% !important;
        background: white !important;
        color: black !important;
      }
      .no-print {
        display: none !important;
      }
    }
    .kpi-card {
      position: relative;
      overflow: hidden;
    }
    .kpi-card::after {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 60%);
      pointer-events: none;
      transition: all 0.5s ease;
      opacity: 0;
    }
    .kpi-card:hover::after {
      top: -20%;
      left: -20%;
      opacity: 1;
    }
    @keyframes drawDonut {
      to { stroke-dashoffset: 0; }
    }
    .donut-segment {
      transition: stroke-dasharray 0.5s ease, stroke-dashoffset 0.5s ease, stroke-width 0.2s ease;
      cursor: pointer;
    }
    .donut-segment:hover {
      stroke-width: 7.5;
    }
    @keyframes progressFill {
      from { width: 0%; }
    }
    .funnel-bar-fill {
      animation: progressFill 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
  `;
  document.head.appendChild(style);
}

type PeriodType = 'mes_atual' | '30_dias' | '90_dias' | 'ano_atual' | 'todo_periodo';

export class ComercialDashboard {
  private container: HTMLElement;
  private user: any = null;
  private perfil: PerfilConsultor | null = null;
  
  // Dados brutos carregados
  private orcamentos: Orcamento[] = [];
  private viagens: Viagem[] = [];
  private consultores: PerfilConsultor[] = [];
  private locPagamentos: any[] = [];
  private metas: MetaPeriodo[] = [];
  
  // Estados de filtros
  private selectedPeriod: PeriodType = 'mes_atual';
  private selectedConsultantId: string = 'todos'; // 'todos' ou ID específico (apenas para admins)
  private selectedMetaId: string = 'todas';
  private selectedMetaView: string = 'agency'; // 'agency' ou 'consultant-{id}'

  // Estados do Console Comparativo de Performance & Pacing
  public activeDashboardMode: 'mensal' | 'comparativo' = 'mensal';
  public comparativoPreset: PresetPacingTipo = 'mom_same_period';
  public comparativoCustomDatas = {
    dataAtualInicio: '',
    dataAtualFim: '',
    dataAnteriorInicio: '',
    dataAnteriorFim: ''
  };
  public comparativoTipoProduto: string = 'todos';
  public comparativoDestino: string = 'todos';
  public dadosComparativos: any = null;
  public carregandoComparativo: boolean = false;
  public modoVisualizacaoTime: 'tabela' | 'cards' = 'tabela';
  public tiposProdutoDisponiveis: Array<{ id: string; nome: string; icone?: string }> = [];
  
  // Auxiliares de carregamento/offline
  private isFallbackMode: boolean = false;
  private realtimeChannel: any = null;
  private storageListener: ((e: StorageEvent) => void) | null = null;
  private containerMetaClickHandler: ((e: Event) => void) | null = null;
  private containerDestinoInputHandler: ((e: Event) => void) | null = null;
  private containerChangeHandler: ((e: Event) => void) | null = null;
  private containerClickHandler: ((e: Event) => void) | null = null;
  private containerCompChangeHandler: ((e: Event) => void) | null = null;
  private timerBuscaDestino: any = null;
  private lastFetchedMetasTime: number = 0;
  private countdownInterval: any = null;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  /**
   * Inicializa o Dashboard: valida autenticação, busca dados e renderiza
   */
  public async init(): Promise<void> {
    try {
      // 1. Validar autenticação e perfil
      const { user, perfil, error } = await getSessaoAtual();
      if (error || !user) {
        this.renderAuthError('Usuário não autenticado. Por favor, faça login.');
        return;
      }
      this.user = user;
      this.perfil = perfil;

      // 2. Carregar dados (consultores, orçamentos, viagens)
      await this.loadConsultores();
      await this.loadData();
      await this.loadMetas();
      this.startMetasTimer();

      // 3. Configurar atualizações em tempo real (Supabase Realtime e localStorage)
      this.setupRealtime();
      this.setupStorageListener();

      // 4. Renderizar interface principal
      this.render();
      this.setupEventListeners();

    } catch (err: any) {
      console.error('Erro na inicialização do Dashboard Comercial:', err);
      this.renderAuthError(`Ocorreu um erro interno: ${err.message}`);
    }
  }

  /**
   * Configura canal em tempo real do Supabase para atualizar o Dashboard automaticamente
   */
  private setupRealtime(): void {
    try {
      if (this.realtimeChannel) {
        try {
          supabase.removeChannel(this.realtimeChannel);
        } catch (e) {}
        this.realtimeChannel = null;
      }

      const channelName = `comercial-dashboard-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      this.realtimeChannel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orcamentos' },
          async (payload: any) => {
            try {
              if (this.perfil?.role !== 'admin') {
                const rowConsultorId = payload.new?.consultor_id || payload.old?.consultor_id;
                if (rowConsultorId && this.user?.id && rowConsultorId !== this.user.id) {
                  return;
                }
              }
              await this.loadData();
              this.renderMetricsSection();
            } catch (err) {
              console.warn('[ComercialDashboard] Falha ao atualizar realtime de orçamentos:', err);
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'viagens' },
          async (payload: any) => {
            try {
              if (this.perfil?.role !== 'admin') {
                const rowConsultorId = payload.new?.consultor_id || payload.old?.consultor_id;
                if (rowConsultorId && this.user?.id && rowConsultorId !== this.user.id) {
                  return;
                }
              }
              await this.loadData();
              this.renderMetricsSection();
            } catch (err) {
              console.warn('[ComercialDashboard] Falha ao atualizar realtime de viagens:', err);
            }
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('[ComercialDashboard] Erro ao registrar realtime:', e);
    }
  }

  /**
   * Configura ouvinte para sincronização do localStorage entre abas
   */
  private setupStorageListener(): void {
    if (typeof window === 'undefined' || this.storageListener) return;

    this.storageListener = (e: StorageEvent) => {
      const keyOrc = `paxflow-orcamentos-${this.user?.id || 'global'}`;
      if (e.key === keyOrc || e.key === 'paxflow-viagens-local') {
        this.loadData().then(() => this.renderMetricsSection());
      }
    };
    window.addEventListener('storage', this.storageListener);
  }

  /**
   * Destrutor da página (caso precise limpar timers/ouvintes)
   */
  public destroy(): void {
    if (this.realtimeChannel) {
      this.realtimeChannel.unsubscribe();
      this.realtimeChannel = null;
    }
    if (this.storageListener && typeof window !== 'undefined') {
      window.removeEventListener('storage', this.storageListener);
      this.storageListener = null;
    }
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    if (this.timerBuscaDestino) {
      clearTimeout(this.timerBuscaDestino);
      this.timerBuscaDestino = null;
    }
    if (this.containerMetaClickHandler) {
      this.container.removeEventListener('click', this.containerMetaClickHandler);
      this.containerMetaClickHandler = null;
    }
    if (this.containerDestinoInputHandler) {
      this.container.removeEventListener('input', this.containerDestinoInputHandler);
      this.containerDestinoInputHandler = null;
    }
    if (this.containerChangeHandler) {
      this.container.removeEventListener('change', this.containerChangeHandler);
      this.containerChangeHandler = null;
    }
    if (this.containerClickHandler) {
      this.container.removeEventListener('click', this.containerClickHandler);
      this.containerClickHandler = null;
    }
    if (this.containerCompChangeHandler) {
      this.container.removeEventListener('change', this.containerCompChangeHandler);
      this.containerCompChangeHandler = null;
    }
  }

  /**
   * Busca todos os consultores cadastrados (apenas admins)
   */
  private async loadConsultores(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('ativo', true)
        .order('nome', { ascending: true });

      if (error) throw error;

      this.consultores = mesclarAvataresLocais(data || []) as PerfilConsultor[];
    } catch (err: any) {
      console.warn('Erro ao carregar consultores para filtros (usando fallback):', err.message);
      this.consultores = [
        {
          id: this.user?.id || 'me',
          nome: this.perfil?.nome || 'Você',
          email: this.perfil?.email || '',
          role: this.perfil?.role || 'consultor',
          ativo: true
        }
      ];
    }
  }

  /**
   * Obtém a data de corte inicial para filtrar orçamentos e viagens na competência selecionada
   */
  private getDataCortePeriodo(): { iso: string; dateOnly: string } | null {
    const now = new Date();
    let d: Date;
    switch (this.selectedPeriod) {
      case 'mes_atual':
        d = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case '30_dias':
        d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90_dias':
        d = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'ano_atual':
        d = new Date(now.getFullYear(), 0, 1);
        break;
      case 'todo_periodo':
      default:
        return null;
    }
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return {
      iso: d.toISOString(),
      dateOnly: `${year}-${month}-${day}`
    };
  }

  /**
   * Carrega os orçamentos e viagens com tratamento de fallback local/offline
   */
  private async loadData(): Promise<void> {
    try {
      const dataCorte = this.getDataCortePeriodo();

      // 1. Carregar Orçamentos do banco com projeção cirúrgica e corte temporal
      let queryOrc = supabase.from('orcamentos').select(
        'id, consultor_id, cliente_id, nome_cliente, contato, destino, data_viagem, temperatura, tags, status, sub_status, notas_negociacao, valor_proposta, created_at, updated_at'
      );
      if (this.perfil?.role !== 'admin' && this.user?.id) {
        queryOrc = queryOrc.eq('consultor_id', this.user.id);
      }
      if (dataCorte) {
        queryOrc = queryOrc.gte('created_at', dataCorte.iso);
      }
      const { data: dataOrc, error: errOrc } = await queryOrc;
      if (errOrc) throw errOrc;

      this.orcamentos = (dataOrc || []).map(d => ({
        id: d.id,
        consultorId: d.consultor_id,
        clienteId: d.cliente_id,
        cliente_id: d.cliente_id,
        nomeCliente: d.nome_cliente,
        contato: d.contato,
        destino: d.destino,
        dataViagem: d.data_viagem,
        temperatura: d.temperatura,
        tags: d.tags || [],
        status: d.status,
        subStatus: d.sub_status,
        notasNegociacao: d.notas_negociacao,
        valorProposta: d.valor_proposta !== null && d.valor_proposta !== undefined ? Number(d.valor_proposta) : undefined,
        createdAt: d.created_at,
        updatedAt: d.updated_at
      }));

      // 2. Carregar Viagens do banco com projeção cirúrgica e corte temporal (schema oficial: tipo, comissao, markup, rav)
      let queryVia = supabase.from('viagens').select(
        'id, codigo_ref, cliente_id, consultor_id, destino, data_ida, data_volta, valor_total, status, codigo_localizador, origem, created_at, updated_at, data_financeiro, produtos:produtos_viagem(id, viagem_id, tipo, valor_venda, tarifa, taxa, comissao, markup, rav, fornecedor, descricao, codigo_reserva)'
      );
      if (this.perfil?.role !== 'admin' && this.user?.id) {
        const parceiroViagemIds = await ViagensDivisoesService.obterViagensDivididasPorConsultor(this.user.id);
        if (parceiroViagemIds.length > 0) {
          queryVia = queryVia.or(`consultor_id.eq.${this.user.id},id.in.(${parceiroViagemIds.join(',')})`);
        } else {
          queryVia = queryVia.eq('consultor_id', this.user.id);
        }
      }
      if (dataCorte) {
        queryVia = queryVia.or(`created_at.gte.${dataCorte.dateOnly},data_financeiro.gte.${dataCorte.dateOnly}`);
      }
      const { data: dataVia, error: errVia } = await queryVia;
      if (errVia) throw errVia;

      // 2.1. Carrega divisões de parcerias entre consultores (governança estrita, sem fallback de schema drift)
      const divisoesMap = new Map<string, any[]>();
      try {
        const { data: divData, error: divError } = await supabase
          .from('viagens_divisoes')
          .select('viagem_id, consultor_id, percentual, percentual_rav, is_titular');

        if (divError) throw divError;

        if (divData) {
          divData.forEach((row: any) => {
            const arr = divisoesMap.get(row.viagem_id) || [];
            arr.push(row);
            divisoesMap.set(row.viagem_id, arr);
          });
        }
      } catch (errDiv: any) {
        console.warn('Erro ao carregar viagens_divisoes no ComercialDashboard:', errDiv.message || errDiv);
      }

      this.viagens = (dataVia || []).map(d => ({
        ...d,
        id: d.id,
        clienteId: d.cliente_id,
        cliente_id: d.cliente_id,
        consultorId: d.consultor_id,
        consultor_id: d.consultor_id,
        destino: d.destino,
        dataIda: d.data_ida,
        data_ida: d.data_ida,
        dataVolta: d.data_volta,
        data_volta: d.data_volta,
        valorTotal: d.valor_total ? Number(d.valor_total) : 0,
        status: d.status,
        codigoLocalizador: d.codigo_localizador,
        createdAt: d.created_at,
        updatedAt: d.updated_at,
        dataFinanceiro: d.data_financeiro,
        data_financeiro: d.data_financeiro,
        produtos: d.produtos || [],
        divisoes: divisoesMap.get(d.id) || []
      }));

      // 3. Carregar Pagamentos e Formas de Recebimento (apenas das viagens carregadas)
      this.locPagamentos = [];
      try {
        const viagemIds = (dataVia || []).map(v => v.id);
        if (viagemIds.length > 0) {
          const { data: dataPags, error: errPags } = await supabase
            .from('loc_pagamentos')
            .select('viagem_id, valor, formas_recebimento(nome)')
            .in('viagem_id', viagemIds);
          if (errPags) throw errPags;
          if (dataPags) {
            this.locPagamentos = dataPags;
          }
        }
      } catch (err: any) {
        console.warn('Erro ao carregar pagamentos no dashboard:', err.message || err);
      }

    } catch (err: any) {
      console.error('Erro de conexão no ComercialDashboard:', err.message || err);
      this.isFallbackMode = false;
      throw err;
    }
  }

  /**
   * Aplica filtros temporais (Intervalo) e filtros por consultor aos registros carregados
   */
  private filterRecords(): { filteredOrc: Orcamento[]; filteredVia: Viagem[] } {
    const now = new Date();
    
    // 1. Filtragem por consultor
    let tempOrc = this.orcamentos;
    let tempVia = this.viagens;

    if (this.perfil?.role === 'admin') {
      // Se admin, filtra pelo consultor selecionado no dropdown
      if (this.selectedConsultantId !== 'todos') {
        tempOrc = tempOrc.filter(o => (o.consultorId || (o as any).consultor_id) === this.selectedConsultantId);
        tempVia = tempVia.filter(v => {
          const vConsultorId = v.consultorId || (v as any).consultor_id;
          const vRespId = (v as any).consultorResponsavelId || (v as any).consultor_responsavel_id;
          return vConsultorId === this.selectedConsultantId || 
                 vRespId === this.selectedConsultantId ||
                 ViagensDivisoesService.calcularParticipacaoConsultor(v, this.selectedConsultantId) > 0;
        });
      }
    } else {
      // Se consultor (ou perfil não-admin), restringe estritamente aos registros do consultor logado
      const currentUserId = this.user?.id;
      tempOrc = tempOrc.filter(o => (o.consultorId || (o as any).consultor_id) === currentUserId);
      tempVia = tempVia.filter(v => {
        const vConsultorId = v.consultorId || (v as any).consultor_id;
        const vRespId = (v as any).consultorResponsavelId || (v as any).consultor_responsavel_id;
        return vConsultorId === currentUserId || 
               vRespId === currentUserId ||
               ViagensDivisoesService.calcularParticipacaoConsultor(v, currentUserId) > 0;
      });
    }

    // 2. Filtragem por período temporal
    const filterByDate = (dateStr?: string): boolean => {
      if (!dateStr) return false;
      // Se for apenas data YYYY-MM-DD, adiciona T00:00:00 para forçar parse no fuso horário local e evitar perdas de dia/mês
      const recordDate = dateStr.includes('T') ? new Date(dateStr) : new Date(dateStr + 'T00:00:00');
      
      switch (this.selectedPeriod) {
        case 'mes_atual':
          return (
            recordDate.getFullYear() === now.getFullYear() &&
            recordDate.getMonth() === now.getMonth()
          );
        case '30_dias': {
          const cutOff30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          return recordDate >= cutOff30 && recordDate <= now;
        }
        case '90_dias': {
          const cutOff90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          return recordDate >= cutOff90 && recordDate <= now;
        }
        case 'ano_atual':
          return recordDate.getFullYear() === now.getFullYear();
        case 'todo_periodo':
        default:
          return true;
      }
    };

    return {
      filteredOrc: tempOrc.filter(o => filterByDate(o.createdAt)),
      filteredVia: tempVia.filter(v => filterByDate(v.dataFinanceiro || v.createdAt))
    };
  }

  /**
   * Associa os eventos interativos dos seletores
   */
  private setupEventListeners(): void {
    // Event delegation para elementos dinâmicos e cabeçalho (evita perda de eventos ao alternar Visão Mensal <-> Console Comparativo)
    if (this.containerChangeHandler) {
      this.container.removeEventListener('change', this.containerChangeHandler);
    }
    this.containerChangeHandler = async (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target) return;

      if (target.id === 'select-dashboard-periodo') {
        const selectPeriodo = target as HTMLSelectElement;
        this.selectedPeriod = selectPeriodo.value as PeriodType;
        const metricsContainer = document.getElementById('dashboard-metrics-container');
        if (metricsContainer) {
          metricsContainer.style.opacity = '0.5';
        }
        try {
          await this.loadData();
          this.renderMetricsSection();
        } catch (err: any) {
          console.error('Erro ao atualizar período no Dashboard Comercial:', err);
          if (metricsContainer) {
            metricsContainer.innerHTML = `
              <div class="p-8 text-center bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-3xl">
                <div class="text-3xl mb-2">⚠️</div>
                <h3 class="text-base font-bold text-rose-800 dark:text-rose-200">Falha ao carregar dados do período</h3>
                <p class="text-xs text-rose-600 dark:text-rose-400 mt-1">${err.message || 'Erro de comunicação com o banco de dados.'}</p>
              </div>
            `;
          }
        } finally {
          if (metricsContainer) {
            metricsContainer.style.opacity = '1';
          }
        }
        return;
      }

      if (target.id === 'select-dashboard-consultor') {
        const selectConsultor = target as HTMLSelectElement;
        this.selectedConsultantId = selectConsultor.value;
        this.renderMetricsSection();
        return;
      }

      if (target.id === 'select-dashboard-meta-periodo') {
        const select = target as HTMLSelectElement;
        this.selectedMetaId = select.value;
        this.selectedMetaView = 'agency'; // Reseta para visão consolidada da agência ao trocar de campanha
        this.renderMetricsSection();
      }
      if (target.id === 'select-dashboard-meta-view') {
        const select = target as HTMLSelectElement;
        this.selectedMetaView = select.value;
        this.renderMetricsSection();
      }
    };
    this.container.addEventListener('change', this.containerChangeHandler);

    if (this.containerClickHandler) {
      this.container.removeEventListener('click', this.containerClickHandler);
    }
    this.containerClickHandler = async (e: Event) => {
      const target = e.target as HTMLElement;

      // Toggle de Modo: Mensal vs. Comparativo
      const btnModeMensal = target.closest('#btn-mode-mensal');
      if (btnModeMensal && this.activeDashboardMode !== 'mensal') {
        this.activeDashboardMode = 'mensal';
        this.render();
        return;
      }

      const btnModeComp = target.closest('#btn-mode-comparativo');
      if (btnModeComp && this.activeDashboardMode !== 'comparativo') {
        this.activeDashboardMode = 'comparativo';
        this.render();
        return;
      }

      // Exportar CSV do Console Comparativo
      const btnExpCsv = target.closest('#btn-exportar-csv-comparativo');
      if (btnExpCsv) {
        this.exportarCsvComparativo();
        return;
      }

      // Imprimir / PDF
      const btnPrint = target.closest('#btn-imprimir-comparativo');
      if (btnPrint) {
        window.print();
        return;
      }

      // Alternar visualização da equipe (Tabela vs. Cartões)
      const btnTabela = target.closest('#btn-toggle-time-tabela');
      if (btnTabela && this.modoVisualizacaoTime !== 'tabela') {
        this.modoVisualizacaoTime = 'tabela';
        this.renderMetricsSection();
        return;
      }

      const btnCards = target.closest('#btn-toggle-time-cards');
      if (btnCards && this.modoVisualizacaoTime !== 'cards') {
        this.modoVisualizacaoTime = 'cards';
        this.renderMetricsSection();
        return;
      }

      // Limpar Destino no Comparativo
      const btnLimparDest = target.closest('#btn-limpar-destino-comparativo');
      if (btnLimparDest) {
        clearTimeout(this.timerBuscaDestino);
        this.timerBuscaDestino = null;
        this.comparativoDestino = 'todos';
        await this.carregarDadosComparativos(true);
        this.renderMetricsSection();
        return;
      }

      // Aplicar Intervalo Customizado
      const btnAplicarCustom = target.closest('#btn-aplicar-custom-datas');
      if (btnAplicarCustom) {
        const inAtuIni = document.getElementById('input-custom-atual-inicio') as HTMLInputElement;
        const inAtuFim = document.getElementById('input-custom-atual-fim') as HTMLInputElement;
        const inAntIni = document.getElementById('input-custom-ant-inicio') as HTMLInputElement;
        const inAntFim = document.getElementById('input-custom-ant-fim') as HTMLInputElement;

        if (inAtuIni && inAtuFim && inAntIni && inAntFim) {
          this.comparativoCustomDatas = {
            dataAtualInicio: inAtuIni.value,
            dataAtualFim: inAtuFim.value,
            dataAnteriorInicio: inAntIni.value,
            dataAnteriorFim: inAntFim.value
          };
          await this.carregarDadosComparativos(true);
          this.renderMetricsSection();
          this.showToast('Intervalo customizado aplicado com sucesso!', 'success');
        }
        return;
      }

      const btn = target.closest('#btn-refresh-metas') as HTMLButtonElement;
      if (btn) {
        const spanText = btn.querySelector('span');
        if (spanText) spanText.textContent = 'Recarregando...';
        else btn.innerHTML = '🔄 Recarregando...';
        
        await this.loadMetas(true);
        this.renderMetricsSection();
        this.showToast('Metas atualizadas com sucesso!', 'success');
      }
    };
    this.container.addEventListener('click', this.containerClickHandler);

    // Event delegation para seletores do console comparativo
    if (this.containerCompChangeHandler) {
      this.container.removeEventListener('change', this.containerCompChangeHandler);
    }
    this.containerCompChangeHandler = async (e: Event) => {
      const target = e.target as HTMLElement;

      if (target && target.id === 'select-comparativo-preset') {
        const select = target as HTMLSelectElement;
        this.comparativoPreset = select.value as PresetPacingTipo;
        await this.carregarDadosComparativos(true);
        this.renderMetricsSection();
      }

      if (target && target.id === 'select-comparativo-consultor') {
        const select = target as HTMLSelectElement;
        this.selectedConsultantId = select.value;
        await this.carregarDadosComparativos(true);
        this.renderMetricsSection();
      }

      if (target && target.id === 'select-comparativo-tipo-produto') {
        const select = target as HTMLSelectElement;
        this.comparativoTipoProduto = select.value;
        await this.carregarDadosComparativos(true);
        this.renderMetricsSection();
      }
    };
    this.container.addEventListener('change', this.containerCompChangeHandler);

    // Evento de clique nas linhas de consultores das Metas
    if (this.containerMetaClickHandler) {
      this.container.removeEventListener('click', this.containerMetaClickHandler);
    }
    this.containerMetaClickHandler = (e: Event) => {
      const rowMeta = (e.target as HTMLElement).closest('.meta-consultor-row') as HTMLElement | null;
      if (rowMeta) {
        const cId = rowMeta.getAttribute('data-consultor-meta-id');
        if (cId) {
          this.selectedMetaView = `consultant-${cId}`;
          this.renderMetricsSection();
        }
      }
    };
    this.container.addEventListener('click', this.containerMetaClickHandler);

    // Evento de busca de destino no comparativo com debounce preservando foco
    if (this.containerDestinoInputHandler) {
      this.container.removeEventListener('input', this.containerDestinoInputHandler);
    }
    this.containerDestinoInputHandler = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target && target.id === 'input-comparativo-destino') {
        const input = target as HTMLInputElement;
        const selStart = input.selectionStart;
        const selEnd = input.selectionEnd;
        clearTimeout(this.timerBuscaDestino);
        this.timerBuscaDestino = setTimeout(async () => {
          this.comparativoDestino = input.value.trim().length > 0 ? input.value : 'todos';
          await this.carregarDadosComparativos(true);
          const estavaFocado = document.activeElement?.id === 'input-comparativo-destino';
          this.renderMetricsSection();
          if (estavaFocado) {
            const novoInput = this.container.querySelector('#input-comparativo-destino') as HTMLInputElement | null;
            if (novoInput) {
              novoInput.focus();
              if (selStart !== null && selEnd !== null) {
                try { novoInput.setSelectionRange(selStart, selEnd); } catch (_) {}
              }
            }
          }
        }, 400);
      }
    };
    this.container.addEventListener('input', this.containerDestinoInputHandler);
  }

  /**
   * Renderiza a carcaça/estrutura fixa da página com o cabeçalho e seletores
   */
  private render(): void {
    const isAdmin = this.perfil?.role === 'admin';

    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
        
        <header class="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 relative z-10 px-6 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-colors duration-200">
          <div class="flex items-center gap-3">
            <img src="/logo.svg" alt="PaxFlow Logo" class="h-10 w-auto object-contain md:hidden" />
            <div>
              <h1 class="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <span>Dashboard de Resultados</span>
                ${this.isFallbackMode ? `<span class="px-2 py-0.5 bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-black rounded-lg uppercase tracking-wider">Modo Offline</span>` : ''}
              </h1>
              <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">Sumarizador financeiro, gaps de propostas e taxa de conversão</p>
            </div>
          </div>
          
          <!-- Filtros de Dashboard & Perfil -->
          <div class="flex flex-wrap items-center gap-3 w-full md:w-auto md:justify-end">
            
            <!-- Toggle de Modo: Visão Mensal vs. Console Comparativo -->
            <div class="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 rounded-xl h-[42px] shadow-xs no-print">
              <button type="button" id="btn-mode-mensal" class="px-3.5 h-full rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${this.activeDashboardMode === 'mensal' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-black' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}">
                <span>📊</span>
                <span class="hidden sm:inline">Visão Mensal</span>
              </button>
              <button type="button" id="btn-mode-comparativo" class="px-3.5 h-full rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${this.activeDashboardMode === 'comparativo' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-black' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}">
                <span>⚡</span>
                <span>Console Comparativo</span>
              </button>
            </div>

            ${this.activeDashboardMode === 'mensal' ? `
              <!-- Seletor de Período -->
              <div class="flex items-center gap-1.5 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 rounded-xl shadow-sm h-[42px]">
                <span class="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-400 select-none">Período:</span>
                <select id="select-dashboard-periodo" class="text-xs font-bold bg-transparent text-slate-700 dark:text-slate-400 focus:outline-none cursor-pointer">
                  <option value="mes_atual" ${this.selectedPeriod === 'mes_atual' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Mês Atual</option>
                  <option value="30_dias" ${this.selectedPeriod === '30_dias' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Últimos 30 dias</option>
                  <option value="90_dias" ${this.selectedPeriod === '90_dias' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Últimos 90 dias</option>
                  <option value="ano_atual" ${this.selectedPeriod === 'ano_atual' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Ano Atual</option>
                  <option value="todo_periodo" ${this.selectedPeriod === 'todo_periodo' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Todo o Período</option>
                </select>
              </div>

              <!-- Seletor de Consultores (Apenas para Admins) -->
              ${isAdmin ? `
                <div class="flex items-center gap-1.5 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 rounded-xl shadow-sm h-[42px]">
                  <span class="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-400 select-none">Equipe:</span>
                  <select id="select-dashboard-consultor" class="text-xs font-bold bg-transparent text-slate-700 dark:text-slate-400 focus:outline-none cursor-pointer max-w-[150px]">
                    <option value="todos" ${this.selectedConsultantId === 'todos' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Todos os Consultores</option>
                    ${this.consultores.map(c => `<option value="${c.id}" ${this.selectedConsultantId === c.id ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${c.nome}</option>`).join('')}
                  </select>
                </div>
              ` : ''}
            ` : ''}
          </div>
        </header>

        <!-- Corpo Principal de Conteúdo Analítico -->
        <main class="flex-1 p-6 space-y-6 overflow-y-auto custom-scrollbar" id="dashboard-metrics-container">
          <!-- Injetado dinamicamente via renderMetricsSection -->
        </main>
      </div>
    `;

    // Renderiza inicialmente a seção de métricas com base nos filtros atuais
    this.renderMetricsSection();
  }

  /**
   * Renderiza a seção inteira de KPIs, Gráficos e Tabelas recalculados reativamente
   */
  private renderMetricsSection(): void {
    const metricsContainer = document.getElementById('dashboard-metrics-container');
    if (!metricsContainer) return;

    // Se estiver no modo Console Comparativo, delega a renderização para o módulo de Pacing
    if (this.activeDashboardMode === 'comparativo') {
      this.renderConsoleComparativo(metricsContainer);
      return;
    }

    // 1. Aplica filtros
    const { filteredOrc, filteredVia } = this.filterRecords();

    // A. Realizado (Viagens confirmadas/concluídas/planejadas - tirando as canceladas)
    const viagensAtivas = filteredVia.filter(v => v.status !== 'cancelada');
    
    // Identificar se o filtro atual está restrito a um consultor
    const targetConsultantId = this.perfil?.role !== 'admin'
      ? this.user?.id
      : (this.selectedConsultantId !== 'todos' ? this.selectedConsultantId : null);

    const faturamentoRealizado = Math.max(0, viagensAtivas.reduce((acc, v) => {
      const vPayments = this.locPagamentos.filter(p => 
        (p.viagem_id === v.id || p.viagemId === v.id) &&
        p.formas_recebimento &&
        ['DESCONTO', 'PREJUÍZO'].includes((p.formas_recebimento.nome || '').trim().toUpperCase())
      );
      const vSub = vPayments.reduce((s, p) => s + (Number(p.valor) || 0), 0);
      const valorLiquido = Math.max(0, (v.valorTotal || 0) - vSub);
      
      const fatia = targetConsultantId
        ? ViagensDivisoesService.calcularParticipacaoConsultor(v, targetConsultantId)
        : 1;

      return acc + (valorLiquido * fatia);
    }, 0));

    // B. Pipeline Ativo (Orçamentos em andamento/cotação)
    const orcamentosAtivos = filteredOrc.filter(o => o.status === 'SOLICITADO' || o.status === 'EM_ANDAMENTO' || o.status === 'AGUARDANDO');
    const faturamentoPipeline = orcamentosAtivos.reduce((acc, o) => acc + (o.valorProposta || 0), 0);

    // C. Gap de Desistências (Orçamentos finalizados com desistência)
    const orcamentosDesistentes = filteredOrc.filter(o => o.status === 'CONCLUIDO' && o.subStatus === 'DESISTENCIA');
    const faturamentoGap = orcamentosDesistentes.reduce((acc, o) => acc + (o.valorProposta || 0), 0);

    // D. Taxa de Conversão
    // Conversão = (Orçamentos Ganhos / Total de Orçamentos Concluídos) * 100
    const orcamentosGanhos = filteredOrc.filter(o => o.status === 'CONCLUIDO' && o.subStatus === 'ACEITO');
    const orcamentosConcluidos = filteredOrc.filter(o => o.status === 'CONCLUIDO');
    
    let taxaConversao = 0;
    if (orcamentosConcluidos.length > 0) {
      taxaConversao = (orcamentosGanhos.length / orcamentosConcluidos.length) * 100;
    } else if (orcamentosGanhos.length > 0) {
      // Caso haja ganho mas os status estejam ligeiramente inconsistentes
      taxaConversao = 100;
    }

    // Proporções para o gráfico donut
    const volumeTotalFinanceiro = faturamentoRealizado + faturamentoPipeline + faturamentoGap;
    const pctRealizado = volumeTotalFinanceiro > 0 ? (faturamentoRealizado / volumeTotalFinanceiro) * 100 : 0;
    const pctPipeline = volumeTotalFinanceiro > 0 ? (faturamentoPipeline / volumeTotalFinanceiro) * 100 : 0;
    const pctGap = volumeTotalFinanceiro > 0 ? (faturamentoGap / volumeTotalFinanceiro) * 100 : 0;

    // 3. Montar HTML de Métricas
    metricsContainer.innerHTML = `
      <!-- NEXT TRIP ENGINE WIDGET -->
      <div id="comercial-next-trip-engine-mount"></div>

      <!-- SEÇÃO METAS -->
      ${this.renderMetasSection()}

      <!-- GRID DE CARDS KPI PREMIUM -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        <!-- CARD: FATURAMENTO REALIZADO -->
        <div class="kpi-card dashboard-glass rounded-3xl p-6 relative overflow-hidden select-none border-l-4 border-l-indigo-500">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">Faturamento Realizado</span>
            <div class="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-2xl text-lg">💰</div>
          </div>
          <div class="mt-4">
            <span class="block text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
              R$ ${faturamentoRealizado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-1">
              Reflete vendas ganhas convertidas em viagens
            </span>
          </div>
        </div>

        <!-- CARD: PIPELINE ATIVO -->
        <div class="kpi-card dashboard-glass rounded-3xl p-6 relative overflow-hidden select-none border-l-4 border-l-amber-500">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">Pipeline Ativo</span>
            <div class="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-2xl text-lg">🔥</div>
          </div>
          <div class="mt-4">
            <span class="block text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
              R$ ${faturamentoPipeline.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-1">
              Valores em negociação e propostas abertas
            </span>
          </div>
        </div>

        <!-- CARD: GAP DE DESISTÊNCIA -->
        <div class="kpi-card dashboard-glass rounded-3xl p-6 relative overflow-hidden select-none border-l-4 border-l-rose-500">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">Gap de Desistência</span>
            <div class="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-2xl text-lg">⚠️</div>
          </div>
          <div class="mt-4">
            <span class="block text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
              R$ ${faturamentoGap.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-1">
              Fuga de caixa por cotações não fechadas
            </span>
          </div>
        </div>

        <!-- CARD: TAXA DE CONVERSÃO -->
        <div class="kpi-card dashboard-glass rounded-3xl p-6 relative overflow-hidden select-none border-l-4 border-l-emerald-500">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">Conversão Comercial</span>
            <div class="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl text-lg">📈</div>
          </div>
          <div class="mt-4">
            <span class="block text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
              ${taxaConversao.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
            </span>
            <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-1">
              ${orcamentosGanhos.length} fechamentos de ${orcamentosConcluidos.length} decididos
            </span>
          </div>
        </div>

      </section>

      <!-- SEÇÃO GRÁFICA: ROSCA DE GAPS + FUNIL DE CONVERSÃO -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <!-- COLUNA 1: GRÁFICO DE ROSCA (DONUT) -->
        <div class="dashboard-glass rounded-3xl p-6 flex flex-col justify-between select-none">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100">Distribuição Comercial do Caixa</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Comparativo entre faturamento real, potencial e o gap de perdas</p>
          </div>
          
          <div class="flex flex-col sm:flex-row items-center justify-center gap-8 py-6 my-auto">
            <!-- SVG Donut -->
            <div class="relative w-48 h-48 flex items-center justify-center shrink-0">
              ${volumeTotalFinanceiro > 0 ? this.renderDonutChart(pctRealizado, pctPipeline, pctGap) : `
                <div class="w-full h-full border-4 border-dashed border-slate-200 dark:border-slate-800 rounded-full flex flex-col items-center justify-center text-center p-4">
                  <span class="text-xl">📊</span>
                  <span class="text-[10px] text-slate-400 font-bold mt-1 uppercase">Sem dados financeiros</span>
                </div>
              `}
              
              <!-- Texto Central do Donut -->
              <div class="absolute flex flex-col items-center justify-center text-center">
                <span class="text-[9px] uppercase font-bold text-slate-400 dark:text-slate-400 tracking-wider">Volume Total</span>
                <span class="text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">
                  R$ ${(volumeTotalFinanceiro > 1000000 ? (volumeTotalFinanceiro / 1000000).toFixed(2) + 'M' : volumeTotalFinanceiro.toLocaleString('pt-BR', { maximumFractionDigits: 0 }))}
                </span>
              </div>
            </div>

            <!-- Legendas e Porcentagens -->
            <div class="flex flex-col gap-3 w-full sm:w-auto">
              <!-- Item 1: Realizado -->
              <div class="flex items-center gap-3">
                <div class="w-3.5 h-3.5 rounded-lg bg-indigo-500 shrink-0"></div>
                <div class="flex-1">
                  <span class="block text-xs font-black text-slate-700 dark:text-slate-300 leading-none">Realizado</span>
                  <span class="text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-0.5 block">
                    R$ ${faturamentoRealizado.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} (${pctRealizado.toFixed(1)}%)
                  </span>
                </div>
              </div>
              <!-- Item 2: Pipeline -->
              <div class="flex items-center gap-3">
                <div class="w-3.5 h-3.5 rounded-lg bg-amber-500 shrink-0"></div>
                <div class="flex-1">
                  <span class="block text-xs font-black text-slate-700 dark:text-slate-300 leading-none">Pipeline Ativo</span>
                  <span class="text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-0.5 block">
                    R$ ${faturamentoPipeline.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} (${pctPipeline.toFixed(1)}%)
                  </span>
                </div>
              </div>
              <!-- Item 3: Gap -->
              <div class="flex items-center gap-3">
                <div class="w-3.5 h-3.5 rounded-lg bg-rose-500 shrink-0"></div>
                <div class="flex-1">
                  <span class="block text-xs font-black text-slate-700 dark:text-slate-300 leading-none">Desistências</span>
                  <span class="text-[10px] text-slate-400 dark:text-slate-400 font-semibold mt-0.5 block">
                    R$ ${faturamentoGap.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} (${pctGap.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- COLUNA 2: FUNIL DE VENDAS -->
        <div class="dashboard-glass rounded-3xl p-6 flex flex-col select-none justify-between">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100">Funil de Conversão Comercial</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Fluxo de volume e valor das captações de orçamentos</p>
          </div>
          
          <div class="py-4 my-auto">
            ${this.renderFunnel(filteredOrc, orcamentosGanhos.length)}
          </div>
        </div>

      </section>

      <!-- SEÇÃO EXCLUSIVA DE ADMINS: PERFORMANCE DE CONSULTOR -->
      ${this.perfil?.role === 'admin' ? this.renderConsultantPerformanceTable(filteredOrc, filteredVia) : ''}
    `;

    void this.renderNextTripEngineWidget();
  }

  /**
   * Renders the Donut Chart using modern, clean SVG based on calculated percentages
   */
  private renderDonutChart(pctRealizado: number, pctPipeline: number, pctGap: number): string {
    // Para um donut de raio 15.91549430918954, a circunferência é exatamente 100.
    // Assim, o stroke-dasharray é diretamente correspondente à porcentagem!
    
    // Tratamento para evitar que se divida tudo se não houver faturamento
    let realVal = pctRealizado;
    let pipeVal = pctPipeline;
    let gapVal = pctGap;

    if (pctRealizado === 0 && pctPipeline === 0 && pctGap === 0) {
      realVal = 100;
    }

    // Calcula os offsets acumulados
    const offsetReal = 25; // Começa no topo (25 é o offset para começar a 0 graus)
    const offsetPipe = 25 - realVal;
    const offsetGap = 25 - realVal - pipeVal;

    return `
      <svg viewBox="0 0 42 42" class="w-full h-full transform -rotate-90">
        <!-- Background Track -->
        <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f1f5f9" class="dark:stroke-slate-800" stroke-width="4.5" />
        
        <!-- Segment 1: Realizado (Indigo) -->
        ${pctRealizado > 0 ? `
          <circle cx="21" cy="21" r="15.915" fill="transparent" 
            stroke="#6366f1" stroke-width="5" 
            stroke-dasharray="${realVal} ${100 - realVal}" 
            stroke-dashoffset="${offsetReal}"
            class="donut-segment" />
        ` : ''}

        <!-- Segment 2: Pipeline (Amber) -->
        ${pctPipeline > 0 ? `
          <circle cx="21" cy="21" r="15.915" fill="transparent" 
            stroke="#f59e0b" stroke-width="5" 
            stroke-dasharray="${pipeVal} ${100 - pipeVal}" 
            stroke-dashoffset="${offsetPipe}"
            class="donut-segment" />
        ` : ''}

        <!-- Segment 3: Gap/Desistência (Rose) -->
        ${pctGap > 0 ? `
          <circle cx="21" cy="21" r="15.915" fill="transparent" 
            stroke="#f43f5e" stroke-width="5" 
            stroke-dasharray="${gapVal} ${100 - gapVal}" 
            stroke-dashoffset="${offsetGap}"
            class="donut-segment" />
        ` : ''}
      </svg>
    `;
  }

  /**
   * Renders the conversion funnel using beautiful, CSS-styled responsive bars
   */
  private renderFunnel(orcamentos: Orcamento[], ganhosCount: number): string {
    const total = orcamentos.length;
    
    // Contagem por status (SOLICITADO legado unificado em EM_ANDAMENTO quando não houver registros em SOLICITADO)
    const solicitado = orcamentos.filter(o => o.status === 'SOLICITADO').length;
    const emAndamento = orcamentos.filter(o => o.status === 'EM_ANDAMENTO').length;
    const aguardando = orcamentos.filter(o => o.status === 'AGUARDANDO').length;

    // Valores financeiros totais
    const valorTotalFunnel = orcamentos.reduce((acc, o) => acc + (o.valorProposta || 0), 0);

    // Contadores cumulativos de passagem
    // 1. Entrada / Em Andamento (Entrada total de Leads no funil)
    const t1_leads = total; 
    // 2. Em Cotação (Passaram de Solicitado para Em Andamento ou adiante; se não há legado SOLICITADO, considera todos em andamento/adiante)
    const t2_cotacao = solicitado > 0 ? (total - solicitado) : total;
    // 3. Negociação (Passaram para Aguardando Proposta ou Ganho)
    const t3_negociacao = aguardando + ganhosCount;
    // 4. Ganho (Concluído Aceito)
    const t4_ganho = ganhosCount;    const w2 = t1_leads > 0 ? (t2_cotacao / t1_leads) * 100 : 0;
    const w3 = t2_cotacao > 0 ? (t3_negociacao / t2_cotacao) * 100 : 0;
    const w4 = t3_negociacao > 0 ? (t4_ganho / t3_negociacao) * 100 : 0;

    // Percentuais absolutos para largura visual do funil (tapering width relative to Stage 1)
    const width1 = 100;
    const width2 = w2;
    const width3 = t1_leads > 0 ? (t3_negociacao / t1_leads) * 100 : 0;
    const width4 = t1_leads > 0 ? (t4_ganho / t1_leads) * 100 : 0;

    const formatBRL = (val: number) => val.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

    if (total === 0) {
      return `
        <div class="h-44 border-4 border-dashed border-slate-200 dark:border-slate-800 rounded-full flex flex-col items-center justify-center text-center p-6 max-w-sm mx-auto">
          <span class="text-2xl">📋</span>
          <span class="text-xs text-slate-400 font-bold mt-1.5 uppercase">Sem dados para montar o funil</span>
        </div>
      `;
    }

    return `
      <div class="flex flex-col gap-4">
        <!-- Nível 1: Captação/Solicitado -->
        <div class="space-y-1.5">
          <div class="flex justify-between items-center text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wide">
            <span>1. Captação (Total)</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${t1_leads} orçamentos &bull; R$ ${formatBRL(valorTotalFunnel)}</span>
          </div>
          <div class="w-full bg-slate-100 dark:bg-slate-800 h-7 rounded-xl overflow-hidden relative">
            <div class="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full rounded-xl funnel-bar-fill transition-all duration-300" style="width: ${width1}%"></div>
            <span class="absolute inset-0 flex items-center pl-3.5 text-[10px] font-black text-white select-none">100% dos Leads</span>
          </div>
        </div>

        <!-- Nível 2: Cotação/Em Andamento -->
        <div class="space-y-1.5">
          <div class="flex justify-between items-center text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wide">
            <span>2. Cotações / Elaboração</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${t2_cotacao} orçamentos (${(t1_leads > 0 ? (t2_cotacao/t1_leads)*100 : 0).toFixed(0)}% avanço)</span>
          </div>
          <div class="w-full bg-slate-100 dark:bg-slate-800 h-7 rounded-xl overflow-hidden relative">
            <div class="bg-gradient-to-r from-violet-500 to-violet-700 h-full rounded-xl funnel-bar-fill transition-all duration-300" style="width: ${width2 > 0 ? Math.max(width2, 10) : 0}%"></div>
            <span class="absolute inset-0 flex items-center pl-3.5 text-[10px] font-black ${w2 > 35 ? 'text-white' : 'text-slate-600 dark:text-slate-400'} select-none">${w2.toFixed(0)}% do volume</span>
          </div>
        </div>

        <!-- Nível 3: Apresentado/Aguardando -->
        <div class="space-y-1.5">
          <div class="flex justify-between items-center text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wide">
            <span>3. Proposta Enviada</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${t3_negociacao} orçamentos (${(t2_cotacao > 0 ? (t3_negociacao/t2_cotacao)*100 : 0).toFixed(0)}% avanço)</span>
          </div>
          <div class="w-full bg-slate-100 dark:bg-slate-800 h-7 rounded-xl overflow-hidden relative">
            <div class="bg-gradient-to-r from-purple-500 to-purple-700 h-full rounded-xl funnel-bar-fill transition-all duration-300" style="width: ${width3 > 0 ? Math.max(width3, 10) : 0}%"></div>
            <span class="absolute inset-0 flex items-center pl-3.5 text-[10px] font-black ${w3 > 35 ? 'text-white' : 'text-slate-600 dark:text-slate-400'} select-none">${w3.toFixed(0)}% de cotações</span>
          </div>
        </div>

        <!-- Nível 4: Ganho -->
        <div class="space-y-1.5">
          <div class="flex justify-between items-center text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wide">
            <span>4. Negócios Fechados</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${t4_ganho} fechamentos (${(t3_negociacao > 0 ? (t4_ganho/t3_negociacao)*100 : 0).toFixed(0)}% conversão final)</span>
          </div>
          <div class="w-full bg-slate-100 dark:bg-slate-800 h-7 rounded-xl overflow-hidden relative">
            <div class="bg-gradient-to-r from-emerald-500 to-emerald-700 h-full rounded-xl funnel-bar-fill transition-all duration-300" style="width: ${width4 > 0 ? Math.max(width4, 10) : 0}%"></div>
            <span class="absolute inset-0 flex items-center pl-3.5 text-[10px] font-black ${w4 > 35 ? 'text-white' : 'text-slate-600 dark:text-slate-400'} select-none">${w4.toFixed(0)}% conversão</span>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Renders the consultant comparative performance table (exclusively for admins)
   */
  private renderConsultantPerformanceTable(orcamentos: Orcamento[], viagens: Viagem[]): string {
    // Agrupar métricas exclusivamente por consultores participantes de métricas
    const consultoresParticipantes = this.consultores.filter(c => c.participa_metricas !== false && c.participaMetricas !== false);
    const idsParticipantes = new Set(consultoresParticipantes.map(c => c.id));

    const rankingMap = new Map<string, {
      nome: string;
      email: string;
      avatarUrl?: string;
      orcCriados: number;
      orcGanhos: number;
      orcConcluidos: number;
      valProposto: number;
      valVendido: number;
      valGap: number;
      tempoMedioDias: number;
      xp: number;
    }>();

    // Inicializa a lista de consultores participantes para que apareçam na lista mesmo zerados
    consultoresParticipantes.forEach(c => {
      rankingMap.set(c.id, {
        nome: c.nome,
        email: c.email,
        avatarUrl: c.avatar_url,
        orcCriados: 0,
        orcGanhos: 0,
        orcConcluidos: 0,
        valProposto: 0,
        valVendido: 0,
        valGap: 0,
        tempoMedioDias: 0,
        xp: c.xp || 0
      });
    });

    // 1. Processar dados de orçamentos por consultor participante
    orcamentos.forEach(o => {
      if (!o.consultorId || !idsParticipantes.has(o.consultorId)) return;
      const m = rankingMap.get(o.consultorId);
      if (!m) return;
      
      m.orcCriados += 1;
      m.valProposto += o.valorProposta || 0;

      if (o.status === 'CONCLUIDO') {
        m.orcConcluidos += 1;
        if (o.subStatus === 'ACEITO') {
          m.orcGanhos += 1;
        } else if (o.subStatus === 'DESISTENCIA') {
          m.valGap += o.valorProposta || 0;
        }
      }
    });

    // 2. Processar dados de vendas (viagens) por consultor participante
    viagens.forEach(v => {
      if (v.status === 'cancelada') return;
      
      const vPayments = this.locPagamentos.filter(p => 
        (p.viagem_id === v.id || p.viagemId === v.id) &&
        p.formas_recebimento &&
        ['DESCONTO', 'PREJUÍZO'].includes((p.formas_recebimento.nome || '').trim().toUpperCase())
      );
      const vSub = vPayments.reduce((s, p) => s + (Number(p.valor) || 0), 0);
      const valorLiquidoViagem = Math.max(0, (v.valorTotal || 0) - vSub);

      idsParticipantes.forEach(consultorId => {
        const fatia = ViagensDivisoesService.calcularParticipacaoConsultor(v, consultorId);
        if (fatia > 0) {
          const m = rankingMap.get(consultorId);
          if (m) {
            m.valVendido += valorLiquidoViagem * fatia;
          }
        }
      });
    });

    // Calcular tempo médio de fechamento para cada consultor
    rankingMap.forEach((metrics, id) => {
      let totalWonWithOrc = 0;
      let totalDays = 0;

      const consultorViagens = viagens.filter(v => 
        ((v.consultorId === id || (v as any).consultor_id === id) || ViagensDivisoesService.calcularParticipacaoConsultor(v, id) > 0) && 
        v.status !== 'cancelada'
      );
      consultorViagens.forEach(v => {
        const oId = v.orcamentoId || v.orcamento_id;
        if (oId) {
          const correspondingOrc = orcamentos.find(o => o.id === oId);
          if (correspondingOrc && correspondingOrc.createdAt && v.createdAt) {
            const dateOrc = new Date(correspondingOrc.createdAt);
            const dateVia = new Date(v.createdAt);
            const diffMs = dateVia.getTime() - dateOrc.getTime();
            if (diffMs > 0) {
              totalDays += diffMs / (1000 * 60 * 60 * 24);
              totalWonWithOrc += 1;
            }
          }
        }
      });

      metrics.tempoMedioDias = totalWonWithOrc > 0 ? totalDays / totalWonWithOrc : 0;
    });

    // Converter map para array e ordenar pelo maior Faturamento de Viagens Vendidas
    const rankingArray = Array.from(rankingMap.values())
      .sort((a, b) => b.valVendido - a.valVendido);

    return `
      <!-- TABELA DE RENDIMENTO DA EQUIPE -->
      <section class="dashboard-glass rounded-3xl p-6 min-w-0 max-w-full overflow-hidden select-none">
        <div class="mb-4">
          <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            👥 Rendimento e Performance da Equipe
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Quadro comparativo de conversão, faturamento e gap financeiro de desistências</p>
        </div>

        <div class="w-full max-w-full overflow-x-auto custom-scrollbar scroll-indicator-fade border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
          <table class="w-full text-left border-collapse text-xs min-w-[760px]">
          <thead>
            <tr class="border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-400 font-extrabold uppercase tracking-wider">
              <th class="py-3 pl-2">Consultor</th>
              <th class="py-3 text-center">Orçamentos</th>
              <th class="py-3 text-center">Conversão</th>
              <th class="py-3 text-center">Tempo Médio</th>
              <th class="py-3 text-right">Valor Proposto</th>
              <th class="py-3 text-right">Faturamento Realizado</th>
              <th class="py-3 text-right">Gap (Perdas)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 font-semibold">
            ${rankingArray.map((r, index) => {
              const conversion = r.orcConcluidos > 0 ? (r.orcGanhos / r.orcConcluidos) * 100 : (r.orcGanhos > 0 ? 100 : 0);
              
              // Estilização das medalhas ou ícones de colocação
              let placingIcon = `<span class="text-slate-400 dark:text-slate-400 w-5 block text-center">${index + 1}</span>`;
              if (index === 0 && r.valVendido > 0) placingIcon = `<span class="text-lg w-5 block text-center animate-bounce" title="Top 1 Vendedor">🥇</span>`;
              else if (index === 1 && r.valVendido > 0) placingIcon = `<span class="text-lg w-5 block text-center" title="Top 2 Vendedor">🥈</span>`;
              else if (index === 2 && r.valVendido > 0) placingIcon = `<span class="text-lg w-5 block text-center" title="Top 3 Vendedor">🥉</span>`;

              return `
                <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors border-b border-slate-100/60 dark:border-slate-800/60">
                  <td class="py-3 px-4 align-middle">
                    <div class="flex items-center gap-2.5">
                      ${placingIcon}
                      ${getAvatarSvg(r.avatarUrl, r.nome, 'w-8 h-8 shrink-0 rounded-xl')}
                      <div class="min-w-0">
                        <span class="block font-black text-slate-700 dark:text-slate-200 leading-snug truncate">${r.nome}</span>
                        <span class="block text-[9px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wide leading-none mt-0.5 truncate">${r.email} &bull; ${r.xp} XP</span>
                      </div>
                    </div>
                  </td>
                  <td class="py-3 px-4 align-middle text-center text-slate-700 dark:text-slate-300">
                    ${r.orcCriados} criados
                  </td>
                  <td class="py-3 px-4 align-middle text-center">
                    <span class="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                      conversion >= 50 
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-100/30 dark:border-emerald-900/30'
                        : conversion >= 25
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-100/30 dark:border-amber-900/30'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 border border-rose-100/30 dark:border-rose-900/30'
                    }">
                      ${conversion.toFixed(1)}%
                    </span>
                  </td>
                  <td class="py-3 px-4 align-middle text-center text-slate-700 dark:text-slate-300 font-semibold">
                    ${r.tempoMedioDias > 0 ? `${r.tempoMedioDias.toFixed(1)} dias` : '—'}
                  </td>
                  <td class="py-3 px-4 align-middle text-right text-slate-700 dark:text-slate-300">
                    R$ ${r.valProposto.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td class="py-3 px-4 align-middle text-right font-black text-indigo-600 dark:text-indigo-400">
                    R$ ${r.valVendido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td class="py-3 px-4 align-middle text-right font-black text-rose-600 dark:text-rose-400">
                    R$ ${r.valGap.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
        </div>
      </section>
    `;
  }

  /**
   * Renderiza o Next Trip Engine Widget (Painel Preditivo de Recompra) no Dashboard Comercial
   */
  private async renderNextTripEngineWidget(): Promise<void> {
    const mount = document.getElementById('comercial-next-trip-engine-mount');
    if (!mount) return;

    let oportunidades: any[] = [];

    try {
      const [{ data: clientesData }, { data: orcamentosData }] = await Promise.all([
        supabase.from('clientes').select('id, nome, email, telefone, data_nascimento, classificacoes, consultor_responsavel_id, created_at'),
        supabase.from('orcamentos').select('id, consultor_id, cliente_id, destino, status, created_at')
      ]);

      const clientes = clientesData || [];
      const orcamentos = orcamentosData || [];

      oportunidades = NextTripEngineService.calculateOpportunities(
        clientes,
        this.viagens,
        orcamentos,
        undefined,
        this.user?.id,
        this.perfil?.role || 'consultor'
      );
    } catch (e) {
      console.warn('Erro ao carregar dados do Supabase para Next Trip Engine:', e);
    }



    new NextTripDashboardWidget({
      container: mount,
      oportunidades,
      onCriarOrcamento: (op) => {
        window.location.hash = `#orcamentos?novo=true&cliente_id=${op.clienteId}&destino=${encodeURIComponent(op.destinoRecomendado)}`;
      },
      onDispararWhatsApp: (op) => {
        SendTemplateMessageModal.open({
          clienteNome: op.clienteNome,
          clienteTelefone: op.clienteTelefone || '',
          destino: op.destinoRecomendado,
          consultorNome: op.consultorNome,
          showToast: (msg, type) => this.showToast(msg, type)
        });
      },
      onUpdate: () => {
        this.renderNextTripEngineWidget();
      }
    });
  }

  /**
   * Renders the loading skeleton
   */
  private renderLoading(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 p-8 flex flex-col items-center justify-center space-y-4">
        <div class="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-slate-500 font-semibold animate-pulse">Carregando métricas e relatórios do dashboard...</p>
      </div>
    `;
  }

  /**
   * Renders the generic authentication/load error view
   */
  private renderAuthError(msg: string): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 rounded-3xl shadow-xl text-center">
          <div class="w-16 h-16 bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">🔒</div>
          <h2 class="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">Erro de Acesso</h2>
          <p class="text-slate-500 dark:text-slate-400 text-sm mb-6">${msg}</p>
          <button id="btn-reload-dash-login" class="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition">
            Tentar Novamente
          </button>
        </div>
      </div>
    `;
    
    document.getElementById('btn-reload-dash-login')?.addEventListener('click', () => {
      window.location.reload();
    });
  }

  private async loadMetas(force: boolean = false): Promise<void> {
    const cacheLimit = 5 * 60 * 1000;
    const timeSinceLastFetch = Date.now() - this.lastFetchedMetasTime;

    if (!force && this.metas.length > 0 && timeSinceLastFetch < cacheLimit) {
      return;
    }

    try {
      const allMetas = await MetasService.obterMetaPeriodos();
      this.lastFetchedMetasTime = Date.now();
      
      const isAdmin = this.perfil?.role === 'admin';
      if (!isAdmin) {
        this.metas = allMetas.filter(m => !m.is_meta_loja);
      } else {
        this.metas = allMetas;
      }
      
      if (this.metas.length > 0) {
        if (this.selectedMetaId === 'todas' || !this.metas.some(m => m.id === this.selectedMetaId)) {
          this.selectedMetaId = this.metas[0].id;
        }
      } else {
        this.selectedMetaId = 'todas';
      }
    } catch (err) {
      console.error('Erro ao carregar metas:', err);
    }
  }

  private startMetasTimer(): void {
    if (this.countdownInterval) return;
    this.countdownInterval = setInterval(async () => {
      const btnText = document.querySelector('#btn-refresh-metas span');
      if (btnText) {
        const diff = Date.now() - this.lastFetchedMetasTime;
        const cacheLimit = 5 * 60 * 1000;
        if (diff >= cacheLimit) {
          btnText.textContent = 'Carregando...';
          await this.loadMetas(true);
          this.renderMetricsSection();
        } else {
          const remainingSecs = Math.max(0, Math.ceil((cacheLimit - diff) / 1000));
          const mins = Math.floor(remainingSecs / 60);
          const secs = remainingSecs % 60;
          btnText.textContent = `Atualiza em ${mins}:${secs.toString().padStart(2, '0')}`;
        }
      }
    }, 1000);
  }

  private renderGoalPieChart(val: number, faixas: MetaFaixa[], isMetaLoja?: boolean, valorMeta?: number): string {
    if (isMetaLoja) {
      const maxVal = valorMeta || 1;
      if (maxVal <= 0) return '';
      const pct = Math.min((val / maxVal) * 100, 100);
      const remaining = 100 - pct;

      return `
        <svg viewBox="0 0 42 42" class="w-full h-full transform -rotate-90">
          <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f1f5f9" class="dark:stroke-slate-800" stroke-width="4.5" />
          ${pct > 0 ? `
            <circle cx="21" cy="21" r="15.915" fill="transparent" 
              stroke="#10b981" stroke-width="5" 
              stroke-dasharray="${pct} ${remaining}" 
              stroke-dashoffset="25"
              class="donut-segment transition-all duration-500" />
          ` : ''}
        </svg>
      `;
    }

    if (!faixas || faixas.length === 0) return '';
    const sorted = [...faixas].sort((a, b) => a.valor_minimo - b.valor_minimo);
    const maxVal = sorted[sorted.length - 1].valor_minimo;
    if (maxVal <= 0) return '';

    let currentOffset = 25;
    let svgCircles = '';
    let prevVal = 0;

    sorted.forEach(f => {
      const wSize = f.valor_minimo - prevVal;
      if (wSize <= 0) return;

      const pSize = (wSize / maxVal) * 100;
      const achieved = Math.max(0, Math.min(wSize, val - prevVal));
      const paSize = (achieved / maxVal) * 100;
      const ruSize = pSize - paSize;

      const tierColor = f.cor || '#6366f1';

      if (paSize > 0) {
        svgCircles += `
          <circle cx="21" cy="21" r="15.915" fill="transparent" 
            stroke="${tierColor}" stroke-width="5" 
            stroke-dasharray="${paSize} ${100 - paSize}" 
            stroke-dashoffset="${currentOffset}"
            class="donut-segment transition-all duration-500" />
        `;
        currentOffset -= paSize;
      }

      if (ruSize > 0) {
        svgCircles += `
          <circle cx="21" cy="21" r="15.915" fill="transparent" 
            stroke="${tierColor}" stroke-width="4.5" 
            stroke-dasharray="${ruSize} ${100 - ruSize}" 
            stroke-dashoffset="${currentOffset}"
            class="donut-segment opacity-20" />
        `;
        currentOffset -= ruSize;
      }

      prevVal = f.valor_minimo;
    });

    return `
      <svg viewBox="0 0 42 42" class="w-full h-full transform -rotate-90">
        <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f1f5f9" class="dark:stroke-slate-800" stroke-width="4" />
        ${svgCircles}
      </svg>
    `;
  }

  private renderMetasSection(): string {
    if (this.metas.length === 0) {
      return '';
    }

    const currentMeta = this.metas.find(m => m.id === this.selectedMetaId) || this.metas[0];
    if (!currentMeta) return '';

    const start = new Date(currentMeta.data_inicio + 'T00:00:00');
    const end = new Date(currentMeta.data_fim + 'T23:59:59');

    const filterByPeriodDates = (v: Viagem): boolean => {
      const dateStr = v.dataFinanceiro || v.createdAt;
      if (!dateStr) return false;
      const recordDate = dateStr.includes('T') ? new Date(dateStr) : new Date(dateStr + 'T00:00:00');
      return recordDate >= start && recordDate <= end;
    };

    const getConsultantMetricVal = (consultantId: string): number => {
      const consultantVoyages = this.viagens.filter(v => 
        v.status !== 'cancelada' && 
        (v.consultorId === consultantId || (v as any).consultor_id === consultantId || ViagensDivisoesService.calcularParticipacaoConsultor(v, consultantId) > 0) && 
        filterByPeriodDates(v)
      );

      if (currentMeta.tipo_calculo === 'bruto') {
        const activeViaIds = new Set(consultantVoyages.map(v => v.id));
        const pagsSub = this.locPagamentos.filter(p => 
          activeViaIds.has(p.viagem_id || p.viagemId) &&
          p.formas_recebimento &&
          ['DESCONTO', 'PREJUÍZO'].includes((p.formas_recebimento.nome || '').trim().toUpperCase())
        );
        return consultantVoyages.reduce((acc, v) => {
          const fatia = ViagensDivisoesService.calcularParticipacaoConsultor(v, consultantId);
          const vPayments = pagsSub.filter(p => (p.viagem_id === v.id || p.viagemId === v.id));
          const vSub = vPayments.reduce((s, p) => s + (Number(p.valor) || 0), 0);
          return acc + (Math.max(0, (v.valorTotal || 0) - vSub) * fatia);
        }, 0);
      } else {
        let profit = 0;
        consultantVoyages.forEach(v => {
          const fatia = ViagensDivisoesService.calcularParticipacaoConsultor(v, consultantId);
          const fatiaRav = ViagensDivisoesService.calcularParticipacaoRavConsultor(v, consultantId);
          const prods = (v as any).produtos || [];
          prods.forEach((p: any) => {
            const pComissao = (Number(p.comissao) || 0) * fatia;
            const pMarkup = (Number(p.markup) || 0) * fatia;
            const pRavLiquido = ((Number(p.rav) || 0) * 0.88) * fatiaRav;
            profit += pComissao + pMarkup + pRavLiquido;
          });
        });
        return profit;
      }
    };

    const isAdmin = this.perfil?.role === 'admin';
    const isConsultant = this.perfil?.role === 'consultor';
    
    const nextUpdateText = Math.max(0, Math.ceil((5 * 60 * 1000 - (Date.now() - this.lastFetchedMetasTime)) / 1000));
    const nextUpdateMins = Math.floor(nextUpdateText / 60);
    const nextUpdateSecs = nextUpdateText % 60;

    let goalsHTML = '';
    const sortedFaixas = [...(currentMeta.faixas || [])].sort((a, b) => a.valor_minimo - b.valor_minimo);

    const renderProgressBar = (val: number) => {
      if (currentMeta.is_meta_loja || sortedFaixas.length === 0) {
        const metaVal = currentMeta.valor_meta || 1;
        const pct = Math.min((val / metaVal) * 100, 100);
        const diffVal = Math.max(0, metaVal - val);

        const progressDesc = diffVal > 0 
          ? `Faltam <span class="font-extrabold text-indigo-600 dark:text-indigo-400">R$ ${diffVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> para o Alvo Global da Loja`
          : `🎉 Parabéns! Meta Global da Loja Atingida!`;

        return `
          <div class="space-y-2.5">
            <div class="flex justify-between items-end text-xs font-semibold">
              <span class="text-slate-400 dark:text-slate-400">Alvo Global da Loja: <strong class="text-slate-700 dark:text-slate-200 uppercase">R$ ${(currentMeta.valor_meta || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
              <span class="text-slate-700 dark:text-slate-200 font-extrabold">R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div class="relative w-full h-3 bg-slate-100 dark:bg-slate-800/80 rounded-full overflow-hidden border border-slate-200/20">
              <div class="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-550 rounded-full" style="width: ${pct}%"></div>
            </div>

            <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-2 font-medium">
              ${progressDesc}
            </div>
          </div>
        `;
      }
      
      const maxVal = sortedFaixas[sortedFaixas.length - 1].valor_minimo * 1.1;
      const pct = Math.min((val / maxVal) * 100, 100);

      let currentFaixaName = 'Nenhuma';
      let nextFaixaName = '';
      let nextFaixaVal = 0;

      for (let i = 0; i < sortedFaixas.length; i++) {
        if (val >= sortedFaixas[i].valor_minimo) {
          currentFaixaName = sortedFaixas[i].nome;
        } else {
          nextFaixaName = sortedFaixas[i].nome;
          nextFaixaVal = sortedFaixas[i].valor_minimo;
          break;
        }
      }

      const diffVal = nextFaixaVal > 0 ? nextFaixaVal - val : 0;
      const progressDesc = nextFaixaVal > 0 
        ? `Faltam <span class="font-extrabold text-indigo-650 dark:text-indigo-400">R$ ${diffVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> para atingir a faixa <span class="font-extrabold uppercase text-indigo-500">${nextFaixaName}</span>`
        : `🎉 Parabéns! Você atingiu a faixa máxima: <span class="font-black text-emerald-600 dark:text-emerald-450 uppercase">${currentFaixaName}</span>!`;

      return `
        <div class="space-y-2.5">
          <div class="flex justify-between items-end text-xs font-semibold">
            <span class="text-slate-400 dark:text-slate-400">Faixa Atual: <strong class="text-slate-700 dark:text-slate-200 uppercase">${currentFaixaName}</strong></span>
            <span class="text-slate-700 dark:text-slate-200 font-extrabold">R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>

          <div class="relative w-full h-3 bg-slate-100 dark:bg-slate-800/80 rounded-full overflow-hidden border border-slate-200/20">
            <div class="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-550 rounded-full" style="width: ${pct}%"></div>
            ${sortedFaixas.map(f => {
              const tickPct = (f.valor_minimo / maxVal) * 100;
              return `
                <div class="absolute top-0 bottom-0 w-0.5 bg-white/70 dark:bg-slate-900/80" style="left: ${tickPct}%" title="${f.nome}: R$ ${f.valor_minimo}"></div>
              `;
            }).join('')}
          </div>

          <div class="flex flex-wrap gap-3 pt-1">
            ${(() => {
              const formatRecompensa = (rec: string) => {
                if (!rec) return '';
                const parsed = parseBrFloat(rec);
                if (parsed !== null && !isNaN(parsed)) {
                  return 'R$ ' + parsed.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                }
                return rec;
              };

              return sortedFaixas.map(f => {
                const reached = val >= f.valor_minimo;
                return `
                  <div class="flex items-center gap-1.5 text-[10px] font-bold ${reached ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-400'}">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${f.cor || '#6366f1'}"></span>
                    <span>${f.nome} (R$ ${f.valor_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${f.recompensa ? ` - Prêmio: ${formatRecompensa(f.recompensa)}` : ''})</span>
                  </div>
                `;
              }).join('');
            })()}
          </div>

          <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-2 font-medium">
            ${progressDesc}
          </div>
        </div>
      `;
    };

    if (isConsultant) {
      const myVal = getConsultantMetricVal(this.user.id);
      goalsHTML = `
        <div class="dashboard-glass rounded-3xl p-6 relative overflow-hidden border border-slate-200/50 dark:border-slate-800/40">
          <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-3.5 mb-4">
            <div>
              <h3 class="text-sm font-black text-slate-800 dark:text-slate-100">Seu Progresso de Metas</h3>
              <p class="text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5">${currentMeta.nome} &bull; Base: ${currentMeta.tipo_calculo === 'bruto' ? 'Faturamento Bruto' : 'Rentabilidade'} ${renderHelpIcon('tipo-calculo-meta')}</p>
            </div>
            <div class="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl text-lg">🏆</div>
          </div>
          
          <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <!-- Pie Chart Column -->
            <div class="md:col-span-4 flex items-center justify-center">
              <div class="relative w-36 h-36">
                ${this.renderGoalPieChart(myVal, currentMeta.faixas || [], currentMeta.is_meta_loja, currentMeta.valor_meta)}
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span class="text-[9px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Atingido</span>
                  <span class="text-base font-black text-slate-800 dark:text-slate-100">
                    ${(() => {
                      const maxVal = currentMeta.is_meta_loja ? (currentMeta.valor_meta || 1) : (sortedFaixas.length > 0 ? sortedFaixas[sortedFaixas.length - 1].valor_minimo : 1);
                      return ((myVal / maxVal) * 100).toFixed(0);
                    })()}%
                  </span>
                </div>
              </div>
            </div>

            <!-- Progress Details Column -->
            <div class="md:col-span-8">
              ${renderProgressBar(myVal)}
            </div>
          </div>
        </div>
      `;
    } else if (isAdmin) {
      const agencyTotal = this.consultores.reduce((sum, c) => sum + getConsultantMetricVal(c.id), 0);
      const isSingleConsultantView = this.selectedMetaView.startsWith('consultant-');
      const targetConsultantId = isSingleConsultantView ? this.selectedMetaView.replace('consultant-', '') : null;
      const targetConsultant = targetConsultantId 
        ? (this.consultores.find(c => String(c.id) === String(targetConsultantId)) || { id: targetConsultantId, nome: 'Consultor', avatar_url: undefined })
        : null;

      if (isSingleConsultantView && targetConsultant) {
        const targetVal = getConsultantMetricVal(targetConsultant.id);
        goalsHTML = `
          <div class="dashboard-glass rounded-3xl p-6 relative overflow-hidden border border-slate-200/50 dark:border-slate-800/40">
            <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-3.5 mb-4">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                  ${getAvatarSvg(targetConsultant.avatar_url || 'panda')}
                </div>
                <div>
                  <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <span>Progresso Individual: <strong>${targetConsultant.nome}</strong></span>
                    <span class="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-500/20 font-bold uppercase">Visão do Consultor</span>
                  </h3>
                  <p class="text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5">${currentMeta.nome} &bull; Base: ${currentMeta.tipo_calculo === 'bruto' ? 'Faturamento Bruto' : 'Rentabilidade'} ${renderHelpIcon('tipo-calculo-meta')}</p>
                </div>
              </div>
              <div class="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl text-lg">🏆</div>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <!-- Pie Chart Column -->
              <div class="md:col-span-4 flex items-center justify-center">
                <div class="relative w-36 h-36">
                  ${this.renderGoalPieChart(targetVal, currentMeta.faixas || [], currentMeta.is_meta_loja, currentMeta.valor_meta)}
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="text-[9px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Atingido</span>
                    <span class="text-base font-black text-slate-800 dark:text-slate-100">
                      ${(() => {
                        const maxVal = currentMeta.is_meta_loja 
                          ? (currentMeta.valor_meta || 1) 
                          : (sortedFaixas.length > 0 ? sortedFaixas[sortedFaixas.length - 1].valor_minimo : 1);
                        return ((targetVal / maxVal) * 100).toFixed(0);
                      })()}%
                    </span>
                  </div>
                </div>
              </div>

              <!-- Progress Details Column -->
              <div class="md:col-span-8">
                ${renderProgressBar(targetVal)}
              </div>
            </div>
          </div>
        `;
      } else {
        goalsHTML = `
          <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
            <!-- Coluna 1: Total da Agência (4 cols) -->
            <div class="md:col-span-4 dashboard-glass rounded-3xl p-6 flex flex-col justify-between border border-slate-200/50 dark:border-slate-800/40">
              <div>
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-3 mb-4">
                  <h3 class="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Total Consolidado da Agência</h3>
                  <span class="text-lg">🏢</span>
                </div>
                
                <div class="flex flex-col items-center justify-center py-2">
                  <div class="relative w-32 h-32 mb-4">
                    ${this.renderGoalPieChart(agencyTotal, currentMeta.faixas || [], currentMeta.is_meta_loja, currentMeta.valor_meta)}
                    <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span class="text-[9px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Atingido</span>
                      <span class="text-sm font-black text-slate-800 dark:text-slate-100">
                        ${(() => {
                          const maxVal = currentMeta.is_meta_loja 
                            ? (currentMeta.valor_meta || 1) 
                            : (sortedFaixas.length > 0 ? sortedFaixas[sortedFaixas.length - 1].valor_minimo : 1);
                          return ((agencyTotal / maxVal) * 100).toFixed(0);
                        })()}%
                      </span>
                    </div>
                  </div>

                  <div class="text-center w-full">
                    <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest block">Acumulado da Equipe ${renderHelpIcon('acumulado-equipe')}</span>
                    <span class="text-xl font-black text-slate-800 dark:text-slate-100 mt-1 block">
                      R$ ${agencyTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    ${currentMeta.is_meta_loja ? `
                      <span class="text-[10px] text-slate-400 dark:text-slate-400 font-bold block mt-1.5">Alvo Loja: R$ ${(currentMeta.valor_meta || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    ` : ''}
                  </div>
                </div>
              </div>
            </div>

            <!-- Coluna 2: Progresso dos Consultores (8 cols) -->
            <div class="md:col-span-8 dashboard-glass rounded-3xl p-6 border border-slate-200/50 dark:border-slate-800/40">
              <h3 class="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800/60 pb-3 mb-4">Acompanhamento por Consultor</h3>
              <div class="space-y-6 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                ${this.consultores
                  .map(c => ({ consultant: c, val: getConsultantMetricVal(c.id) }))
                  .sort((a, b) => b.val - a.val)
                  .map(({ consultant: c, val }) => {
                    let currentFaixaName = 'Nenhuma';
                    let currentFaixaColor = '#6366f1';
                    
                    if (currentMeta.is_meta_loja) {
                      currentFaixaName = 'Contribuição';
                      currentFaixaColor = '#10b981';
                    } else {
                      for (let i = 0; i < sortedFaixas.length; i++) {
                        if (val >= sortedFaixas[i].valor_minimo) {
                          currentFaixaName = sortedFaixas[i].nome;
                          currentFaixaColor = sortedFaixas[i].cor || '#6366f1';
                        }
                      }
                    }

                    const maxVal = currentMeta.is_meta_loja
                      ? (currentMeta.valor_meta || 1)
                      : (sortedFaixas.length > 0 ? sortedFaixas[sortedFaixas.length - 1].valor_minimo * 1.1 : 1);
                    const pct = Math.min((val / maxVal) * 100, 100);

                    const badgeHTML = currentMeta.is_meta_loja
                      ? ''
                      : `<span style="color: ${currentFaixaColor}; border-color: ${currentFaixaColor}30; background-color: ${currentFaixaColor}10" class="px-1.5 py-0.5 border rounded text-[9px] font-black uppercase tracking-wider">${currentFaixaName}</span>`;

                    return `
                      <div class="meta-consultor-row space-y-1.5 cursor-pointer hover:opacity-80 transition" data-consultor-meta-id="${c.id}" title="Clique para ver o progresso individual deste consultor">
                        <div class="flex justify-between items-center text-xs">
                          <div class="flex items-center gap-2">
                            <div class="w-6 h-6 rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                              ${getAvatarSvg(c.avatar_url || 'panda')}
                            </div>
                            <span class="font-extrabold text-slate-700 dark:text-slate-200">${c.nome}</span>
                            ${badgeHTML}
                          </div>
                          <span class="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                            R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            ${currentMeta.is_meta_loja ? `<span class="text-[10px] text-slate-400 dark:text-slate-400 font-bold">(${((val / maxVal) * 100).toFixed(0)}%)</span>` : ''}
                          </span>
                        </div>
                        <div class="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div class="h-full rounded-full transition-all duration-300" style="width: ${pct}%; background-color: ${currentFaixaColor}"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
              </div>
            </div>
          </div>
        `;
      }
    }

    return `
      <!-- SEÇÃO METAS FINANCEIRAS REAL-TIME -->
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 class="text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <span>🏆</span> Acompanhamento de Metas Comerciais
          </h2>
          
          <div class="flex items-center gap-2">
            ${isAdmin ? `
              <div class="flex items-center gap-1.5 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 rounded-xl shadow-sm">
                <span class="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-400 select-none">Visão:</span>
                <select id="select-dashboard-meta-view" class="text-xs font-bold bg-transparent text-slate-700 dark:text-slate-400 focus:outline-none cursor-pointer">
                  <option value="agency" ${this.selectedMetaView === 'agency' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🏢 Agência Consolidada</option>
                  ${this.consultores.map(c => `
                    <option value="consultant-${c.id}" ${this.selectedMetaView === `consultant-${c.id}` ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">👤 ${c.nome}</option>
                  `).join('')}
                </select>
              </div>
            ` : ''}

            <div class="flex items-center gap-1.5 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 rounded-xl shadow-sm">
              <span class="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-400 select-none">Campanha/Período:</span>
              <select id="select-dashboard-meta-periodo" class="text-xs font-bold bg-transparent text-slate-700 dark:text-slate-400 focus:outline-none cursor-pointer">
                ${this.metas.map(m => `
                  <option value="${m.id}" ${this.selectedMetaId === m.id ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${m.nome}</option>
                `).join('')}
              </select>
            </div>
            
            <button id="btn-refresh-metas" class="p-2 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition shadow-sm text-xs font-black uppercase flex items-center gap-1" title="Atualizar agora">
              🔄 <span class="text-[9px] text-slate-400 dark:text-slate-400 font-semibold tracking-tight normal-case">Atualiza em ${nextUpdateMins}:${nextUpdateSecs.toString().padStart(2, '0')}</span>
            </button>
          </div>
        </div>
        
        ${goalsHTML}
      </div>
    `;
  }

  /**
   * Busca e processa dados comparativos utilizando o serviço especializado
   */
  public async carregarDadosComparativos(forcarRecarga: boolean = false): Promise<void> {
    if (this.dadosComparativos && !forcarRecarga) return;

    this.carregandoComparativo = true;
    try {
      const result = await PerformanceComparativaService.buscarDadosComparativos({
        preset: this.comparativoPreset,
        dataAtualInicio: this.comparativoCustomDatas.dataAtualInicio,
        dataAtualFim: this.comparativoCustomDatas.dataAtualFim,
        dataAnteriorInicio: this.comparativoCustomDatas.dataAnteriorInicio,
        dataAnteriorFim: this.comparativoCustomDatas.dataAnteriorFim,
        consultorId: this.selectedConsultantId,
        tipoProduto: this.comparativoTipoProduto,
        destino: this.comparativoDestino === 'todos' ? 'todos' : this.comparativoDestino.trim(),
        userPerfil: this.perfil
      });
      this.dadosComparativos = result;
    } catch (err: any) {
      console.error('Erro ao carregar dados do console comparativo:', err);
      this.showToast('Erro ao carregar comparativo: ' + (err.message || 'Falha de conexão'), 'error');
    } finally {
      this.carregandoComparativo = false;
    }
  }

  /**
   * Renderiza a visão executiva do Console Comparativo de Performance & Pacing
   */
  private async renderConsoleComparativo(container: HTMLElement): Promise<void> {
    const isAdmin = this.perfil?.role === 'admin';

    // Se ainda não carregou os dados do comparativo, dispara busca e exibe skeleton
    if (!this.dadosComparativos && !this.carregandoComparativo) {
      this.carregarDadosComparativos().then(() => {
        this.renderMetricsSection();
      });
    }

    if (this.carregandoComparativo || !this.dadosComparativos) {
      container.innerHTML = `
        <div class="flex flex-col items-center justify-center p-16 space-y-4">
          <div class="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <div class="text-sm font-bold text-slate-600 dark:text-slate-400">Processando métricas comparativas e ritmo da loja...</div>
          <div class="text-[11px] text-slate-400">Cruzando vendas por data financeiro, rentabilidade líquida e safras de orçamentos</div>
        </div>
      `;
      return;
    }

    const { intervalos, kpis, curvaS, tabelaTime } = this.dadosComparativos;
    const formatMoeda = (val: number) => val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const formatPerc = (val: number) => `${val.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

    const renderBadgeDelta = (delta: any, isMonetario: boolean = false) => {
      const isUp = delta.direcao === 'up';
      const isDown = delta.direcao === 'down';
      const bg = isUp 
        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
        : (isDown ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20');
      const arrow = isUp ? '▲' : (isDown ? '▼' : '▬');
      const valNom = isMonetario ? `R$ ${formatMoeda(Math.abs(delta.deltaNominal))}` : Math.abs(delta.deltaNominal).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      const sinal = delta.deltaNominal > 0 ? '+' : (delta.deltaNominal < 0 ? '-' : '');

      return `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black tracking-tight ${bg}">
          <span>${arrow}</span>
          <span>${sinal}${Math.abs(delta.deltaPercentual).toFixed(1)}%</span>
          <span class="text-[9px] opacity-75 font-semibold">(${sinal}${valNom})</span>
        </span>
      `;
    };

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn pb-12">
        <!-- BARRA SUPERIOR DE FILTROS & PRESETS DO COMPARATIVO -->
        <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4 no-print">
          <div class="flex flex-wrap items-center gap-3">
            <!-- Preset de Pacing -->
            <div class="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl h-[42px] shadow-xs">
              <span class="text-[10px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Ritmo / Preset:</span>
              <select id="select-comparativo-preset" class="text-xs font-bold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer">
                <option value="mom_same_period" ${this.comparativoPreset === 'mom_same_period' ? 'selected' : ''}>📅 Mês até hoje vs. Mês Anterior (Mesmo dia)</option>
                <option value="yoy_same_period" ${this.comparativoPreset === 'yoy_same_period' ? 'selected' : ''}>🗓️ Mês até hoje vs. Ano Anterior (Mesmo mês/dia)</option>
                <option value="qtd_same_period" ${this.comparativoPreset === 'qtd_same_period' ? 'selected' : ''}>📈 Trimestre até hoje vs. Trimestre Anterior</option>
                <option value="customizado" ${this.comparativoPreset === 'customizado' ? 'selected' : ''}>🛠️ Intervalo Customizado Livre</option>
              </select>
            </div>

            <!-- Filtro de Equipe (Apenas Admin) -->
            ${isAdmin ? `
              <div class="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl h-[42px] shadow-xs">
                <span class="text-[10px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Equipe:</span>
                <select id="select-comparativo-consultor" class="text-xs font-bold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer max-w-[160px]">
                  <option value="todos" ${this.selectedConsultantId === 'todos' ? 'selected' : ''}>🏢 Toda a Loja</option>
                  ${this.consultores.map(c => `
                    <option value="${c.id}" ${this.selectedConsultantId === c.id ? 'selected' : ''}>👤 ${c.nome}</option>
                  `).join('')}
                </select>
              </div>
            ` : `
              <div class="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 px-3 py-1.5 rounded-xl h-[42px]">
                <span class="text-xs font-black text-indigo-700 dark:text-indigo-300">👤 Sua Performance Pessoal (${this.perfil?.nome || 'Consultor'})</span>
              </div>
            `}

            <!-- Filtro de Destino (Busca rápida) -->
            <div class="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl h-[42px] shadow-xs">
              <span class="text-[10px] font-black uppercase text-slate-400 dark:text-slate-400 tracking-wider">Destino:</span>
              <input type="text" id="input-comparativo-destino" placeholder="Ex: Paris, Europa, Disney..." value="${this.comparativoDestino === 'todos' ? '' : escapeHtml(this.comparativoDestino)}" class="text-xs font-bold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none w-28 sm:w-36 placeholder:text-slate-400" />
              ${this.comparativoDestino !== 'todos' ? `
                <button type="button" id="btn-limpar-destino-comparativo" class="text-xs text-slate-400 hover:text-rose-500 font-bold cursor-pointer">✕</button>
              ` : ''}
            </div>
          </div>

          <!-- Ações de Exportação e Impressão -->
          <div class="flex items-center gap-2">
            <button type="button" id="btn-exportar-csv-comparativo" class="h-[42px] px-3.5 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl transition shadow-xs text-xs font-black text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1.5 cursor-pointer">
              <span>📥</span>
              <span class="hidden sm:inline">Exportar CSV</span>
            </button>
            <button type="button" id="btn-imprimir-comparativo" class="h-[42px] px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition shadow-md shadow-indigo-600/15 text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer">
              <span>🖨️</span>
              <span class="hidden sm:inline">Imprimir / PDF</span>
            </button>
          </div>
        </div>

        <!-- SELETORES DE DATAS CUSTOMIZADAS (Visível se preset === customizado) -->
        ${this.comparativoPreset === 'customizado' ? `
          <div class="dashboard-glass rounded-2xl p-4 border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/20 dark:bg-indigo-950/10 flex flex-wrap items-center gap-4 animate-fadeIn no-print">
            <div class="flex items-center gap-2">
              <span class="text-xs font-black text-indigo-700 dark:text-indigo-300 uppercase">Período Atual:</span>
              <input type="date" id="input-custom-atual-inicio" value="${intervalos.atual.inicio}" class="h-[38px] px-2.5 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
              <span class="text-xs text-slate-400">até</span>
              <input type="date" id="input-custom-atual-fim" value="${intervalos.atual.fim}" class="h-[38px] px-2.5 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
            </div>

            <div class="flex items-center gap-2">
              <span class="text-xs font-black text-slate-600 dark:text-slate-400 uppercase">Período Comparativo:</span>
              <input type="date" id="input-custom-ant-inicio" value="${intervalos.anterior.inicio}" class="h-[38px] px-2.5 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
              <span class="text-xs text-slate-400">até</span>
              <input type="date" id="input-custom-ant-fim" value="${intervalos.anterior.fim}" class="h-[38px] px-2.5 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
            </div>

            <button type="button" id="btn-aplicar-custom-datas" class="h-[38px] px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs uppercase shadow-sm cursor-pointer">
              ✓ Aplicar
            </button>
          </div>
        ` : ''}

        <!-- SUB-HEADER DE CONTEXTO TEMPORAL -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
          <div>
            <h2 class="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span>⚡ Pacing & Performance da Loja</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                ${intervalos.atual.rotulo} vs. ${intervalos.anterior.rotulo}
              </span>
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
              Vendas apuradas rigorosamente pela data financeiro. Ritmo decorrido: <strong>${kpis.ritmoEsperadoPercentual.toFixed(1)}% do período</strong>.
            </p>
          </div>
          <div class="text-left sm:text-right">
            <span class="text-[11px] font-bold text-slate-400">Projeção Fechamento (Run-Rate):</span>
            <span class="block text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
              R$ ${formatMoeda(kpis.runRateFechamento)}
            </span>
          </div>
        </div>

        <!-- GRID DE CARDS KPIS COM DELTA Δ -->
        <section class="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <!-- CARD 1: FATURAMENTO BRUTO -->
          <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800/60 relative overflow-hidden">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Faturamento</span>
              <span class="text-sm">💰</span>
            </div>
            <div class="mt-2">
              <div class="text-lg font-black text-slate-800 dark:text-slate-100 font-mono leading-tight">
                R$ ${formatMoeda(kpis.faturamento.atual)}
              </div>
              <div class="text-[10px] text-slate-400 font-medium mt-0.5">
                Ant: R$ ${formatMoeda(kpis.faturamento.anterior)}
              </div>
              <div class="mt-2.5">
                ${renderBadgeDelta(kpis.faturamento, true)}
              </div>
            </div>
          </div>

          <!-- CARD 2: RENTABILIDADE LÍQUIDA -->
          <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800/60 relative overflow-hidden">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Rentabilidade</span>
              <span class="text-sm">💎</span>
            </div>
            <div class="mt-2">
              <div class="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono leading-tight">
                R$ ${formatMoeda(kpis.rentabilidade.atual)}
              </div>
              <div class="text-[10px] text-slate-400 font-medium mt-0.5 flex items-center justify-between">
                <span>Margem: <strong>${formatPerc(kpis.margemMedia.atual)}</strong></span>
                <span>Ant: ${formatPerc(kpis.margemMedia.anterior)}</span>
              </div>
              <div class="mt-2.5">
                ${renderBadgeDelta(kpis.rentabilidade, true)}
              </div>
            </div>
          </div>

          <!-- CARD 3: VENDAS & TICKET MÉDIO -->
          <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800/60 relative overflow-hidden">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Vendas Fechadas</span>
              <span class="text-sm">✈️</span>
            </div>
            <div class="mt-2">
              <div class="text-lg font-black text-slate-800 dark:text-slate-100 font-mono leading-tight">
                ${kpis.quantidadeVendas.atual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} viagens
              </div>
              <div class="text-[10px] text-slate-400 font-medium mt-0.5">
                Ticket Médio: <strong>R$ ${formatMoeda(kpis.ticketMedio.atual)}</strong>
              </div>
              <div class="mt-2.5">
                ${renderBadgeDelta(kpis.quantidadeVendas, false)}
              </div>
            </div>
          </div>

          <!-- CARD 4: SAFRA DE ORÇAMENTOS -->
          <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800/60 relative overflow-hidden">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Orçamentos</span>
              <span class="text-sm">📑</span>
            </div>
            <div class="mt-2">
              <div class="text-lg font-black text-slate-800 dark:text-slate-100 font-mono leading-tight">
                ${kpis.orcamentosCriados.atual} cotações
              </div>
              <div class="text-[10px] text-slate-400 font-medium mt-0.5">
                Conversão: <strong>${formatPerc(kpis.taxaConversao.atual)}</strong>
              </div>
              <div class="mt-2.5">
                ${renderBadgeDelta(kpis.orcamentosCriados, false)}
              </div>
            </div>
          </div>

          <!-- CARD 5: PACING & RUN-RATE -->
          <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800/60 relative overflow-hidden col-span-2 lg:col-span-1">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Run-Rate Final</span>
              <span class="text-sm">🎯</span>
            </div>
            <div class="mt-2">
              <div class="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono leading-tight">
                R$ ${formatMoeda(kpis.runRateFechamento)}
              </div>
              <div class="text-[10px] text-slate-400 font-medium mt-0.5">
                Benchmark Mês Ant: R$ ${formatMoeda(curvaS.benchmarkFechamentoAnterior)}
              </div>
              <div class="mt-2.5 flex items-center gap-1.5">
                <div class="flex-1 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div class="bg-indigo-600 h-full rounded-full transition-all duration-500" style="width: ${Math.min(100, kpis.ritmoEsperadoPercentual)}%"></div>
                </div>
                <span class="text-[9px] font-bold text-slate-500">${kpis.ritmoEsperadoPercentual.toFixed(0)}%</span>
              </div>
            </div>
          </div>
        </section>

        <!-- GRÁFICO DE RITMO ACUMULADO DIÁRIO (CURVA S) -->
        <section class="dashboard-glass rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800/80 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>📈 Curva S de Pacing Acumulado</span>
                <span class="text-[10px] font-bold text-slate-400 uppercase">Evolução Diária de Vendas</span>
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Compara a velocidade diária de entrada de receita entre os dois períodos do mês
              </p>
            </div>
            
            <!-- LEGENDA DA CURVA S -->
            <div class="flex flex-wrap items-center gap-4 text-xs font-bold">
              <div class="flex items-center gap-1.5">
                <span class="w-3.5 h-1 bg-indigo-600 rounded-full inline-block"></span>
                <span class="text-slate-700 dark:text-slate-300">Atual até hoje: <strong>R$ ${formatMoeda(curvaS.totalAtualAteCorte)}</strong></span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3.5 h-1 bg-slate-400 border-b border-dashed border-slate-500 rounded-full inline-block"></span>
                <span class="text-slate-500 dark:text-slate-400">Anterior mesmo dia: <strong>R$ ${formatMoeda(curvaS.totalAnteriorAteCorte)}</strong></span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3.5 h-1 bg-slate-300 dark:bg-slate-700 border-b border-dotted rounded-full inline-block"></span>
                <span class="text-slate-400">Fechamento Anterior: <strong>R$ ${formatMoeda(curvaS.benchmarkFechamentoAnterior)}</strong></span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3.5 h-1 bg-emerald-500 border-b border-dotted rounded-full inline-block"></span>
                <span class="text-emerald-600 dark:text-emerald-400">Projeção: <strong>R$ ${formatMoeda(curvaS.runRateFinal)}</strong></span>
              </div>
            </div>
          </div>

          <!-- ÁREA DO GRÁFICO SVG -->
          <div class="w-full overflow-x-auto custom-scrollbar pt-2">
            ${this.renderCurvaSSVG(curvaS, intervalos)}
          </div>
        </section>

        <!-- SEÇÃO: DESEMPENHO POR CONSULTOR / AUTO-GESTÃO -->
        ${isAdmin ? `
          <section class="dashboard-glass rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800/80 space-y-4 min-w-0 max-w-full overflow-hidden">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <span>👥 Desempenho e Ranking da Equipe</span>
                  <span class="text-[10px] font-bold text-slate-400 uppercase">Rateio Proporcional de Divisões</span>
                </h3>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Vendas e comissões divididas oficialmente conforme viagens_divisoes (soma 100% fiel ao total da loja)
                </p>
              </div>

              <!-- Toggle Tabela vs. Cards Mobile -->
              <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 h-[38px] no-print">
                <button type="button" id="btn-toggle-time-tabela" class="px-2.5 py-1 text-xs font-bold rounded-lg transition ${this.modoVisualizacaoTime === 'tabela' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-black' : 'text-slate-500 hover:text-slate-800'}">
                  📋 Tabela
                </button>
                <button type="button" id="btn-toggle-time-cards" class="px-2.5 py-1 text-xs font-bold rounded-lg transition ${this.modoVisualizacaoTime === 'cards' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-black' : 'text-slate-500 hover:text-slate-800'}">
                  🗂️ Cartões
                </button>
              </div>
            </div>

            ${this.modoVisualizacaoTime === 'tabela' 
              ? this.renderTabelaConsultoresComparativo(tabelaTime)
              : this.renderCardsConsultoresMobile(tabelaTime)
            }
          </section>
        ` : `
          <!-- PAINEL DE AUTO-GESTÃO DO CONSULTOR -->
          <section class="dashboard-glass rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800/80 space-y-4">
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span>🎯 Auto-Gestão de Metas e Histórico Pessoal</span>
            </h3>
            <div class="p-5 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span class="text-xs font-bold text-indigo-900 dark:text-indigo-200">Seu Faturamento no Período:</span>
                <span class="block text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                  R$ ${formatMoeda(kpis.faturamento.atual)}
                </span>
                <span class="text-xs text-slate-500 mt-1 block">
                  Comparado ao mesmo período anterior: <strong>R$ ${formatMoeda(kpis.faturamento.anterior)}</strong>
                </span>
              </div>
              <div>
                ${renderBadgeDelta(kpis.faturamento, true)}
              </div>
            </div>
          </section>
        `}
      </div>
    `;
  }

  /**
   * Renderiza o Gráfico SVG dinâmico e responsivo da Curva S de Pacing
   */
  private renderCurvaSSVG(curvaS: CurvaSResult, intervalos: any): string {
    const pontos = curvaS.pontos || [];
    if (pontos.length === 0) {
      return `<div class="p-8 text-center text-xs text-slate-400">Nenhum dado de vendas para desenhar a curva de pacing.</div>`;
    }

    const width = 1000;
    const height = 300;
    const paddingLeft = 75;
    const paddingRight = 30;
    const paddingTop = 25;
    const paddingBottom = 40;

    const graphWidth = width - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    // Determinar valor máximo no eixo Y
    const maxValReal = Math.max(
      curvaS.benchmarkFechamentoAnterior,
      curvaS.runRateFinal,
      curvaS.totalAtualAteCorte,
      ...pontos.map(p => p.vendaAcumuladaAnterior),
      ...pontos.map(p => p.vendaAcumuladaAtual)
    );
    const maxVal = maxValReal > 0 ? maxValReal * 1.15 : 10000;

    const totalDias = pontos.length;
    const stepX = graphWidth / Math.max(1, totalDias - 1);

    const getX = (diaIdx: number) => paddingLeft + (diaIdx * stepX);
    const getY = (val: number) => height - paddingBottom - ((Math.max(0, val) / maxVal) * graphHeight);

    // Linhas de grade horizontal
    const gridLinesCount = 5;
    let gridLinesHTML = '';
    for (let i = 0; i <= gridLinesCount; i++) {
      const val = (maxVal / gridLinesCount) * i;
      const y = getY(val);
      const valFormat = (val / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
      gridLinesHTML += `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="currentColor" class="text-slate-100 dark:text-slate-800" stroke-width="1" stroke-dasharray="3,3" />
        <text x="${paddingLeft - 10}" y="${y + 3}" text-anchor="end" class="text-[9px] font-mono fill-slate-400">R$ ${valFormat}</text>
      `;
    }

    // Ticks no eixo X
    let xTicksHTML = '';
    const intervaloTicks = totalDias > 20 ? 5 : 2;
    pontos.forEach((p, idx) => {
      if (p.dia === 1 || p.dia % intervaloTicks === 0 || p.dia === totalDias || p.dia === intervalos.atual.diasCorte) {
        const x = getX(idx);
        const isCorte = p.dia === intervalos.atual.diasCorte;
        xTicksHTML += `
          <line x1="${x}" y1="${height - paddingBottom}" x2="${x}" y2="${height - paddingBottom + 5}" stroke="currentColor" class="${isCorte ? 'text-indigo-600' : 'text-slate-300 dark:text-slate-700'}" stroke-width="${isCorte ? '2' : '1'}" />
          <text x="${x}" y="${height - paddingBottom + 18}" text-anchor="middle" class="text-[9px] ${isCorte ? 'font-black fill-indigo-600 dark:fill-indigo-400' : 'font-bold fill-slate-400'}">D${p.dia}</text>
        `;
      }
    });

    // Construção das curvas:
    // 1. Anterior Acumulado (Tracejado Cinza)
    const ptsAnterior = pontos.map((p, idx) => `${getX(idx)},${getY(p.vendaAcumuladaAnterior)}`).join(' ');

    // 2. Atual Acumulado (Sólido Índigo até o dia de corte)
    const pontosAtualAteCorte = pontos.filter(p => p.dia <= intervalos.atual.diasCorte);
    const ptsAtual = pontosAtualAteCorte.map((p, idx) => `${getX(idx)},${getY(p.vendaAcumuladaAtual)}`).join(' ');

    // Área sombreada sob a curva atual
    let areaAtualPath = '';
    if (pontosAtualAteCorte.length > 0) {
      const primeiroX = getX(0);
      const ultimoIdx = pontosAtualAteCorte.length - 1;
      const ultimoX = getX(ultimoIdx);
      const baseZeroY = height - paddingBottom;
      areaAtualPath = `M ${primeiroX},${baseZeroY} ` + 
        pontosAtualAteCorte.map((p, idx) => `L ${getX(idx)},${getY(p.vendaAcumuladaAtual)}`).join(' ') + 
        ` L ${ultimoX},${baseZeroY} Z`;
    }

    // 3. Projeção Run-Rate (Pontilhado Esmeralda do dia de corte até o fim)
    const pontosProjecao = pontos.filter(p => p.dia >= intervalos.atual.diasCorte && p.vendaProjetada !== undefined);
    let ptsProjecao = '';
    if (pontosProjecao.length > 0) {
      const startIdx = pontos.findIndex(p => p.dia === intervalos.atual.diasCorte);
      ptsProjecao = pontosProjecao.map(p => {
        const idx = pontos.findIndex(item => item.dia === p.dia);
        return `${getX(idx)},${getY(p.vendaProjetada!)}`;
      }).join(' ');
    }

    // Linha de corte vertical (Hoje)
    const idxCorte = Math.min(intervalos.atual.diasCorte - 1, totalDias - 1);
    const xCorte = getX(idxCorte);

    return `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto min-w-[700px] select-none font-sans overflow-visible">
        <defs>
          <linearGradient id="gradientPacingArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4f46e5" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#4f46e5" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- Grade de fundo -->
        ${gridLinesHTML}
        ${xTicksHTML}

        <!-- Linha Vertical do Dia de Corte (Hoje) -->
        <line x1="${xCorte}" y1="${paddingTop}" x2="${xCorte}" y2="${height - paddingBottom}" stroke="#4f46e5" stroke-width="1.5" stroke-dasharray="4,4" class="opacity-60" />
        <text x="${xCorte}" y="${paddingTop - 6}" text-anchor="middle" class="text-[9px] font-black fill-indigo-600 dark:fill-indigo-400 uppercase tracking-widest">Corte Atual (Hoje)</text>

        <!-- Benchmark Fechamento Mês Anterior (Linha horizontal) -->
        <line x1="${paddingLeft}" y1="${getY(curvaS.benchmarkFechamentoAnterior)}" x2="${width - paddingRight}" y2="${getY(curvaS.benchmarkFechamentoAnterior)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3,4" class="opacity-80" />

        <!-- Área Sombreada da Curva Atual -->
        ${areaAtualPath ? `<path d="${areaAtualPath}" fill="url(#gradientPacingArea)" />` : ''}

        <!-- Curva Anterior (Tracejada Slate) -->
        <polyline fill="none" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6,5" points="${ptsAnterior}" class="transition-all duration-300" />

        <!-- Projeção Run-Rate (Pontilhada Esmeralda) -->
        ${ptsProjecao ? `<polyline fill="none" stroke="#10b981" stroke-width="2.5" stroke-dasharray="4,4" points="${ptsProjecao}" />` : ''}

        <!-- Curva Atual (Sólida Índigo) -->
        <polyline fill="none" stroke="#4f46e5" stroke-width="3.5" points="${ptsAtual}" stroke-linecap="round" stroke-linejoin="round" class="transition-all duration-300" />

        <!-- Pontos Interativos na Curva Atual -->
        ${pontosAtualAteCorte.map((p, idx) => {
          const cx = getX(idx);
          const cy = getY(p.vendaAcumuladaAtual);
          const isToday = p.dia === intervalos.atual.diasCorte;
          return `
            <circle cx="${cx}" cy="${cy}" r="${isToday ? '5.5' : '3.5'}" fill="${isToday ? '#4f46e5' : '#ffffff'}" stroke="#4f46e5" stroke-width="2.5" class="cursor-pointer hover:r-6 transition-all">
              <title>Dia ${p.dia}: Venda do dia R$ ${p.vendaDiaAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} | Acumulado R$ ${p.vendaAcumuladaAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</title>
            </circle>
          `;
        }).join('')}
      </svg>
    `;
  }

  /**
   * Renderiza a Tabela de Desempenho por Consultor com design tokens do PaxFlow
   */
  private renderTabelaConsultoresComparativo(tabelaTime: LinhaConsultorComparativo[]): string {
    const formatMoeda = (val: number) => val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const formatPerc = (val: number) => `${val.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

    if (!tabelaTime || tabelaTime.length === 0) {
      return `<div class="p-8 text-center text-xs text-slate-400">Nenhum consultor com movimentação nos períodos selecionados.</div>`;
    }

    // Totais da Loja
    const totVendasAtu = tabelaTime.reduce((s, c) => s + c.vendasAtualValor, 0);
    const totQtdAtu = tabelaTime.reduce((s, c) => s + c.vendasAtualQtd, 0);
    const totVendasAnt = tabelaTime.reduce((s, c) => s + c.vendasAnteriorValor, 0);
    const totQtdAnt = tabelaTime.reduce((s, c) => s + c.vendasAnteriorQtd, 0);
    const totRentAtu = tabelaTime.reduce((s, c) => s + c.rentabilidadeAtualValor, 0);
    const totOrcQtd = tabelaTime.reduce((s, c) => s + c.orcamentosQtd, 0);
    const deltaTot = PerformanceComparativaService.calcularDelta(totVendasAtu, totVendasAnt);
    const margemTot = totVendasAtu > 0 ? (totRentAtu / totVendasAtu) * 100 : 0;

    return `
      <div class="w-full max-w-full overflow-x-auto custom-scrollbar scroll-indicator-fade border border-slate-200/80 dark:border-slate-800/80 rounded-2xl">
        <table class="w-full text-left text-xs font-sans min-w-[760px]">
          <thead>
            <tr class="text-[9px] uppercase tracking-widest font-black text-slate-400 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800">
              <th class="py-3 px-4">Consultor</th>
              <th class="py-3 px-4 text-right">Vendas Atual</th>
              <th class="py-3 px-4 text-right">Vendas Anterior</th>
              <th class="py-3 px-4 text-center">Variação (Δ)</th>
              <th class="py-3 px-4 text-right">Rentabilidade</th>
              <th class="py-3 px-4 text-center">Conversão</th>
              <th class="py-3 px-4 text-right">Share Loja</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
            ${tabelaTime.map(c => {
              const isUp = c.deltaValor > 0;
              const isDown = c.deltaValor < 0;
              const badgeClass = isUp ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40' : (isDown ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/40' : 'text-slate-500 bg-slate-50');

              return `
                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition">
                  <td class="py-3 px-4 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2.5">
                    <div class="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-black shrink-0 overflow-hidden">
                      ${c.avatarUrl ? `<img src="${c.avatarUrl}" class="w-full h-full object-cover" />` : c.nome.charAt(0).toUpperCase()}
                    </div>
                    <span>${c.nome}</span>
                  </td>
                  <td class="py-3 px-4 text-right font-mono font-bold text-slate-800 dark:text-slate-100">
                    R$ ${formatMoeda(c.vendasAtualValor)}
                    <span class="block text-[10px] text-slate-400 font-sans font-normal">${c.vendasAtualQtd.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} viagens</span>
                  </td>
                  <td class="py-3 px-4 text-right font-mono text-slate-500">
                    R$ ${formatMoeda(c.vendasAnteriorValor)}
                    <span class="block text-[10px] text-slate-400 font-sans font-normal">${c.vendasAnteriorQtd.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} viagens</span>
                  </td>
                  <td class="py-3 px-4 text-center">
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black ${badgeClass}">
                      <span>${isUp ? '▲ +' : (isDown ? '▼ ' : '')}${c.deltaPercentual.toFixed(1)}%</span>
                    </span>
                    <span class="block text-[9px] text-slate-400 mt-0.5">${c.deltaValor > 0 ? '+' : ''}R$ ${formatMoeda(c.deltaValor)}</span>
                  </td>
                  <td class="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    R$ ${formatMoeda(c.rentabilidadeAtualValor)}
                    <span class="block text-[10px] text-slate-400 font-sans font-normal">Margem: ${formatPerc(c.margemAtualPercentual)}</span>
                  </td>
                  <td class="py-3 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                    ${formatPerc(c.taxaConversaoPercentual)}
                    <span class="block text-[10px] text-slate-400 font-normal">${c.orcamentosQtd} cotações</span>
                  </td>
                  <td class="py-3 px-4 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    ${formatPerc(c.shareLojaPercentual)}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
          <!-- LINHA DE TOTAIS DA LOJA -->
          <tfoot>
            <tr class="bg-slate-100/90 dark:bg-slate-900/90 font-black border-t-2 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
              <td class="py-3 px-4">TOTAL DA LOJA CONSOLIDADO</td>
              <td class="py-3 px-4 text-right font-mono">
                R$ ${formatMoeda(totVendasAtu)}
                <span class="block text-[10px] text-slate-500 font-sans font-normal">${totQtdAtu.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} viagens</span>
              </td>
              <td class="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400">
                R$ ${formatMoeda(totVendasAnt)}
                <span class="block text-[10px] text-slate-500 font-sans font-normal">${totQtdAnt.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} viagens</span>
              </td>
              <td class="py-3 px-4 text-center">
                <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-black ${deltaTot.direcao === 'up' ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'}">
                  ${deltaTot.direcao === 'up' ? '▲ +' : '▼ '}${deltaTot.deltaPercentual.toFixed(1)}%
                </span>
              </td>
              <td class="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">
                R$ ${formatMoeda(totRentAtu)}
                <span class="block text-[10px] text-slate-500 font-sans font-normal">Margem: ${formatPerc(margemTot)}</span>
              </td>
              <td class="py-3 px-4 text-center">
                ${totOrcQtd} cotações
              </td>
              <td class="py-3 px-4 text-right font-mono text-indigo-600 dark:text-indigo-400">
                100,0%
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  /**
   * Renderiza a visualização em Cartões de Consultor (Layout Mobile & Tablet)
   */
  private renderCardsConsultoresMobile(tabelaTime: LinhaConsultorComparativo[]): string {
    const formatMoeda = (val: number) => val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const formatPerc = (val: number) => `${val.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

    return `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        ${tabelaTime.map(c => {
          const isUp = c.deltaValor > 0;
          return `
            <div class="dashboard-glass rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800/80 space-y-3">
              <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-black overflow-hidden">
                    ${c.avatarUrl ? `<img src="${c.avatarUrl}" class="w-full h-full object-cover" />` : c.nome.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 class="text-xs font-black text-slate-800 dark:text-slate-100">${c.nome}</h4>
                    <span class="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">Share: ${formatPerc(c.shareLojaPercentual)}</span>
                  </div>
                </div>
                <span class="px-2 py-0.5 rounded-lg border text-[10px] font-black ${isUp ? 'text-emerald-600 bg-emerald-50 border-emerald-200' : 'text-rose-600 bg-rose-50 border-rose-200'}">
                  ${isUp ? '▲ +' : '▼ '}${c.deltaPercentual.toFixed(1)}%
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span class="text-[9px] uppercase font-bold text-slate-400 block">Vendas Atual:</span>
                  <span class="font-mono font-bold text-slate-800 dark:text-slate-100">R$ ${formatMoeda(c.vendasAtualValor)}</span>
                </div>
                <div>
                  <span class="text-[9px] uppercase font-bold text-slate-400 block">Vendas Anterior:</span>
                  <span class="font-mono text-slate-500">R$ ${formatMoeda(c.vendasAnteriorValor)}</span>
                </div>
                <div>
                  <span class="text-[9px] uppercase font-bold text-slate-400 block">Rentabilidade:</span>
                  <span class="font-mono font-bold text-emerald-600">R$ ${formatMoeda(c.rentabilidadeAtualValor)}</span>
                </div>
                <div>
                  <span class="text-[9px] uppercase font-bold text-slate-400 block">Conversão:</span>
                  <span class="font-bold text-slate-700 dark:text-slate-300">${formatPerc(c.taxaConversaoPercentual)} (${c.orcamentosQtd})</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  /**
   * Exporta os dados do Console Comparativo para arquivo CSV formatado
   */
  private exportarCsvComparativo(): void {
    if (!this.dadosComparativos) {
      this.showToast('Nenhum dado comparativo carregado para exportar.', 'error');
      return;
    }

    try {
      const csv = PerformanceComparativaService.gerarCsvComparativo(
        this.dadosComparativos.kpis,
        this.dadosComparativos.tabelaTime,
        this.dadosComparativos.intervalos
      );

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `paxflow_comparativo_pacing_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      this.showToast('Planilha CSV do comparativo exportada com sucesso!', 'success');
    } catch (err: any) {
      console.error('Erro ao exportar CSV do comparativo:', err);
      this.showToast('Falha ao exportar CSV: ' + err.message, 'error');
    }
  }

  private showToast(message: string, type: 'success' | 'error' = 'success'): void {
    showPaxFlowToast(message, type);
  }
}

