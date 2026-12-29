import { supabase, getSessaoAtual } from '../services/supabase';
import { uploadDocumentoCliente } from '../services/googleDrive';
import { Orcamento, PerfilConsultor, ConvertToTripOptions, OrigemLead, ClaudiaAtendimentoRecord } from '../types';
import { OrcamentosService } from '../services/orcamentosService';
import { ClaudiaHandoffService } from '../services/claudiaHandoffService';
import { ClaudiaHistoricoModal } from '../components/orcamentos/ClaudiaHistoricoModal';
import { ClienteSearchService } from '../services/clienteSearchService';
import { DestinosAutocomplete } from '../components/DestinosAutocomplete';
import { VerNotasModal } from '../components/orcamentos/VerNotasModal';
import { SendTemplateMessageModal } from '../components/dashboard/SendTemplateMessageModal';
import { getAvatarSvg, mesclarAvataresLocais } from '../services/avatars';
import { showCustomConfirm, showCustomAlert } from '../services/dialog';
import { CommentsService } from '../services/comments';
import { renderHelpIcon } from '../utils/helpHelper';
import { attachModalDismiss, withButtonLoading } from '../utils/modalHelper';
import { carregarFiltroSessao, salvarFiltroSessao, limparFiltroSessao } from '../utils/uiFilterSession';
import { resolverLocsViagem } from '../utils/locHelper';
import { UpsellEngineService } from '../services/upsellEngineService';
import { ORIGENS_LEAD_PADRAO } from '../controllers/cadastrosController';
import {
  renderPhoneInputHTML,
  renderEmailInputHTML,
  renderDateInputHTML,
  renderCurrencyInputHTML,
  renderDocumentInputHTML,
  setupFormValidation,
  attachCurrencyMask,
  applyDateMask,
  getFormattedPhoneToDb,
  formatBrDateToIso,
  parseDoubleBr,
  parsePhoneValue
} from '../utils/masks';
import { highlightMatch, debounce, escapeHtml } from '../utils/textHelper';
import { validarPassoWizardConversao } from '../controllers/orcamentosController';
import { renderSkeletonCards } from '../utils/skeletonHelper';
import './Orcamentos.css';

export class OrcamentosPage {
  private container: HTMLElement;
  private user: any = null;
  private perfil: PerfilConsultor | null = null;
  private orcamentos: Orcamento[] = [];
  private consultores: PerfilConsultor[] = [];
  private clientes: any[] = [];
  private origensLead: OrigemLead[] = [];
  private selectedClienteId: string | null = null;
  private loading: boolean = false;
  private isFallbackMode: boolean = false;
  private realtimeChannel: any = null;
  private settings: any = null;
  private claudiaAtendimentosMap: Record<string, ClaudiaAtendimentoRecord> = {};
  private buscaTermo: string = '';
  private selectedConsultantId: string = 'todos';
  private filterConcluido: 'todos' | 'fechada' | 'desistencia' = 'todos';
  private activeColumnMobile: 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO' = 'EM_ANDAMENTO';
  private showAllConcluded: boolean = false;
  private columnSorts: Record<'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO', {
    field: 'temperatura' | 'nomeCliente' | 'valorProposta' | 'createdAt' | 'consultor' | 'origem';
    order: 'asc' | 'desc';
  }> = {
    EM_ANDAMENTO: { field: 'createdAt', order: 'desc' },
    AGUARDANDO: { field: 'createdAt', order: 'desc' },
    CONCLUIDO: { field: 'createdAt', order: 'desc' },
  };

  constructor(container: HTMLElement) {
    this.container = container;
  }

