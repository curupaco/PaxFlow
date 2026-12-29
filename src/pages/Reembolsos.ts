import { supabase, getSessaoAtual } from '../services/supabase';
import { PerfilConsultor } from '../types';
import { showCustomConfirm, showPaxFlowToast } from '../services/dialog';
import { renderHelpIcon } from '../utils/helpHelper';
import { highlightMatch, debounce, escapeHtml } from '../utils/textHelper';
import { resolverLocReembolso, resolverLocsViagem } from '../utils/locHelper';
import { 
  formatStatusTratativa, 
  calculateSaldoReembolso,
  prepareReembolsoStatusPayload,
  filterReembolsosByTerm 
} from '../controllers/reembolsosController';import { ReembolsosService, ViagemOrfaReembolso } from '../services/reembolsosService';
import { SolicitarReembolsoModal } from '../components/reembolsos/SolicitarReembolsoModal';
import { EditarReembolsoModal } from '../components/reembolsos/EditarReembolsoModal';

// Injeta estilos premium e customizações para a Central de Reembolsos no DOM
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    .table-row-hover:hover {
      background-color: rgba(248, 250, 252, 0.6) !important;
      transform: translateY(-0.5px);
    }
    .dark .table-row-hover:hover {
      background-color: rgba(15, 23, 42, 0.6) !important;
    }
    .custom-scrollbar::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-scrollbar::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 4px;
    }
    .dark .custom-scrollbar::-webkit-scrollbar-thumb {
      background: #475569;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
      background: #94a3b8;
    }
    .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
      background: #64748b;
    }
  `;
  document.head.appendChild(style);
}

export class ReembolsosPage {
  private container: HTMLElement;
  private user: any = null;
  private perfil: PerfilConsultor | null = null;
  private reembolsos: any[] = [];
  private viagensOrfas: ViagemOrfaReembolso[] = [];
  private timerId: any = null;
  private buscaTermo: string = '';
  private activeStatusTab: 'todos' | 'pendente_agencia' | 'pendente_fornecedor' | 'pendente_agaxtur' | 'concluido' = 'todos';
  private activeFormaDevolucaoFilter: string = 'todas';
  private debouncedSearch: (termo: string) => void;
  private globalSearchListener: ((e: any) => void) | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.debouncedSearch = debounce((termo: string) => {
      this.buscaTermo = termo;
      this.render();
      this.iniciarSlaTimer();

      // Restaura o foco e coloca o cursor no final
      const input = document.getElementById('input-busca-reembolso') as HTMLInputElement;
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }, 300);
  }

  /**
   * Inicializa o painel de reembolsos: valida a sessão, busca registros e ativa o cronômetro SLA.
   */
  public async init(): Promise<void> {
    try {
      // 1. Validar autenticação e perfil
      const { user, perfil, error } = await getSessaoAtual();
      if (error || !user) {
        this.renderAuthError('Usuário não autenticado. Faça login para acessar.');
        return;
      }
      this.user = user;
      this.perfil = perfil;

      // 2. Buscar reembolsos
      await this.loadReembolsos();

      // 3. Renderizar a interface
      this.render();

      // 4. Iniciar o cronômetro SLA em tempo real
      this.iniciarSlaTimer();

      // 5. Ouvinte de Busca Global (Header) (render() já vincula setupEventListeners)
      if (!this.globalSearchListener) {
        this.globalSearchListener = (e: any) => {
          const termo = e.detail?.termo !== undefined ? e.detail.termo : '';
          this.aplicarBuscaGlobal(termo);
        };
        window.addEventListener('paxflow-global-search-submit', this.globalSearchListener);
      }

    } catch (err: any) {
      console.error('Erro na inicialização da Central de Reembolsos:', err);
      this.renderAuthError(`Erro interno: ${err.message}`);
    }
  }

  /**
   * Destrói instâncias ativas (limpa o cronômetro para evitar vazamento de memória)
   */
  public destroy(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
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
    this.render();
    const searchInput = document.getElementById('input-busca-reembolso') as HTMLInputElement;
    if (searchInput) {
      searchInput.value = termo;
    }
  }

  /**
   * Busca todos os reembolsos fazendo a junção com as tabelas de Viagens, Clientes e Produtos
   */
  private async loadReembolsos(): Promise<void> {
    try {
      // Consulta com junções no Supabase e busca de viagens órfãs paralelizada com Promise.all
      const queryReembolsos = supabase
        .from('reembolsos')
        .select(`
          id,
          codigo_ref,
          status,
          status_tratativa,
          valor_solicitado,
          valor_aprovado,
          valor_utilizado_pax,
          forma_devolucao,
          data_solicitacao,
          data_resolucao,
          created_at,
          observacoes_financeiras,
          consultor_solicitante_id,
          viagem_id,
          produto_viagem_id,
          viagem:viagens (
            id,
            codigo_ref,
            codigo_localizador,
            destino,
            data_ida,
            data_volta,
            status,
            consultor_id,
            cliente:clientes (id, nome, telefone, email),
            produtos:produtos_viagem (id, codigo_reserva, dados_adicionais)
          ),
          produto:produtos_viagem (id, viagem_id, tipo, fornecedor, descricao, codigo_reserva, dados_adicionais, valor_venda, status)
        `)
        .order('created_at', { ascending: false });

      const [{ data, error }, viagensOrfas] = await Promise.all([
        queryReembolsos,
        ReembolsosService.buscarViagensOrfasReembolso()
      ]);

      if (error) throw error;

      const rawData = data || [];

      // Filtro de segurança (RLS de software): Consultores normais só veem reembolsos de suas viagens ou solicitações
      if (this.perfil && this.perfil.role !== 'admin') {
        this.reembolsos = rawData.filter(r => {
          const rSolicitanteId = r.consultor_solicitante_id || (r as any).consultorSolicitanteId;
          const viagemObj = Array.isArray(r.viagem) ? r.viagem[0] : r.viagem;
          const vConsultorId = viagemObj?.consultor_id || (viagemObj as any)?.consultorId;
          return rSolicitanteId === this.user.id || vConsultorId === this.user.id;
        });
      } else {
        this.reembolsos = rawData;
      }

      // Viagens marcadas como 'reembolso_solicitado' que ainda não possuem registro na tabela 'reembolsos'
      if (this.perfil && this.perfil.role !== 'admin') {
        this.viagensOrfas = (viagensOrfas || []).filter(v => v.consultor_id === this.user?.id);
      } else {
        this.viagensOrfas = viagensOrfas || [];
      }
    } catch (err: any) {
      console.error('Erro ao carregar reembolsos do servidor:', err.message);
      this.reembolsos = [];
      this.viagensOrfas = [];
      this.showToast('Erro de conexão ao carregar os reembolsos do servidor.', 'error');
    }
  }

  /**
   * Inicia o intervalo de atualização suave para o cronômetro dos SLAs na tela (a cada 30 segundos)
   */
  private iniciarSlaTimer(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }

    this.timerId = setInterval(() => {
      if (!this.container || !this.container.isConnected) {
        this.destroy();
        return;
      }
      const timers = this.container.querySelectorAll('.sla-active-timer');
      if (timers.length === 0) return;
      timers.forEach(el => {
        const createdAtStr = el.getAttribute('data-created-at');
        if (!createdAtStr) return;

        const info = this.calculateElapsedTimeInfo(createdAtStr);
        el.textContent = `${info.dias >= 30 ? '🚨 ' : ''}${info.diffString}`;
        if (info.dias >= 30) {
          el.classList.add('animate-pulse', 'border-rose-400', 'font-black', 'text-rose-600', 'bg-rose-100/90', 'dark:bg-rose-950/70');
          el.setAttribute('title', '🚨 Atenção: Processo aguardando há mais de 30 dias!');
        }
      });
    }, 30000);
  }

  /**
   * Calcula o tempo decorrido formatado e quantidade de dias decorridos
   */
  private calculateElapsedTimeInfo(createdAtStr: string): { diffString: string; dias: number } {
    const dataAbertura = new Date(createdAtStr);
    const agora = new Date();

    const diffMs = agora.getTime() - dataAbertura.getTime();
    if (diffMs < 0) return { diffString: '0d 0h 0m', dias: 0 };

    const totalSegundos = Math.floor(diffMs / 1000);
    const dias = Math.floor(totalSegundos / 86400);
    const horas = Math.floor((totalSegundos % 86400) / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);

    return {
      diffString: `${dias}d ${horas}h ${minutos}m`,
      dias
    };
  }

  private calculateElapsedTime(createdAtStr: string): string {
    return this.calculateElapsedTimeInfo(createdAtStr).diffString;
  }

  /**
   * Associa os eventos gerais de interação direta na tabela
   */
  private setupEventListeners(): void {
    // Escuta alterações de status em todos os seletores dropdown da tabela
    const statusSelects = document.querySelectorAll('.select-status-reembolso');
    statusSelects.forEach(select => {
      select.addEventListener('change', async (e) => {
        const selectEl = e.target as HTMLSelectElement;
        const reembolsoId = selectEl.getAttribute('data-reembolso-id');
        const novoStatus = selectEl.value;

        if (!reembolsoId) return;

        try {
          const payload = prepareReembolsoStatusPayload(novoStatus);

          const { error } = await supabase
            .from('reembolsos')
            .update(payload)
            .eq('id', reembolsoId);

          if (error) throw error;

          // Atualização cirúrgica em memória (sem recarregar toda a base pela rede)
          const itemIndex = this.reembolsos.findIndex(r => r.id === reembolsoId);
          if (itemIndex >= 0) {
            this.reembolsos[itemIndex] = {
              ...this.reembolsos[itemIndex],
              ...payload
            };
          }

          this.showToast('Status da tratativa atualizado com sucesso!', 'success');

          if (formatStatusTratativa(novoStatus).key === 'concluido') {
            await this.verificarEAtualizarViagemReembolsoConcluido(reembolsoId);
          }

          // Atualiza a exibição da tabela com dados em memória
          this.render();
          this.iniciarSlaTimer();

        } catch (err: any) {
          console.error('Erro ao atualizar status do reembolso:', err);
          this.showToast('Falha ao atualizar o status no banco.', 'error', err);
          this.init();
        }
      });
    });

    // Escuta cliques nos botões de editar valores
    const editBtns = document.querySelectorAll('[data-edit-reembolso-id]');
    editBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        let target = e.target as HTMLElement;
        if (!target.hasAttribute('data-edit-reembolso-id')) {
          target = target.closest('[data-edit-reembolso-id]') as HTMLElement;
        }
        const reembolsoId = target?.getAttribute('data-edit-reembolso-id');
        if (reembolsoId) {
          const reembolso = this.reembolsos.find(r => r.id === reembolsoId);
          if (reembolso) {
            this.abrirModalEditarValores(reembolso);
          }
        }
      });
    });

    // Escuta cliques nos botões de excluir reembolso
    const deleteBtns = document.querySelectorAll('[data-delete-reembolso-id]');
    deleteBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        let target = e.target as HTMLElement;
        if (!target.hasAttribute('data-delete-reembolso-id')) {
          target = target.closest('[data-delete-reembolso-id]') as HTMLElement;
        }
        const reembolsoId = target?.getAttribute('data-delete-reembolso-id');
        if (reembolsoId) {
          await this.excluirReembolso(reembolsoId);
        }
      });
    });

    // Abas de Status com Contadores
    const tabBtns = document.querySelectorAll('.tab-reembolso-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-status-tab') as any;
        if (tab && this.activeStatusTab !== tab) {
          this.activeStatusTab = tab;
          this.render();
          this.iniciarSlaTimer();
        }
      });
    });

    // Campo de busca de reembolsos
    const searchInput = document.getElementById('input-busca-reembolso') as HTMLInputElement;
    searchInput?.addEventListener('input', (e) => {
      this.debouncedSearch((e.target as HTMLInputElement).value);
    });

    document.getElementById('btn-limpar-busca-reembolso')?.addEventListener('click', () => {
      this.buscaTermo = '';
      this.render();
      this.iniciarSlaTimer();
    });

    document.getElementById('btn-empty-limpar-reembolsos')?.addEventListener('click', () => {
      this.buscaTermo = '';
      this.activeStatusTab = 'todos';
      this.activeFormaDevolucaoFilter = 'todas';
      this.render();
      this.iniciarSlaTimer();
    });

    // Filtro por Forma de Devolução
    const formaSelect = document.getElementById('select-filtro-forma-devolucao') as HTMLSelectElement;
    formaSelect?.addEventListener('change', () => {
      this.activeFormaDevolucaoFilter = formaSelect.value;
      this.render();
      this.iniciarSlaTimer();
    });

    // Regularização de viagens com Reembolso Solicitado sem registro
    const regularizarBtns = document.querySelectorAll('[data-regularizar-viagem-id]');
    regularizarBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tripId = btn.getAttribute('data-regularizar-viagem-id');
        if (!tripId) return;

        const viagemOrfa = this.viagensOrfas.find(v => v.id === tripId);
        if (!viagemOrfa) return;

        SolicitarReembolsoModal.abrir({
          viagemId: viagemOrfa.id,
          viagemDescricao: `${viagemOrfa.destino || 'Viagem'} • ${viagemOrfa.cliente?.nome || ''}`,
          produtos: viagemOrfa.produtos || [],
          user: this.user,
          showToast: (msg, type, err) => this.showToast(msg, type, err),
          onSucesso: async () => {
            await this.init();
          }
        });
      });
    });
  }

  /**
   * Abre modal para edição completa de valores (Produto, Solicitado, Aprovado, Utilizado Pax) e Status da Tratativa
   */
  private abrirModalEditarValores(r: any): void {
    EditarReembolsoModal.abrir({
      reembolso: r,
      showToast: (msg, type, err) => this.showToast(msg, type, err),
      onSucesso: async (novoStatusTratativa, dadosAtualizados) => {
        if (formatStatusTratativa(novoStatusTratativa).key === 'concluido') {
          await this.verificarEAtualizarViagemReembolsoConcluido(r.id);
        }
        // Atualização cirúrgica em memória
        const itemIndex = this.reembolsos.findIndex(item => item.id === r.id);
        if (itemIndex >= 0) {
          this.reembolsos[itemIndex] = {
            ...this.reembolsos[itemIndex],
            status_tratativa: novoStatusTratativa,
            ...(dadosAtualizados || {})
          };
        }
        this.render();
        this.iniciarSlaTimer();
      }
    });
  }

  /**
   * Verifica se a viagem estava com status 'reembolso_solicitado' e, ao concluir o último
   * reembolso pendente, oferece ao operador a opção de atualizar a viagem para 'cancelada'.
   */
  private async verificarEAtualizarViagemReembolsoConcluido(reembolsoId: string): Promise<void> {
    try {
      const reembolso = this.reembolsos.find(r => r.id === reembolsoId);
      if (!reembolso || !reembolso.viagem_id) return;

      const viagemId = reembolso.viagem_id;
      const viagemStatus = reembolso.viagem?.status;

      if (viagemStatus !== 'reembolso_solicitado') return;

      // Verifica se existem outros reembolsos pendentes para essa mesma viagem
      const outrosPendentes = this.reembolsos.filter(r => 
        r.viagem_id === viagemId && 
        r.id !== reembolsoId && 
        formatStatusTratativa(r.status_tratativa || r.status).key !== 'concluido'
      );

      if (outrosPendentes.length === 0) {
        const confirmar = await showCustomConfirm(
          'Este era o último reembolso pendente desta viagem. Deseja atualizar o status da viagem de "Reembolso Solicitado" para "Cancelada" para concluir o ciclo?',
          'Atualizar Status da Viagem',
          { isDestructive: false, confirmText: 'Atualizar para Cancelada', cancelText: 'Manter Como Está' }
        );

        if (confirmar) {
          const { error } = await supabase
            .from('viagens')
            .update({ status: 'cancelada' })
            .eq('id', viagemId);

          if (!error) {
            this.showToast('Viagem atualizada para Cancelada com sucesso!', 'success');
          }
        }
      }
    } catch (e) {
      console.warn('Aviso ao verificar status da viagem pós-conclusão de reembolso:', e);
    }
  }

  /**
   * Deleta um processo de reembolso permanentemente (apenas Admins)
   */
  private async excluirReembolso(id: string): Promise<void> {
    const confirm = await showCustomConfirm(
      'Deseja realmente excluir permanentemente este processo de reembolso? Esta ação não pode ser desfeita.',
      'Excluir Reembolso'
    );
    if (!confirm) return;

    try {
      const resultado = await ReembolsosService.excluirReembolso(id);

      if (!resultado.sucesso) {
        throw resultado.error || new Error('Falha ao excluir reembolso.');
      }

      this.showToast('Reembolso excluído com sucesso!', 'success');
      this.reembolsos = this.reembolsos.filter(r => r.id !== id);
      this.render();
      this.iniciarSlaTimer();
    } catch (err: any) {
      console.error('Erro ao excluir reembolso:', err);
      this.showToast('Erro ao excluir reembolso.', 'error', err);
    }
  }

  /**
   * Exibe tela de carregamento (Skeleton loader)
   */
  private renderLoading(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 p-8 flex flex-col items-center justify-center space-y-4">
        <div class="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-slate-500 font-semibold animate-pulse">Carregando central de reembolsos...</p>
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
          <h2 class="text-xl font-bold text-slate-800 mb-2">Acesso Negado</h2>
          <p class="text-slate-500 text-sm mb-6">${msg}</p>
        </div>
      </div>
    `;
  }

  /**
   * Exibe mensagens flutuantes (Toasts)
   */
  private showToast(message: string, type: 'success' | 'error' = 'success', err?: any): void {
    showPaxFlowToast(message, type, err);
  }

  /**
   * Renderiza a página da central de reembolsos
   */
  private render(): void {
    // Cálculos de contagem por aba de status de tratativa
    const totalCount = this.reembolsos.length;
    const agenciaCount = this.reembolsos.filter(r => formatStatusTratativa(r.status_tratativa || r.status).key === 'pendente_agencia').length;
    const fornecedorCount = this.reembolsos.filter(r => formatStatusTratativa(r.status_tratativa || r.status).key === 'pendente_fornecedor').length;
    const agaxturCount = this.reembolsos.filter(r => formatStatusTratativa(r.status_tratativa || r.status).key === 'pendente_agaxtur').length;
    const concluidoCount = this.reembolsos.filter(r => formatStatusTratativa(r.status_tratativa || r.status).key === 'concluido').length;

    // Filtra por aba ativa
    let filtradosPorAba = this.reembolsos;
    if (this.activeStatusTab !== 'todos') {
      filtradosPorAba = this.reembolsos.filter(r => formatStatusTratativa(r.status_tratativa || r.status).key === this.activeStatusTab);
    }

    // Aplica busca multicritério e filtro de forma de devolução
    const filtrados = filterReembolsosByTerm(filtradosPorAba, this.buscaTermo, this.activeFormaDevolucaoFilter);

    // Cálculos de totais financeiros
    const totalReembolsos = this.reembolsos.length;
    const somaTotalSolicitado = this.reembolsos.reduce((acc, r) => acc + Number(r.valor_solicitado || 0), 0);
    const somaTotalAprovado = this.reembolsos.reduce((acc, r) => acc + Number(r.valor_aprovado || 0), 0);
    const somaTotalUtilizado = this.reembolsos.reduce((acc, r) => acc + Number(r.valor_utilizado_pax || 0), 0);

    const formatarData = (dStr: string) => {
      if (!dStr) return '';
      const dataApenas = dStr.includes('T') ? dStr.split('T')[0] : dStr.split(' ')[0];
      const parts = dataApenas.split('-');
      if (parts.length !== 3) return dStr;
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    };

    const renderTabClass = (tabName: string) => {
      const isActive = this.activeStatusTab === tabName;
      if (isActive) {
        return 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 font-black';
      }
      return 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 font-bold border border-slate-200 dark:border-slate-700';
    };

    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
        
        <header class="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 relative z-10 px-6 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-colors duration-200">
          <div class="flex items-center gap-3">
            <img src="/logo.svg" alt="PaxFlow Logo" class="h-10 w-auto object-contain md:hidden" />
            <div>
              <h1 class="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-1.5">
                Reembolsos ${renderHelpIcon('fluxo-reembolso-completo')}
              </h1>
              <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">Controle de Cancelamentos, Acompanhamento Financeiro e Tratativas</p>
            </div>
          </div>
        </header>

        <main class="flex-1 p-3.5 sm:p-6 flex flex-col gap-4 sm:gap-6">
          
          <!-- Alerta de Viagens Órfãs de Reembolso -->
          ${this.viagensOrfas.length > 0 ? `
            <div class="bg-amber-500/10 border border-amber-500/30 dark:bg-amber-950/30 dark:border-amber-900/60 p-4 sm:p-5 rounded-2xl shadow-sm space-y-3">
              <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-2.5">
                  <span class="p-2 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl text-lg">⚠️</span>
                  <div>
                    <h3 class="text-sm font-black text-amber-900 dark:text-amber-200">
                      Regularização Pendente: ${this.viagensOrfas.length} Viagem(ns) com status "Reembolso Solicitado" sem Ficha Detalhada
                    </h3>
                    <p class="text-xs text-amber-700/80 dark:text-amber-400/80 font-medium">
                      Estas viagens foram marcadas com reembolso solicitado, mas ainda não possuem produtos vinculados na Central de Reembolsos.
                    </p>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                ${this.viagensOrfas.map(v => {
                  const locOrfa = resolverLocsViagem(v);
                  return `
                  <div class="bg-white/80 dark:bg-slate-900/80 border border-amber-200/80 dark:border-amber-900/40 p-3.5 rounded-xl flex items-center justify-between gap-3">
                    <div class="overflow-hidden">
                      <span class="font-mono text-[10px] font-black text-amber-700 dark:text-amber-400 bg-amber-100/60 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                        ${v.codigo_ref || 'VIA'} ${locOrfa ? `• ${locOrfa}` : ''}
                      </span>
                      <strong class="block text-xs font-bold text-slate-800 dark:text-slate-100 truncate mt-1">
                        ${v.destino || 'Destino não informado'}
                      </strong>
                      <span class="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        ${v.cliente?.nome || 'Cliente não vinculado'}
                      </span>
                    </div>
                    <button type="button" data-regularizar-viagem-id="${v.id}" class="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-[11px] rounded-lg shadow-sm transition uppercase whitespace-nowrap shrink-0">
                      💸 Abrir Ficha
                    </button>
                  </div>
                `; }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Cards de Métricas Premium -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 ${this.buscaTermo?.trim() ? 'hidden md:grid' : ''}">
            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span class="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Total de Processos</span>
                <span class="text-2xl font-black text-slate-800 dark:text-slate-200">${totalReembolsos}</span>
              </div>
              <span class="w-10 h-10 bg-indigo-50 dark:bg-indigo-950/45 text-indigo-500 dark:text-indigo-400 rounded-2xl text-base font-extrabold flex items-center justify-center shrink-0">📋</span>
            </div>

            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span class="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Pendente Ação Agência</span>
                <span class="text-2xl font-black text-amber-600 dark:text-amber-400">${agenciaCount}</span>
              </div>
              <span class="w-10 h-10 bg-amber-50 dark:bg-amber-950/45 text-amber-500 dark:text-amber-400 rounded-2xl text-base font-extrabold flex items-center justify-center shrink-0">🏢</span>
            </div>

            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span class="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Fornecedor / Agaxtur</span>
                <span class="text-2xl font-black text-blue-600 dark:text-blue-400">${fornecedorCount + agaxturCount}</span>
              </div>
              <span class="w-10 h-10 bg-blue-50 dark:bg-blue-950/45 text-blue-500 dark:text-blue-400 rounded-2xl text-base font-extrabold flex items-center justify-center shrink-0">✈️</span>
            </div>

            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span class="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Valor Aprovado Total</span>
                <span class="text-xl font-black text-emerald-600 dark:text-emerald-400">R$ ${somaTotalAprovado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span class="block text-[9px] text-slate-400 font-semibold mt-0.5">Utilizado: R$ ${somaTotalUtilizado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <span class="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-emerald-400 rounded-2xl text-base font-extrabold flex items-center justify-center shrink-0">💰</span>
            </div>
          </div>

          <!-- Barra de Abas de Status e Busca -->
          <div class="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            
            <!-- Abas Superiores com os 4 Status da Tratativa -->
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 custom-scrollbar">
              <button type="button" data-status-tab="todos" class="tab-reembolso-btn h-[42px] px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap ${renderTabClass('todos')}">
                <span>Todos</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-black ${this.activeStatusTab === 'todos' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}">${totalCount}</span>
              </button>

              <button type="button" data-status-tab="pendente_agencia" class="tab-reembolso-btn h-[42px] px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap ${renderTabClass('pendente_agencia')}">
                <span>🏢 Ação Agência</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-black ${this.activeStatusTab === 'pendente_agencia' ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'}">${agenciaCount}</span>
              </button>

              <button type="button" data-status-tab="pendente_fornecedor" class="tab-reembolso-btn h-[42px] px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap ${renderTabClass('pendente_fornecedor')}">
                <span>✈️ Ação Fornecedor</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-black ${this.activeStatusTab === 'pendente_fornecedor' ? 'bg-white/20 text-white' : 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'}">${fornecedorCount}</span>
              </button>

              <button type="button" data-status-tab="pendente_agaxtur" class="tab-reembolso-btn h-[42px] px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap ${renderTabClass('pendente_agaxtur')}">
                <span>🌐 Ação Agaxtur</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-black ${this.activeStatusTab === 'pendente_agaxtur' ? 'bg-white/20 text-white' : 'bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'}">${agaxturCount}</span>
              </button>

              <button type="button" data-status-tab="concluido" class="tab-reembolso-btn h-[42px] px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap ${renderTabClass('concluido')}">
                <span>✅ Concluídos</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-black ${this.activeStatusTab === 'concluido' ? 'bg-white/20 text-white' : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'}">${concluidoCount}</span>
              </button>
            </div>

            <!-- Controles: Filtro de Devolução e Busca em Tempo Real -->
            <div class="flex items-center gap-2.5 w-full md:w-auto">
              <!-- Filtro de Forma de Devolução -->
              <div class="shrink-0">
                <select id="select-filtro-forma-devolucao" class="h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-xs transition">
                  <option value="todas" ${this.activeFormaDevolucaoFilter === 'todas' ? 'selected' : ''}>Todas as Formas</option>
                  <option value="Cartão" ${this.activeFormaDevolucaoFilter === 'Cartão' ? 'selected' : ''}>💳 Estorno Cartão</option>
                  <option value="Pix" ${this.activeFormaDevolucaoFilter === 'Pix' ? 'selected' : ''}>⚡ Pix / Transferência</option>
                  <option value="Voucher" ${this.activeFormaDevolucaoFilter === 'Voucher' ? 'selected' : ''}>🎟️ Carta / Voucher</option>
                  <option value="Outro" ${this.activeFormaDevolucaoFilter === 'Outro' ? 'selected' : ''}>📝 Outro</option>
                </select>
              </div>

              <!-- Campo de Busca em Tempo Real -->
              <div class="relative w-full md:w-72 shrink-0">
                <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input id="input-busca-reembolso" type="text" placeholder="Pesquisar viagem, ID, produto, cliente, status..." value="${escapeHtml(this.buscaTermo)}" class="h-[42px] w-full text-xs font-semibold pl-10 pr-9 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition flex items-center" />
                ${this.buscaTermo ? `<button id="btn-limpar-busca-reembolso" type="button" title="Limpar busca" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-rose-500 font-black text-xs cursor-pointer">✕</button>` : ''}
              </div>
            </div>

          </div>

          <!-- Tabela de Reembolsos -->
          <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div class="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/40 dark:bg-slate-900/40">
              <h2 class="text-sm font-black text-slate-700 dark:text-slate-300 tracking-wider uppercase flex items-center gap-1.5">Fila de Reembolsos e Tratativas ${renderHelpIcon('status-reembolso')}</h2>
              <span class="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 font-extrabold text-[10px] rounded border border-indigo-100 dark:border-indigo-900/40 uppercase tracking-wider">
                ${filtrados.length} de ${totalReembolsos} solicitações
              </span>
            </div>

            ${filtrados.length === 0 ? `
              <div class="p-12 text-center space-y-3">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 text-2xl flex items-center justify-center mx-auto shadow-xs border border-slate-200/50 dark:border-slate-700/50">
                  💸
                </div>
                <h3 class="text-sm font-extrabold text-slate-700 dark:text-slate-300">Nenhum reembolso encontrado</h3>
                <p class="text-xs text-slate-400 dark:text-slate-400 font-medium max-w-sm mx-auto">Não encontramos nenhuma solicitação correspondente ao termo ou filtro selecionado.</p>
                <div class="pt-1 flex justify-center">
                  ${(this.buscaTermo || this.activeStatusTab !== 'todos' || this.activeFormaDevolucaoFilter !== 'todas') ? `
                    <button id="btn-empty-limpar-reembolsos" type="button" class="h-[42px] px-4 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-extrabold text-xs uppercase tracking-wider rounded-xl border border-indigo-200 dark:border-indigo-800 transition cursor-pointer">
                      Limpar filtros
                    </button>
                  ` : `
                    <a href="#dashboard" class="h-[42px] px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md shadow-indigo-600/15 transition active:scale-95 cursor-pointer inline-flex items-center gap-1.5">
                      <span>✈️</span><span>Ir para Viagens</span>
                    </a>
                  `}
                </div>
              </div>
            ` : `
              <!-- Mobile View: Cards -->
              <div class="block md:hidden p-3.5 sm:p-4 space-y-3.5">
                ${filtrados.map(r => this.renderMobileCard(r)).join('')}
              </div>

              <!-- Desktop View: Table com cabeçalho congelado -->
              <div class="hidden md:block overflow-x-auto overflow-y-auto max-h-[650px] custom-scrollbar scroll-indicator-fade relative">
                <table class="w-full text-left border-collapse min-w-[960px]">
                  <thead class="sticky top-0 z-20 bg-slate-50 dark:bg-slate-950 shadow-xs">
                    <tr class="bg-slate-50 dark:bg-slate-950 text-[9px] text-slate-400 dark:text-slate-400 font-black uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                      <th class="py-3 px-4">ID Reembolso</th>
                      <th class="py-3 px-4">Viagem / Localizador</th>
                      <th class="py-3 px-4">Passageiro</th>
                      <th class="py-3 px-4">Produto</th>
                      <th class="py-3 px-4">Valor Produto</th>
                      <th class="py-3 px-4">Valores (Sol. / Aprov. / Util.)</th>
                      <th class="py-3 px-4">SLA Cronômetro</th>
                      <th class="py-3 px-4 text-center whitespace-nowrap">Status da Tratativa</th>
                      <th class="py-3 px-4 w-32 text-center whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300 font-semibold bg-white/50 dark:bg-slate-900/30">
                    ${filtrados.map(r => {
                      const idReembolsoCurto = r.codigo_ref || r.codigoRef || `#RMB-${r.id.slice(0, 6).toUpperCase()}`;
                      const dataAberturaStr = r.created_at || r.created_at_time;
                      const tratativaInfo = formatStatusTratativa(r.status_tratativa || r.status);
                      const isConcluido = tratativaInfo.key === 'concluido';
                      const diasPassados = dataAberturaStr ? Math.floor((Date.now() - new Date(dataAberturaStr).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                      const ehSlaCritico = !isConcluido && diasPassados >= 30;

                      const valorProduto = Number(r.valor_produto || r.produto?.valor || r.produto?.valor_venda || 0);
                      const valorSol = Number(r.valor_solicitado || 0);
                      const valorAprov = Number(r.valor_aprovado || 0);
                      const valorUtil = Number(r.valor_utilizado_pax || 0);
                      const saldo = calculateSaldoReembolso(valorAprov, valorUtil);

                      return `
                        <tr class="table-row-hover transition duration-150">
                          <!-- ID Reembolso -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            <span class="inline-block px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-black text-xs rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                              ${highlightMatch(idReembolsoCurto, this.buscaTermo)}
                            </span>
                          </td>

                          <!-- Viagem / Localizador -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            <a href="#dashboard${(r.viagem_id || r.viagem?.id) ? `?viagem=${r.viagem_id || r.viagem?.id}` : ''}" class="group block hover:text-indigo-600 dark:hover:text-indigo-400 transition" title="Abrir viagem no Painel de Viagens">
                              <span class="block text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 font-bold">✈️ ${highlightMatch(r.viagem?.destino || 'Sem Destino', this.buscaTermo)}</span>
                              <div class="flex items-center gap-1.5 mt-0.5">
                                ${(r.viagem?.codigo_ref || r.viagem?.codigoRef) ? `
                                  <span class="inline-block px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-mono font-bold text-[9px] rounded uppercase border border-indigo-200/40 dark:border-indigo-800">
                                    ${highlightMatch(r.viagem?.codigo_ref || r.viagem?.codigoRef, this.buscaTermo)}
                                  </span>
                                ` : ''}
                                <span class="inline-block px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-extrabold text-[9px] rounded uppercase border border-slate-200/50 dark:border-slate-800">
                                  LOC: ${highlightMatch(resolverLocReembolso(r) || 'S/ LOC', this.buscaTermo)}
                                </span>
                              </div>
                            </a>
                          </td>

                          <!-- Passageiro -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            <span class="block text-slate-800 dark:text-slate-100 font-bold">
                              ${highlightMatch(r.viagem?.cliente?.nome || 'Cliente Desconhecido', this.buscaTermo)}
                            </span>
                            <span class="block text-[10px] text-slate-400 font-semibold">${r.viagem?.cliente?.email || 'Sem e-mail'}</span>
                          </td>
                          
                          <!-- Produto -->
                          <td class="py-3 px-4">
                            <span class="block text-slate-700 dark:text-slate-200 font-bold">[${(r.produto?.tipo || 'outro').toUpperCase()}] ${highlightMatch(r.produto?.fornecedor || '', this.buscaTermo)}</span>
                            <span class="block text-[11px] text-slate-400 font-medium truncate max-w-[160px]" title="${r.produto?.descricao || ''}">${highlightMatch(r.produto?.descricao || 'Sem descrição', this.buscaTermo)}</span>
                            ${(r.forma_devolucao || r.formaDevolucao) ? `
                              <span class="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700/50">
                                💳 ${r.forma_devolucao || r.formaDevolucao}
                              </span>
                            ` : ''}
                          </td>

                          <!-- Valor do Produto -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            <span class="text-slate-700 dark:text-slate-300 font-mono font-bold">
                              R$ ${valorProduto.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>

                          <!-- Valores: Solicitado / Aprovado / Utilizado -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            <div class="space-y-0.5 text-[11px]">
                              <div class="flex items-center gap-1.5">
                                <span class="text-[9px] font-bold uppercase text-slate-400">Sol:</span>
                                <strong class="text-indigo-600 dark:text-indigo-400 font-mono">R$ ${valorSol.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                              </div>
                              <div class="flex items-center gap-1.5">
                                <span class="text-[9px] font-bold uppercase text-slate-400">Apr:</span>
                                <strong class="text-emerald-600 dark:text-emerald-400 font-mono">R$ ${valorAprov.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                              </div>
                              <div class="flex items-center gap-1.5">
                                <span class="text-[9px] font-bold uppercase text-slate-400">Pax:</span>
                                <strong class="text-purple-600 dark:text-purple-400 font-mono">R$ ${valorUtil.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                                ${saldo > 0 ? `<span class="text-[9px] px-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 rounded font-black border border-amber-200/50">Saldo: R$ ${saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
                              </div>
                            </div>
                          </td>

                          <!-- SLA Cronômetro -->
                          <td class="py-3 px-4 whitespace-nowrap">
                            ${isConcluido ? `
                              <span class="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-400 font-extrabold text-[10px] rounded-lg border border-emerald-100 dark:border-emerald-900/40">
                                ✅ Concluído em ${formatarData(r.data_resolucao)}
                              </span>
                            ` : `
                              <span class="sla-active-timer text-xs font-mono tabular-nums px-2.5 py-1 rounded-xl inline-flex items-center gap-1 ${
                                ehSlaCritico 
                                  ? 'animate-pulse font-black text-rose-600 dark:text-rose-400 bg-rose-100/90 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 shadow-2xs' 
                                  : 'font-extrabold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60'
                              }" data-created-at="${dataAberturaStr}">
                                ${ehSlaCritico ? '🚨 ' : ''}${dataAberturaStr ? this.calculateElapsedTime(dataAberturaStr) : '—'}
                              </span>
                            `}
                          </td>

                          <!-- Status da Tratativa -->
                          <td class="py-3 px-4 text-center whitespace-nowrap">
                            <select data-reembolso-id="${r.id}" class="select-status-reembolso h-[38px] px-3 py-1 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer shadow-xs min-w-[210px]">
                              <option value="pendente_agencia" ${tratativaInfo.key === 'pendente_agencia' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🏢 Reembolso pendente ação agência</option>
                              <option value="pendente_fornecedor" ${tratativaInfo.key === 'pendente_fornecedor' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">✈️ Reembolso pendente ação fornecedor</option>
                              <option value="pendente_agaxtur" ${tratativaInfo.key === 'pendente_agaxtur' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🌐 Reembolso pendente ação Agaxtur</option>
                              <option value="concluido" ${tratativaInfo.key === 'concluido' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">✅ Reembolso concluido</option>
                            </select>
                          </td>

                          <!-- Ações -->
                          <td class="py-3 px-4 w-32 text-center whitespace-nowrap">
                            <div class="flex items-center justify-center gap-1">
                              <button data-edit-reembolso-id="${r.id}" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 transition text-xs font-bold shadow-xs cursor-pointer" title="Editar Valores e Detalhes">
                                ✏️ Valores
                              </button>
                              ${this.perfil?.role === 'admin' ? `
                                <button data-delete-reembolso-id="${r.id}" class="h-7 w-7 inline-flex items-center justify-center bg-slate-50 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl border border-slate-200/60 dark:border-slate-700/60 transition text-xs shadow-xs cursor-pointer" title="Excluir Reembolso">
                                  🗑️
                                </button>
                              ` : ''}
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </main>
      </div>
    `;

    // Re-associa ouvintes após renderização
    this.setupEventListeners();
  }

  /**
   * Renderiza um card individual de reembolso para exibição em dispositivos móveis
   */
  private renderMobileCard(r: any): string {
    const idReembolsoCurto = r.codigo_ref || r.codigoRef || `#RMB-${r.id.slice(0, 6).toUpperCase()}`;
    const tratativaInfo = formatStatusTratativa(r.status_tratativa || r.status);
    const isConcluido = tratativaInfo.key === 'concluido';
    const dataAberturaStr = r.created_at || r.created_at_time;
    
    const valorProduto = Number(r.valor_produto || r.produto?.valor || r.produto?.valor_venda || 0);
    const valorSol = Number(r.valor_solicitado || 0);
    const valorAprov = Number(r.valor_aprovado || 0);
    const valorUtil = Number(r.valor_utilizado_pax || 0);
    const saldo = calculateSaldoReembolso(valorAprov, valorUtil);

    return `
      <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3.5">
        <!-- Header: Client & ID Info -->
        <div class="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
          <div class="space-y-1">
            <span class="inline-block px-1.5 py-0.5 rounded font-mono text-[9px] font-black bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/40">
              ${idReembolsoCurto}
            </span>
            <span class="block text-slate-800 dark:text-slate-200 font-bold">
              ${highlightMatch(r.viagem?.cliente?.nome || 'Cliente Desconhecido', this.buscaTermo)}
            </span>
            <span class="block text-[10px] text-slate-400 font-semibold">${r.viagem?.cliente?.email || 'Sem e-mail'}</span>
          </div>
          <div>
            <span class="inline-block px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${tratativaInfo.badgeClass}">
              ${tratativaInfo.icon} ${tratativaInfo.label}
            </span>
          </div>
        </div>

        <!-- Body: Travel + Product details -->
        <div class="grid grid-cols-2 gap-3 text-xs">
          <div class="space-y-1">
            <span class="block text-[8px] font-black text-slate-400 uppercase tracking-wider">Viagem & LOC</span>
            <span class="block text-slate-800 dark:text-slate-200 font-bold">✈️ ${highlightMatch(r.viagem?.destino || 'Sem Destino', this.buscaTermo)}</span>
            <div class="flex items-center gap-1 mt-0.5">
              ${(r.viagem?.codigo_ref || r.viagem?.codigoRef) ? `
                <span class="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-mono font-bold text-[9px] rounded uppercase border border-indigo-200/40">
                  ${r.viagem?.codigo_ref || r.viagem?.codigoRef}
                </span>
              ` : ''}
              <span class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 font-extrabold text-[9px] rounded uppercase">
                LOC: ${highlightMatch(resolverLocReembolso(r) || 'S/ LOC', this.buscaTermo)}
              </span>
            </div>
          </div>
          <div class="space-y-1">
            <span class="block text-[8px] font-black text-slate-400 uppercase tracking-wider">Produto</span>
            <span class="block text-slate-700 dark:text-slate-300 font-bold">[${(r.produto?.tipo || 'outro').toUpperCase()}] ${r.produto?.fornecedor || ''}</span>
            <span class="block text-[10px] text-slate-400 truncate">${r.produto?.descricao || 'Sem descrição'}</span>
            ${(r.forma_devolucao || r.formaDevolucao) ? `
              <span class="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700/50">
                💳 ${r.forma_devolucao || r.formaDevolucao}
              </span>
            ` : ''}
          </div>
        </div>

        <!-- Row: Financial tracking -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span class="block text-[8px] font-black text-slate-400 uppercase">Valor Produto</span>
            <strong class="text-slate-700 dark:text-slate-300 font-mono text-xs">R$ ${valorProduto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div>
            <span class="block text-[8px] font-black text-slate-400 uppercase">Solicitado</span>
            <strong class="text-indigo-600 dark:text-indigo-400 font-mono text-xs">R$ ${valorSol.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div>
            <span class="block text-[8px] font-black text-slate-400 uppercase">Aprovado</span>
            <strong class="text-emerald-600 dark:text-emerald-400 font-mono text-xs">R$ ${valorAprov.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div>
            <span class="block text-[8px] font-black text-slate-400 uppercase">Utilizado Pax</span>
            <strong class="text-purple-600 dark:text-purple-400 font-mono text-xs">R$ ${valorUtil.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>

        <!-- Action Section: Tratativa Rápida e Botões -->
        <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label class="block text-[9px] font-black uppercase text-slate-400 mb-1">Status da Tratativa:</label>
            <select data-reembolso-id="${r.id}" class="select-status-reembolso w-full h-8 px-2.5 py-1 border border-slate-200/80 dark:border-slate-700 rounded-lg text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer shadow-xs">
              <option value="pendente_agencia" ${tratativaInfo.key === 'pendente_agencia' ? 'selected' : ''}>🏢 Reembolso pendente ação agência</option>
              <option value="pendente_fornecedor" ${tratativaInfo.key === 'pendente_fornecedor' ? 'selected' : ''}>✈️ Reembolso pendente ação fornecedor</option>
              <option value="pendente_agaxtur" ${tratativaInfo.key === 'pendente_agaxtur' ? 'selected' : ''}>🌐 Reembolso pendente ação Agaxtur</option>
              <option value="concluido" ${tratativaInfo.key === 'concluido' ? 'selected' : ''}>✅ Reembolso concluido</option>
            </select>
          </div>

          <div class="flex items-center justify-between gap-2 pt-1">
            <button data-edit-reembolso-id="${r.id}" class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-xl border border-indigo-200/80 transition flex items-center gap-1">
              ✏️ Editar Valores
            </button>
            ${this.perfil?.role === 'admin' ? `
              <button data-delete-reembolso-id="${r.id}" class="p-2 bg-rose-50 hover:bg-rose-100 dark:bg-slate-800 text-rose-600 rounded-xl border border-rose-100 dark:border-rose-900/40 transition text-xs" title="Excluir Reembolso">
                🗑️
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }
}
export default ReembolsosPage;
