import { PerfilConsultor, GlobalSettings } from '../../types';
import {
  DashboardFilterState,
  DashboardFilterContext,
  DashboardFilterBarHandlers
} from './DashboardFilterBar';
import { DashboardFilterEngine } from './DashboardFilterEngine';
import { carregarFiltroSessao, salvarFiltroSessao, limparFiltroSessao } from '../../utils/uiFilterSession';

export interface DashboardFilterStateConfig {
  user: any;
  perfil: PerfilConsultor | null;
  settings: GlobalSettings;
  consultores: PerfilConsultor[];
  formasRecebimento: any[];
  origensLead: any[];
  listaDestinosDisponiveis: any[];
  tiposProduto: any[];
  onStateChange: () => void;
  onNovaViagem: () => void;
  onExportCsv: () => void;
}

export class DashboardFilterStateManager {
  public viewModeMonth: 'current' | 'all' = 'current';
  public showFiltersPanel: boolean = false;
  public showConfPopover: boolean = false;
  public selectedConsultantId: string = 'todos';
  public confFilters = {
    finPendente: false,
    finOk: false,
    procPendente: false,
    procOk: false
  };
  public buscaTermo: string = '';
  public activeStatusTab: string = 'todos';

  public dataFinStart: string = '';
  public dataFinEnd: string = '';
  public dataIdaStart: string = '';
  public dataIdaEnd: string = '';
  public dataVoltaStart: string = '';
  public dataVoltaEnd: string = '';

  public advMesAno: string = '';
  public advProdutos: string[] = [];
  public advProdutoMatchMode: 'AND' | 'OR' = 'AND';
  public advDestinos: string[] = [];
  public advFornecedor: string = '';
  public advValorMin: number | null = null;
  public advValorMax: number | null = null;
  public advTarifaMin: number | null = null;
  public advTarifaMax: number | null = null;
  public advTaxaMin: number | null = null;
  public advTaxaMax: number | null = null;
  public advComissaoMin: number | null = null;
  public advComissaoMax: number | null = null;
  public advMarkupMin: number | null = null;
  public advMarkupMax: number | null = null;
  public advRavMin: number | null = null;
  public advRavMax: number | null = null;
  public advRentabilidadeMin: number | null = null;
  public advRentabilidadeMax: number | null = null;
  public advMarkupRav: 'todos' | 'com_markup' | 'com_rav' | 'com_markup_ou_rav' | 'com_markup_e_rav' | 'apenas_comissao' | 'sem_markup_rav' = 'todos';
  public advAnexos: 'todos' | 'com_anexo' | 'sem_anexo' | 'com_voucher' | 'sem_voucher' = 'todos';
  public advSla: 'todos' | 'com_alerta' | 'sem_alerta' = 'todos';
  public advRiskScore: string[] = [];
  public advConsultores: string[] = [];
  public advFormasRecebimento: string[] = [];
  public advOrigensLead: string[] = [];
  public advPaxFaixas: string[] = [];
  public advTags: string[] = [];

  private config: DashboardFilterStateConfig;
  private hydratedUserId: string | null = null;

  constructor(config: DashboardFilterStateConfig) {
    this.config = config;
    try {
      const savedMode = localStorage.getItem('paxflow-view-mode-month');
      if (savedMode === 'all' || savedMode === 'current') {
        this.viewModeMonth = savedMode;
      }
    } catch (e) {}

    if (this.config.user?.id) {
      this.hydrateFromSession();
    }
  }

  private getSessionKey(): string {
    return `viagens-filtros:${this.config.user?.id || 'anon'}`;
  }