  private loadColumnSorts(): void {
    if (typeof localStorage === 'undefined') return;
    const key = `paxflow-orcamentos-sorts-${this.user?.id || 'global'}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.columnSorts = {
          EM_ANDAMENTO: parsed.EM_ANDAMENTO || this.columnSorts.EM_ANDAMENTO,
          AGUARDANDO: parsed.AGUARDANDO || this.columnSorts.AGUARDANDO,
          CONCLUIDO: parsed.CONCLUIDO || this.columnSorts.CONCLUIDO
        };
      } catch (e) {
        console.error('Erro ao carregar preferências de ordenação:', e);
      }
    }
  }

  private saveColumnSorts(): void {
    if (typeof localStorage === 'undefined') return;
    const key = `paxflow-orcamentos-sorts-${this.user?.id || 'global'}`;
    localStorage.setItem(key, JSON.stringify(this.columnSorts));
  }

  private loadShowAllConcluded(): void {
    if (typeof localStorage === 'undefined') {
      this.showAllConcluded = false;
      return;
    }
    const key = `paxflow-orcamentos-show-all-concluded-${this.user?.id || 'global'}`;
    const saved = localStorage.getItem(key);
    if (saved !== null) {
      this.showAllConcluded = saved === 'true';
    } else {
      this.showAllConcluded = false; // padrão: esconder antigos, mostrar apenas mês corrente
    }
  }

  private salvarFiltrosSessao(): void {
    salvarFiltroSessao(`orcamentos-filtros:${this.user?.id || 'anon'}`, {
      buscaTermo: this.buscaTermo,
      selectedConsultantId: this.selectedConsultantId,
      filterConcluido: this.filterConcluido
    });
  }

  private saveShowAllConcluded(): void {
    if (typeof localStorage === 'undefined') return;
    const key = `paxflow-orcamentos-show-all-concluded-${this.user?.id || 'global'}`;
    localStorage.setItem(key, String(this.showAllConcluded));
  }

  /**
   * Inicializa a página de Orçamentos
   */
  public async init(targetId?: string): Promise<void> {
    try {
      // 1. Validar autenticação e perfil
      const { user, perfil, error } = await getSessaoAtual();
      if (error || !user) {
        this.renderAuthError('Usuário não autenticado. Faça login para acessar.');
        return;
      }
      this.user = user;
      this.perfil = perfil;
      this.loadColumnSorts();
      this.loadShowAllConcluded();

      const sessaoOrc = carregarFiltroSessao<{
        buscaTermo?: string;
        selectedConsultantId?: string;
        filterConcluido?: 'todos' | 'fechada' | 'desistencia';
      } | null>(`orcamentos-filtros:${this.user?.id || 'anon'}`, null);
      if (sessaoOrc) {
        if (typeof sessaoOrc.buscaTermo === 'string') this.buscaTermo = sessaoOrc.buscaTermo;
        if (this.perfil?.role === 'admin' && typeof sessaoOrc.selectedConsultantId === 'string') {
          this.selectedConsultantId = sessaoOrc.selectedConsultantId;
        }
        if (sessaoOrc.filterConcluido === 'todos' || sessaoOrc.filterConcluido === 'fechada' || sessaoOrc.filterConcluido === 'desistencia') {
          this.filterConcluido = sessaoOrc.filterConcluido;
        }
      }



      // 2. Carregar dados (Orçamentos, Consultores e Origens de Lead - Clientes carregados sob demanda via lazy loading)
      await this.loadConsultores();
      await this.loadOrcamentos();
      await this.loadOrigensLead();

      // 3. Renderizar interface principal (que já configura os ouvintes de eventos)
      this.render();

      // 5. Configurar Canal Realtime do Supabase
      this.setupRealtimeChannel();

      // 6. Ouvinte de Busca Global (Header)
      if (!this.globalSearchListener) {
        this.globalSearchListener = (e: any) => {
          const termo = e.detail?.termo !== undefined ? e.detail.termo : '';
          this.aplicarBuscaGlobal(termo);
        };
        window.addEventListener('paxflow-global-search-submit', this.globalSearchListener);
      }

      // 7. Deep linking from Inbox / Busca Co-Piloto / Next Trip
      const hashStr = window.location.hash || '';
      const qIdx = hashStr.indexOf('?');
      const hashParams = qIdx !== -1 ? new URLSearchParams(hashStr.substring(qIdx + 1)) : null;

      if (hashParams?.get('novo') === 'true') {
        const cliIdParam = hashParams.get('cliente_id');
        const destinoParam = hashParams.get('destino');
        this.openNovoOrcamentoModal();
        if (destinoParam) {
          const inpDest = document.getElementById('input-orc-destino') as HTMLInputElement | null;
          if (inpDest) inpDest.value = destinoParam;
        }
        if (cliIdParam) {
          try {
            const { data: cli } = await supabase
              .from('clientes')
              .select('id, nome, telefone, email')
              .eq('id', cliIdParam)
              .maybeSingle();
            if (cli) {
              this.selectedClienteId = cli.id;
              const inpNome = document.getElementById('input-orc-nome') as HTMLInputElement | null;
              const inpTel = document.getElementById('input-orc-telefone') as HTMLInputElement | null;
              const inpEmail = document.getElementById('input-orc-email') as HTMLInputElement | null;
              if (inpNome) inpNome.value = cli.nome || '';
              if (inpTel && cli.telefone) inpTel.value = cli.telefone;
              if (inpEmail && cli.email) inpEmail.value = cli.email;
            }
          } catch (errCli) {
            console.warn('Aviso ao pré-carregar cliente do Next Trip:', errCli);
          }
        }
      } else if (targetId) {
        await this.openVerNotasModal(targetId);
      }
    } catch (err: any) {
      console.error('Erro na inicialização de OrcamentosPage:', err);
      this.renderAuthError(`Erro interno: ${err.message}`);
    }
  }

  /**
   * Busca as origens de lead cadastradas e ativas no Supabase com fallback zero-break
   */
  private async loadOrigensLead(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('origens_lead')
        .select('*')
        .eq('ativo', true)
        .order('ordem', { ascending: true })
        .order('nome', { ascending: true });

      if (error) {
        if (error.code === '42703' || error.code === '42P01' || error.message?.includes('does not exist')) {
          this.origensLead = ORIGENS_LEAD_PADRAO.filter(o => o.ativo);
          return;
        }
        console.warn('Erro ao carregar origens de lead no Supabase:', error);
        this.origensLead = ORIGENS_LEAD_PADRAO.filter(o => o.ativo);
      } else {
        this.origensLead = data && data.length > 0 ? data : ORIGENS_LEAD_PADRAO.filter(o => o.ativo);
      }
    } catch (err: any) {
      console.warn('Erro ao carregar origens de lead:', err);
      this.origensLead = ORIGENS_LEAD_PADRAO.filter(o => o.ativo);
    }
  }



  /**
   * Busca todos os consultores cadastrados para o seletor "Mudar Consultor"
   */
  private async loadConsultores(): Promise<void> {
    try {
      const data = await OrcamentosService.loadConsultores();
      this.consultores = mesclarAvataresLocais(data || []) as PerfilConsultor[];
    } catch (err: any) {
      console.warn('Erro ao carregar consultores da tabela "profiles" (usando fallback local):', err.message);
      // Fallback local caso a tabela ou a conexão falhe
      this.consultores = [
        {
          id: this.user?.id || 'me',
          nome: this.perfil?.nome || 'Você',
          email: this.perfil?.email || '',
          role: this.perfil?.role || 'consultor',
          ativo: true
        },
        {
          id: 'fc7a0491-039c-4822-ba3b-01a4e1d6706e',
          nome: 'Fernanda Ganem',
          email: 'fernanda@paxflow.com.br',
          role: 'consultor',
          ativo: true
        },
        {
          id: 'd9bba231-11c9-40ee-a7aa-aa9a4a7cf56d',
          nome: 'Gabriel Santos',
          email: 'gabriel@paxflow.com.br',
          role: 'admin',
          ativo: true
        }
      ];
    }
  }

  /**
   * Busca os orçamentos no Supabase com fallback offline robusto
   * Carrega por padrão propostas ativas + concluídas recentes (últimos 30 dias), permitindo carregar todo o histórico sob demanda.
   */
  private async loadOrcamentos(incluirTodos?: boolean): Promise<void> {
    try {
      const carregarTodos = incluirTodos !== undefined ? incluirTodos : this.showAllConcluded;
      this.orcamentos = await OrcamentosService.loadOrcamentos(this.user, this.perfil, { incluirTodosConcluidos: carregarTodos });
      try {
        this.claudiaAtendimentosMap = await ClaudiaHandoffService.listarAtendimentosPorOrcamentos(
          this.orcamentos.map(o => o.id)
        );
      } catch (claudiaErr) {
        console.warn('Aviso ao consultar histórico da Claudia:', claudiaErr);
        this.claudiaAtendimentosMap = {};
      }
      this.isFallbackMode = false;
    } catch (err: any) {
      console.error('Erro ao carregar orçamentos do Supabase:', err.message);
      this.isFallbackMode = false;
      this.orcamentos = [];
      this.showToast('Erro de conexão ao carregar orçamentos do servidor.', 'error');
    }
  }

  /**
   * Busca todos os clientes cadastrados para o autocomplete de clientes recorrentes
   */
  private async loadClientes(): Promise<void> {
    try {
      this.clientes = await OrcamentosService.loadClientes();
    } catch (err: any) {
      console.warn('Erro ao carregar clientes para autocompletar:', err.message);
      this.clientes = [];
    }
  }

  /**
   * Salva ou atualiza um orçamento no Supabase
   */
  private async persistOrcamento(o: Orcamento): Promise<boolean> {
    try {
      const { success, dbVersionDegraded } = await OrcamentosService.persistOrcamento(o);
      if (dbVersionDegraded) {
        this.showToast('Aviso: Banco desatualizado. Salvo sem os campos de valor/cliente_id.', 'error');
      }
      return success;
    } catch (err: any) {
      console.error('Erro ao persistir orçamento no Supabase:', err);
      this.showToast('Erro ao salvar no banco de dados. Verifique a conexão com a internet.', 'error');
      return false;
    }
  }

  /**
   * Deleta um orçamento (apenas Admins)
   */
  private async deleteOrcamento(id: string): Promise<boolean> {
    try {
      const success = await OrcamentosService.deleteOrcamento(id);
      if (success) {
        this.orcamentos = this.orcamentos.filter(o => o.id !== id);
      }
      return success;
    } catch (err: any) {
      console.error('Erro ao deletar orçamento no Supabase:', err);
      this.showToast('Erro ao excluir orçamento do servidor.', 'error');
      return false;
    }
  }

  /**
   * Utilitário para formatar a data de exibição YYYY-MM-DD para DD/MM/YYYY
   */
  private formatarDataBr(dStr?: string): string {
    if (!dStr) return 'Não definida';
    const parts = dStr.split('-');
    if (parts.length !== 3) return dStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  private formatarDataInputBr(dStr?: string): string {
    if (!dStr) return '';
    const dataApenas = dStr.includes('T') ? dStr.split('T')[0] : dStr.split(' ')[0];
    const parts = dataApenas.split('-');
    if (parts.length !== 3) return dStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  /**
   * Retorna o tempo decorrido amigável em português
   */
  private calcularTempoAmigavel(dataIso: string): string {
    const agora = new Date();
    const criado = new Date(dataIso);
    const diffMs = agora.getTime() - criado.getTime();
    const diffMinutos = Math.floor(diffMs / (1000 * 60));
    const diffHoras = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutos < 60) {
      return `há ${diffMinutos <= 0 ? 1 : diffMinutos} ${diffMinutos === 1 ? 'minuto' : 'minutos'}`;
    } else if (diffHoras < 24) {
      return `há ${diffHoras} ${diffHoras === 1 ? 'hora' : 'horas'}`;
    } else {
      return `há ${diffDias} ${diffDias === 1 ? 'dia' : 'dias'}`;
    }
  }

  /**
   * Retorna informações visuais de Lead Aging (envelhecimento do lead no estágio)
   */
  public static calcularLeadAgingInfo(dateIso?: string): { dias: number; badgeHtml: string; nivel: 'recente' | 'moderado' | 'critico' } {
    if (!dateIso) return { dias: 0, badgeHtml: '', nivel: 'recente' };
    const criado = new Date(dateIso).getTime();
    if (isNaN(criado)) return { dias: 0, badgeHtml: '', nivel: 'recente' };
    const diffDias = Math.floor((Date.now() - criado) / (1000 * 60 * 60 * 24));

    if (diffDias < 3) {
      const texto = diffDias === 0 ? 'Hoje' : `${diffDias}d na etapa`;
      return {
        dias: diffDias,
        nivel: 'recente',
        badgeHtml: `<span class="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40 shadow-xs" title="Lead recente na etapa (${diffDias}d)">🟢 ${texto}</span>`
      };
    } else if (diffDias <= 5) {
      return {
        dias: diffDias,
        nivel: 'moderado',
        badgeHtml: `<span class="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-300 dark:border-amber-800/60 shadow-xs ring-1 ring-amber-400/30" title="Atenção: ${diffDias} dias sem contato nesta etapa">⚠️ ${diffDias}d sem contato</span>`
      };
    } else {
      return {
        dias: diffDias,
        nivel: 'critico',
        badgeHtml: `<span class="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-300 dark:border-rose-800/60 shadow-xs ring-1 ring-rose-400/40 animate-pulse" title="Crítico: parado há ${diffDias} dias sem contato">🚨 ${diffDias}d sem contato</span>`
      };
    }
  }

  /**
   * Associa eventos gerais da página
   */
  private setupGlobalEventListeners(): void {
    // Botão de Novo Orçamento
    document.getElementById('btn-novo-orcamento')?.addEventListener('click', () => {
      this.openNovoOrcamentoModal();
    });

    // Campo de busca de orçamentos
    const searchInput = document.getElementById('input-busca-orcamento') as HTMLInputElement;
    searchInput?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const selStart = target.selectionStart ?? target.value.length;
      const selEnd = target.selectionEnd ?? target.value.length;
      this.buscaTermo = target.value;
      this.salvarFiltrosSessao();
      this.render();
      
      // Restaura o foco e a posição exata do cursor
      const input = document.getElementById('input-busca-orcamento') as HTMLInputElement;
      if (input) {
        input.focus();
        input.setSelectionRange(Math.min(selStart, input.value.length), Math.min(selEnd, input.value.length));
      }
    });

    document.getElementById('btn-limpar-busca-orcamento')?.addEventListener('click', () => {
      this.buscaTermo = '';
      this.salvarFiltrosSessao();
      this.render();
    });

    document.getElementById('btn-limpar-filtros-orcamento')?.addEventListener('click', () => {
      this.buscaTermo = '';
      if (this.perfil?.role === 'admin') {
        this.selectedConsultantId = 'todos';
      }
      this.filterConcluido = 'todos';
      limparFiltroSessao(`orcamentos-filtros:${this.user?.id || 'anon'}`);
      this.render();
    });

    this.container.querySelectorAll('.btn-empty-limpar-orcamentos').forEach(btn => {
      btn.addEventListener('click', () => {
        this.buscaTermo = '';
        if (this.perfil?.role === 'admin') {
          this.selectedConsultantId = 'todos';
        }
        this.filterConcluido = 'todos';
        limparFiltroSessao(`orcamentos-filtros:${this.user?.id || 'anon'}`);
        this.render();
      });
    });

    this.container.querySelectorAll('.btn-empty-novo-orcamento').forEach(btn => {
      btn.addEventListener('click', () => this.openNovoOrcamentoModal());
    });

    // Vincular botões dentro do Kanban
    this.setupColumnButtons();

    // Evento de Alternar Exibição de Concluídos Recentes / Todos
    const toggleConcluidosHandler = async () => {
      this.showAllConcluded = !this.showAllConcluded;
      this.saveShowAllConcluded();
      if (this.showAllConcluded) {
        await this.loadOrcamentos(true);
      }
      this.render();
    };

    document.getElementById('btn-toggle-concluidos-mes')?.addEventListener('click', toggleConcluidosHandler);
    document.getElementById('btn-link-mostrar-todos-historicos')?.addEventListener('click', toggleConcluidosHandler);

    // Evento de Filtro de Concluídos (Viagem Fechada / Desistência)
    const selectConcluido = document.getElementById('select-concluido-filtro') as HTMLSelectElement;
    selectConcluido?.addEventListener('change', () => {
      this.filterConcluido = selectConcluido.value as 'todos' | 'fechada' | 'desistencia';
      this.salvarFiltrosSessao();
      this.render();
    });

    // Evento de Filtro de Consultor (Admins)
    const selectConsultor = document.getElementById('select-orcamentos-consultor') as HTMLSelectElement;
    selectConsultor?.addEventListener('change', () => {
      this.selectedConsultantId = selectConsultor.value;
      this.salvarFiltrosSessao();
      this.render();
    });

    // Eventos de Ordenação das Colunas
    this.container.querySelectorAll('.select-sort-field').forEach(select => {
      select.addEventListener('change', (e) => {
        const el = e.target as HTMLSelectElement;
        const col = el.dataset.column as 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO';
        const field = el.value as any;
        if (col && field && this.columnSorts[col]) {
          this.columnSorts[col].field = field;
          this.saveColumnSorts();
          this.render();
        }
      });
    });

    this.container.querySelectorAll('.btn-sort-dir').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const el = e.currentTarget as HTMLButtonElement;
        const col = el.dataset.column as 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO';
        if (col && this.columnSorts[col]) {
          const currentOrder = this.columnSorts[col].order;
          this.columnSorts[col].order = currentOrder === 'asc' ? 'desc' : 'asc';
          this.saveColumnSorts();
          this.render();
        }
      });
    });

    // Eventos de abas do Kanban mobile
    this.container.querySelectorAll('.mobile-kanban-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const col = (btn as HTMLElement).dataset.column as 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO';
        if (col) {
          this.activeColumnMobile = col;
          this.render();
        }
      });
    });
  }

  /**
   * Configura os cliques dos botões dos cards
   */
  private setupColumnButtons(): void {
    // Botões de Transição - EM ANDAMENTO -> ENVIAR PROPOSTA
    this.container.querySelectorAll('[data-action="inserir-proposta"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openEnviarPropostaModal(id);
      });
    });

    // Botão Voltar para Em Andamento (de AGUARDANDO ou Ações Rápidas)
    this.container.querySelectorAll('[data-action="voltar-andamento"], [data-action="quick-voltar-andamento"], [data-action="voltar-solicitado"], [data-action="quick-voltar-solicitado"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const orc = this.orcamentos.find(o => o.id === id);
        if (orc) {
          orc.status = 'EM_ANDAMENTO';
          orc.updatedAt = new Date().toISOString();
          const success = await this.persistOrcamento(orc);
          if (success) {
            this.showToast('Orçamento retornado para Em Andamento!', 'success');
            this.render();
          }
        }
      });
    });

    // Botões da coluna AGUARDANDO: ALTERAR (Voltar para Em Andamento)
    this.container.querySelectorAll('[data-action="alterar"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const orc = this.orcamentos.find(o => o.id === id);
        if (orc) {
          orc.status = 'EM_ANDAMENTO';
          orc.updatedAt = new Date().toISOString();
          const success = await this.persistOrcamento(orc);
          if (success) {
            this.showToast('Orçamento retornado para Em Andamento para ajuste.', 'success');
            this.render();
          }
        }
      });
    });

    // Botões da coluna AGUARDANDO: DESISTIR
    this.container.querySelectorAll('[data-action="desistir"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openMotivoDesistenciaModal(id);
      });
    });

    // Botões da coluna AGUARDANDO: INICIAR NEGOCIAÇÃO (ACEITAR)
    this.container.querySelectorAll('[data-action="aceitar"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openAceitarOrcamentoModal(id);
      });
    });

    // Botão Editar Orçamento (✏️)
    this.container.querySelectorAll('[data-action="editar-orcamento"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openEditarOrcamentoModal(id);
      });
    });

    // Botão Mudar Consultor
    this.container.querySelectorAll('[data-action="mudar-consultor"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openMudarConsultorModal(id);
      });
    });

    // Botão Lembrar Depois (🔔)
    this.container.querySelectorAll('[data-action="lembrar-depois"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openLembrarDepoisModal(id);
      });
    });

    // Botões de Visualizar Notas/Documentos
    this.container.querySelectorAll('[data-action="ver-notas"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openVerNotasModal(id);
      });
    });

    // Botões da Claudia™ (Ver Histórico da Triagem & Assumir Atendimento)
    this.container.querySelectorAll('[data-action="claudia-historico"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const orc = this.orcamentos.find(o => o.id === id);
        const atend = this.claudiaAtendimentosMap[id];
        if (orc && atend) {
          ClaudiaHistoricoModal.open({
            atendimento: atend,
            orcamento: orc,
            usuarioId: this.user?.id || '',
            usuarioNome: this.perfil?.nome,
            onAssumido: async () => {
              atend.status = 'humano_assumiu';
              this.render();
            }
          });
        }
      });
    });

    this.container.querySelectorAll('[data-action="claudia-assumir"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const atend = this.claudiaAtendimentosMap[id];
        if (!atend) return;
        const res = await ClaudiaHandoffService.assumirAtendimentoHumano({
          atendimentoId: atend.id,
          usuarioId: this.user?.id || '',
          usuarioNome: this.perfil?.nome
        });
        if (res.sucesso) {
          atend.status = 'humano_assumiu';
          this.showToast('Claudia pausada! Você assumiu este atendimento.', 'success');
          this.render();
        } else {
          this.showToast(res.erro || 'Erro ao assumir atendimento.', 'error');
        }
      });
    });

    // Checkbox de contato com cliente em orçamentos desistidos (Admins)
    this.container.querySelectorAll('[data-action="toggle-contato-desistencia"]').forEach(input => {
      input.addEventListener('change', async (e) => {
        e.stopPropagation();
        const target = input as HTMLInputElement;
        const id = target.dataset.id;
        if (!id) return;
        const checked = target.checked;
        try {
          const res = await OrcamentosService.alternarContatoDesistencia(id, checked, this.perfil);
          if (res.success) {
            this.showToast(checked ? 'Contato com cliente registrado!' : 'Contato desmarcado.', 'success');
            const orc = this.orcamentos.find(o => o.id === id);
            if (orc) {
              orc.contatoRealizado = checked;
              orc.contato_realizado = checked;
              orc.contatoRealizadoPor = res.contatoRealizadoPor;
              orc.contatoRealizadoPorNome = res.contatoRealizadoPorNome;
              orc.contatoRealizadoEm = res.contatoRealizadoEm;
            }
            this.render();
          }
        } catch (err: any) {
          this.showToast('Erro ao atualizar contato: ' + err.message, 'error');
          target.checked = !checked;
        }
      });
    });

    // Botão de Reabrir Orçamento Desistido (🔄)
    this.container.querySelectorAll('[data-action="reabrir-orcamento"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (id) this.openReabrirOrcamentoModal(id);
      });
    });

    // Botão Criar Proposta de Luxo no Studio (✨)
    this.container.querySelectorAll('[data-action="criar-proposta-studio"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const orc = this.orcamentos.find(o => o.id === id);
        if (!orc) return;

        await withButtonLoading(btn as HTMLButtonElement, '⏳', async () => {
          try {
            const donoId = orc.consultorId || (orc as any).consultor_id;
            const dono = this.consultores.find(c => c.id === donoId) || this.perfil;
            const { StudioPropostasService } = await import('../services/studioPropostasService');
            const proposta = await StudioPropostasService.criarPropostaFromOrcamento(orc, dono);
            
            this.showToast('✨ Proposta criada no Studio com sucesso!', 'success');
            window.location.hash = `#studio?id=${proposta.id}`;
          } catch (err: any) {
            console.error('Erro ao gerar proposta no Studio a partir do orçamento:', err);
            this.showToast('Erro ao criar proposta: ' + (err.message || 'Falha inesperada'), 'error');
          }
        });
      });
    });

    // Botão Excluir (Disponível apenas para ADMIN)
    this.container.querySelectorAll('[data-action="excluir"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const confirmResult = await showCustomConfirm(
          'Atenção Admin: Deseja realmente excluir este cartão permanentemente?',
          'Excluir Orçamento',
          { isDestructive: true, confirmText: 'Excluir Permanentemente', cancelText: 'Cancelar' }
        );
        if (!confirmResult) return;
        try {
          const success = await this.deleteOrcamento(id);
          if (success) {
            this.showToast('Orçamento excluído com sucesso!', 'success');
            await this.loadOrcamentos();
            this.render();
          } else {
            this.showToast('Erro ao deletar orçamento.', 'error');
          }
        } catch (err: any) {
          this.showToast('Erro ao deletar orçamento.', 'error', err);
        }
      });
    });

    // Botão Copiar Telefone
    this.container.querySelectorAll('[data-action="copiar-telefone"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const contato = (btn as HTMLElement).dataset.contato || '';
        const parts = contato.split('/');
        let phoneToCopy = parts[0]?.trim() || '';
        if (!/\d/.test(phoneToCopy) && parts[1] && /\d/.test(parts[1])) {
          phoneToCopy = parts[1].trim();
        }
        
        navigator.clipboard.writeText(phoneToCopy).then(() => {
          this.showToast(`Telefone "${phoneToCopy}" copiado!`, 'success');
        }).catch(err => {
          console.error('Erro ao copiar telefone:', err);
          this.showToast('Não foi possível copiar o telefone.', 'error');
        });
      });
    });

    // Botão de WhatsApp (Templates)
    this.container.querySelectorAll('[data-action="whatsapp-template"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const el = btn as HTMLElement;
        const contato = el.dataset.contato || '';
        const clienteNome = el.dataset.clienteNome || 'Cliente';
        const parts = contato.split('/');
        let phoneToSend = parts[0]?.trim() || '';
        if (!/\d/.test(phoneToSend) && parts[1] && /\d/.test(parts[1])) {
          phoneToSend = parts[1].trim();
        }

        // Tentar obter nome do consultor
        const consultorNome = this.perfil?.nome || 'Consultor';

        SendTemplateMessageModal.open({
          clienteNome,
          clienteTelefone: phoneToSend,
          consultorNome,
          showToast: (msg, type) => this.showToast(msg, type)
        });
      });
    });

    // Botão Alternar Menu de Ações Rápidas (⋮)
    this.container.querySelectorAll('[data-action="toggle-quick-menu"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const id = (btn as HTMLElement).dataset.id;
        if (!id) return;
        const menu = document.getElementById(`quick-menu-${id}`);
        // Fecha outros menus abertos
        document.querySelectorAll('[id^="quick-menu-"]').forEach(m => {
          if (m.id !== `quick-menu-${id}`) m.classList.add('hidden');
        });
        menu?.classList.toggle('hidden');
      });
    });

    // Ação Rápida: Mudar Temperatura com 1-Toque
    this.container.querySelectorAll('[data-action="quick-temp"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const el = btn as HTMLElement;
        const id = el.dataset.id;
        const temp = el.dataset.temp as 'Frio' | 'Normal' | 'Quente';
        if (!id || !temp) return;
        
        const orc = this.orcamentos.find(o => o.id === id);
        if (orc) {
          orc.temperatura = temp;
          const success = await this.persistOrcamento(orc);
          if (success) {
            this.showToast(`Temperatura alterada para ${temp}!`, 'success');
            this.render();
          }
        }
      });
    });

    // Ação Rápida: Criar Lembrete em 2 dias
    this.container.querySelectorAll('[data-action="quick-lembrete-2d"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const el = btn as HTMLElement;
        const id = el.dataset.id;
        if (!id) return;
        
        const dataAlvo = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        try {
          await OrcamentosService.createReminder(
            id,
            this.user.id,
            dataAlvo,
            'MANHA'
          );
          this.showToast('Lembrete agendado para daqui a 2 dias (Manhã)!', 'success');
        } catch (err: any) {
          this.showToast('Erro ao criar lembrete.', 'error', err);
        }
      });
    });

    // Fechar menus de ações rápidas ao clicar fora
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.quick-actions-container')) {
        document.querySelectorAll('[id^="quick-menu-"]').forEach(m => m.classList.add('hidden'));
      }
    });

    // Click no Card inteiro (excluindo cliques em botões e ações do card) para abrir visualização/edição em qualquer coluna
    this.container.querySelectorAll('.card-orcamento').forEach(card => {
      card.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        // Se clicar em um botão, link ou outro elemento de ação, não abre o modal principal
        if (
          target.closest('button') || 
          target.closest('a') || 
          target.closest('[data-action]') ||
          target.closest('.quick-actions-container') ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A'
        ) {
          return;
        }
        const id = (card as HTMLElement).dataset.id;
        if (id) this.openVerNotasModal(id);
      });
    });
  }

  private sortColumn(list: Orcamento[], col: 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO'): Orcamento[] {
    const config = this.columnSorts[col];
    if (!config) return list;

    const { field, order } = config;

    return [...list].sort((a, b) => {
      let valA: any = '';
      let valB: any = '';

      if (field === 'temperatura') {
        const tempMap = { Frio: 1, Normal: 2, Quente: 3 };
        valA = tempMap[a.temperatura] || 0;
        valB = tempMap[b.temperatura] || 0;
      } else if (field === 'nomeCliente') {
        valA = (a.nomeCliente || '').trim().toLowerCase();
        valB = (b.nomeCliente || '').trim().toLowerCase();
      } else if (field === 'valorProposta') {
        if (col === 'CONCLUIDO') {
          valA = a.valorViagem !== undefined && a.valorViagem !== null ? a.valorViagem : (a.valorProposta || 0);
          valB = b.valorViagem !== undefined && b.valorViagem !== null ? b.valorViagem : (b.valorProposta || 0);
        } else {
          valA = a.valorProposta || 0;
          valB = b.valorProposta || 0;
        }
      } else if (field === 'createdAt') {
        valA = a.createdAt || '';
        valB = b.createdAt || '';
      } else if (field === 'consultor') {
        const nameA = this.consultores.find(c => c.id === a.consultorId)?.nome || '';
        const nameB = this.consultores.find(c => c.id === b.consultorId)?.nome || '';
        valA = nameA.trim().toLowerCase();
        valB = nameB.trim().toLowerCase();
      } else if (field === 'origem') {
        valA = (a.origem || '').trim().toLowerCase();
        valB = (b.origem || '').trim().toLowerCase();
      }

      if (valA < valB) return order === 'asc' ? -1 : 1;
      if (valA > valB) return order === 'asc' ? 1 : -1;
      return 0;
    });
  }

  private renderSortControls(col: 'EM_ANDAMENTO' | 'AGUARDANDO' | 'CONCLUIDO'): string {
    const config = this.columnSorts[col] || { field: 'createdAt', order: 'desc' };
    return `
      <!-- Controles de ordenação da coluna -->
      <div class="flex items-center justify-between gap-1 mb-4 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/40 text-[10px] select-none border border-slate-200/30 dark:border-slate-800/20 shrink-0">
        <div class="flex items-center gap-1">
          <span class="font-extrabold uppercase text-slate-400 dark:text-slate-400">Ordenar por:</span>
          <select class="select-sort-field text-[10px] font-bold bg-transparent text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer" data-column="${col}">
            <option value="createdAt" ${config.field === 'createdAt' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📅 Data Criação</option>
            <option value="nomeCliente" ${config.field === 'nomeCliente' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">👤 Passageiro</option>
            <option value="temperatura" ${config.field === 'temperatura' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🔥 Temperatura</option>
            <option value="valorProposta" ${config.field === 'valorProposta' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">💰 ${col === 'CONCLUIDO' ? 'Valor Fechado' : 'Valor Proposta'}</option>
            ${this.perfil?.role === 'admin' ? `<option value="consultor" ${config.field === 'consultor' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">💼 Consultor</option>` : ''}
            <option value="origem" ${config.field === 'origem' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📣 Origem Lead</option>
          </select>
        </div>
        <button class="btn-sort-dir px-1.5 py-0.5 hover:bg-slate-200 dark:hover:bg-slate-700/60 rounded text-slate-500 dark:text-slate-400 hover:text-indigo-650 font-extrabold transition focus:outline-none flex items-center justify-center gap-0.5 shrink-0" data-column="${col}" title="Inverter Ordem">
          <span>${config.order === 'asc' ? '⬆️ Cres' : '⬇️ Dec'}</span>
        </button>
      </div>
    `;
  }

  private isCurrentMonth(dataIso: string | undefined): boolean {
    if (!dataIso) return false;
    const date = new Date(dataIso);
    const now = new Date();
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  /**
   * Renderiza a estrutura da tela
   */
  private render(): void {
    // Filtragem local baseada na busca em tempo real e perfil de acesso
    const filtrados = this.orcamentos.filter(o => {
      const oConsultorId = o.consultorId || (o as any).consultor_id;
      // Regra de Acesso por Software: Consultor vê estritamente apenas os seus orçamentos nesta tela
      if (this.perfil?.role !== 'admin') {
        if (oConsultorId !== this.user?.id) return false;
      } else if (this.selectedConsultantId !== 'todos') {
        if (oConsultorId !== this.selectedConsultantId) return false;
      }

      if (!this.buscaTermo) return true;
      const q = this.buscaTermo.toLowerCase().trim();
      const dono = this.consultores.find(c => c.id === oConsultorId);
      const donoNome = dono?.nome?.toLowerCase() || '';

      const nomeClienteVal = (o.nomeCliente || '').toLowerCase();
      const destinoVal = (o.destino || '').toLowerCase();
      const contatoVal = (o.contato || '').toLowerCase();
      const temperaturaVal = (o.temperatura || '').toLowerCase();
      const notasVal = (o.notasNegociacao || '').toLowerCase();
      const codigoRefVal = (o.codigoRef || '').toLowerCase();

      return (
        nomeClienteVal.includes(q) ||
        codigoRefVal.includes(q) ||
        destinoVal.includes(q) ||
        contatoVal.includes(q) ||
        temperaturaVal.includes(q) ||
        (o.tags && o.tags.some(t => (t || '').toLowerCase().includes(q))) ||
        notasVal.includes(q) ||
        donoNome.includes(q)
      );
    });

    // Separação dos orçamentos filtrados por coluna (SOLICITADO legado unificado em EM_ANDAMENTO)
    const emAndamento = this.sortColumn(
      filtrados.filter(o => ['EM_ANDAMENTO', 'SOLICITADO'].includes((o.status || 'EM_ANDAMENTO').toUpperCase())),
      'EM_ANDAMENTO'
    );
    const aguardando = this.sortColumn(filtrados.filter(o => (o.status || '').toUpperCase() === 'AGUARDANDO'), 'AGUARDANDO');
    
    let concluidoRaw = filtrados.filter(o => (o.status || '').toUpperCase() === 'CONCLUIDO');
    if (this.filterConcluido === 'fechada') {
      concluidoRaw = concluidoRaw.filter(o => (o.subStatus || (o as any).sub_status || '').toUpperCase() === 'ACEITO');
    } else if (this.filterConcluido === 'desistencia') {
      concluidoRaw = concluidoRaw.filter(o => (o.subStatus || (o as any).sub_status || '').toUpperCase() !== 'ACEITO');
    }
    // Filtrar para mostrar apenas mês corrente se showAllConcluded for false
    if (!this.showAllConcluded) {
      concluidoRaw = concluidoRaw.filter(o => this.isCurrentMonth(o.updatedAt || o.createdAt));
    }
    const concluido = this.sortColumn(concluidoRaw, 'CONCLUIDO');

    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
        
        <!-- Cabeçalho Principal -->
        <header class="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 relative z-10 px-6 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-colors duration-200">
          <div class="flex items-center gap-3">
            <img src="/logo.svg" alt="PaxFlow Logo" class="h-10 w-auto object-contain md:hidden" />
            <div>
              <h1 class="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <span>Orçamentos</span> ${renderHelpIcon('funil-vendas')}
                ${this.isFallbackMode ? `<span class="px-2 py-0.5 bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-black rounded-lg uppercase tracking-wider">Modo Offline</span>` : ''}
              </h1>
              <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">Controle de captações, cotações e propostas</p>
            </div>
          </div>
          
          <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto lg:justify-end">
            <!-- Busca local com botão limpar -->
            <div class="relative w-full sm:w-64">
              <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">🔍</span>
              <input id="input-busca-orcamento" type="text" value="${escapeHtml(this.buscaTermo)}" placeholder="Buscar cliente, destino, tag..." class="w-full h-[42px] pl-9 pr-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-xs" />
              ${this.buscaTermo ? `<button id="btn-limpar-busca-orcamento" type="button" title="Limpar busca" class="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-rose-500 font-black text-xs cursor-pointer">✕</button>` : ''}
            </div>

            ${(this.buscaTermo || (this.perfil?.role === 'admin' && this.selectedConsultantId !== 'todos') || this.filterConcluido !== 'todos') ? `
              <button id="btn-limpar-filtros-orcamento" type="button" class="h-[42px] px-3 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl text-[11px] font-black uppercase tracking-wider transition cursor-pointer flex items-center gap-1">
                <span>✕</span> Limpar Filtros
              </button>
            ` : ''}

            <!-- Botão de Ação Primária -->
            <button id="btn-novo-orcamento" class="h-[42px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5 transition transform hover:-translate-y-0.5 active:scale-95 uppercase shrink-0 cursor-pointer">
              <svg width="16" height="16" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span>Novo Orçamento</span>
            </button>

            <!-- Seletor de Consultores (Apenas para Admins) -->
            ${this.perfil?.role === 'admin' ? `
              <div class="flex items-center h-[42px] gap-1.5 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 rounded-xl shadow-xs">
                <span class="text-[10px] font-black uppercase text-slate-400 dark:text-slate-400 select-none">Equipe:</span>
                <select id="select-orcamentos-consultor" class="text-xs font-bold bg-transparent text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer max-w-[150px]">
                  <option value="todos" ${this.selectedConsultantId === 'todos' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Todos os Consultores</option>
                  ${this.consultores.map(c => `<option value="${c.id}" ${this.selectedConsultantId === c.id ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${c.nome}</option>`).join('')}
                </select>
              </div>
            ` : ''}
          </div>
        </header>

        <!-- Mobile Kanban Tabs Selector (Visible only on mobile portrait) -->
        <div class="block md:hidden px-6 pt-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200">
          <div class="flex gap-2 pb-px overflow-x-auto custom-scrollbar">
            <button class="mobile-kanban-tab-btn flex-1 py-3 text-xs font-black tracking-wider uppercase border-b-2 text-center whitespace-nowrap transition-all focus:outline-none ${
              this.activeColumnMobile === 'EM_ANDAMENTO'
                ? 'border-amber-500 text-amber-500 dark:border-amber-400 dark:text-amber-400 font-black'
                : 'border-transparent text-slate-400 dark:text-slate-400 font-bold hover:text-slate-600 dark:hover:text-slate-300'
            }" data-column="EM_ANDAMENTO">
              Em Andamento (${emAndamento.length})
            </button>
            <button class="mobile-kanban-tab-btn flex-1 py-3 text-xs font-black tracking-wider uppercase border-b-2 text-center whitespace-nowrap transition-all focus:outline-none ${
              this.activeColumnMobile === 'AGUARDANDO'
                ? 'border-rose-500 text-rose-500 dark:border-rose-400 dark:text-rose-400 font-black'
                : 'border-transparent text-slate-400 dark:text-slate-400 font-bold hover:text-slate-600 dark:hover:text-slate-300'
            }" data-column="AGUARDANDO">
              Aguardando (${aguardando.length})
            </button>
            <button class="mobile-kanban-tab-btn flex-1 py-3 text-xs font-black tracking-wider uppercase border-b-2 text-center whitespace-nowrap transition-all focus:outline-none ${
              this.activeColumnMobile === 'CONCLUIDO'
                ? 'border-emerald-500 text-emerald-500 dark:border-emerald-400 dark:text-emerald-400 font-black'
                : 'border-transparent text-slate-400 dark:text-slate-400 font-bold hover:text-slate-600 dark:hover:text-slate-300'
            }" data-column="CONCLUIDO">
              Concluído (${concluido.length})
            </button>
          </div>
        </div>

        <!-- Corpo Principal Kanban (3 Colunas: Em Andamento, Aguardando, Concluído) -->
        <main class="flex-1 p-3.5 sm:p-6 pb-8 overflow-x-auto flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch md:items-start custom-scrollbar" style="scrollbar-gutter: stable;">
          
          <!-- Coluna 1: EM ANDAMENTO -->
          <div class="w-full bg-slate-100/70 dark:bg-slate-900/40 border border-slate-200/50 dark:border-slate-800/80 border-t-4 border-t-amber-500 rounded-2xl p-4 flex-col shrink-0 orcamentos-column ${this.activeColumnMobile === 'EM_ANDAMENTO' ? 'flex' : 'hidden md:flex'}">
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/60 dark:border-slate-800/60 select-none">
              <div class="flex items-center gap-2">
                <span class="p-1 bg-amber-50 dark:bg-amber-950/40 text-amber-500 dark:text-amber-400 rounded-lg flex items-center justify-center shrink-0">
                  <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" class="w-4 h-4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </span>
                <span class="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">Em Andamento</span>
              </div>
              <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-800/50 shadow-xs">
                <span class="text-[10px] font-black text-amber-700 dark:text-amber-300">${emAndamento.length}</span>
                <span class="text-[9px] text-amber-400">•</span>
                <span class="text-[10px] font-black text-amber-600 dark:text-amber-400">R$ ${emAndamento.reduce((acc, curr) => acc + (curr.valorProposta || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
              </div>
            </div>
            ${this.renderSortControls('EM_ANDAMENTO')}
            <div class="flex flex-col gap-4 md:overflow-y-auto md:max-h-[600px] lg:max-h-[calc(100vh-260px)] pr-1 custom-scrollbar">
              ${emAndamento.map(o => this.renderCardHtml(o)).join('')}
              ${emAndamento.length === 0 ? this.renderEmptySlot() : ''}
            </div>
          </div>

          <!-- Coluna 3: AGUARDANDO -->
          <div class="w-full bg-slate-100/70 dark:bg-slate-900/40 border border-slate-200/50 dark:border-slate-800/80 border-t-4 border-t-rose-500 rounded-2xl p-4 flex-col shrink-0 orcamentos-column ${this.activeColumnMobile === 'AGUARDANDO' ? 'flex' : 'hidden md:flex'}">
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/60 dark:border-slate-800/60 select-none">
              <div class="flex items-center gap-2">
                <span class="p-1 bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 rounded-lg flex items-center justify-center shrink-0">
                  <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" class="w-4 h-4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </span>
                <span class="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">Aguardando</span>
              </div>
              <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200/60 dark:border-rose-800/50 shadow-xs">
                <span class="text-[10px] font-black text-rose-700 dark:text-rose-300">${aguardando.length}</span>
                <span class="text-[9px] text-rose-400">•</span>
                <span class="text-[10px] font-black text-rose-600 dark:text-rose-400">R$ ${aguardando.reduce((acc, curr) => acc + (curr.valorProposta || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
              </div>
            </div>
            ${this.renderSortControls('AGUARDANDO')}
            <div class="flex flex-col gap-4 md:overflow-y-auto md:max-h-[600px] lg:max-h-[calc(100vh-260px)] pr-1 custom-scrollbar">
              ${aguardando.map(o => this.renderCardHtml(o)).join('')}
              ${aguardando.length === 0 ? this.renderEmptySlot() : ''}
            </div>
          </div>

          <!-- Coluna 4: CONCLUÍDO -->
          <div class="w-full bg-slate-100/70 dark:bg-slate-900/40 border border-slate-200/50 dark:border-slate-800/80 border-t-4 border-t-emerald-500 rounded-2xl p-4 flex-col shrink-0 orcamentos-column ${this.activeColumnMobile === 'CONCLUIDO' ? 'flex' : 'hidden md:flex'}">
            <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/60 dark:border-slate-800/60 select-none">
              <div class="flex items-center gap-2">
                <span class="p-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 dark:text-emerald-400 rounded-lg flex items-center justify-center shrink-0">
                  <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" class="w-4 h-4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </span>
                <span class="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">Concluído</span>
                <span class="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-full text-[10px] font-black border border-emerald-200/60 dark:border-emerald-800/50 shadow-xs">${concluido.length}</span>
              </div>
              <div class="flex items-center gap-1.5">
                <button id="btn-toggle-concluidos-mes" class="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition text-xs shrink-0 focus:outline-none" title="${this.showAllConcluded ? 'Mostrar apenas mês corrente' : 'Mostrar todos históricos'}">
                  ${this.showAllConcluded ? '👁️' : '🙈'}
                </button>
                <select id="select-concluido-filtro" class="h-7 text-[10px] font-bold uppercase bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer max-w-[105px] border border-slate-200 dark:border-slate-800 rounded-lg px-2">
                  <option value="todos" ${this.filterConcluido === 'todos' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Todos</option>
                  <option value="fechada" ${this.filterConcluido === 'fechada' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Fechadas</option>
                  <option value="desistencia" ${this.filterConcluido === 'desistencia' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Desistências</option>
                </select>
              </div>
            </div>
            ${this.renderSortControls('CONCLUIDO')}
            <div class="flex flex-col gap-4 md:overflow-y-auto md:max-h-[600px] lg:max-h-[calc(100vh-260px)] pr-1 custom-scrollbar">
              ${!this.showAllConcluded ? `
                <div class="px-3 py-2 text-center text-[10.5px] text-slate-500 dark:text-slate-400 bg-slate-100/70 dark:bg-slate-800/50 rounded-xl border border-slate-200/50 dark:border-slate-700/40">
                  <span>Exibindo recentes (últimos 30 dias).</span>
                  <button type="button" id="btn-link-mostrar-todos-historicos" class="text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline ml-1 cursor-pointer">Ver histórico completo</button>
                </div>
              ` : ''}
              ${concluido.map(o => this.renderCardHtml(o)).join('')}
              ${concluido.length === 0 ? this.renderEmptySlot() : ''}
            </div>
          </div>

        </main>
      </div>

      <!-- Portal de Modais -->
      <div id="orcamento-modal-portal"></div>
    `;

    // Re-vincula os ouvintes de eventos gerais e específicos do Kanban
    this.setupGlobalEventListeners();
  }

  /**
   * Renderiza a representação visual de um card individual
   */
  private renderCardHtml(o: Orcamento): string {
    const temperaturaClasses = {
      Frio: 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400 border border-sky-100/30 dark:border-sky-900/30',
      Normal: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-100/30 dark:border-amber-900/30',
      Quente: 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 border border-rose-100/30 dark:border-rose-900/30'
    };

    const tempClass = temperaturaClasses[o.temperatura] || temperaturaClasses.Normal;
    const donoId = o.consultorId || (o as any).consultor_id;
    const dono = this.consultores.find(c => c.id === donoId);
    const siglaDono = (dono?.nome || 'A').substring(0, 2).toUpperCase();

    // Data de criação e contadores
    const dataCriacaoFormato = o.createdAt ? new Date(o.createdAt).toLocaleDateString('pt-BR') : '';
    const tempoAguardando = o.createdAt ? this.calcularTempoAmigavel(o.createdAt) : '';
    const agingInfo = OrcamentosPage.calcularLeadAgingInfo(o.updatedAt || o.createdAt);

    const isAdmin = this.perfil?.role === 'admin';

    return `
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/85 p-4 rounded-xl shadow-sm card-orcamento pf-card-hover pf-card-glass ${o.temperatura === 'Quente' ? 'pf-glow-hot' : ''} relative flex flex-col gap-3.5 select-none animate-card-in" data-id="${o.id}">
        
        <!-- Topo do Card: Nome, Lead Aging e Menu de Ações Rápidas -->
        <div class="flex items-start justify-between gap-2.5">
          <div class="overflow-hidden flex-1">
            <h4 class="text-xs font-black text-slate-800 dark:text-slate-100 leading-snug truncate">
              ${o.codigoRef ? `<span class="text-[9px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded mr-1.5">${highlightMatch(o.codigoRef, this.buscaTermo)}</span>` : ''}
              ${highlightMatch(o.nomeCliente, this.buscaTermo)}
            </h4>
            <div class="flex items-center gap-1.5 mt-0.5">
              <span class="text-[10px] text-slate-400 dark:text-slate-400 font-semibold truncate max-w-[150px]" title="${o.contato}">${highlightMatch(o.contato, this.buscaTermo)}</span>
              ${o.contato ? `
                <button data-action="copiar-telefone" data-contato="${o.contato}" title="Copiar Telefone" class="w-5 h-5 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded transition shrink-0">
                  <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                </button>
                <button data-action="whatsapp-template" data-cliente-nome="${o.nomeCliente}" data-contato="${o.contato}" title="Enviar WhatsApp" class="w-5 h-5 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded transition shrink-0">
                  <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.197 1.451 4.777 1.451 5.51 0 9.997-4.493 10-10.008.002-2.673-1.037-5.186-2.93-7.079-1.892-1.893-4.401-2.934-7.078-2.934-5.518 0-10.007 4.493-10.01 10.01-.001 1.708.455 3.377 1.32 4.887L1.134 22.84l4.513-1.186zm11.23-7.925c-.297-.149-1.758-.868-2.03-.967-.273-.099-.471-.148-.669.149-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.568-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>
                </button>
              ` : ''}
            </div>
            <div class="flex items-center gap-1.5 mt-1 flex-wrap">
              ${o.origem ? `
                <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50 dark:border-slate-800/50">
                  📢 ${o.origem}
                </span>
              ` : ''}
              ${o.status !== 'CONCLUIDO' ? agingInfo.badgeHtml : ''}
            </div>
          </div>
          
          <div class="flex flex-col items-end gap-1 shrink-0">
            <div class="flex items-center gap-1">
              <!-- Seletor de Temperatura -->
              <span class="h-5 px-2 rounded-md text-[9px] font-black uppercase tracking-wider inline-flex items-center ${tempClass}">
                ${o.temperatura}
              </span>

              <!-- Menu de Ações Rápidas (⋮) -->
              <div class="relative quick-actions-container">
                <button type="button" data-action="toggle-quick-menu" data-id="${o.id}" title="Ações Rápidas" class="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer">
                  <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
                </button>
                <!-- Popover Dropdown -->
                <div id="quick-menu-${o.id}" class="hidden absolute right-0 top-6 z-[60] w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 text-xs text-slate-700 dark:text-slate-200">
                  <div class="px-3 py-1 text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/50">Mudar Temperatura</div>
                  <button type="button" data-action="quick-temp" data-id="${o.id}" data-temp="Quente" class="w-full text-left px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer">
                    🔥 Quente
                  </button>
                  <button type="button" data-action="quick-temp" data-id="${o.id}" data-temp="Normal" class="w-full text-left px-3 py-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                    ⚡ Normal
                  </button>
                  <button type="button" data-action="quick-temp" data-id="${o.id}" data-temp="Frio" class="w-full text-left px-3 py-1.5 hover:bg-sky-50 dark:hover:bg-sky-950/30 flex items-center gap-2 text-sky-600 dark:text-sky-400 font-semibold cursor-pointer">
                    ❄️ Frio
                  </button>
                  <div class="my-1 border-t border-slate-100 dark:border-slate-700/50"></div>
                  ${o.status === 'AGUARDANDO' ? `
                    <button type="button" data-action="quick-voltar-andamento" data-id="${o.id}" class="w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer">
                      ↩️ Voltar para Em Andamento
                    </button>
                  ` : ''}
                  <button type="button" data-action="quick-lembrete-2d" data-id="${o.id}" class="w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer">
                    ⏰ Lembrar em 2 dias
                  </button>
                  <button type="button" data-action="criar-proposta-studio" data-id="${o.id}" class="w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer">
                    ✨ Criar Proposta no Studio
                  </button>
                  <button type="button" data-action="ver-notas" data-id="${o.id}" class="w-full text-left px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer">
                    👁️ Ver Detalhes / Notas
                  </button>
                </div>
              </div>
            </div>

            ${isAdmin ? `
              <span class="px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wide bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-100/30 dark:border-indigo-900/30" title="Consultor Responsável: ${dono?.nome || 'Consultor'}">
                👤 ${(dono?.nome || 'Consultor').split(' ')[0]}
              </span>
            ` : ''}
          </div>
        </div>

        <!-- Informações do Destino e Data da Viagem -->
        <div class="flex flex-col gap-1.5 bg-slate-50/50 dark:bg-slate-800/20 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800/50">
          <div class="flex justify-between items-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Destino:</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${highlightMatch(o.destino, this.buscaTermo)}</span>
          </div>
          <div class="flex justify-between items-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Data Viagem:</span>
            <span class="font-extrabold text-slate-700 dark:text-slate-300">${this.formatarDataBr(o.dataViagem)}</span>
          </div>
          ${o.status !== 'CONCLUIDO' && o.valorProposta !== undefined && o.valorProposta !== null ? `
            <div class="flex justify-between items-center text-[10px] font-semibold text-slate-500 dark:text-slate-400 border-t border-slate-200/50 dark:border-slate-800/50 pt-1.5 mt-0.5">
              <span class="text-indigo-600 dark:text-indigo-400 font-bold">Valor Proposta:</span>
              <span class="font-black text-indigo-600 dark:text-indigo-400">R$ ${Number(o.valorProposta).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          ` : ''}
          ${o.status === 'CONCLUIDO' && o.subStatus === 'ACEITO' && o.valorViagem !== undefined && o.valorViagem !== null ? `
            <div class="flex justify-between items-center text-[10px] font-semibold text-slate-500 dark:text-slate-400 border-t border-slate-200/50 dark:border-slate-800/50 pt-1.5 mt-0.5">
              <span class="text-emerald-700 dark:text-emerald-400 font-bold">Valor da Viagem:</span>
              <span class="font-black text-emerald-600 dark:text-emerald-400">R$ ${Number(o.valorViagem).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          ` : ''}
        </div>

        <!-- Tags livres -->
        ${o.tags && o.tags.length > 0 ? `
          <div class="flex flex-wrap gap-1.5">
            ${o.tags.map(t => `<span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded font-black text-[9px] uppercase tracking-wide border border-slate-200/20 dark:border-slate-800/20">${t}</span>`).join('')}
          </div>
        ` : ''}

        <!-- Bloco Claudia™ (Cheat Sheet + Histórico + Assumir Atendimento) -->
        ${(() => {
          const atendClaudia = this.claudiaAtendimentosMap[o.id];
          if (!atendClaudia) return '';
          const cs = atendClaudia.dados_coletados?.cheat_sheet;
          const resumoCs = [cs?.ocasiao, cs?.perfil_compra, cs?.alerta_documental].filter(Boolean).join(' • ');
          const jaAssumido = atendClaudia.status === 'humano_assumiu';
          return `
            <div class="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 space-y-2">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[9px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">🤖 Triagem Claudia™</span>
                ${jaAssumido
                  ? `<span class="text-[9px] font-black text-emerald-600 dark:text-emerald-400">✓ Humano Assumiu</span>`
                  : `<span class="text-[9px] font-bold text-indigo-500 uppercase">${atendClaudia.turnos_ia_count || 0} turno(s)</span>`}
              </div>
              ${resumoCs ? `<p class="text-[10px] text-slate-600 dark:text-slate-300 font-semibold leading-snug line-clamp-2">${resumoCs}</p>` : ''}
              <div class="flex items-center gap-1.5">
                <button type="button" data-action="claudia-historico" data-id="${o.id}" class="flex-1 py-1 px-2 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-800 text-[10px] font-black text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 cursor-pointer">
                  📜 Histórico
                </button>
                ${!jaAssumido ? `
                  <button type="button" data-action="claudia-assumir" data-id="${o.id}" class="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[10px] font-black text-white cursor-pointer">
                    🙋 Assumir
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        })()}

        <!-- Histórico e Contador na Coluna AGUARDANDO -->
        ${o.status === 'AGUARDANDO' ? `
          <div class="border-t border-dashed border-slate-200 dark:border-slate-800 pt-2.5 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-400 font-bold">
            <span class="flex items-center gap-1">⏱️ ${tempoAguardando}</span>
            <button data-action="ver-notas" data-id="${o.id}" class="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-400 font-black transition uppercase text-[9px] tracking-wider flex items-center gap-0.5">
              👁️ Ver Proposta
            </button>
          </div>
        ` : ''}

        <!-- Informações Finais na Coluna CONCLUÍDO -->
        ${o.status === 'CONCLUIDO' ? `
          <div class="border-t border-dashed border-slate-200 dark:border-slate-800 pt-2.5 space-y-2">
            <div class="flex items-center justify-between">
              ${o.subStatus === 'ACEITO' 
                ? `<span class="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100/30 text-[9px] font-black uppercase tracking-wider rounded">Viagem Fechada! 🎉</span>` 
                : `<span class="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border border-rose-100/30 text-[9px] font-black uppercase tracking-wider rounded">Desistência 🚫</span>`
              }
              <button data-action="ver-notas" data-id="${o.id}" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 font-black transition uppercase text-[9px] tracking-wider">
                Ver Histórico
              </button>
            </div>

            <!-- Checkbox de Contato com Cliente para Desistências -->
            ${o.subStatus === 'DESISTENCIA' ? `
              <div class="pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1 text-[10px]">
                ${isAdmin ? `
                  <label class="flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300 font-bold" title="${o.contatoRealizado ? `Contato confirmado${o.contatoRealizadoPorNome ? ' por ' + o.contatoRealizadoPorNome : ''}${o.contatoRealizadoEm ? ' em ' + new Date(o.contatoRealizadoEm).toLocaleDateString('pt-BR') : ''}` : 'Marcar se a equipe/gestor já conversou com o cliente desistente'}">
                    <input type="checkbox" data-action="toggle-contato-desistencia" data-id="${o.id}" ${o.contatoRealizado ? 'checked' : ''} class="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
                    <span class="${o.contatoRealizado ? 'text-indigo-600 dark:text-indigo-400 font-black' : 'text-slate-500'}">Falamos c/ Cliente</span>
                  </label>
                ` : `
                  <div class="flex items-center gap-1 font-bold ${o.contatoRealizado ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}">
                    <span>${o.contatoRealizado ? '✅' : '⏳'}</span>
                    <span>${o.contatoRealizado ? 'Falamos c/ Cliente' : 'Contato Pendente'}</span>
                  </div>
                `}
                ${o.contatoRealizado && o.contatoRealizadoEm ? `
                  <span class="text-[9px] text-slate-400" title="${o.contatoRealizadoPorNome ? 'Conferido por ' + o.contatoRealizadoPorNome : ''}">${new Date(o.contatoRealizadoEm).toLocaleDateString('pt-BR')}</span>
                ` : ''}
              </div>
            ` : ''}
          </div>
        ` : ''}

        <!-- Rodapé do Card: Responsável, Ações Secundárias e Ação Principal -->
        <div class="border-t border-slate-100 dark:border-slate-800 pt-2.5 mt-2 space-y-2">
          
          <!-- Linha 1: Avatar do Responsável e Ícones de Gestão Secundária -->
          <div class="flex items-center justify-between gap-1">
            <!-- Esquerda: Avatar do Consultor -->
            <button data-action="mudar-consultor" data-id="${o.id}" title="Responsável: ${dono?.nome || 'Consultor'} (Clique para Reatribuir)" class="shrink-0 hover:opacity-80 transition transform hover:scale-105 rounded-full focus:outline-none ring-2 ring-transparent hover:ring-indigo-500/50">
              ${getAvatarSvg(dono?.avatar_url, dono?.nome || 'Consultor', 'w-6 h-6')}
            </button>

            <!-- Direita: Ações Secundárias Rápidas -->
            <div class="inline-flex items-center gap-1">
              <button data-action="criar-proposta-studio" data-id="${o.id}" title="Gerar Proposta no Studio™ (1-Clique)" class="px-2 py-0.5 inline-flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-black text-[9px] uppercase tracking-wider rounded-lg border border-indigo-200/50 dark:border-indigo-800/50 shadow-xs transition active:scale-95 shrink-0 cursor-pointer">
                <span class="text-[10px]">✨</span>
                <span>Studio™</span>
              </button>
              <button data-action="editar-orcamento" data-id="${o.id}" title="Editar Orçamento (Data da Viagem, Destino, Cliente, Contato, Tags)" class="w-7 h-7 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition shrink-0">
                <svg width="14" height="14" class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
              <button data-action="lembrar-depois" data-id="${o.id}" title="Me Lembre Depois" class="w-7 h-7 inline-flex items-center justify-center hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg transition shrink-0">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </button>

              ${['EM_ANDAMENTO', 'SOLICITADO'].includes((o.status || 'EM_ANDAMENTO').toUpperCase()) ? `
                <button data-action="desistir" data-id="${o.id}" title="Registrar Desistência" class="w-7 h-7 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition text-xs shrink-0">
                  🚫
                </button>
              ` : ''}

              ${o.status === 'AGUARDANDO' ? `
                <button data-action="alterar" data-id="${o.id}" title="Alterar Proposta (Voltar para Em Andamento)" class="w-7 h-7 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition text-xs shrink-0">
                  🔄
                </button>
                <button data-action="desistir" data-id="${o.id}" title="Registrar Desistência" class="w-7 h-7 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition text-xs shrink-0">
                  🚫
                </button>
              ` : ''}

              ${(o.status === 'CONCLUIDO' && o.subStatus === 'DESISTENCIA') ? `
                <button data-action="reabrir-orcamento" data-id="${o.id}" title="Reabrir Orçamento (Mover para Em Andamento)" class="w-7 h-7 inline-flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition text-xs shrink-0">
                  🔄
                </button>
              ` : ''}

              ${isAdmin ? `
                <button data-action="excluir" data-id="${o.id}" title="Excluir Orçamento (Admin Only)" class="w-7 h-7 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition shrink-0">
                  <svg width="14" height="14" class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              ` : ''}
            </div>
          </div>

          <!-- Linha 2: Ação Principal de Avanço da Etapa (Largura Total w-full) -->
          ${(o.status === 'EM_ANDAMENTO' || o.status === 'SOLICITADO' || !o.status) ? `
            <button data-action="inserir-proposta" data-id="${o.id}" class="w-full h-8 px-3 bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white text-[11px] font-black tracking-wider uppercase rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer">
              <span>Enviar Proposta</span> <span>📤</span>
            </button>
          ` : ''}

          ${o.status === 'AGUARDANDO' ? `
            <button data-action="aceitar" data-id="${o.id}" class="w-full h-8 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-[11px] font-black tracking-wider uppercase rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer">
              <span>Vender</span> <span>🏆</span>
            </button>
          ` : ''}

          ${(o.status === 'CONCLUIDO' && o.subStatus === 'DESISTENCIA') ? `
            <button data-action="reabrir-orcamento" data-id="${o.id}" class="w-full h-8 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-700 dark:text-slate-200 text-[11px] font-black tracking-wider uppercase rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer">
              <span>Reabrir Orçamento</span> <span>🔄</span>
            </button>
          ` : ''}
        </div>

      </div>
    `;
  }

  /**
   * Renderiza slot de coluna vazia estilizado
   */
  private renderEmptySlot(): string {
    const hasFiltros = Boolean(
      this.buscaTermo ||
      (this.perfil?.role === 'admin' && this.selectedConsultantId !== 'todos') ||
      this.filterConcluido !== 'todos'
    );
    return `
      <div class="border-2 border-dashed border-slate-200/80 dark:border-slate-800/60 rounded-2xl flex flex-col items-center justify-center p-6 text-center text-slate-400 dark:text-slate-400 select-none min-h-[140px] gap-2.5 bg-slate-50/40 dark:bg-slate-900/20">
        <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-base flex items-center justify-center border border-slate-200/50 dark:border-slate-700/50">
          📥
        </div>
        <div>
          <span class="block text-xs font-extrabold text-slate-600 dark:text-slate-300">Sem orçamentos</span>
          <span class="block text-[10px] font-medium text-slate-400 dark:text-slate-400">Nenhum card nesta etapa</span>
        </div>
        ${hasFiltros ? `
          <button type="button" class="btn-empty-limpar-orcamentos h-8 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px] uppercase tracking-wider rounded-xl border border-indigo-200 dark:border-indigo-800 transition cursor-pointer">
            Limpar filtros
          </button>
        ` : `
          <button type="button" class="btn-empty-novo-orcamento h-8 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl shadow-sm transition cursor-pointer">
            + Novo Orçamento
          </button>
        `}
      </div>
    `;
  }

  /**
   * Exibe indicador de carregamento estruturado (Skeleton Loader)
   */
  private renderLoading(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 p-6 space-y-6 font-sans">
        <div class="h-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 animate-pulse flex items-center justify-between">
          <div class="h-5 bg-slate-200 dark:bg-slate-700 rounded w-48"></div>
          <div class="h-8 bg-slate-200 dark:bg-slate-700 rounded-xl w-32"></div>
        </div>
        ${renderSkeletonCards(4)}
      </div>
    `;
  }

  /**
   * Exibe tela de erro de autenticação ou carregamento
   */
  private renderAuthError(msg: string): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div class="max-w-md w-full bg-white border border-slate-100 p-8 rounded-2xl shadow-xl text-center">
          <div class="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">🔒</div>
          <h2 class="text-xl font-bold text-slate-800 mb-2">Erro de Acesso</h2>
          <p class="text-slate-500 text-sm mb-6">${msg}</p>
          <button id="btn-login-redirect" class="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition">
            Voltar
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Abre o Modal Unificado de Criação de Novo Orçamento (já inicia em EM_ANDAMENTO)
   */
  private openNovoOrcamentoModal(): void {
    this.selectedClienteId = null;
    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    // Garante que o consultor logado está na lista de opções para preenchimento, mesmo que offline ou recém-criado
    const userPertenceAosConsultores = this.consultores.some(c => c.id === this.user.id);
    const consultoresOptions = [...this.consultores];
    if (!userPertenceAosConsultores && this.perfil) {
      consultoresOptions.push(this.perfil);
    }

    modalContent.innerHTML = `
      <form id="form-novo-orcamento" class="flex flex-col max-h-[90vh] min-h-0">
        <div class="shrink-0 px-6 pt-5 pb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" class="w-5 h-5 text-indigo-500 mr-1.5 shrink-0">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <span>Novo Orçamento (Em Andamento)</span>
          </h3>
          <button id="btn-close-modal-x" type="button" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg">&times;</button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-4 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Nome Completo do Cliente *</label>
            <div class="relative">
              <input id="input-orc-nome" type="text" required placeholder="Buscar por nome, CPF, e-mail ou telefone..." class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" autocomplete="off" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Telefone</label>
              ${renderPhoneInputHTML('input-orc-telefone', '', 'ex: (11) 98888-7777', false)}
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">E-mail</label>
              ${renderEmailInputHTML('input-orc-email', '', 'ex: joao@email.com', false)}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Destino da Viagem (Nome ou Sigla IATA) *</label>
              <input id="input-orc-destino" type="text" required placeholder="Ex: MCO ou Orlando, EUA" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data Estimada (DD/MM/AAAA) *</label>
              ${renderDateInputHTML('input-orc-data', '')}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Valor Estimado (R$)</label>
              ${renderCurrencyInputHTML('input-orc-valor', 0, '0,00', false)}
            </div>
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center">
                Temperatura * ${renderHelpIcon('temperatura-crm')}
              </label>
              <select id="select-orc-temp" required class="h-[42px] w-full px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs cursor-pointer">
                <option value="Normal" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Normal (50% de chance)</option>
                <option value="Quente" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Quente (Alta chance)</option>
                <option value="Frio" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Frio (Baixa chance)</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Origem do Lead *</label>
              <select id="select-orc-origem" required class="h-[42px] w-full px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs cursor-pointer">
                <option value="" disabled selected class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Selecione a Origem...</option>
                ${(this.origensLead && this.origensLead.length > 0 ? this.origensLead : ORIGENS_LEAD_PADRAO.filter(o => o.ativo)).map(o => `
                  <option value="${o.nome}" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${o.icone ? o.icone + ' ' : ''}${o.nome}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Consultor Responsável</label>
            <select id="select-orc-consultor" required class="h-[42px] w-full px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs cursor-pointer" ${this.perfil?.role !== 'admin' ? 'disabled' : ''}>
              ${consultoresOptions.map(c => `<option value="${c.id}" ${c.id === this.user.id ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${c.nome}</option>`).join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Resumo e Anotações da Negociação</label>
            <textarea id="input-orc-notas" rows="5" placeholder="Registre aqui todo o briefing do cliente: perfil dos viajantes, exigências de voo/hotel, categorias de cabine, orçamento estimado..." class="w-full min-h-[120px] px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs leading-relaxed custom-scrollbar"></textarea>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Anexar Documento / Cotação (PDF ou Imagem)</label>
            <input id="input-orc-arquivo" type="file" accept="application/pdf,image/*" class="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950/60 dark:file:text-indigo-300 cursor-pointer" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Tags (Digite e aperte Enter)</label>
            <div class="flex flex-wrap items-center gap-2 px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500 min-h-[42px]">
              <div id="tags-container-modal" class="flex flex-wrap gap-1.5"></div>
              <input id="input-orc-tag" type="text" placeholder="Adicionar tag..." class="flex-1 bg-transparent border-none outline-none focus:ring-0 text-slate-800 dark:text-slate-100 font-semibold text-sm min-w-[100px]" />
            </div>
            <p class="text-[10px] text-slate-400 dark:text-slate-400 mt-1">Ex: Casal, Nacional, Luxo, Disney</p>
          </div>
        </div>

        <div class="shrink-0 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-end gap-2.5">
          <button id="btn-cancel-modal" type="button" class="h-[42px] px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center cursor-pointer">Cancelar</button>
          <button id="btn-salvar-novo-orcamento" type="submit" class="h-[42px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md shadow-indigo-600/15 transition active:scale-95 uppercase flex items-center justify-center gap-1.5 cursor-pointer">
            <span>💾</span>
            <span>Salvar Orçamento</span>
          </button>
          <button id="btn-salvar-abrir-studio" type="button" class="h-[42px] px-5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs tracking-wider rounded-xl shadow-md shadow-amber-500/20 transition active:scale-95 uppercase flex items-center justify-center gap-1.5 cursor-pointer">
            <span>✨</span>
            <span>Salvar e Abrir Studio™</span>
          </button>
        </div>
      </form>
    `;

    let selectedDestinoId: string | null = null;
    const inputDestino = document.getElementById('input-orc-destino') as HTMLInputElement;
    let destAutocomplete: DestinosAutocomplete | null = null;
    if (inputDestino) {
      destAutocomplete = new DestinosAutocomplete(inputDestino, (destino) => {
        selectedDestinoId = destino && destino.id && !String(destino.id).startsWith('iata-') ? destino.id : null;
      }, null, { allowFreeText: true });
    }
    this.activeModalCleanup = () => {
      if (destAutocomplete) {
        destAutocomplete.destroy();
        destAutocomplete = null;
      }
    };

    // Fechamento de Modais
    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    // Autocomplete para clientes recorrentes
    const inputNome = document.getElementById('input-orc-nome') as HTMLInputElement;
    // Inicializa a validação em tempo real para o formulário de novos orçamentos
    setupFormValidation('form-novo-orcamento', [
      { id: 'input-orc-telefone', type: 'phone', required: false },
      { id: 'input-orc-email', type: 'email', required: false },
      { id: 'input-orc-data', type: 'date' },
      { id: 'input-orc-valor', type: 'currency', required: false }
    ]);

    const inputTelefone = document.getElementById('input-orc-telefone') as HTMLInputElement;
    const inputEmail = document.getElementById('input-orc-email') as HTMLInputElement;

    const showLinkedClientIndicator = (_nome: string) => {
      clearLinkedClientIndicator();
      const label = inputNome.previousElementSibling || inputNome.parentElement?.previousElementSibling;
      if (label) {
        const badge = document.createElement('span');
        badge.id = 'linked-client-badge';
        badge.className = 'ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/30 animate-pulse';
        badge.innerHTML = `
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
          Cliente Cadastrado
        `;
        label.appendChild(badge);
      }
    };

    const clearLinkedClientIndicator = () => {
      document.getElementById('linked-client-badge')?.remove();
    };

    const filterAndShowSuggestions = async (inputEl: HTMLInputElement, _field: 'nome' | 'telefone' | 'email') => {
      const val = inputEl.value.trim();
      document.getElementById('cliente-autocomplete-dropdown')?.remove();

      if (!val || val.length < 2) {
        return;
      }

      // 1. Busca imediata em memória (Nome, CPF, E-mail, Telefone)
      let matches = OrcamentosService.filtrarClientesRecomendados(this.clientes, val);

      // 2. Se não encontrar localmente e houver ao menos 3 caracteres, busca no Supabase de forma resiliente
      if (matches.length === 0 && val.length >= 3 && !this.isFallbackMode) {
        try {
          const resRemoto = await ClienteSearchService.buscarClientes({
            termo: val,
            limitePagina: 10,
            isAdmin: true
          });
          if (resRemoto && resRemoto.data && resRemoto.data.length > 0) {
            resRemoto.data.forEach(novoCli => {
              if (!this.clientes.some(c => c.id === novoCli.id)) {
                this.clientes.push(novoCli);
              }
            });
            matches = OrcamentosService.filtrarClientesRecomendados(this.clientes, val);
          }
        } catch (e) {
          console.warn('[Orcamentos] Falha na busca remota resiliente de clientes:', e);
        }
      }

      // Previne race condition se o usuário continuar digitando enquanto a busca remota roda
      if (inputEl.value.trim() !== val) return;

      if (matches.length === 0) return;

      const dropdown = document.createElement('div');
      dropdown.id = 'cliente-autocomplete-dropdown';
      dropdown.className = 'absolute left-0 right-0 z-[70] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl max-h-60 overflow-y-auto mt-1 divide-y divide-slate-100 dark:divide-slate-700/50 animate-slide-up';
      
      matches.slice(0, 15).forEach(c => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition flex flex-col gap-0.5 select-none focus:outline-none';

        const detalhes: string[] = [];
        const doc = c.documento || c.cpf;
        if (doc) detalhes.push(`🆔 ${doc}`);
        if (c.telefone) detalhes.push(`📞 ${c.telefone}`);
        if (c.email) detalhes.push(`✉️ ${c.email}`);

        item.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-slate-800 dark:text-slate-100">${c.nome}</span>
            ${c.codigo_ref ? `<span class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-1.5 py-0.5 rounded shrink-0">${c.codigo_ref}</span>` : ''}
          </div>
          <span class="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
            ${detalhes.length > 0 ? detalhes.join(' | ') : 'Sem dados de contato'}
          </span>
        `;
        
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          
          inputNome.value = c.nome || '';
          if (c.telefone) {
            const { ddi, number } = parsePhoneValue(c.telefone);
            inputTelefone.value = number;
            const ddiSelect = document.getElementById('input-orc-telefone-ddi') as HTMLSelectElement;
            if (ddiSelect) {
              ddiSelect.value = ddi;
            }
          } else {
            inputTelefone.value = '';
          }
          inputEmail.value = c.email || '';
          this.selectedClienteId = c.id;
          
          showLinkedClientIndicator(c.nome);
          dropdown.remove();
        });
        
        dropdown.appendChild(item);
      });

      const container = inputEl.closest('.relative') || 
                        inputEl.closest('.phone-field-wrapper') || 
                        inputEl.closest('.email-field-wrapper') || 
                        inputEl.parentElement;
      container?.appendChild(dropdown);
    };

    const debouncedFilter = debounce((inputEl: HTMLInputElement, field: 'nome' | 'telefone' | 'email') => {
      filterAndShowSuggestions(inputEl, field);
    }, 300);

    const setupInputAutocomplete = (inputEl: HTMLInputElement, field: 'nome' | 'telefone' | 'email') => {
      inputEl.addEventListener('input', () => {
        this.selectedClienteId = null; // Reset linkage if manual edits occur
        clearLinkedClientIndicator();
        debouncedFilter(inputEl, field);
      });

      inputEl.addEventListener('focus', () => {
        if (inputEl.value.trim().length >= 2) {
          filterAndShowSuggestions(inputEl, field);
        }
      });
    };

    setupInputAutocomplete(inputNome, 'nome');
    setupInputAutocomplete(inputTelefone, 'telefone');
    setupInputAutocomplete(inputEmail, 'email');

    // Close dropdown on click outside
    document.addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('#cliente-autocomplete-dropdown') && 
          !(e.target as HTMLElement).closest('#input-orc-nome') &&
          !(e.target as HTMLElement).closest('#input-orc-telefone') &&
          !(e.target as HTMLElement).closest('#input-orc-email')) {
        document.getElementById('cliente-autocomplete-dropdown')?.remove();
      }
    });

    // A formatação da Data Estimada é gerenciada automaticamente pelo setupFormValidation acima

    // Gerenciador de Tags
    const tagsContainer = document.getElementById('tags-container-modal') as HTMLElement;
    const tagInput = document.getElementById('input-orc-tag') as HTMLInputElement;
    const tagsList: string[] = [];

    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const rawTag = tagInput.value.trim();
        if (rawTag && !tagsList.includes(rawTag)) {
          tagsList.push(rawTag);
          
          const tagBadge = document.createElement('span');
          tagBadge.className = 'px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-md font-bold text-xs border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-1 select-none';
          tagBadge.innerHTML = `
            <span>${rawTag}</span>
            <button type="button" class="text-slate-400 hover:text-rose-500 font-bold text-[10px] leading-none transition" data-tag="${rawTag}">&times;</button>
          `;
          
          // Evento de remover a tag do badge
          tagBadge.querySelector('button')?.addEventListener('click', () => {
            const index = tagsList.indexOf(rawTag);
            if (index > -1) {
              tagsList.splice(index, 1);
            }
            tagBadge.remove();
          });

          tagsContainer.appendChild(tagBadge);
          tagInput.value = '';
        }
      }
    });

    // Submissão do Formulário (Unificado em EM_ANDAMENTO + opção Studio)
    let abrirStudioAposSalvar = false;
    const btnSalvarAbrirStudio = document.getElementById('btn-salvar-abrir-studio') as HTMLButtonElement | null;
    const form = document.getElementById('form-novo-orcamento') as HTMLFormElement;
    btnSalvarAbrirStudio?.addEventListener('click', () => {
      abrirStudioAposSalvar = true;
      form.requestSubmit();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const devoAbrirStudio = abrirStudioAposSalvar;
      abrirStudioAposSalvar = false;
      const btnNormal = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      const submitBtn = (devoAbrirStudio && btnSalvarAbrirStudio
        ? btnSalvarAbrirStudio
        : btnNormal) as HTMLButtonElement | null;
      const siblingBtn = submitBtn === btnSalvarAbrirStudio ? btnNormal : btnSalvarAbrirStudio;
      const wasSiblingDisabled = siblingBtn?.disabled ?? false;

      if (siblingBtn) siblingBtn.disabled = true;
      try {
      await withButtonLoading(submitBtn, '⏳ Salvando...', async () => {

      let nomeVal = (document.getElementById('input-orc-nome') as HTMLInputElement).value;
      const telVal = getFormattedPhoneToDb('input-orc-telefone');
      const emailVal = (document.getElementById('input-orc-email') as HTMLInputElement).value.trim();
      const destinoVal = (document.getElementById('input-orc-destino') as HTMLInputElement).value;
      const dataRaw = (document.getElementById('input-orc-data') as HTMLInputElement).value.trim();
      const valorRaw = (document.getElementById('input-orc-valor') as HTMLInputElement | null)?.value || '';
      const valorEstimadoNum = valorRaw ? parseDoubleBr(valorRaw) : 0;
      const notasVal = (document.getElementById('input-orc-notas') as HTMLTextAreaElement | null)?.value?.trim() || '';
      const arquivoInput = document.getElementById('input-orc-arquivo') as HTMLInputElement | null;
      const arquivoSelecionado = arquivoInput?.files && arquivoInput.files.length > 0 ? arquivoInput.files[0] : null;
      const tempVal = (document.getElementById('select-orc-temp') as HTMLSelectElement).value as 'Frio' | 'Normal' | 'Quente';
      const origemVal = (document.getElementById('select-orc-origem') as HTMLSelectElement).value;
      const consultorVal = this.perfil?.role === 'admin'
        ? (document.getElementById('select-orc-consultor') as HTMLSelectElement).value
        : this.user.id;

      const dataVal = formatBrDateToIso(dataRaw);
      if (!dataVal) {
        this.showToast('Por favor, informe a data no formato correto DD/MM/AAAA.', 'error');
        return;
      }

      if (!telVal && !emailVal) {
        this.showToast('Por favor, informe pelo menos um meio de contato (Telefone ou E-mail).', 'error');
        return;
      }

      let contatoVal = '';
      if (telVal && emailVal) {
        contatoVal = `${telVal} / ${emailVal}`;
      } else if (telVal) {
        contatoVal = telVal;
      } else {
        contatoVal = emailVal;
      }

      let finalClienteId = this.selectedClienteId;
      let isNewClientCreated = false;
      if (!finalClienteId) {
        // 1. Tenta buscar na lista local de clientes (this.clientes) por e-mail, telefone, CPF ou nome exato
        const cleanDigitsNome = (nomeVal || '').replace(/\D/g, '');
        const matchedLocal = this.clientes.find(c => {
          const cDocClean = (c.documento_limpo || c.documento || c.cpf || '').replace(/\D/g, '');
          const cTelClean = (c.telefone_limpo || c.telefone || '').replace(/\D/g, '');
          const cEmailClean = (c.email || '').toLowerCase().trim();
          const cNomeClean = (c.nome || '').toLowerCase().trim();

          if (emailVal && cEmailClean === emailVal.toLowerCase().trim()) return true;
          if (telVal && cTelClean === telVal.replace(/\D/g, '')) return true;
          if (nomeVal && cNomeClean === nomeVal.toLowerCase().trim()) return true;
          if (cleanDigitsNome.length >= 11 && cDocClean === cleanDigitsNome) return true;
          return false;
        });

        if (matchedLocal) {
          finalClienteId = matchedLocal.id;
          if (matchedLocal.nome && (cleanDigitsNome.length >= 11 || nomeVal.includes('@'))) {
            nomeVal = matchedLocal.nome;
          }
        } else {
          // 2. Se não achar localmente, tenta no Supabase (se não estiver em fallback)
          if (!this.isFallbackMode) {
            try {
              let orQuery: string[] = [];
              if (emailVal) orQuery.push(`email.eq.${emailVal}`);
              if (telVal) {
                orQuery.push(`telefone.eq.${telVal}`);
                const cleanTel = telVal.replace(/\D/g, '');
                if (cleanTel.length >= 8) {
                  orQuery.push(`telefone.ilike.%${cleanTel.slice(-8)}%`);
                }
              }
              if (nomeVal) orQuery.push(`nome.eq.${nomeVal}`);
              if (cleanDigitsNome.length >= 11) {
                orQuery.push(`documento.ilike.%${cleanDigitsNome}%`);
              }
              
              let existingCli: any[] = [];
              if (orQuery.length > 0) {
                let query = supabase.from('clientes').select('id');
                if (orQuery.length === 1) {
                  const parts = orQuery[0].split('.eq.');
                  query = query.eq(parts[0], parts[1]);
                } else {
                  query = query.or(orQuery.join(','));
                }
                const { data, error } = await query.limit(1);
                if (!error && data && data.length > 0) {
                  existingCli = data;
                }
              }
              
              if (existingCli.length > 0) {
                finalClienteId = existingCli[0].id;
              } else {
                // Cadastrar novo cliente no Supabase
                const { data: newCli, error: errCli } = await supabase
                  .from('clientes')
                  .insert({
                    nome: nomeVal,
                    email: emailVal || null,
                    telefone: telVal || null,
                    consultor_responsavel_id: consultorVal,
                    classificacoes: origemVal ? [origemVal] : [],
                    observacoes: 'Criado automaticamente através do cadastro de Orçamento'
                  })
                  .select()
                  .single();
                  
                if (newCli) {
                  finalClienteId = newCli.id;
                  isNewClientCreated = true;
                }
              }
            } catch (err) {
              console.error('Erro ao cadastrar/buscar cliente no Supabase:', err);
            }
          }
          
          // 3. Se ainda assim não tiver ID (ou se for fallback mode), cria um ID offline temporário
          if (!finalClienteId) {
            finalClienteId = 'cli-offline-' + Math.random().toString(36).slice(2, 11);
            isNewClientCreated = true;
            
            // Adiciona na lista local de clientes
            const newLocalClient = {
              id: finalClienteId,
              nome: nomeVal,
              email: emailVal,
              telefone: telVal,
              consultorResponsavelId: consultorVal,
              classificacoes: origemVal ? [origemVal] : [],
              observacoes: 'Criado automaticamente (Offline)'
            };
            this.clientes.push(newLocalClient);
          }
        }
      }

      // Se o cliente não é novo e possui orçamento aberto, pergunta sobre vinculação
      if (finalClienteId && !isNewClientCreated) {
        const openOrcamento = this.orcamentos.find(o => (o.clienteId === finalClienteId || o.cliente_id === finalClienteId) && o.status !== 'CONCLUIDO');
        if (openOrcamento) {
          const vincular = await showCustomConfirm(
            `O cliente "${nomeVal}" já possui um orçamento em aberto para o destino "${openOrcamento.destino}".\n\nDeseja vincular estes novos produtos/serviços a esse orçamento existente ou criar um orçamento separado?`,
            'Orçamento em Aberto Encontrado',
            { confirmText: 'Vincular', cancelText: 'Criar Novo' }
          );

          if (vincular) {
            const destinoOriginal = openOrcamento.destino || '';
            const novoDestino = destinoVal;
            if (destinoOriginal && novoDestino && !destinoOriginal.toLowerCase().includes(novoDestino.toLowerCase())) {
              openOrcamento.destino = `${destinoOriginal} | ${novoDestino}`;
            } else if (!destinoOriginal) {
              openOrcamento.destino = novoDestino;
            }

            const uniqueTags = Array.from(new Set([...(openOrcamento.tags || []), ...tagsList]));
            openOrcamento.tags = uniqueTags;

            const dataFormatada = new Date().toLocaleDateString('pt-BR');
            const novaNota = `\n\n[Solicitação adicional em ${dataFormatada}]:\nDestino: ${destinoVal}\nData Viagem: ${dataRaw}\nContato: ${contatoVal}${tagsList.length > 0 ? `\nTags: ${tagsList.join(', ')}` : ''}`;
            openOrcamento.notasNegociacao = (openOrcamento.notasNegociacao || '') + novaNota;

            const success = await this.persistOrcamento(openOrcamento);
            if (success) {
              this.showToast('Serviços/produtos vinculados ao orçamento existente!', 'success');
              this.closeModal();
              await this.loadOrcamentos();
              this.render();
            } else {
              this.showToast('Erro ao atualizar orçamento existente.', 'error');
            }
            return;
          }
        }
      }

      const novoOrcId = 'orc-' + Math.random().toString(36).slice(2, 11);
      let documentosUploaded: string[] = [];
      if (arquivoSelecionado) {
        try {
          const uploadRes = await uploadDocumentoCliente(
            novoOrcId,
            nomeVal,
            emailVal || 'lead@orcamentos.com',
            telVal || '(11) 90000-0000',
            arquivoSelecionado
          );
          if (uploadRes?.googleDriveFolderUrl) {
            documentosUploaded.push(uploadRes.googleDriveFolderUrl);
          }
        } catch (errUp) {
          console.warn('Aviso ao enviar anexo no novo orçamento:', errUp);
          this.showToast('Orçamento salvo, mas houve falha no upload do anexo.', 'error');
        }
      }

      const payload: Orcamento = {
        id: novoOrcId,
        consultorId: consultorVal,
        clienteId: finalClienteId || undefined,
        cliente_id: finalClienteId || undefined,
        nomeCliente: nomeVal,
        contato: contatoVal,
        destino: destinoVal,
        destino_id: selectedDestinoId || undefined,
        destinoId: selectedDestinoId || undefined,
        dataViagem: dataVal,
        temperatura: tempVal,
        tags: tagsList,
        origem: origemVal,
        valorProposta: valorEstimadoNum > 0 ? valorEstimadoNum : undefined,
        notasNegociacao: notasVal || undefined,
        documentosUrl: documentosUploaded.length > 0 ? documentosUploaded : undefined,
        status: 'EM_ANDAMENTO'
      };

      const success = await this.persistOrcamento(payload);
      if (success) {
        this.showToast('Orçamento iniciado em Em Andamento com sucesso!', 'success');
        this.closeModal();
        await this.loadClientes(); // Recarrega clientes para incluir o recém cadastrado na busca local
        await this.loadOrcamentos();
        this.render();

        if (devoAbrirStudio) {
          try {
            const dono = this.consultores.find(c => c.id === consultorVal) || this.perfil;
            const { StudioPropostasService } = await import('../services/studioPropostasService');
            const orcCriado = this.orcamentos.find(o =>
              (payload.id && !String(payload.id).startsWith('orc-') && o.id === payload.id) ||
              (o.nomeCliente === payload.nomeCliente && o.destino === payload.destino && !String(o.id).startsWith('orc-'))
            ) || payload;
            const proposta = await StudioPropostasService.criarPropostaFromOrcamento(orcCriado, dono);
            this.showToast('✨ Proposta aberta no Studio™!', 'success');
            window.location.hash = `#studio?id=${proposta.id}`;
          } catch (errStudio: any) {
            console.error('Erro ao abrir Studio após criar orçamento:', errStudio);
            this.showToast('Orçamento salvo, mas não foi possível abrir o Studio automaticamente.', 'error');
          }
        }
      } else {
        this.showToast('Erro ao criar orçamento.', 'error');
      }
      });
      } finally {
        if (siblingBtn) siblingBtn.disabled = wasSiblingDisabled;
      }
    });
  }

  /**
   * Abre o modal obrigatório para a coluna EM ANDAMENTO -> AGUARDANDO
   * Exige notas textuais e upload de proposta comercial integrando com Google Drive corporativo
   */
  private async openEnviarPropostaModal(id: string): Promise<void> {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    if (!this.settings) {
      try {
        const { data: st } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
        this.settings = st || {};
      } catch (_) {}
    }

    const upsellOps = UpsellEngineService.calculateUpsellOpportunities({
      produtos: [],
      destino: orc.destino,
      totalPax: 2,
      valorTotal: orc.valorProposta || 0,
      clienteNome: orc.nomeCliente,
      perfil: this.perfil,
      user: this.user,
      settings: this.settings
    });

    modalContent.innerHTML = `
      <div class="flex flex-col max-h-[90vh]">
        <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>📤 Enviar Proposta de Orçamento</span>
          </h3>
          <button id="btn-close-modal-x" type="button" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg cursor-pointer">&times;</button>
        </div>

        <form id="form-enviar-proposta" class="flex flex-col flex-1 min-h-0">
          <div class="p-6 overflow-y-auto custom-scrollbar flex-1 min-h-0 space-y-5">
            <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold">
              Para avançar o orçamento de <span class="font-extrabold text-indigo-600 dark:text-indigo-400">${orc.nomeCliente}</span> para o estágio de <strong>AGUARDANDO</strong>, é obrigatório registrar o resumo da proposta comercial ou fazer upload do documento corporativo (pelo menos um dos dois).
            </p>

            ${upsellOps.length > 0 ? `
              <!-- BLOCO PREDIÇÃO PAXFLOW UPSELL ENGINE -->
              <div class="p-4 bg-gradient-to-br from-indigo-50/90 via-purple-50/60 to-slate-50 border border-indigo-200/80 dark:from-indigo-950/60 dark:via-slate-900 dark:to-purple-950/60 dark:border-indigo-500/30 rounded-2xl text-slate-800 dark:text-white space-y-3 shadow-xs dark:shadow-lg">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="text-base">💡</span>
                    <h4 class="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200">PaxFlow Upsell Engine™ — Upgrades & Experiências Recomendadas</h4>
                  </div>
                  <span class="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30">Preditivo</span>
                </div>

                <div class="grid grid-cols-1 gap-2.5">
                  ${upsellOps.map(u => `
                    <div class="p-3 bg-white/90 hover:bg-white dark:bg-white/5 rounded-xl border border-indigo-100/80 dark:border-white/10 shadow-xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition">
                      <div class="space-y-0.5 flex-1 min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="text-xs font-black text-slate-900 dark:text-indigo-100">${u.titulo}</span>
                          <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${u.corBadge}">${u.badgeTexto}</span>
                          ${u.comissaoEstimada ? `
                            <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-2xs" title="Ganhos estimados de comissão para a equipe comercial nesta venda">
                              <span>💰 + R$ ${u.comissaoEstimada.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              <span class="text-[8px] opacity-75 font-normal">comissão</span>
                            </span>
                          ` : ''}
                        </div>
                        <p class="text-[11px] text-slate-600 dark:text-slate-300 font-medium">${u.descricao}</p>
                        <span class="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold block">+ R$ ${u.valorEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Sugestão: ${u.produtoSugerido})</span>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        ${u.mensagemWhatsApp ? `
                          <button type="button" 
                            data-upsell-wa="${encodeURIComponent(u.mensagemWhatsApp)}" 
                            class="btn-orc-whatsapp-upsell px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50 dark:border-emerald-700/50 rounded-lg text-[10px] font-black uppercase transition flex items-center gap-1 shadow-xs cursor-pointer" 
                            title="Enviar script comercial persuasivo via WhatsApp ou Digisac">
                            <span>💬 WhatsApp</span>
                          </button>
                        ` : ''}
                        <button type="button" data-upsell-text="${u.produtoSugerido} - R$ ${u.valorEstimado}" class="btn-add-upsell-to-notes px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 dark:hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black uppercase shrink-0 transition shadow-xs cursor-pointer">
                          + Incluir
                        </button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Valor da Proposta Enviada (R$) *</label>
              ${renderCurrencyInputHTML('input-orc-valor-proposta', orc.valorProposta || '')}
              <p class="text-[10px] text-slate-400 dark:text-slate-400 mt-1">Informe o valor total da proposta que foi enviada ao cliente.</p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Resumo / Notas da Negociação</label>
              <textarea id="textarea-orc-notas" placeholder="Insira o escopo da cotação, hotéis ofertados, voos, valores, tarifas e qualquer observação importante da negociação..." rows="4" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 text-sm font-semibold">${orc.notasNegociacao || ''}</textarea>
              <p class="text-[10px] text-slate-400 dark:text-slate-400 mt-1">Obrigatório caso não anexe o documento da proposta.</p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Upload de Documento da Proposta (PDF/Imagem)</label>
              <input type="file" id="file-input-proposta" accept="application/pdf,image/*" class="hidden" />
              <div id="upload-proposta-dropzone" class="border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-indigo-400/80 bg-slate-50/30 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-2xl p-6 text-center cursor-pointer transition transform hover:-translate-y-0.5 flex flex-col items-center justify-center space-y-2 group">
                <div id="upload-proposta-visual" class="flex flex-col items-center justify-center space-y-2">
                  <span class="text-3xl filter group-hover:scale-110 transition duration-300">📄</span>
                  <p class="text-sm text-slate-700 dark:text-slate-300 font-extrabold">Selecionar arquivo de proposta</p>
                  <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold">Clique para anexar arquivo (Máx. 15MB)</p>
                </div>
              </div>
              <div id="selected-file-label" class="hidden text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-2 flex items-center gap-1">
                <span>✅</span> <span id="file-name-span"></span>
              </div>
              <p class="text-[10px] text-slate-400 dark:text-slate-400 mt-1">Obrigatório caso o campo de notas acima esteja vazio.</p>

              ${orc.documentosUrl && orc.documentosUrl.length > 0 ? `
                <div class="mt-4 bg-indigo-50/35 dark:bg-indigo-950/10 p-3.5 rounded-xl border border-indigo-100/30 dark:border-indigo-900/35">
                  <p class="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-2 flex items-center gap-1 select-none">
                    <span>📎</span> Documentos já salvos nesta proposta
                  </p>
                  <div class="grid grid-cols-1 gap-2">
                    ${orc.documentosUrl.map((url, index) => `
                      <div class="flex items-center justify-between p-2 bg-white dark:bg-slate-800/60 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 shadow-sm border border-slate-100 dark:border-slate-700/60">
                        <a href="${url}" target="_blank" class="hover:underline hover:text-indigo-600 dark:hover:text-indigo-400 truncate flex items-center gap-1.5 uppercase tracking-wide text-[10px]">
                          📄 Proposta #${index + 1}
                        </a>
                        <span class="text-[9px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full uppercase tracking-wider font-black select-none border border-emerald-100/10">Salvo no Drive</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button id="btn-cancel-modal" type="button" class="h-[42px] px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center cursor-pointer">Cancelar</button>
            <button type="submit" id="btn-submit-proposta" class="h-[42px] px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/10 transition uppercase flex items-center justify-center cursor-pointer">Avançar Orçamento 🚀</button>
          </div>
        </form>
      </div>
    `;

    // Fechamento de Modais
    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    // Event Listener dos Botões do PaxFlow Upsell Engine™
    modalContent.querySelectorAll('.btn-add-upsell-to-notes').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        const upsellText = target.getAttribute('data-upsell-text');
        const textarea = document.getElementById('textarea-orc-notas') as HTMLTextAreaElement;
        if (textarea && upsellText) {
          const currentVal = textarea.value.trim();
          textarea.value = currentVal ? `${currentVal}\n\n[UPSELL RECOMENDADO]: ${upsellText}` : `[UPSELL RECOMENDADO]: ${upsellText}`;
          target.disabled = true;
          target.innerText = '✅ Adicionado';
          target.classList.replace('bg-indigo-600', 'bg-emerald-600');
        }
      });
    });

    // Event Listener de WhatsApp do PaxFlow Upsell Engine™ em Orçamentos
    modalContent.querySelectorAll('.btn-orc-whatsapp-upsell').forEach(btn => {
      btn.addEventListener('click', async () => {
        const rawMsg = btn.getAttribute('data-upsell-wa') || '';
        const msg = decodeURIComponent(rawMsg);
        const rawTelefone = (orc.contato || '').replace(/\D/g, '');

        try {
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(msg);
          }
        } catch (_) {}

        let url = 'https://wa.me/?text=' + encodeURIComponent(msg);
        if (rawTelefone) {
          const numFinal = rawTelefone.startsWith('55') ? rawTelefone : `55${rawTelefone}`;
          url = `https://wa.me/${numFinal}?text=` + encodeURIComponent(msg);
        }

        window.open(url, '_blank');
        this.showToast('Mensagem comercial copiada e WhatsApp aberto!', 'success');
      });
    });

    // Upload Lógica
    const dropzone = document.getElementById('upload-proposta-dropzone') as HTMLElement;
    const fileInput = document.getElementById('file-input-proposta') as HTMLInputElement;
    const visual = document.getElementById('upload-proposta-visual') as HTMLElement;
    const fileLabel = document.getElementById('selected-file-label') as HTMLElement;
    const fileNameSpan = document.getElementById('file-name-span') as HTMLElement;

    // Inicializa a validação em tempo real do formulário de proposta
    setupFormValidation('form-enviar-proposta', [
      { id: 'input-orc-valor-proposta', type: 'currency' }
    ]);

    let selectedFile: File | null = null;

    dropzone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length > 0) {
        selectedFile = fileInput.files[0];
        fileNameSpan.textContent = selectedFile.name;
        fileLabel.classList.remove('hidden');
      }
    });

    const form = document.getElementById('form-enviar-proposta') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const valorPropostaVal = parseDoubleBr((document.getElementById('input-orc-valor-proposta') as HTMLInputElement).value);
      const notasVal = (document.getElementById('textarea-orc-notas') as HTMLTextAreaElement).value.trim();
      const temDocumentoAnterior = orc.documentosUrl && orc.documentosUrl.length > 0;

      if (!notasVal && !selectedFile && !temDocumentoAnterior) {
        this.showToast('Por favor, preencha o Resumo/Notas ou anexe o arquivo da proposta comercial.', 'error');
        return;
      }

      const submitBtn = document.getElementById('btn-submit-proposta') as HTMLButtonElement;
      submitBtn.disabled = true;

      if (selectedFile) {
        submitBtn.textContent = 'Enviando ao Drive...';
        visual.innerHTML = `
          <div class="flex flex-col items-center justify-center space-y-2">
            <div class="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-xs text-slate-500 font-bold animate-pulse">Processando upload corporativo...</p>
          </div>
        `;
      } else {
        submitBtn.textContent = 'Processando...';
      }

      try {
        if (selectedFile) {
          // Envia o documento via Edge Function/Mock do Google Drive
          // Formata os contatos para extrair e-mail de teste ou campos vazios
          const parts = orc.contato.split('/');
          const email = parts.length > 1 ? parts[1].trim() : 'lead@orcamentos.com';
          const telefone = parts.length > 0 ? parts[0].trim() : '(11) 90000-0000';

          const result = await uploadDocumentoCliente(
            orc.id,
            orc.nomeCliente,
            email,
            telefone,
            selectedFile
          );

          if (result.success && result.googleDriveFolderUrl) {
            orc.notasNegociacao = notasVal;
            orc.documentosUrl = orc.documentosUrl || [];
            orc.documentosUrl.push(result.googleDriveFolderUrl);
            orc.valorProposta = valorPropostaVal;
            orc.status = 'AGUARDANDO';

            const success = await this.persistOrcamento(orc);
            if (success) {
              this.showToast('Proposta enviada com sucesso ao cliente!', 'success');
              this.closeModal();
              await this.loadOrcamentos();
              this.render();
            } else {
              throw new Error('Falha ao atualizar orçamento.');
            }
          } else {
            throw new Error(result.error || 'Erro no upload.');
          }
        } else {
          // Apenas atualiza as notas da proposta sem fazer upload
          orc.notasNegociacao = notasVal;
          orc.valorProposta = valorPropostaVal;
          orc.status = 'AGUARDANDO';

          const success = await this.persistOrcamento(orc);
          if (success) {
            this.showToast('Orçamento avançado com sucesso!', 'success');
            this.closeModal();
            await this.loadOrcamentos();
            this.render();
          } else {
            throw new Error('Falha ao atualizar orçamento.');
          }
        }

      } catch (err: any) {
        console.error('Erro na submissão da proposta:', err);
        this.showToast('Erro ao avançar proposta.', 'error', err);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Avançar Orçamento 🚀';

        // Restaurar visual da dropzone em caso de falha de upload
        if (selectedFile) {
          visual.innerHTML = `
            <span class="text-3xl filter group-hover:scale-110 transition duration-300">📄</span>
            <p class="text-sm text-slate-700 dark:text-slate-300 font-extrabold">Selecionar arquivo de proposta</p>
            <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold">Clique para anexar arquivo (Máx. 15MB)</p>
          `;
        }
      }
    });
  }

  /**
   * Abre o modal inteligente para fechar o orçamento (AGUARDANDO -> CONCLUIDO / ACEITO)
   * Permite cadastrar automaticamente o Cliente e a Viagem pré-preenchendo os dados
   */
  private async openAceitarOrcamentoModal(id: string): Promise<void> {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    // Tenta extrair telefone e e-mail do contato
    const parts = orc.contato.split('/');
    let tVal = parts.length > 0 ? parts[0].trim() : '';
    let eVal = parts.length > 1 ? parts[1].trim() : '';
    let docVal = '';

    let linkedClient: any = null;
    let activeTrips: any[] = [];

    const cId = orc.cliente_id || orc.clienteId;
    if (cId) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cId);
        if (!this.isFallbackMode && isUuid) {
          const res = await OrcamentosService.loadClientDetailsAndTrips(cId);
          linkedClient = res.linkedClient;
          activeTrips = res.activeTrips;
          if (linkedClient) {
            tVal = linkedClient.telefone || tVal;
            eVal = linkedClient.email || eVal;
            docVal = linkedClient.documento || docVal;
          }
        } else {
          const found = this.clientes.find((c: any) => c.id === cId);
          if (found) {
            linkedClient = found;
            tVal = found.telefone || tVal;
            eVal = found.email || eVal;
            docVal = found.documento || docVal;
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar dados do cliente/viagens no modal de aprovação:', err);
      }
    }

    const eligibleTrips = (activeTrips || []).filter((v: any) => v.isElegivelAgregacao !== false);
    let defaultFluxo = 'nova';
    if (cId && eligibleTrips.length > 0) {
      const vincular = await showCustomConfirm(
        `O cliente "${orc.nomeCliente}" possui ${eligibleTrips.length} viagem(ns) em aberto no PaxFlow.\n\nDeseja vincular este orçamento aprovado a uma dessas viagens existentes?`,
        'Viagem Ativa Encontrada',
        { confirmText: 'Sim, Vincular', cancelText: 'Não, Criar Nova' }
      );
      if (vincular) {
        defaultFluxo = 'existente';
      }
    }

    const initialDocDigits = (docVal || '').replace(/\D/g, '');
    const isInitialCnpj = initialDocDigits.length > 11;
    const hasExistingBirth = !!(linkedClient && (linkedClient.dataNascimento || linkedClient.data_nascimento));
    const isBirthRequiredInitial = !isInitialCnpj && !hasExistingBirth;

    // Garante que origens cadastradas ativas apareçam, e que a origem atual do orçamento não se perca se inativa
    const origensBase = (this.origensLead && this.origensLead.length > 0) ? this.origensLead : ORIGENS_LEAD_PADRAO.filter(o => o.ativo);
    const origensParaExibir = [...origensBase];
    if (orc.origem) {
      const origemNome = String(orc.origem);
      if (!origensParaExibir.some(o => o.nome.toLowerCase() === origemNome.toLowerCase())) {
        origensParaExibir.unshift({ id: 'current', nome: origemNome, icone: '📣', ativo: true, ordem: 0 });
      }
    }

    modalContent.innerHTML = `
      <div class="p-6 max-h-[85vh] overflow-y-auto custom-scrollbar">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>🏆 Conversão de Venda em Viagem</span>
          </h3>
          <button id="btn-close-modal-x" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg cursor-pointer">&times;</button>
        </div>

        <!-- Stepper Wizard Superior -->
        <div class="flex items-center justify-between mb-5 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-2xl border border-slate-200/60 dark:border-slate-800 text-xs font-bold">
          <div id="step-indicator-1" class="flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl bg-indigo-600 text-white shadow-sm transition">
            <span class="w-5 h-5 rounded-full bg-white/20 text-white flex items-center justify-center text-[10px] font-black">1</span>
            <span>1. Passageiro</span>
          </div>
          <div class="px-2 text-slate-400 font-black select-none">➔</div>
          <div id="step-indicator-2" class="flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl text-slate-400 dark:text-slate-400 transition">
            <span class="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[10px] font-black">2</span>
            <span>2. Roteiro & Finanças</span>
          </div>
        </div>

        <form id="form-fechar-viagem" class="space-y-6">
          
          <!-- PASSO 1: DADOS DO CLIENTE / PASSAGEIRO -->
          <div id="wizard-step-1" class="space-y-4">
            <div class="p-3 bg-indigo-50/60 dark:bg-indigo-950/20 text-indigo-800 dark:text-indigo-300 border border-indigo-100/40 rounded-xl text-xs font-semibold leading-normal flex items-start gap-2">
              <span class="text-base select-none">👤</span>
              <p>Confirme os dados cadastrais do passageiro titular para geração automática da ficha única.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Nome Completo *</label>
                <input id="input-fechar-cli-nome" type="text" required value="${linkedClient?.nome || orc.nomeCliente}" class="${linkedClient && linkedClient.nome ? 'w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 rounded-lg focus:outline-none text-slate-500 dark:text-slate-400 font-semibold text-sm cursor-not-allowed' : 'w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm'}" ${linkedClient && linkedClient.nome ? 'readonly' : ''} />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">E-mail de Contato *</label>
                ${renderEmailInputHTML('input-fechar-cli-email', eVal, 'ex: passageiro@email.com', true, !!(linkedClient && linkedClient.email))}
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Telefone/WhatsApp *</label>
                ${renderPhoneInputHTML('input-fechar-cli-telefone', tVal, 'ex: (11) 98888-7777', true, !!(linkedClient && linkedClient.telefone))}
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Documento de Identificação *</label>
                ${renderDocumentInputHTML('input-fechar-cli-doc', docVal, 'Digite o CPF ou CNPJ do cliente', true, !!(linkedClient && linkedClient.documento))}
              </div>
              <div>
                <label id="label-fechar-cli-nascimento" class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
                  ${isBirthRequiredInitial ? 'Data de Nascimento *' : 'Data de Nascimento <span class="text-slate-400 font-normal lowercase">(opcional)</span>'}
                </label>
                ${renderDateInputHTML('input-fechar-cli-nascimento', linkedClient?.dataNascimento || linkedClient?.data_nascimento || '', 'DD/MM/AAAA', isBirthRequiredInitial, hasExistingBirth)}
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Origem do Lead *</label>
                <select id="select-fechar-origem" required class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                  <option value="" disabled ${!orc.origem ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Selecione a Origem...</option>
                  ${origensParaExibir.map(o => `
                    <option value="${o.nome}" ${orc.origem === o.nome ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${o.icone ? o.icone + ' ' : ''}${o.nome}</option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button id="btn-cancel-modal" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase cursor-pointer">Cancelar</button>
              <button id="btn-wizard-step1-next" type="button" class="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md transition uppercase flex items-center gap-1.5 cursor-pointer">
                <span>Próximo: Roteiro & Finanças</span> <span>➔</span>
              </button>
            </div>
          </div>

          <!-- PASSO 2: DADOS DO ROTEIRO E FINANCEIRO -->
          <div id="wizard-step-2" class="space-y-4 hidden">
            <!-- SEÇÃO DE ESCOLHA DE FLUXO (NOVA OU EXISTENTE) -->
            ${activeTrips.length > 0 ? `
              <div>
                <h4 class="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-2">Destino do Orçamento</h4>
                <div class="flex flex-col gap-3">
                  <div class="flex items-center gap-3">
                    <label class="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 font-semibold cursor-pointer">
                      <input type="radio" id="radio-fluxo-nova" name="fluxo-viagem" value="nova" ${defaultFluxo === 'nova' ? 'checked' : ''} class="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500" />
                      <span>Criar Nova Viagem</span>
                    </label>
                    <label class="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 font-semibold ${eligibleTrips.length === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}">
                      <input type="radio" id="radio-fluxo-existente" name="fluxo-viagem" value="existente" ${defaultFluxo === 'existente' ? 'checked' : ''} ${eligibleTrips.length === 0 ? 'disabled' : ''} class="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500" />
                      <span>Adicionar à Viagem Existente</span>
                    </label>
                  </div>

                  ${eligibleTrips.length === 0 ? `
                    <div class="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                      <span>⚠️</span>
                      <span>As viagens existentes deste passageiro já estão em <strong>Pós-Venda</strong> ou com o <strong>financeiro conferido</strong>. Para proteger a contabilidade, uma nova viagem deve ser criada.</span>
                    </div>
                  ` : ''}

                  <div id="viagem-existente-container" class="${defaultFluxo === 'existente' ? '' : 'hidden'} mt-2 space-y-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Selecione a Viagem Existente *</label>
                      <select id="select-viagem-existente" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                        ${activeTrips.map(v => `
                          <option value="${v.id}" ${v.isElegivelAgregacao === false ? 'disabled class="text-slate-400 bg-slate-100 dark:bg-slate-900"' : 'class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"'} ${v.id === eligibleTrips[0]?.id ? 'selected' : ''}>
                            ${v.destino} (LOC: ${resolverLocsViagem(v) || 'Sem LOC'}) - R$ ${Number(v.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${v.isElegivelAgregacao === false ? `[🔒 ${v.motivoIneligibilidade}]` : ''}
                          </option>
                        `).join('')}
                      </select>
                    </div>

                    <!-- FORMULÁRIO DE DETALHAMENTO DO PRODUTO AGREGADO -->
                    <div class="p-4 bg-slate-50 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-750 rounded-xl space-y-3">
                      <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-750">
                        <span class="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">📦 Detalhamento do Produto Agregado</span>
                        <span class="text-[10px] bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold px-2 py-0.5 rounded-md">Financeiro da Viagem</span>
                      </div>

                      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Fornecedor *</label>
                          <input id="input-agregado-fornecedor" type="text" value="PaxFlow" class="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-800 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500" />
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Tipo de Produto *</label>
                          <select id="select-agregado-tipo" class="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-800 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500">
                            <option value="PACOTE" selected>PACOTE</option>
                            <option value="AEREO">AÉREO</option>
                            <option value="HOTEL">HOTEL</option>
                            <option value="CRUZEIRO">CRUZEIRO</option>
                            <option value="SEGURO">SEGURO</option>
                            <option value="INGRESSO">INGRESSO</option>
                            <option value="ALUGUEL_CARRO">ALUGUEL DE CARRO</option>
                            <option value="DIVERSOS">DIVERSOS</option>
                          </select>
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Cód. Reserva / Localizador (LOC)</label>
                          <input id="input-agregado-loc" type="text" placeholder="Ex: ABC123" class="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-800 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500" />
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Data do Serviço (DD/MM/AAAA)</label>
                          ${renderDateInputHTML('input-agregado-data-servico', orc.dataViagem || '', 'DD/MM/AAAA', false)}
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Valor do Produto (R$) *</label>
                          ${renderCurrencyInputHTML('input-agregado-valor', orc.valorProposta || '')}
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Comissão (R$)</label>
                          ${renderCurrencyInputHTML('input-agregado-comissao', '0,00')}
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Tarifa (R$)</label>
                          ${renderCurrencyInputHTML('input-agregado-tarifa', orc.valorProposta || '')}
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Taxas de Embarque/Serviço (R$)</label>
                          ${renderCurrencyInputHTML('input-agregado-taxa', '0,00')}
                        </div>
                      </div>

                      <div class="pt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span>💡</span>
                        <span>O valor total da viagem será recalculado automaticamente e você poderá conferir o faturamento e parcelamento nos detalhes da viagem.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ` : `
              <input type="radio" id="radio-fluxo-nova" name="fluxo-viagem" value="nova" checked class="hidden" />
            `}

            <!-- DADOS DA NOVA VIAGEM -->
            <div id="secao-viagem-nova" class="${defaultFluxo === 'existente' ? 'hidden' : ''} space-y-4">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="md:col-span-2">
                  <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Destino *</label>
                  <input id="input-fechar-via-destino" type="text" required value="${orc.destino}" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
                </div>

                <div>
                  <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data de Ida (DD/MM/AAAA) *</label>
                  ${renderDateInputHTML('input-fechar-via-ida', orc.dataViagem || '')}
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data de Volta (DD/MM/AAAA)</label>
                  ${renderDateInputHTML('input-fechar-via-volta', '', 'DD/MM/AAAA', false)}
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data Financeiro (DD/MM/AAAA)</label>
                  ${renderDateInputHTML('input-fechar-via-data-financeiro', '', 'DD/MM/AAAA', false)}
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Valor da Venda (R$) *</label>
                  ${renderCurrencyInputHTML('input-fechar-via-valor', orc.valorProposta || '')}
                </div>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Notas Operacionais</label>
                <textarea id="textarea-fechar-via-obs" placeholder="Mais detalhes da viagem, observações importantes..." class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm h-16 resize-none"></textarea>
              </div>

              <!-- Opção de Parceria / Divisão da Venda -->
              <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" id="check-fechar-parceria" class="w-4 h-4 text-indigo-600 rounded border-slate-300 dark:border-slate-600 focus:ring-indigo-500 cursor-pointer" />
                  <span class="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span>🤝</span> Venda realizada em parceria com outro consultor
                  </span>
                </label>

                <div id="container-campos-parceria" class="hidden space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Consultor Parceiro</label>
                      <select id="select-fechar-parceiro" class="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                        <option value="">Selecione o consultor parceiro...</option>
                        ${this.consultores.filter((c: any) => c.ativo !== false && c.id !== ((orc as any).consultor_id || orc.consultorId || this.user.id)).map((c: any) => `
                          <option value="${c.id}">${c.nome}</option>
                        `).join('')}
                      </select>
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Divisão (% Titular / % Parceiro)</label>
                      <div class="flex items-center gap-2">
                        <input type="number" id="input-fechar-pct-titular" min="1" max="99" value="50" class="w-16 px-2 py-1.5 text-right font-extrabold text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500" />
                        <span class="text-xs font-bold text-slate-400">/</span>
                        <input type="number" id="input-fechar-pct-parceiro" min="1" max="99" value="50" class="w-16 px-2 py-1.5 text-right font-extrabold text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500" />
                        <span class="text-xs font-bold text-slate-500">%</span>
                      </div>
                    </div>
                  </div>
                  <!-- Atalhos 1-clique -->
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[10px] font-bold text-slate-400 uppercase mr-1">Atalhos:</span>
                    <button type="button" class="btn-wizard-split-shortcut px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:border-indigo-500 hover:text-indigo-600 transition" data-titular="50" data-parceiro="50">50/50</button>
                    <button type="button" class="btn-wizard-split-shortcut px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:border-indigo-500 hover:text-indigo-600 transition" data-titular="80" data-parceiro="20">80/20</button>
                    <button type="button" class="btn-wizard-split-shortcut px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:border-indigo-500 hover:text-indigo-600 transition" data-titular="70" data-parceiro="30">70/30</button>
                    <button type="button" class="btn-wizard-split-shortcut px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:border-indigo-500 hover:text-indigo-600 transition" data-titular="90" data-parceiro="10">90/10</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button id="btn-wizard-step2-prev" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center gap-1 cursor-pointer">
                <span>←</span> <span>Voltar ao Passageiro</span>
              </button>
              <button type="submit" id="btn-submit-fechar" class="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-emerald-600/10 transition uppercase flex items-center justify-center cursor-pointer">
                Emitir Viagem &amp; Confirmar 🏆
              </button>
            </div>
          </div>

        </form>
      </div>
    `;

    // Configuração do Mini-Wizard (Alternância de Passos)
    const step1El = document.getElementById('wizard-step-1');
    const step2El = document.getElementById('wizard-step-2');
    const ind1 = document.getElementById('step-indicator-1');
    const ind2 = document.getElementById('step-indicator-2');

    document.getElementById('btn-wizard-step1-next')?.addEventListener('click', () => {
      const cNome = (document.getElementById('input-fechar-cli-nome') as HTMLInputElement)?.value;
      const cEmail = (document.getElementById('input-fechar-cli-email') as HTMLInputElement)?.value;
      const cTelefone = (document.getElementById('input-fechar-cli-telefone') as HTMLInputElement)?.value;
      const cDoc = (document.getElementById('input-fechar-cli-doc') as HTMLInputElement)?.value;
      const cNascRaw = (document.getElementById('input-fechar-cli-nascimento') as HTMLInputElement)?.value;

      const validacaoPasso1 = validarPassoWizardConversao(1, {
        nomeCliente: cNome,
        email: cEmail,
        telefone: cTelefone,
        documento: cDoc,
        dataNascimento: cNascRaw
      });

      if (!validacaoPasso1.valido) {
        this.showToast(validacaoPasso1.erros[0] || 'Preencha os campos obrigatórios do passageiro.', 'error');
        return;
      }

      step1El?.classList.add('hidden');
      step2El?.classList.remove('hidden');

      ind1?.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
      ind1?.classList.add('text-slate-400');
      ind2?.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
      ind2?.classList.remove('text-slate-400');
    });

    document.getElementById('btn-wizard-step2-prev')?.addEventListener('click', () => {
      step2El?.classList.add('hidden');
      step1El?.classList.remove('hidden');

      ind2?.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
      ind2?.classList.add('text-slate-400');
      ind1?.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
      ind1?.classList.remove('text-slate-400');
    });

    // Toggle de Fluxos Nova/Existente
    const radioNova = document.getElementById('radio-fluxo-nova') as HTMLInputElement;
    const radioExistente = document.getElementById('radio-fluxo-existente') as HTMLInputElement;
    const secaoViagemNova = document.getElementById('secao-viagem-nova') as HTMLElement;
    const containerViagemExistente = document.getElementById('viagem-existente-container') as HTMLElement;

    let validator: any = null;

    const updateFlowVisibility = () => {
      if (radioExistente?.checked) {
        secaoViagemNova?.classList.add('hidden');
        containerViagemExistente?.classList.remove('hidden');
        document.getElementById('input-fechar-via-destino')?.removeAttribute('required');
        document.getElementById('input-fechar-via-ida')?.removeAttribute('required');
        document.getElementById('input-fechar-via-data-financeiro')?.removeAttribute('required');
        document.getElementById('input-fechar-via-valor')?.removeAttribute('required');
      } else {
        secaoViagemNova?.classList.remove('hidden');
        containerViagemExistente?.classList.add('hidden');
        document.getElementById('input-fechar-via-destino')?.setAttribute('required', 'true');
        document.getElementById('input-fechar-via-ida')?.setAttribute('required', 'true');
        document.getElementById('input-fechar-via-valor')?.setAttribute('required', 'true');
      }
      if (validator) {
        validator.validateAll();
      }
    };

    radioNova?.addEventListener('change', updateFlowVisibility);
    radioExistente?.addEventListener('change', updateFlowVisibility);

    // Inicializa a validação em tempo real para fechar negócio
    validator = setupFormValidation('form-fechar-viagem', [
      { id: 'input-fechar-cli-email', type: 'email', required: !(linkedClient && linkedClient.email) },
      { id: 'input-fechar-cli-telefone', type: 'phone', required: !(linkedClient && linkedClient.telefone) },
      { id: 'input-fechar-cli-doc', type: 'cpf_cnpj', required: !(linkedClient && linkedClient.documento) },
      { id: 'input-fechar-cli-nascimento', type: 'date', required: isBirthRequiredInitial },
      { id: 'input-fechar-via-ida', type: 'date', required: true },
      { id: 'input-fechar-via-volta', type: 'date', required: false },
      { id: 'input-fechar-via-data-financeiro', type: 'date', required: false },
      { id: 'input-fechar-via-valor', type: 'currency', required: true }
    ]);

    // Listener para ajustar obrigatoriedade da data de nascimento de acordo com CPF/CNPJ
    const docInputEl = document.getElementById('input-fechar-cli-doc') as HTMLInputElement;
    const updateNascRequirement = () => {
      const nascInput = document.getElementById('input-fechar-cli-nascimento') as HTMLInputElement;
      const nascLbl = document.getElementById('label-fechar-cli-nascimento');
      if (!docInputEl || !nascInput) return;

      const docDigits = docInputEl.value.replace(/\D/g, '');
      const isCnpj = docDigits.length > 11;
      const hasBirth = !!(linkedClient && (linkedClient.dataNascimento || linkedClient.data_nascimento));

      if (isCnpj) {
        nascInput.removeAttribute('required');
        if (nascLbl) {
          nascLbl.innerHTML = 'Data de Nascimento <span class="text-slate-400 font-normal lowercase">(opcional)</span>';
        }
      } else {
        if (!hasBirth) {
          nascInput.setAttribute('required', 'true');
          if (nascLbl) {
            nascLbl.innerHTML = 'Data de Nascimento *';
          }
        }
      }

      if (validator) {
        validator.validateAll();
      }
    };

    docInputEl?.addEventListener('input', updateNascRequirement);
    docInputEl?.addEventListener('change', updateNascRequirement);

    // Executa uma vez no início para ajustar os atributos required e a visibilidade
    updateFlowVisibility();

    let selectedDestinoId: string | null = orc.destino_id || orc.destinoId || null;
    const inputDestino = document.getElementById('input-fechar-via-destino') as HTMLInputElement;
    let destAutocomplete: DestinosAutocomplete | null = null;
    if (inputDestino) {
      destAutocomplete = new DestinosAutocomplete(inputDestino, (destino) => {
        selectedDestinoId = destino ? destino.id : null;
      }, selectedDestinoId);
    }
    this.activeModalCleanup = () => {
      if (destAutocomplete) {
        destAutocomplete.destroy();
        destAutocomplete = null;
      }
    };

    // Listener do checkbox de parceria de venda
    const checkParceria = document.getElementById('check-fechar-parceria') as HTMLInputElement;
    const containerParceria = document.getElementById('container-campos-parceria');
    checkParceria?.addEventListener('change', () => {
      if (containerParceria) {
        if (checkParceria.checked) {
          containerParceria.classList.remove('hidden');
        } else {
          containerParceria.classList.add('hidden');
        }
      }
    });

    // Atalhos 1-clique de divisão
    document.querySelectorAll('.btn-wizard-split-shortcut').forEach(btn => {
      btn.addEventListener('click', () => {
        const tit = btn.getAttribute('data-titular') || '50';
        const parc = btn.getAttribute('data-parceiro') || '50';
        const inTit = document.getElementById('input-fechar-pct-titular') as HTMLInputElement;
        const inParc = document.getElementById('input-fechar-pct-parceiro') as HTMLInputElement;
        if (inTit) inTit.value = tit;
        if (inParc) inParc.value = parc;
      });
    });

    // Fechamento de Modais
    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    const form = document.getElementById('form-fechar-viagem') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const btnSubmit = document.getElementById('btn-submit-fechar') as HTMLButtonElement;
      btnSubmit.disabled = true;
      btnSubmit.textContent = 'Processando...';

      try {
        const cNome = (document.getElementById('input-fechar-cli-nome') as HTMLInputElement).value;
        const cEmail = (document.getElementById('input-fechar-cli-email') as HTMLInputElement).value;
        const cTelefone = getFormattedPhoneToDb('input-fechar-cli-telefone');
        const cDoc = (document.getElementById('input-fechar-cli-doc') as HTMLInputElement).value;
        const cNascRaw = (document.getElementById('input-fechar-cli-nascimento') as HTMLInputElement).value.trim();
        const cDataNascimento = formatBrDateToIso(cNascRaw) || undefined;
        const origem = (document.getElementById('select-fechar-origem') as HTMLSelectElement).value;

        const isCnpj = cDoc.replace(/\D/g, '').length > 11;

        if (!isCnpj && !cDataNascimento) {
          throw new Error('Por favor, informe a Data de Nascimento no formato correto DD/MM/AAAA.');
        }

        if (cNascRaw && !cDataNascimento) {
          throw new Error('Data de Nascimento inválida. Use o formato correto DD/MM/AAAA.');
        }

        const isNovaViagem = radioNova ? radioNova.checked : true;

        let prodTipo = 'PACOTE';
        let prodFornecedor = 'PaxFlow';
        let prodDescricao = `Serviço do orçamento para ${orc.destino}`;
        let prodTarifa: number | undefined;
        let prodTaxa: number | undefined;
        let prodComissao: number | undefined;
        let prodMarkup: number | undefined;
        let prodRav: number | undefined;
        let prodCodigoReserva: string | undefined;
        let prodDataServico: string | undefined;

        // Parse do valor da proposta
        let vValor = orc.valorProposta || 0;
        if (isNovaViagem) {
          const vValorRaw = (document.getElementById('input-fechar-via-valor') as HTMLInputElement).value.trim();
          vValor = parseDoubleBr(vValorRaw);
        } else {
          // Coletar campos detalhados do produto agregado
          const fEl = document.getElementById('input-agregado-fornecedor') as HTMLInputElement;
          const tEl = document.getElementById('select-agregado-tipo') as HTMLSelectElement;
          const locEl = document.getElementById('input-agregado-loc') as HTMLInputElement;
          const valEl = document.getElementById('input-agregado-valor') as HTMLInputElement;
          const tarEl = document.getElementById('input-agregado-tarifa') as HTMLInputElement;
          const taxEl = document.getElementById('input-agregado-taxa') as HTMLInputElement;
          const comEl = document.getElementById('input-agregado-comissao') as HTMLInputElement;
          const dataServRaw = (document.getElementById('input-agregado-data-servico') as HTMLInputElement)?.value?.trim();

          if (fEl && fEl.value) prodFornecedor = fEl.value.trim();
          if (tEl && tEl.value) prodTipo = tEl.value;
          if (locEl && locEl.value) prodCodigoReserva = locEl.value.trim();
          if (valEl && valEl.value) vValor = parseDoubleBr(valEl.value) || vValor;
          if (tarEl && tarEl.value) prodTarifa = parseDoubleBr(tarEl.value);
          if (taxEl && taxEl.value) prodTaxa = parseDoubleBr(taxEl.value);
          if (comEl && comEl.value) prodComissao = parseDoubleBr(comEl.value);
          if (dataServRaw) prodDataServico = formatBrDateToIso(dataServRaw) || undefined;
          prodDescricao = `Serviço agregado para ${orc.destino}`;
        }

        let clienteId = cId || 'cli-mocked-' + Math.random().toString(36).slice(2, 11);
        let folderDriveUrl = orc.documentosUrl && orc.documentosUrl.length > 0 ? orc.documentosUrl[0] : '';
        let resultViagemId: string | undefined;

        if (!this.isFallbackMode) {
          const options: ConvertToTripOptions = {
            cNome,
            cEmail,
            cTelefone,
            cDoc,
            cDataNascimento,
            folderDriveUrl: folderDriveUrl || undefined,
            isNovaViagem,
            vValor,
            origem,
            prodTipo,
            prodFornecedor,
            prodDescricao,
            prodTarifa,
            prodTaxa,
            prodComissao,
            prodMarkup,
            prodRav,
            prodCodigoReserva,
            prodDataServico
          };

          if (isNovaViagem) {
            const vDestino = (document.getElementById('input-fechar-via-destino') as HTMLInputElement).value;
            const vLoc = '';
            const vIdaRaw = (document.getElementById('input-fechar-via-ida') as HTMLInputElement).value.trim();
            const vVoltaRaw = (document.getElementById('input-fechar-via-volta') as HTMLInputElement).value.trim();
            const vFinRaw = (document.getElementById('input-fechar-via-data-financeiro') as HTMLInputElement).value.trim();
            const vStatus = 'fechado';
            const vObs = (document.getElementById('textarea-fechar-via-obs') as HTMLTextAreaElement).value;

            const vIda = formatBrDateToIso(vIdaRaw);
            const vVolta = vVoltaRaw ? formatBrDateToIso(vVoltaRaw) : null;
            const vFin = vFinRaw ? (formatBrDateToIso(vFinRaw) || new Date().toISOString().split('T')[0]) : new Date().toISOString().split('T')[0];

            if (!vIda) throw new Error('Por favor, informe a Data de Ida no formato correto DD/MM/AAAA.');

            options.vDestino = vDestino;
            options.vDestinoId = selectedDestinoId || undefined;
            options.vLoc = vLoc;
            options.vIda = vIda;
            options.vVolta = vVolta || undefined;
            options.vDataFinanceiro = vFin;
            options.vStatus = vStatus;
            options.vObs = vObs;
          } else {
            const viagemId = (document.getElementById('select-viagem-existente') as HTMLSelectElement).value;
            const selectedTrip = activeTrips.find(v => v.id === viagemId);
            if (!selectedTrip) throw new Error('A viagem selecionada não pôde ser encontrada.');

            if (selectedTrip.isElegivelAgregacao === false) {
              throw new Error(`Esta viagem não pode receber novos produtos: ${selectedTrip.motivoIneligibilidade}. Crie uma nova viagem para este passageiro.`);
            }

            options.viagemId = viagemId;
            options.existingTripValorTotal = selectedTrip.valor_total || 0;
            options.existingTripDataIda = selectedTrip.data_ida || undefined;
          }

          const convertRes = await OrcamentosService.convertToTrip(orc, options);
          clienteId = convertRes.clienteId;
          resultViagemId = convertRes.newViagemId;

          // Se a venda foi configurada em parceria, persiste a divisão percentual
          if (checkParceria && checkParceria.checked && resultViagemId) {
            const selectParceiro = document.getElementById('select-fechar-parceiro') as HTMLSelectElement;
            const inTit = document.getElementById('input-fechar-pct-titular') as HTMLInputElement;
            const inParc = document.getElementById('input-fechar-pct-parceiro') as HTMLInputElement;

            if (selectParceiro && selectParceiro.value) {
              const titPct = parseFloat(inTit?.value || '50');
              const parcPct = parseFloat(inParc?.value || '50');
              const titularId = (orc as any).consultor_id || orc.consultorId || this.user.id;

              try {
                const { ViagensDivisoesService } = await import('../services/viagensDivisoesService');
                await ViagensDivisoesService.salvarDivisaoViagem({
                  viagemId: resultViagemId,
                  titularId: titularId,
                  divisoes: [
                    { consultor_id: titularId, percentual: titPct, is_titular: true },
                    { consultor_id: selectParceiro.value, percentual: parcPct, is_titular: false }
                  ]
                });
              } catch (errSplit) {
                console.warn('Aviso não-bloqueante ao salvar parceria da viagem:', errSplit);
              }
            }
          }
        } else {
          // Modo Offline (Fallback)
          if (!isNovaViagem) {
            const viagemId = (document.getElementById('select-viagem-existente') as HTMLSelectElement).value;
            const selectedTrip = activeTrips.find(v => v.id === viagemId);
            const novoTotal = (selectedTrip?.valor_total || 0) + vValor;
            if (selectedTrip) {
              selectedTrip.valor_total = novoTotal;
            }
          }

          orc.status = 'CONCLUIDO';
          orc.subStatus = 'ACEITO';
          orc.clienteId = clienteId;
          orc.cliente_id = clienteId;
          orc.valorViagem = vValor;
          orc.origem = origem;
          await this.persistOrcamento(orc);
        }

        this.showToast(
          !isNovaViagem 
            ? 'Produto agregado à viagem com sucesso! Abra os detalhes da viagem para registrar as formas de pagamento adicionais.' 
            : 'Negócio Fechado! Cliente, Viagem e Produto processados com sucesso!', 
          'success'
        );
        this.closeModal();
        await this.loadOrcamentos();
        this.render();

      } catch (err: any) {
        console.error('Erro ao fechar venda do orçamento:', err);
        this.showToast('Erro no fechamento.', 'error', err);
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Emitir Viagem & Confirmar 🏆';
      }
    });
  }

  /**
   * Abre o Modal de Edição Completo do Orçamento (Data da Viagem, Destino, Contato, Nome, Tags, Valor, Temperatura)
   */
  private async openEditarOrcamentoModal(id: string): Promise<void> {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent) return;

    const html = `
      <!-- Header -->
      <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
        <div class="flex items-center gap-2">
          <span class="text-xl">✏️</span>
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">Editar Orçamento</h3>
            <p class="text-[11px] font-semibold text-slate-400 dark:text-slate-400">Atualize os detalhes do orçamento ${orc.codigoRef ? `[${orc.codigoRef}]` : ''}</p>
          </div>
        </div>
        <button id="btn-close-modal-x" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-black text-lg p-1 rounded-lg transition">✕</button>
      </div>

      <!-- Body -->
      <div class="p-6 space-y-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
        
        <!-- Nome do Cliente & Contato -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Nome do Cliente *</label>
            <input id="input-edit-nome" type="text" value="${orc.nomeCliente || ''}" class="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Nome do cliente" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Contato / Telefone</label>
            <input id="input-edit-contato" type="text" value="${orc.contato || ''}" class="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="(00) 00000-0000" />
          </div>
        </div>

        <!-- Destino & Data da Viagem -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Destino *</label>
            <input id="input-edit-destino" type="text" value="${orc.destino || ''}" class="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Ex: Paris, França" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Data da Viagem *</label>
            ${renderDateInputHTML('input-edit-dataviagem', orc.dataViagem || '')}
          </div>
        </div>

        <!-- Valor Proposta & Temperatura -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Valor Proposta (R$)</label>
            ${renderCurrencyInputHTML('input-edit-valor', orc.valorProposta !== undefined && orc.valorProposta !== null ? orc.valorProposta : '', '0,00', false)}
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Temperatura</label>
            <select id="select-edit-temperatura" class="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500">
              <option value="Frio" ${orc.temperatura === 'Frio' ? 'selected' : ''}>❄️ Frio</option>
              <option value="Normal" ${orc.temperatura === 'Normal' ? 'selected' : ''}>⚡ Normal</option>
              <option value="Quente" ${orc.temperatura === 'Quente' ? 'selected' : ''}>🔥 Quente</option>
            </select>
          </div>
        </div>

        <!-- Tags -->
        <div>
          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Tags (separadas por vírgula)</label>
          <input id="input-edit-tags" type="text" value="${orc.tags ? orc.tags.join(', ') : ''}" class="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Ex: Família, Resort, Europa" />
        </div>

      </div>

      <!-- Footer -->
      <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
        <button id="btn-cancel-modal" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition">Cancelar</button>
        <button id="btn-save-edit-orcamento" class="px-5 py-2 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md transition flex items-center gap-1.5">
          <span>💾</span> Salvar Alterações
        </button>
      </div>
    `;

    modalContent.innerHTML = html;

    const editValorInput = document.getElementById('input-edit-valor') as HTMLInputElement | null;
    if (editValorInput) {
      attachCurrencyMask(editValorInput);
    }

    const editDataInput = document.getElementById('input-edit-dataviagem') as HTMLInputElement | null;
    // data-mask="date" já aplica máscara no input sem bloquear Backspace

    let selectedEditDestinoId: string | null = orc.destino_id || orc.destinoId || null;
    const editDestinoInput = document.getElementById('input-edit-destino') as HTMLInputElement | null;
    let editDestAutocomplete: DestinosAutocomplete | null = null;
    if (editDestinoInput) {
      editDestinoInput.addEventListener('input', () => {
        selectedEditDestinoId = null;
      });
      editDestAutocomplete = new DestinosAutocomplete(editDestinoInput, (destino) => {
        selectedEditDestinoId = destino && destino.id && !String(destino.id).startsWith('iata-') ? destino.id : null;
      }, null, { allowFreeText: true });
    }
    this.activeModalCleanup = () => {
      if (editDestAutocomplete) {
        editDestAutocomplete.destroy();
        editDestAutocomplete = null;
      }
    };

    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    document.getElementById('btn-save-edit-orcamento')?.addEventListener('click', async () => {
      const nomeVal = (document.getElementById('input-edit-nome') as HTMLInputElement)?.value.trim();
      const contatoVal = (document.getElementById('input-edit-contato') as HTMLInputElement)?.value.trim();
      const destinoVal = (document.getElementById('input-edit-destino') as HTMLInputElement)?.value.trim();
      const dataViagemVal = (document.getElementById('input-edit-dataviagem') as HTMLInputElement)?.value.trim();
      const valorVal = (document.getElementById('input-edit-valor') as HTMLInputElement)?.value.trim();
      const tempVal = (document.getElementById('select-edit-temperatura') as HTMLSelectElement)?.value as 'Frio' | 'Normal' | 'Quente';
      const tagsVal = (document.getElementById('input-edit-tags') as HTMLInputElement)?.value.trim();

      if (!nomeVal || !destinoVal || !dataViagemVal) {
        this.showToast('Preencha os campos obrigatórios: Nome do Cliente, Destino e Data da Viagem.', 'error');
        return;
      }

      const btnSave = document.getElementById('btn-save-edit-orcamento') as HTMLButtonElement | null;
      await withButtonLoading(btnSave, '⏳ Salvando...', async () => {
        const dataViagemIso = (dataViagemVal.includes('/') ? formatBrDateToIso(dataViagemVal) : dataViagemVal) || dataViagemVal;

        orc.nomeCliente = nomeVal;
        orc.contato = contatoVal;
        if (orc.destino !== destinoVal) {
          orc.destino_id = selectedEditDestinoId || undefined;
          orc.destinoId = selectedEditDestinoId || undefined;
        } else if (selectedEditDestinoId) {
          orc.destino_id = selectedEditDestinoId;
          orc.destinoId = selectedEditDestinoId;
        }
        orc.destino = destinoVal;
        orc.dataViagem = dataViagemIso;
        orc.valorProposta = valorVal ? parseDoubleBr(valorVal) : undefined;
        orc.temperatura = tempVal || 'Normal';
        orc.tags = tagsVal ? tagsVal.split(',').map(t => t.trim()).filter(Boolean) : [];

        const success = await this.persistOrcamento(orc);
        if (success) {
          this.showToast('Orçamento atualizado com sucesso!', 'success');
          closeModal();
          await this.loadOrcamentos();
          this.render();
        }
      });
    });
  }

  /**
   * Abre o Modal de reatribuição "Mudar Consultor"
   */
  private openMudarConsultorModal(id: string): void {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    modalContent.innerHTML = `
      <div class="p-6">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-5">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>👤 Reatribuir Consultor Responsável</span>
          </h3>
          <button id="btn-close-modal-x" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg">&times;</button>
        </div>

        <p class="text-xs text-slate-400 dark:text-slate-400 mb-4 font-semibold">
          Selecione o novo consultor para gerenciar o orçamento de <span class="font-extrabold text-indigo-600 dark:text-indigo-400">${orc.nomeCliente}</span>.
          ${this.perfil?.role !== 'admin' ? '<br><span class="text-rose-500">Atenção: Ao reatribuir, este card sairá imediatamente da sua tela.</span>' : ''}
        </p>

        <form id="form-reatribuir-consultor" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Novo Responsável *</label>
            <select id="select-novo-consultor" required class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
              <option value="" disabled selected class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Escolha um consultor ativo...</option>
              ${this.consultores.map(c => `<option value="${c.id}" ${c.id === orc.consultorId ? 'disabled class="text-slate-400 bg-white dark:bg-slate-900"' : 'class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"'}>${c.nome} (${c.role})</option>`).join('')}
            </select>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button id="btn-cancel-modal" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center">Cancelar</button>
            <button type="submit" class="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/10 transition uppercase flex items-center justify-center">Confirmar Transferência</button>
          </div>
        </form>
      </div>
    `;

    // Fechamento de Modais
    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    const form = document.getElementById('form-reatribuir-consultor') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const novoConsultorId = (document.getElementById('select-novo-consultor') as HTMLSelectElement).value;
      if (!novoConsultorId) return;

      const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      await withButtonLoading(submitBtn, '⏳ Transferindo...', async () => {
        const novoDono = this.consultores.find(c => c.id === novoConsultorId)?.nome || 'Novo';

        orc.consultorId = novoConsultorId;
        const success = await this.persistOrcamento(orc);

        if (success) {
          this.showToast(`Orçamento transferido com sucesso para ${novoDono}!`, 'success');
          this.closeModal();
          await this.loadOrcamentos();
          this.render();
        } else {
          this.showToast('Erro ao reatribuir orçamento.', 'error');
        }
      });
    });
  }

  /**
   * Abre o Modal de Visualização de Notas e Históricos
   */
  private async openVerNotasModal(id: string): Promise<void> {
    let orc = this.orcamentos.find(o => o.id === id);

    if (!orc) {
      // 1. Tenta carregar via RPC SECURITY DEFINER (Modo Co-Piloto sem travas de RLS)
      try {
        const { data: rpcData, error: rpcErr } = await supabase.rpc('obter_orcamento_co_piloto', { p_orc_id: id });
        if (!rpcErr && rpcData) {
          const d = rpcData;
          orc = {
            id: d.id,
            consultorId: d.consultor_id || d.consultorId,
            clienteId: d.cliente_id || d.clienteId,
            cliente_id: d.cliente_id || d.clienteId,
            nomeCliente: d.nome_cliente || d.nomeCliente || d.cliente?.nome || 'Cliente',
            contato: d.contato || d.cliente?.telefone || d.cliente?.email || '',
            destino: d.destino || '',
            destino_id: d.destino_id || d.destinoId || undefined,
            destinoId: d.destino_id || d.destinoId || undefined,
            origem: d.origem || undefined,
            dataViagem: d.data_viagem || d.dataViagem || '',
            temperatura: d.temperatura || 'Frio',
            tags: d.tags || [],
            status: (d.status && String(d.status).toUpperCase() !== 'SOLICITADO') ? d.status : 'EM_ANDAMENTO',
            subStatus: d.sub_status || d.subStatus || '',
            notasNegociacao: d.notas_negociacao || d.notasNegociacao || '',
            valorProposta: d.valor_proposta !== undefined ? Number(d.valor_proposta) : (d.valorProposta !== undefined ? Number(d.valorProposta) : undefined),
            valorViagem: d.valor_viagem !== undefined && d.valor_viagem !== null ? Number(d.valor_viagem) : (d.valorViagem !== undefined ? Number(d.valorViagem) : undefined),
            documentosUrl: d.documentos_url || d.documentosUrl || [],
            codigoRef: d.codigo_ref || d.codigoRef || undefined,
            contatoRealizado: d.contato_realizado ?? d.contatoRealizado ?? false,
            contato_realizado: d.contato_realizado ?? d.contatoRealizado ?? false,
            createdAt: d.created_at || d.createdAt,
            updatedAt: d.updated_at || d.updatedAt
          };
          this.orcamentos.push(orc);
        }
      } catch (e) {
        console.warn('RPC obter_orcamento_co_piloto falhou:', e);
      }
    }

    if (!orc) {
      // 2. Consulta direta no Supabase
      try {
        const { data: d } = await supabase
          .from('orcamentos')
          .select('*, cliente:clientes(*)')
          .eq('id', id)
          .maybeSingle();
        if (d) {
          orc = {
            id: d.id,
            consultorId: d.consultor_id || d.consultorId,
            clienteId: d.cliente_id || d.clienteId,
            cliente_id: d.cliente_id || d.clienteId,
            nomeCliente: d.nome_cliente || d.nomeCliente || d.cliente?.nome || 'Cliente',
            contato: d.contato || d.cliente?.telefone || d.cliente?.email || '',
            destino: d.destino || '',
            destino_id: d.destino_id || d.destinoId || undefined,
            destinoId: d.destino_id || d.destinoId || undefined,
            origem: d.origem || undefined,
            dataViagem: d.data_viagem || d.dataViagem || '',
            temperatura: d.temperatura || 'Frio',
            tags: d.tags || [],
            status: (d.status && String(d.status).toUpperCase() !== 'SOLICITADO') ? d.status : 'EM_ANDAMENTO',
            subStatus: d.sub_status || d.subStatus || '',
            notasNegociacao: d.notas_negociacao || d.notasNegociacao || '',
            valorProposta: d.valor_proposta !== undefined ? Number(d.valor_proposta) : (d.valorProposta !== undefined ? Number(d.valorProposta) : undefined),
            valorViagem: d.valor_viagem !== undefined && d.valor_viagem !== null ? Number(d.valor_viagem) : (d.valorViagem !== undefined ? Number(d.valorViagem) : undefined),
            documentosUrl: d.documentos_url || d.documentosUrl || [],
            codigoRef: d.codigo_ref || d.codigoRef || undefined,
            contatoRealizado: d.contato_realizado ?? d.contatoRealizado ?? false,
            contato_realizado: d.contato_realizado ?? d.contatoRealizado ?? false,
            createdAt: d.created_at || d.createdAt,
            updatedAt: d.updated_at || d.updatedAt
          };
          this.orcamentos.push(orc);
        }
      } catch (e) {}
    }

    if (!orc) {
      console.warn(`Orçamento com ID ${id} não encontrado na lista atual.`);
      this.showToast(`Orçamento não encontrado ou sem permissão de acesso.`, 'error');
      return;
    }

    // Auditoria e Alerta de Atendimento Co-Piloto para Orçamentos
    const currentUserId = this.user?.id;
    const userRole = this.perfil?.role || 'consultor';
    const isOwner = orc.consultorId === currentUserId || (orc as any).consultor_id === currentUserId;
    const isCoPiloto = !isOwner && userRole !== 'admin';

    if (isCoPiloto) {
      const coPilotoNome = this.perfil?.nome || 'Consultor';
      const titular = this.consultores.find(c => c.id === orc.consultorId || c.id === (orc as any).consultor_id);
      const titularNome = titular?.nome || 'Consultor Responsável';

      const sessionKey = `paxflow-balcao-logged-orc-${id}-${currentUserId}`;
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, 'true');
        await CommentsService.registrarLogAtendimentoBalcao('orcamento', id, coPilotoNome, currentUserId || 'usr-1');

        if (orc.consultorId || (orc as any).consultor_id) {
          const { BalcaoService } = await import('../services/balcaoService');
          await BalcaoService.gerarAlertaAtendimentoBalcao(
            orc.consultorId || (orc as any).consultor_id,
            titularNome,
            orc.nomeCliente || 'Cliente',
            coPilotoNome,
            'orcamento',
            id,
            currentUserId
          );
        }
      }
    }

    this.renderModalOverlay();
    VerNotasModal.open(orc, {
      user: this.user,
      perfil: this.perfil,
      consultores: this.consultores,
      formatarDataBr: (dStr?: string) => this.formatarDataBr(dStr),
      calcularTempoAmigavel: (dataIso: string) => this.calcularTempoAmigavel(dataIso),
      closeModal: () => this.closeModal(),
      showToast: (message: string, type: 'success' | 'error') => this.showToast(message, type),
      onUpdate: async (updatedOrc) => {
        const success = await this.persistOrcamento(updatedOrc);
        if (success) {
          await this.loadOrcamentos();
          this.render();
        }
        return success;
      },
      onDelete: async (id) => {
        const success = await this.deleteOrcamento(id);
        if (success) {
          await this.loadOrcamentos();
          this.render();
        }
        return success;
      }
    });
  }


  /**
   * Renderiza a base escura dos modais com Glassmorphism
   */
  private modalDismissCleanup: (() => void) | null = null;
  private activeModalCleanup: (() => void) | null = null;
  private closeModalTimer: ReturnType<typeof setTimeout> | null = null;

  private renderModalOverlay(): void {
    const portal = document.getElementById('orcamento-modal-portal');
    if (!portal) return;

    if (this.closeModalTimer) {
      clearTimeout(this.closeModalTimer);
      this.closeModalTimer = null;
    }

    if (this.activeModalCleanup) {
      try {
        this.activeModalCleanup();
      } catch (_) {}
      this.activeModalCleanup = null;
    }

    if (this.modalDismissCleanup) {
      this.modalDismissCleanup();
      this.modalDismissCleanup = null;
    }

    portal.innerHTML = `
      <div id="modal-overlay" class="fixed inset-0 p-4 overflow-y-auto bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center opacity-0 transition-opacity duration-200">
        <div id="modal-content-container" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden transform scale-95 transition-all duration-200 flex flex-col">
          <!-- Injetado dinamicamente -->
        </div>
      </div>
    `;

    const overlayEl = document.getElementById('modal-overlay');
    if (overlayEl) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: overlayEl,
        onClose: () => this.closeModal()
      });
    }

    // Ativa animações de entrada
    setTimeout(() => {
      const overlay = document.getElementById('modal-overlay');
      const content = document.getElementById('modal-content-container');
      if (overlay && content) {
        overlay.classList.remove('opacity-0');
        overlay.classList.add('opacity-100');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
      }
    }, 10);
  }

  /**
   * Fecha os modais com animações
   */
  private closeModal(): void {
    if (this.activeModalCleanup) {
      try {
        this.activeModalCleanup();
      } catch (_) {}
      this.activeModalCleanup = null;
    }
    if (this.modalDismissCleanup) {
      this.modalDismissCleanup();
      this.modalDismissCleanup = null;
    }
    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content-container');
    if (overlay && content) {
      overlay.classList.remove('opacity-100');
      overlay.classList.add('opacity-0');
      content.classList.remove('scale-100');
      content.classList.add('scale-95');
      if (this.closeModalTimer) {
        clearTimeout(this.closeModalTimer);
      }
      this.closeModalTimer = setTimeout(() => {
        this.closeModalTimer = null;
        const portal = document.getElementById('orcamento-modal-portal');
        if (portal) portal.innerHTML = '';
      }, 200);
    }
  }

  /**
   * Exibe mensagens flutuantes (Toasts)
   */
  private showToast(message: string, type: 'success' | 'error' = 'success', err?: any): void {
    let finalMessage = message;
    if (err) {
      const translator = (window as any).traduzirErro;
      const translated = translator ? translator(err) : (err.message || err);
      if (translated && !message.includes(translated)) {
        finalMessage = `${message} Detalhes: ${translated}`;
      }
    }
    const translatedMessage = (window as any).traduzirErro ? (window as any).traduzirErro(finalMessage) : finalMessage;
    const toastId = 'paxflow-toast';
    let toast = document.getElementById(toastId);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = toastId;
      toast.className = 'fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[99999] transition-all duration-300 transform translate-y-10 opacity-0 flex items-center gap-2';
      document.body.appendChild(toast);
    }

    const isSuccess = type === 'success';
    toast.className = `fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[99999] transition-all duration-300 transform translate-y-0 opacity-100 flex items-center gap-2 ${
      isSuccess ? 'bg-emerald-600 shadow-emerald-600/20' : 'bg-rose-600 shadow-rose-600/20'
    }`;
    toast.innerHTML = `${isSuccess ? '✅' : '❌'} ${translatedMessage}`;

    const duration = isSuccess ? 3500 : 5500;
    setTimeout(() => {
      if (toast) {
        toast.className = 'fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[99999] transition-all duration-300 transform translate-y-10 opacity-0 flex items-center gap-2 pointer-events-none';
      }
    }, duration);
  }

  /**
   * Configura o Canal de Comunicação em Tempo Real do Supabase
   */
  private setupRealtimeChannel(): void {
    if (this.isFallbackMode) return;

    try {
      if (this.realtimeChannel) {
        try {
          supabase.removeChannel(this.realtimeChannel);
        } catch (e) {}
        this.realtimeChannel = null;
      }

      const channelName = `orcamentos-realtime-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      this.realtimeChannel = supabase
        .channel(channelName)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orcamentos' }, async () => {
          await this.loadOrcamentos();
          this.render();
        })
        .subscribe();
    } catch (e) {
      console.warn('Aviso: Erro ao registrar escuta do canal em tempo real para orçamentos:', e);
    }
  }

  private globalSearchListener: ((e: any) => void) | null = null;

  /**
   * Limpeza de listeners e conexões realtime ao fechar ou transicionar a página
   */
  public destroy(): void {
    this.closeModal();
    if (this.realtimeChannel) {
      try {
        supabase.removeChannel(this.realtimeChannel);
      } catch (e) {}
      this.realtimeChannel = null;
    }
    if (this.globalSearchListener) {
      window.removeEventListener('paxflow-global-search-submit', this.globalSearchListener);
      this.globalSearchListener = null;
    }
  }

  /**
   * Aplica termo de busca submetido via Caixa de Pesquisa Global
   */
  public aplicarBuscaGlobal(termo: string): void {
    this.buscaTermo = termo;
    this.salvarFiltrosSessao();
    this.render();
    const searchInput = document.getElementById('input-busca-orcamento') as HTMLInputElement;
    if (searchInput) {
      searchInput.value = termo;
    }
  }

  /**
   * Abre o Modal de "Me Lembre Depois" para agendamento de lembretes
   */
  private openLembrarDepoisModal(id: string): void {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    const hoje = new Date().toISOString().split('T')[0];

    modalContent.innerHTML = `
      <div class="p-6">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-5">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>🔔 Agendar Lembrete "Me Lembre Depois"</span>
          </h3>
          <button id="btn-close-modal-x" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg">&times;</button>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4 font-semibold">
          Defina uma data e um período para receber um alerta no seu inbox sobre o orçamento de <span class="font-extrabold text-indigo-600 dark:text-indigo-400">${orc.nomeCliente} - ${orc.destino}</span>.
        </p>

        <form id="form-lembrar-depois" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data do Alerta *</label>
            <input id="input-lembrete-data" type="text" placeholder="DD/MM/YYYY" required value="${this.formatarDataBr(hoje)}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Período *</label>
            <select id="select-lembrete-periodo" required class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
              <option value="manha" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🌅 Manhã</option>
              <option value="tarde" selected class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">☀️ Tarde</option>
              <option value="noite" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🌙 Noite</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Descrição / Motivo do Lembrete (opcional)</label>
            <textarea id="input-lembrete-descricao" rows="2" placeholder="Ex: Ligar para confirmar hotel, cobrar retorno da proposta..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm resize-none"></textarea>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button id="btn-cancel-modal" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center">Cancelar</button>
            <button type="submit" class="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/10 transition uppercase flex items-center justify-center">Agendar Alerta</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    // Auto-mask para data em formato DD/MM/YYYY
    const dataInput = document.getElementById('input-lembrete-data') as HTMLInputElement;
    dataInput?.addEventListener('input', () => {
      let v = dataInput.value.replace(/\D/g, '');
      if (v.length > 8) v = v.slice(0, 8);
      if (v.length > 4) {
        dataInput.value = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
      } else if (v.length > 2) {
        dataInput.value = `${v.slice(0, 2)}/${v.slice(2)}`;
      } else {
        dataInput.value = v;
      }
    });

    const form = document.getElementById('form-lembrar-depois') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const dataLembreteRaw = (document.getElementById('input-lembrete-data') as HTMLInputElement).value.trim();
      const periodo = (document.getElementById('select-lembrete-periodo') as HTMLSelectElement).value;
      const descricao = (document.getElementById('input-lembrete-descricao') as HTMLTextAreaElement)?.value.trim() || undefined;

      if (!dataLembreteRaw || !periodo) return;

      // Validação do formato DD/MM/YYYY
      const regexData = /^\d{2}\/\d{2}\/\d{4}$/;
      if (!regexData.test(dataLembreteRaw)) {
        showCustomAlert('Por favor, insira a data no formato DD/MM/YYYY (ex: 28/05/2026).', 'Formato de Data Inválido');
        return;
      }

      const parts = dataLembreteRaw.split('/');
      const dataLembrete = `${parts[2]}-${parts[1]}-${parts[0]}`; // Converte para YYYY-MM-DD para o banco
      const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;

      await withButtonLoading(submitBtn, '⏳ Agendando...', async () => {
        try {
          await OrcamentosService.createReminder(id, this.user.id, dataLembrete, periodo, descricao);

          this.showToast('Lembrete agendado com sucesso!', 'success');
          this.closeModal();

        } catch (err: any) {
          showCustomAlert(`Erro ao agendar lembrete:\n\n${err.message || err}`, 'Erro de Agendamento');
        }
      });
    });
  }

  private openMotivoDesistenciaModal(id: string): void {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    modalContent.innerHTML = `
      <div class="p-6">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-5">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>🚫 Motivo da Desistência</span>
          </h3>
          <button id="btn-close-modal-x" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg">&times;</button>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4 font-semibold">
          Selecione o motivo da desistência para o orçamento de <span class="font-extrabold text-indigo-600 dark:text-indigo-400">${orc.nomeCliente} - ${orc.destino}</span>:
        </p>

        <form id="form-motivo-desistencia" class="space-y-4">
          <div class="space-y-2.5">
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition">
              <input type="radio" name="motivo" value="Comprou com a concorrência" required class="text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Comprou com a concorrência</span>
            </label>

            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition">
              <input type="radio" name="motivo" value="Desistiu da compra" class="text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Desistiu da compra</span>
            </label>

            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition">
              <input type="radio" name="motivo" value="Parou de responder" class="text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Parou de responder</span>
            </label>

            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition">
              <input type="radio" name="motivo" value="Outro" id="radio-motivo-outro" class="text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Outro</span>
            </label>
          </div>

          <!-- Linha para digitação do motivo customizado (inicialmente oculta) -->
          <div id="container-motivo-customizado" class="hidden animate-card-in">
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Especifique o Motivo *</label>
            <input id="input-motivo-customizado" type="text" placeholder="Digite o motivo da desistência..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button id="btn-cancel-modal" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center">Cancelar</button>
            <button type="submit" class="h-10 px-6 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-rose-600/10 transition uppercase flex items-center justify-center">Confirmar Desistência</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    const form = document.getElementById('form-motivo-desistencia') as HTMLFormElement;
    const containerCustom = document.getElementById('container-motivo-customizado') as HTMLElement;
    const inputCustom = document.getElementById('input-motivo-customizado') as HTMLInputElement;

    // Monitora a mudança dos radios para mostrar/ocultar o campo customizado
    form.querySelectorAll('input[name="motivo"]').forEach(radio => {
      radio.addEventListener('change', () => {
        const isOutro = (radio as HTMLInputElement).value === 'Outro' && (radio as HTMLInputElement).checked;
        if (isOutro) {
          containerCustom.classList.remove('hidden');
          inputCustom.setAttribute('required', 'true');
          inputCustom.focus();
        } else {
          containerCustom.classList.add('hidden');
          inputCustom.removeAttribute('required');
          inputCustom.value = '';
        }
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const radioSelecionado = form.querySelector('input[name="motivo"]:checked') as HTMLInputElement;
      if (!radioSelecionado) return;

      let motivoFinal = radioSelecionado.value;
      if (motivoFinal === 'Outro') {
        motivoFinal = inputCustom.value.trim();
        if (!motivoFinal) {
          showCustomAlert('Por favor, especifique o motivo da desistência.', 'Motivo Requerido');
          return;
        }
      }

      const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      await withButtonLoading(submitBtn, '⏳ Registrando...', async () => {
        try {
          orc.status = 'CONCLUIDO';
          orc.subStatus = 'DESISTENCIA';

          // 1. Salvar no histórico das notas de negociação
          const timestamp = new Date().toLocaleString('pt-BR');
          const registroDesistencia = `[Desistência em ${timestamp}] Motivo: ${motivoFinal}`;
          orc.notasNegociacao = orc.notasNegociacao 
            ? `${registroDesistencia}\n----------------------------------\n${orc.notasNegociacao}`
            : registroDesistencia;

          // 2. Adicionar como tag visual no card
          const tagMotivo = `Desistência: ${motivoFinal}`;
          // Limpar tags anteriores que comecem com "Desistência:" para não duplicar
          orc.tags = orc.tags.filter(t => !t.startsWith('Desistência:'));
          orc.tags.push(tagMotivo);

          const success = await this.persistOrcamento(orc);
          if (success) {
            this.showToast('Orçamento marcado como desistência com sucesso!', 'success');
            this.closeModal();
            await this.loadOrcamentos();
            this.render();
          } else {
            throw new Error('Erro ao salvar no banco de dados.');
          }

        } catch (err: any) {
          showCustomAlert(`Erro ao registrar desistência:\n\n${err.message || err}`, 'Erro de Registro');
        }
      });
    });
  }

  private openReabrirOrcamentoModal(id: string): void {
    const orc = this.orcamentos.find(o => o.id === id);
    if (!orc) return;

    this.renderModalOverlay();
    const portal = document.getElementById('orcamento-modal-portal');
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent || !portal) return;

    modalContent.innerHTML = `
      <div class="p-6">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-5">
          <h3 class="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>🔄 Reabrir Orçamento</span>
          </h3>
          <button id="btn-close-modal-x" class="text-slate-400 hover:text-rose-500 font-bold transition text-lg">&times;</button>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4 font-semibold">
          Você está prestes a reabrir o orçamento de <strong class="text-slate-800 dark:text-slate-100">${orc.nomeCliente} - ${orc.destino}</strong>, movendo-o de volta para a etapa <strong>Em Andamento</strong>. O histórico de negociação anterior será integralmente preservado.
        </p>

        <form id="form-reabrir-orcamento" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">
              Motivo da Reabertura (Opcional)
            </label>
            <textarea id="input-motivo-reabertura" rows="3" placeholder="Ex: Cliente voltou a ter interesse na viagem, solicitou novas opções de datas..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs leading-relaxed resize-none"></textarea>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button id="btn-cancel-modal" type="button" class="h-10 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase flex items-center justify-center">Cancelar</button>
            <button type="submit" class="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-emerald-600/10 transition uppercase flex items-center justify-center gap-1.5">
              <span>Reabrir Orçamento</span> <span>🔄</span>
            </button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => this.closeModal();
    document.getElementById('btn-close-modal-x')?.addEventListener('click', closeModal);
    document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);

    const form = document.getElementById('form-reabrir-orcamento') as HTMLFormElement;
    const inputMotivo = document.getElementById('input-motivo-reabertura') as HTMLTextAreaElement;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      await withButtonLoading(submitBtn, '⏳ Confirmando...', async () => {
        const res = await OrcamentosService.reabrirOrcamento(orc.id, inputMotivo ? inputMotivo.value.trim() : '', this.perfil);
        if (res.success) {
          this.showToast('Orçamento reaberto com sucesso e movido para Em Andamento!', 'success');
          this.closeModal();
          orc.status = 'EM_ANDAMENTO';
          orc.subStatus = undefined;
          orc.contatoRealizado = false;
          orc.contato_realizado = false;
          if (res.orcamentoAtualizado?.notas_negociacao) {
            orc.notasNegociacao = res.orcamentoAtualizado.notas_negociacao;
          }
          this.render();
        }
      }).catch((err: any) => {
        showCustomAlert(`Erro ao reabrir orçamento:\n\n${err.message || err}`, 'Erro na Reabertura');
      });
    });
  }
}
export default OrcamentosPage;