  public hydrateFromSession(): void {
    const uid = this.config.user?.id || null;
    if (uid && this.hydratedUserId === uid) return;
    this.hydratedUserId = uid;

    const sessao = carregarFiltroSessao<Record<string, any> | null>(this.getSessionKey(), null);
    if (sessao && typeof sessao === 'object') {
      if (sessao.viewModeMonth === 'all' || sessao.viewModeMonth === 'current') this.viewModeMonth = sessao.viewModeMonth;
      if (this.config.perfil?.role === 'admin' && typeof sessao.selectedConsultantId === 'string') {
        this.selectedConsultantId = sessao.selectedConsultantId;
      }
      if (typeof sessao.activeStatusTab === 'string') this.activeStatusTab = sessao.activeStatusTab;
      if (typeof sessao.buscaTermo === 'string') this.buscaTermo = sessao.buscaTermo;
      if (sessao.confFilters && typeof sessao.confFilters === 'object') {
        this.confFilters = { ...this.confFilters, ...sessao.confFilters };
      }
      if (typeof sessao.dataFinStart === 'string') this.dataFinStart = sessao.dataFinStart;
      if (typeof sessao.dataFinEnd === 'string') this.dataFinEnd = sessao.dataFinEnd;
      if (typeof sessao.dataIdaStart === 'string') this.dataIdaStart = sessao.dataIdaStart;
      if (typeof sessao.dataIdaEnd === 'string') this.dataIdaEnd = sessao.dataIdaEnd;
      if (typeof sessao.dataVoltaStart === 'string') this.dataVoltaStart = sessao.dataVoltaStart;
      if (typeof sessao.dataVoltaEnd === 'string') this.dataVoltaEnd = sessao.dataVoltaEnd;
      if (typeof sessao.advMesAno === 'string') this.advMesAno = sessao.advMesAno;
      if (Array.isArray(sessao.advProdutos)) this.advProdutos = sessao.advProdutos;
      if (sessao.advProdutoMatchMode === 'AND' || sessao.advProdutoMatchMode === 'OR') this.advProdutoMatchMode = sessao.advProdutoMatchMode;
      if (Array.isArray(sessao.advDestinos)) this.advDestinos = sessao.advDestinos;
      if (typeof sessao.advFornecedor === 'string') this.advFornecedor = sessao.advFornecedor;
      if (Array.isArray(sessao.advConsultores)) this.advConsultores = sessao.advConsultores;
      if (Array.isArray(sessao.advFormasRecebimento)) this.advFormasRecebimento = sessao.advFormasRecebimento;
      if (Array.isArray(sessao.advOrigensLead)) this.advOrigensLead = sessao.advOrigensLead;
      if (Array.isArray(sessao.advPaxFaixas)) this.advPaxFaixas = sessao.advPaxFaixas;
      if (Array.isArray(sessao.advTags)) this.advTags = sessao.advTags;
      if (typeof sessao.advMarkupRav === 'string') this.advMarkupRav = sessao.advMarkupRav as any;
      if (typeof sessao.advAnexos === 'string') this.advAnexos = sessao.advAnexos as any;
      if (typeof sessao.advSla === 'string') this.advSla = sessao.advSla as any;
      if (Array.isArray(sessao.advRiskScore)) this.advRiskScore = sessao.advRiskScore;

      const numFields = [
        'advValorMin', 'advValorMax', 'advTarifaMin', 'advTarifaMax',
        'advTaxaMin', 'advTaxaMax', 'advComissaoMin', 'advComissaoMax',
        'advMarkupMin', 'advMarkupMax', 'advRavMin', 'advRavMax',
        'advRentabilidadeMin', 'advRentabilidadeMax'
      ] as const;
      for (const f of numFields) {
        if (sessao[f] === null || typeof sessao[f] === 'number') {
          (this as any)[f] = sessao[f];
        }
      }
    }
  }

  public persistSessionFilters(): void {
    salvarFiltroSessao(this.getSessionKey(), {
      viewModeMonth: this.viewModeMonth,
      selectedConsultantId: this.selectedConsultantId,
      activeStatusTab: this.activeStatusTab,
      buscaTermo: this.buscaTermo,
      confFilters: this.confFilters,
      dataFinStart: this.dataFinStart,
      dataFinEnd: this.dataFinEnd,
      dataIdaStart: this.dataIdaStart,
      dataIdaEnd: this.dataIdaEnd,
      dataVoltaStart: this.dataVoltaStart,
      dataVoltaEnd: this.dataVoltaEnd,
      advMesAno: this.advMesAno,
      advProdutos: this.advProdutos,
      advProdutoMatchMode: this.advProdutoMatchMode,
      advDestinos: this.advDestinos,
      advFornecedor: this.advFornecedor,
      advConsultores: this.advConsultores,
      advFormasRecebimento: this.advFormasRecebimento,
      advOrigensLead: this.advOrigensLead,
      advPaxFaixas: this.advPaxFaixas,
      advTags: this.advTags,
      advMarkupRav: this.advMarkupRav,
      advAnexos: this.advAnexos,
      advSla: this.advSla,
      advRiskScore: this.advRiskScore,
      advValorMin: this.advValorMin,
      advValorMax: this.advValorMax,
      advTarifaMin: this.advTarifaMin,
      advTarifaMax: this.advTarifaMax,
      advTaxaMin: this.advTaxaMin,
      advTaxaMax: this.advTaxaMax,
      advComissaoMin: this.advComissaoMin,
      advComissaoMax: this.advComissaoMax,
      advMarkupMin: this.advMarkupMin,
      advMarkupMax: this.advMarkupMax,
      advRavMin: this.advRavMin,
      advRavMax: this.advRavMax,
      advRentabilidadeMin: this.advRentabilidadeMin,
      advRentabilidadeMax: this.advRentabilidadeMax
    });
  }

  public updateConfig(config: Partial<DashboardFilterStateConfig>): void {
    const prevUserId = this.config.user?.id || null;
    this.config = { ...this.config, ...config };
    const nextUserId = this.config.user?.id || null;
    if (nextUserId && nextUserId !== prevUserId) {
      this.hydrateFromSession();
    }
  }

  public getState(): DashboardFilterState {
    return {
      viewModeMonth: this.viewModeMonth,
      showFiltersPanel: this.showFiltersPanel,
      showConfPopover: this.showConfPopover,
      selectedConsultantId: this.selectedConsultantId,
      confFilters: this.confFilters,
      activeStatusTab: this.activeStatusTab,
      buscaTermo: this.buscaTermo,
      dataFinStart: this.dataFinStart,
      dataFinEnd: this.dataFinEnd,
      dataIdaStart: this.dataIdaStart,
      dataIdaEnd: this.dataIdaEnd,
      dataVoltaStart: this.dataVoltaStart,
      dataVoltaEnd: this.dataVoltaEnd,
      advMesAno: this.advMesAno,
      advProdutos: this.advProdutos,
      advDestinos: this.advDestinos,
      advFornecedor: this.advFornecedor,
      advValorMin: this.advValorMin,
      advValorMax: this.advValorMax,
      advTarifaMin: this.advTarifaMin,
      advTarifaMax: this.advTarifaMax,
      advTaxaMin: this.advTaxaMin,
      advTaxaMax: this.advTaxaMax,
      advComissaoMin: this.advComissaoMin,
      advComissaoMax: this.advComissaoMax,
      advMarkupMin: this.advMarkupMin,
      advMarkupMax: this.advMarkupMax,
      advRavMin: this.advRavMin,
      advRavMax: this.advRavMax,
      advRentabilidadeMin: this.advRentabilidadeMin,
      advRentabilidadeMax: this.advRentabilidadeMax,
      advMarkupRav: this.advMarkupRav,
      advAnexos: this.advAnexos,
      advSla: this.advSla,
      advRiskScore: this.advRiskScore,
      advConsultores: this.advConsultores,
      advFormasRecebimento: this.advFormasRecebimento,
      advOrigensLead: this.advOrigensLead,
      advPaxFaixas: this.advPaxFaixas,
      advTags: this.advTags,
      advProdutoMatchMode: this.advProdutoMatchMode
    };
  }

  public getActiveFiltersCount(): number {
    let count = 0;
    if (this.dataFinStart || this.dataFinEnd) count++;
    if (this.dataIdaStart || this.dataIdaEnd) count++;
    if (this.dataVoltaStart || this.dataVoltaEnd) count++;
    if (this.advMesAno) count++;
    count += this.advProdutos.length;
    count += this.advDestinos.length;
    if (this.advFornecedor.trim()) count++;
    if (this.advValorMin !== null || this.advValorMax !== null) count++;
    if (this.advTarifaMin !== null || this.advTarifaMax !== null) count++;
    if (this.advTaxaMin !== null || this.advTaxaMax !== null) count++;
    if (this.advComissaoMin !== null || this.advComissaoMax !== null) count++;
    if (this.advMarkupMin !== null || this.advMarkupMax !== null) count++;
    if (this.advRavMin !== null || this.advRavMax !== null) count++;
    if (this.advRentabilidadeMin !== null || this.advRentabilidadeMax !== null) count++;
    if (this.advMarkupRav !== 'todos') count++;
    if (this.advAnexos !== 'todos') count++;
    if (this.advSla !== 'todos') count++;
    count += this.advRiskScore.length;
    count += this.advConsultores.length;
    count += this.advFormasRecebimento.length;
    count += this.advOrigensLead.length;
    count += this.advPaxFaixas.length;
    count += this.advTags.length;
    if (this.confFilters.finPendente) count++;
    if (this.confFilters.finOk) count++;
    if (this.confFilters.procPendente) count++;
    if (this.confFilters.procOk) count++;
    return count;
  }

  public getContext(
    viagens: any[],
    viagensFiltradas: any[],
    counts: any,
    totalSlaAlerts: number
  ): DashboardFilterContext {
    const tripDestSet = new Set<string>();
    viagens.forEach(v => {
      if (v.destino && typeof v.destino === 'string') tripDestSet.add(v.destino.trim());
    });
    this.config.listaDestinosDisponiveis.forEach(d => {
      if (d.nome) tripDestSet.add(`${d.nome}, ${d.pais}`.trim());
    });
    const destinosList = Array.from(tripDestSet).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const totalViagens = viagensFiltradas.length;
    let totalVendas = 0;
    let totalRentabilidade = 0;
    let totalMarkupAcumulado = 0;
    let totalRavAcumulado = 0;

    const consultorContextoId = DashboardFilterEngine.getConsultorContextoAtivoId(
      this.config.user,
      this.config.perfil,
      this.selectedConsultantId,
      this.advConsultores
    );

    viagensFiltradas.forEach(v => {
      const totals = DashboardFilterEngine.getTripFinancialTotals(v, consultorContextoId);
      totalVendas += totals.totalVenda;
      totalRentabilidade += totals.totalRentabilidade;
      totalMarkupAcumulado += totals.totalMarkup;
      totalRavAcumulado += totals.totalRav;
    });

    const ticketMedio = totalViagens > 0 ? totalVendas / totalViagens : 0;

    return {
      user: this.config.user,
      perfil: this.config.perfil,
      settings: this.config.settings,
      consultores: this.config.consultores,
      formasRecebimento: this.config.formasRecebimento,
      origensLead: this.config.origensLead,
      destinosList,
      tiposDisponiveis: DashboardFilterEngine.getListaTiposProdutoDisponiveis(this.config.tiposProduto),
      tiposProduto: this.config.tiposProduto,
      tagsDisponiveis: DashboardFilterEngine.getListaTagsDisponiveis(viagens),
      counts,
      totalSlaAlerts,
      totalViagens,
      totalVendas,
      totalRentabilidade,
      totalMarkupAcumulado,
      totalRavAcumulado,
      ticketMedio,
      currentMonthLabel: DashboardFilterEngine.getFormattedCurrentMonthLabel(),
      totalFiltrosAtivos: this.getActiveFiltersCount()
    };
  }

  public createHandlers(): DashboardFilterBarHandlers {
    return {
      onSetViewModeMonth: (mode) => {
        this.viewModeMonth = mode;
        try {
          localStorage.setItem('paxflow-view-mode-month', mode);
        } catch (e) {}
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleFiltersPanel: () => {
        const willOpen = !this.showFiltersPanel;
        this.showFiltersPanel = willOpen;
        if (willOpen) {
          this.viewModeMonth = 'all';
          this.activeStatusTab = 'todos';
          try {
            localStorage.setItem('paxflow-view-mode-month', 'all');
          } catch (e) {}
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onCollapseFiltersPanel: () => {
        this.showFiltersPanel = false;
        this.config.onStateChange();
      },
      onApplyFilters: () => {
        this.showFiltersPanel = false;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleConfPopover: () => {
        this.showConfPopover = !this.showConfPopover;
        this.config.onStateChange();
      },
      onCloseConfPopover: () => {
        this.showConfPopover = false;
        this.config.onStateChange();
      },
      onSelectConsultor: (id) => {
        this.selectedConsultantId = id;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onNovaViagem: () => {
        this.config.onNovaViagem();
      },
      onExportCsv: () => {
        this.config.onExportCsv();
      },
      onSelectStatusTab: (statusKey) => {
        this.activeStatusTab = statusKey;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onDateFilterChange: (field, value) => {
        (this as any)[field] = value;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onAdvMesAnoChange: (value) => {
        this.advMesAno = value;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onAdvDestinoChange: (value) => {
        this.advDestinos = value ? [value] : [];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onAdvFornecedorChange: (value) => {
        this.advFornecedor = value;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onNumericFilterChange: (field, value) => {
        (this as any)[field] = value;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onClearAdvFinancas: () => {
        this.advValorMin = null;
        this.advValorMax = null;
        this.advTarifaMin = null;
        this.advTarifaMax = null;
        this.advTaxaMin = null;
        this.advTaxaMax = null;
        this.advComissaoMin = null;
        this.advComissaoMax = null;
        this.advMarkupMin = null;
        this.advMarkupMax = null;
        this.advRavMin = null;
        this.advRavMax = null;
        this.advRentabilidadeMin = null;
        this.advRentabilidadeMax = null;
        this.advMarkupRav = 'todos';
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleMarkupRav: (val) => {
        this.advMarkupRav = val as any;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleMatchMode: (mode) => {
        this.advProdutoMatchMode = mode;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onClearAdvProdutos: () => {
        this.advProdutos = [];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvProduto: (pId) => {
        if (this.advProdutos.includes(pId)) {
          this.advProdutos = this.advProdutos.filter(p => p !== pId);
        } else {
          this.advProdutos.push(pId);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvConsultor: (cId) => {
        if (this.advConsultores.includes(cId)) {
          this.advConsultores = this.advConsultores.filter(id => id !== cId);
        } else {
          this.advConsultores.push(cId);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onClearAdvConsultores: () => {
        this.advConsultores = [];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvForma: (fKey) => {
        if (this.advFormasRecebimento.includes(fKey)) {
          this.advFormasRecebimento = this.advFormasRecebimento.filter(id => id !== fKey);
        } else {
          this.advFormasRecebimento.push(fKey);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onClearAdvFormas: () => {
        this.advFormasRecebimento = [];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvOrigem: (oKey) => {
        if (this.advOrigensLead.includes(oKey)) {
          this.advOrigensLead = this.advOrigensLead.filter(id => id !== oKey);
        } else {
          this.advOrigensLead.push(oKey);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvPax: (paxKey) => {
        if (this.advPaxFaixas.includes(paxKey)) {
          this.advPaxFaixas = this.advPaxFaixas.filter(k => k !== paxKey);
        } else {
          this.advPaxFaixas.push(paxKey);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvTag: (tagName) => {
        if (this.advTags.includes(tagName)) {
          this.advTags = this.advTags.filter(t => t !== tagName);
        } else {
          this.advTags.push(tagName);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onClearAdvTags: () => {
        this.advTags = [];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvAnexo: (anexoVal) => {
        this.advAnexos = anexoVal as any;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvSla: (slaVal) => {
        this.advSla = (this.advSla === slaVal ? 'todos' : slaVal) as any;
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleAdvRisk: (riskVal) => {
        if (this.advRiskScore.includes(riskVal)) {
          this.advRiskScore = this.advRiskScore.filter(l => l !== riskVal);
        } else {
          this.advRiskScore.push(riskVal);
        }
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onToggleConfFilter: (key) => {
        this.confFilters[key] = !this.confFilters[key];
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onConfAtalho100: () => {
        this.confFilters = { finPendente: false, finOk: true, procPendente: false, procOk: true };
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onConfAtalhoNenhum: () => {
        this.confFilters = { finPendente: true, finOk: false, procPendente: true, procOk: false };
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onConfLimpar: () => {
        this.confFilters = { finPendente: false, finOk: false, procPendente: false, procOk: false };
        this.persistSessionFilters();
        this.config.onStateChange();
      },
      onResetAllFilters: () => {
        this.resetAllFilters();
      },
      onRemoveSingleFilter: (key) => {
        this.removeSingleFilter(key);
      }
    };
  }

  public resetAllFilters(): void {
    this.buscaTermo = '';
    const searchInput = document.getElementById('input-busca-viagem') as HTMLInputElement;
    if (searchInput) searchInput.value = '';
    const globalInput = (document.getElementById('global-search-input') || document.getElementById('global-header-search-input')) as HTMLInputElement | null;
    if (globalInput) {
      globalInput.value = '';
      const clearBtn = document.getElementById('btn-clear-global-search');
      if (clearBtn) clearBtn.classList.add('hidden');
      const dropdown = document.getElementById('global-search-dropdown');
      if (dropdown) dropdown.classList.add('hidden');
    }
    this.dataFinStart = '';
    this.dataFinEnd = '';
    this.dataIdaStart = '';
    this.dataIdaEnd = '';
    this.dataVoltaStart = '';
    this.dataVoltaEnd = '';
    this.advMesAno = '';
    this.advProdutos = [];
    this.advDestinos = [];
    this.advFornecedor = '';
    this.advValorMin = null;
    this.advValorMax = null;
    this.advTarifaMin = null;
    this.advTarifaMax = null;
    this.advTaxaMin = null;
    this.advTaxaMax = null;
    this.advComissaoMin = null;
    this.advComissaoMax = null;
    this.advMarkupMin = null;
    this.advMarkupMax = null;
    this.advRavMin = null;
    this.advRavMax = null;
    this.advRentabilidadeMin = null;
    this.advRentabilidadeMax = null;
    this.advMarkupRav = 'todos';
    this.advAnexos = 'todos';
    this.advSla = 'todos';
    this.advRiskScore = [];
    this.advConsultores = [];
    this.advFormasRecebimento = [];
    this.advOrigensLead = [];
    this.advPaxFaixas = [];
    this.advTags = [];
    this.selectedConsultantId = 'todos';
    this.confFilters = {
      finPendente: false,
      finOk: false,
      procPendente: false,
      procOk: false
    };
    this.activeStatusTab = 'todos';
    limparFiltroSessao(this.getSessionKey());
    this.config.onStateChange();
  }

  public removeSingleFilter(filterKey: string): void {
    if (filterKey === 'busca') {
      this.buscaTermo = '';
      const searchInput = document.getElementById('input-busca-viagem') as HTMLInputElement;
      if (searchInput) searchInput.value = '';
      const globalInput = (document.getElementById('global-search-input') || document.getElementById('global-header-search-input')) as HTMLInputElement | null;
      if (globalInput) {
        globalInput.value = '';
        const clearBtn = document.getElementById('btn-clear-global-search');
        if (clearBtn) clearBtn.classList.add('hidden');
        const dropdown = document.getElementById('global-search-dropdown');
        if (dropdown) dropdown.classList.add('hidden');
      }
    } else if (filterKey === 'dataFin') {
      this.dataFinStart = '';
      this.dataFinEnd = '';
    } else if (filterKey === 'dataIda') {
      this.dataIdaStart = '';
      this.dataIdaEnd = '';
    } else if (filterKey === 'dataVolta') {
      this.dataVoltaStart = '';
      this.dataVoltaEnd = '';
    } else if (filterKey === 'adv-mes-ano') {
      this.advMesAno = '';
    } else if (filterKey?.startsWith('adv-prod-')) {
      const pId = filterKey.replace('adv-prod-', '');
      this.advProdutos = this.advProdutos.filter(p => p !== pId);
    } else if (filterKey?.startsWith('adv-consultor-')) {
      const cId = filterKey.replace('adv-consultor-', '');
      this.advConsultores = this.advConsultores.filter(id => id !== cId);
    } else if (filterKey?.startsWith('adv-forma-')) {
      const fKey = filterKey.replace('adv-forma-', '');
      this.advFormasRecebimento = this.advFormasRecebimento.filter(id => id !== fKey);
    } else if (filterKey?.startsWith('adv-origem-')) {
      const oKey = filterKey.replace('adv-origem-', '');
      this.advOrigensLead = this.advOrigensLead.filter(id => id !== oKey);
    } else if (filterKey?.startsWith('adv-pax-')) {
      const paxKey = filterKey.replace('adv-pax-', '');
      this.advPaxFaixas = this.advPaxFaixas.filter(k => k !== paxKey);
    } else if (filterKey?.startsWith('adv-tag-')) {
      const tagName = filterKey.replace('adv-tag-', '');
      this.advTags = this.advTags.filter(t => t !== tagName);
    } else if (filterKey?.startsWith('adv-dest-')) {
      const dest = filterKey.replace('adv-dest-', '');
      this.advDestinos = this.advDestinos.filter(d => d !== dest);
    } else if (filterKey === 'adv-fornecedor') {
      this.advFornecedor = '';
    } else if (filterKey === 'adv-valor') {
      this.advValorMin = null;
      this.advValorMax = null;
    } else if (filterKey === 'adv-tarifa-val') {
      this.advTarifaMin = null;
      this.advTarifaMax = null;
    } else if (filterKey === 'adv-taxa-val') {
      this.advTaxaMin = null;
      this.advTaxaMax = null;
    } else if (filterKey === 'adv-comissao-val') {
      this.advComissaoMin = null;
      this.advComissaoMax = null;
    } else if (filterKey === 'adv-markup-val') {
      this.advMarkupMin = null;
      this.advMarkupMax = null;
    } else if (filterKey === 'adv-rav-val') {
      this.advRavMin = null;
      this.advRavMax = null;
    } else if (filterKey === 'adv-rent') {
      this.advRentabilidadeMin = null;
      this.advRentabilidadeMax = null;
    } else if (filterKey === 'adv-markup-rav') {
      this.advMarkupRav = 'todos';
    } else if (filterKey === 'adv-anexos') {
      this.advAnexos = 'todos';
    } else if (filterKey === 'adv-sla') {
      this.advSla = 'todos';
    } else if (filterKey?.startsWith('adv-risk-')) {
      const r = filterKey.replace('adv-risk-', '');
      this.advRiskScore = this.advRiskScore.filter(l => l !== r);
    } else if (filterKey === 'consultor') {
      this.selectedConsultantId = 'todos';
    } else if (filterKey === 'conf-fin-pendente') {
      this.confFilters.finPendente = false;
    } else if (filterKey === 'conf-fin-ok') {
      this.confFilters.finOk = false;
    } else if (filterKey === 'conf-proc-pendente') {
      this.confFilters.procPendente = false;
    } else if (filterKey === 'conf-proc-ok') {
      this.confFilters.procOk = false;
    } else if (filterKey === 'status') {
      this.activeStatusTab = 'todos';
    }
    this.persistSessionFilters();
    this.config.onStateChange();
  }
}
