import { supabase, getSessaoAtual } from '../services/supabase';
import { TipoProduto, CampoAdicional, MetaPeriodo, OrigemLead } from '../types';
import { showCustomAlert, showCustomConfirm } from '../services/dialog';
import { MetasService } from '../services/metasService';
import { BADGE_DEFINITIONS } from '../services/gamification';
import { parseBrFloat } from '../services/csvImporter';
import { renderHelpIcon } from '../utils/helpHelper';
import { attachModalDismiss, withButtonLoading } from '../utils/modalHelper';
import { attachCurrencyMask, formatBrDateToIso, formatIsoDateToBr } from '../utils/masks';
import { ORIGENS_LEAD_PADRAO, sanitizarOrigemLead, verificarOrigemEmUso } from '../controllers/cadastrosController';

export class CadastrosPage {
  private container: HTMLElement;
  private user: any = null;
  private perfil: any = null;
  private tiposProduto: TipoProduto[] = [];
  
  // Gestão de Abas
  private activeTab: 'tipos' | 'destinos' | 'formas' | 'campanhas' | 'templates' | 'metas' | 'origens' = 'tipos';
  private formDirty: boolean = false;
  private modalDismissCleanup: (() => void) | null = null;

  // Estado para formulário de cadastro/edição de Tipos
  private editandoTipoId: string | null = null;
  private camposAdicionaisEmEdicao: CampoAdicional[] = [];

  // Estado para Gestão de Destinos
  private destinos: any[] = [];
  private editandoDestinoId: string | null = null;
  private buscaDestinoTermo: string = '';

  // Estado para Gestão de Formas de Recebimento
  private formasRecebimento: any[] = [];
  private editandoFormaId: string | null = null;
  private selectedIconForma: string = '💵';
  private iconesFormaDisponiveis: string[] = ['💵', '💳', '🏦', '📱', '💰', '🪙', '🧾', '🔌', '⚡', '🔐'];

  // Estado para Gestão de Origens de Lead
  private origensLead: OrigemLead[] = [];
  private editandoOrigemId: string | null = null;
  private selectedIconOrigem: string = '📣';
  private iconesOrigemDisponiveis: string[] = ['📣', '📱', '📸', '🤝', '🔍', '🌐', '🏬', '💬', '👥', '🎯', '✉️', '🚀', '💡', '📞', '🎟️'];

  // Estados migrados para Campanhas, Metas e Templates
  private campaigns: any[] = [];
  private templates: any[] = [];
  private metas: MetaPeriodo[] = [];

  constructor(container: HTMLElement) {
    this.container = container;
  }

  /**
   * Inicializa a página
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

      // 2. Apenas administradores
      if (!this.perfil || this.perfil.role !== 'admin') {
        this.renderAcessoNegado();
        return;
      }

      // 3. Buscar dados
      await Promise.all([
        this.loadTiposProduto(),
        this.loadDestinos(),
        this.loadFormasRecebimento(),
        this.loadOrigensLead(),
        this.loadCampaigns(),
        this.loadTemplates(),
        this.loadMetas()
      ]);

      // 4. Renderizar
      this.render();
      this.setupEventListeners();

    } catch (err: any) {
      console.error('Erro ao inicializar página de cadastros:', err);
      this.renderAuthError(`Erro interno: ${err.message}`);
    }
  }

  private limparModalDismiss(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
  }

  public destroy(): void {
    this.limparModalDismiss();
    ['novo-template-overlay', 'nova-campanha-overlay', 'editar-campanha-overlay', 'nova-meta-overlay', 'editar-meta-overlay'].forEach(id => {
      document.getElementById(id)?.remove();
    });
  }

  /**
   * Carrega os tipos de produtos cadastrados no banco
   */
  private async loadTiposProduto(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('tipos_produto')
        .select('*')
        .order('nome', { ascending: true });

      if (error) throw error;
      this.tiposProduto = data || [];
    } catch (err: any) {
      console.error('Erro ao carregar tipos de produtos:', err);
      this.showToast('Erro ao carregar tipos de produtos do banco de dados.', 'error', err);
    }
  }

  /**
   * Carrega os destinos do Supabase
   */
  private async loadDestinos(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('destinos')
        .select('*')
        .order('nome', { ascending: true });

      if (error) throw error;
      this.destinos = data || [];
    } catch (err: any) {
      console.error('Erro ao carregar destinos:', err);
      this.showToast('Erro ao carregar destinos do banco de dados.', 'error', err);
    }
  }

  /**
   * Renderiza a página
   */
  private render(): void {
    const tipoEmEdicao = this.editandoTipoId 
      ? this.tiposProduto.find(t => t.id === this.editandoTipoId) 
      : null;

    const destinoEmEdicao = this.editandoDestinoId
      ? this.destinos.find(d => d.id === this.editandoDestinoId)
      : null;

    // Filtrar destinos pela busca local
    const query = this.buscaDestinoTermo.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const filteredDestinos = this.destinos.filter(d => {
      const nomeClean = d.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const paisClean = d.pais.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return nomeClean.includes(query) || paisClean.includes(query);
    });

    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50/50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
        
        <!-- Cabeçalho -->
        <header class="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 relative z-10 px-6 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-colors duration-200">
          <div class="flex items-center gap-3">
            <img src="/logo.svg" alt="PaxFlow Logo" class="h-10 w-auto object-contain md:hidden" />
            <div>
              <h1 class="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <span>Central de Cadastros</span>
              </h1>
              <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">Normalização de dados e configuração de campos dinâmicos do sistema</p>
            </div>
          </div>
        </header>

        <div class="flex-1 flex flex-col md:flex-row max-w-7xl mx-auto w-full p-6 gap-6 items-start">
          
          <!-- Barra Lateral de Navegação (Sidebar Cadastros) -->
          <aside class="w-full md:w-64 lg:w-72 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 shadow-sm shrink-0">
            <div class="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">Módulos de Cadastro</div>
            <nav class="space-y-1.5 mt-1">
              ${[
                { tab: 'tipos', label: 'Tipos de Serviços', sub: 'Produtos, cores e campos extras', icon: '📦', id: 'tab-tipos-servicos' },
                { tab: 'destinos', label: 'Gestão de Destinos', sub: 'Cidades, países e higienização', icon: '📍', id: 'tab-gestao-destinos' },
                { tab: 'formas', label: 'Formas de Recebimento', sub: 'Pix, cartões e parcelamentos', icon: '💰', id: 'tab-formas-recebimento' },
                { tab: 'origens', label: 'Origens de Lead', sub: 'Canais de captação e conversão', icon: '📣', id: 'tab-origens-lead' },
                { tab: 'campanhas', label: 'Campanhas de Vendas', sub: 'Incentivos, períodos e badges', icon: '🎯', id: 'tab-campanhas-btn' },
                { tab: 'metas', label: 'Metas Financeiras', sub: 'Metas globais e rentabilidade', icon: '🏆', id: 'tab-metas-btn' },
                { tab: 'templates', label: 'Modelos de Mensagem', sub: 'Templates WhatsApp e variáveis', icon: '💬', id: 'tab-templates-btn' }
              ].map(t => {
                const isActive = this.activeTab === t.tab;
                return `
                  <button id="${t.id}" class="w-full text-left p-3 rounded-xl transition flex items-start gap-3 select-none ${isActive ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-extrabold border border-indigo-200/70 dark:border-indigo-800/70 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-semibold'}">
                    <span class="text-xl shrink-0">${t.icon}</span>
                    <div class="min-w-0">
                      <strong class="block text-xs leading-none">${t.label}</strong>
                      <span class="text-[10px] text-slate-400 dark:text-slate-500 font-normal block mt-1">${t.sub}</span>
                    </div>
                  </button>
                `;
              }).join('')}
            </nav>
          </aside>

          <!-- Conteúdo Principal do Módulo Selecionado -->
          <main class="flex-1 w-full min-w-0 animate-fade-in space-y-6">
            ${this.activeTab === 'tipos' ? `
            <!-- ABA: TIPOS DE PRODUTOS E SERVIÇOS -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              <!-- Coluna da Esquerda: Listagem de Tipos (2/3) -->
              <div class="lg:col-span-2 space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Tipos de Produtos e Serviços</h2>
                      <p class="text-xs text-slate-400 font-medium">Categorias de vendas, produtos e campos adicionais</p>
                    </div>
                    <span class="text-xs font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full">
                      ${this.tiposProduto.length} ${this.tiposProduto.length === 1 ? 'tipo' : 'tipos'}
                    </span>
                  </div>
                  
                  <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                    <table class="w-full text-left border-collapse min-w-[640px]">
                      <thead>
                        <tr class="border-b border-slate-100 dark:border-slate-800 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 dark:bg-slate-950">
                          <th class="py-2.5 px-3 w-14 text-center">Ícone</th>
                          <th class="py-2.5 px-3">Nome do Tipo</th>
                          <th class="py-2.5 px-3 w-36 text-center">Campos Extras</th>
                          <th class="py-2.5 px-3 w-28 text-center">Status</th>
                          <th class="py-2.5 px-3 text-center w-28 whitespace-nowrap">Ações</th>
                        </tr>
                      </thead>
                      <tbody id="lista-tipos-body" class="divide-y divide-slate-100/60 dark:divide-slate-800/60">
                        ${this.tiposProduto.length === 0 ? `
                          <tr>
                            <td colspan="5" class="py-8 text-center text-xs text-slate-400 dark:text-slate-400 font-semibold">
                              Nenhum tipo cadastrado.
                            </td>
                          </tr>
                        ` : this.tiposProduto.map(t => {
                          const qtdeCampos = t.campos_adicionais?.length || 0;
                          return `
                            <tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                              <td class="py-2.5 px-3 text-center text-lg leading-none">${t.icone || '📦'}</td>
                              <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">${t.nome}</td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${qtdeCampos > 0 ? 'bg-indigo-50 dark:bg-indigo-950/45 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'}">
                                  ${qtdeCampos} ${qtdeCampos === 1 ? 'campo' : 'campos'}
                                </span>
                              </td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${t.ativo ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50'}">
                                  <span class="w-1.5 h-1.5 rounded-full ${t.ativo ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
                                  ${t.ativo ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <div class="inline-flex items-center justify-center gap-1.5">
                                  <button data-id="${t.id}" class="btn-editar-tipo h-8 w-8 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Editar Tipo">
                                    ✏️
                                  </button>
                                  ${t.nome !== 'MUDAR!' ? `
                                    <button data-id="${t.id}" class="btn-toggle-ativo-tipo h-8 w-8 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer" title="${t.ativo ? 'Desativar Tipo' : 'Ativar Tipo'}">
                                      🔌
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
                </div>
              </div>

              <!-- Coluna da Direita: Formulário de Adicionar / Editar (1/3) -->
              <div class="space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors sticky top-24">
                  <h2 id="form-titulo" class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
                    ${this.editandoTipoId ? 'Editar Tipo de Serviço' : 'Novo Tipo de Serviço'}
                  </h2>

                  <form id="form-cadastro-tipo" class="space-y-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Nome do Tipo *</label>
                      <input id="input-tipo-nome" type="text" required value="${tipoEmEdicao ? tipoEmEdicao.nome : ''}" ${tipoEmEdicao?.nome === 'MUDAR!' ? 'disabled' : ''} placeholder="ex: Circuito, Chip de Viagem" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition" />
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Ícone / Emoji *</label>
                        <input id="input-tipo-icone" type="text" required value="${tipoEmEdicao ? tipoEmEdicao.icone : '📦'}" placeholder="ex: ✈️, 🚢" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-bold text-base text-center transition" />
                      </div>
                      <div class="flex items-center pt-2 sm:pt-5">
                        <label class="inline-flex items-center cursor-pointer select-none">
                          <input id="check-tipo-ativo" type="checkbox" ${tipoEmEdicao ? (tipoEmEdicao.ativo ? 'checked' : '') : 'checked'} class="sr-only peer" />
                          <div class="w-9 h-5 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500 relative"></div>
                          <span class="ml-2 text-xs font-bold text-slate-500 dark:text-slate-400">Ativo</span>
                        </label>
                      </div>
                    </div>

                    <!-- Paleta de Emojis em 1-Clique -->
                    <div class="space-y-1">
                      <span class="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Clique para escolher um ícone rápido:</span>
                      <div class="flex flex-wrap gap-1 p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-800">
                        ${['✈️', '🏨', '🚗', '🚢', '🎫', '🗺️', '🛡️', '🚐', '🚂', '📦', '🏖️', '🌴', '🎟️', '🧭', '🎒', '🎡', '🏙️', '🎿', '🎪', '🧳', '🪙', '🍽️', '🏷️', '⚓', '🏛️', '🏔️'].map(emoji => `
                          <button type="button" class="btn-select-preset-icone h-7 w-7 flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 rounded-lg text-sm transition transform hover:scale-115 cursor-pointer shadow-xs" data-emoji="${emoji}" title="Selecionar ${emoji}">
                            ${emoji}
                          </button>
                        `).join('')}
                      </div>
                    </div>

                    <!-- Subcampos / Campos Adicionais -->
                    <div class="border-t border-slate-100 dark:border-slate-800 pt-3">
                      <div class="flex items-center justify-between mb-2.5">
                        <h3 class="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">Campos Adicionais</h3>
                        <button id="btn-adicionar-campo-adicional" type="button" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/45 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 rounded-lg text-[10px] font-black tracking-wider transition uppercase cursor-pointer">
                          ➕ Campo
                        </button>
                      </div>
                      
                      <!-- Container de listagem de subcampos -->
                      <div id="lista-campos-adicionais-container" class="space-y-2.5 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
                        <!-- Gerado dinamicamente -->
                      </div>
                    </div>

                    <!-- Ações do Form -->
                    <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      ${this.editandoTipoId ? `
                        <button id="btn-cancelar-edicao" type="button" class="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase cursor-pointer">
                          Cancelar
                        </button>
                      ` : ''}
                      <button id="btn-salvar-tipo" type="submit" class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase cursor-pointer">
                        ${this.editandoTipoId ? 'Salvar Alterações' : 'Cadastrar Tipo'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>

            </div>
          ` : this.activeTab === 'destinos' ? `
            <!-- ABA: GESTÃO DE DESTINOS -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              <!-- Coluna da Esquerda: Listagem de Destinos (2/3) -->
              <div class="lg:col-span-2 space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors">
                  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                    <div>
                      <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Destinos Cadastrados</h2>
                      <p class="text-xs text-slate-400 font-medium">Cidades e países para preenchimento de roteiros</p>
                    </div>
                    <div class="relative w-full sm:w-64">
                      <input id="input-busca-destino" type="text" placeholder="Pesquisar destino ou país..." value="${this.buscaDestinoTermo}" class="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition" />
                      <span class="absolute left-2.5 top-1.5 text-slate-400 text-xs">🔍</span>
                    </div>
                  </div>
                  
                  <div class="overflow-x-auto max-h-[500px] overflow-y-auto custom-scrollbar scroll-indicator-fade">
                    <table class="w-full text-left border-collapse min-w-[640px]">
                      <thead>
                        <tr class="border-b border-slate-100 dark:border-slate-800 text-[9px] font-black text-slate-400 uppercase tracking-widest sticky top-0 bg-slate-50 dark:bg-slate-950 z-10">
                          <th class="py-2.5 px-3">Cidade / Destino</th>
                          <th class="py-2.5 px-3">País</th>
                          <th class="py-2.5 px-3 text-center w-28 whitespace-nowrap">Ações</th>
                        </tr>
                      </thead>
                      <tbody id="lista-destinos-body" class="divide-y divide-slate-100/60 dark:divide-slate-800/60">
                        ${filteredDestinos.length === 0 ? `
                          <tr>
                            <td colspan="3" class="py-8 text-center text-xs text-slate-400 dark:text-slate-400 font-semibold">
                              Nenhum destino encontrado.
                            </td>
                          </tr>
                        ` : filteredDestinos.map(d => {
                          const isArrumar = d.nome.startsWith('ARRUMAR | ');
                          const displayName = isArrumar ? d.nome.replace('ARRUMAR | ', '⚠️ Arrumar: ') : d.nome;
                          const displayPais = isArrumar ? '<span class="text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full text-[10px] font-black uppercase">Pendente</span>' : d.pais;
                          return `
                            <tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                              <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">${displayName}</td>
                              <td class="py-2.5 px-3">${displayPais}</td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <div class="inline-flex items-center justify-center gap-1.5">
                                  <button data-id="${d.id}" class="btn-editar-destino h-8 w-8 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Editar Destino">
                                    ✏️
                                  </button>
                                  <button data-id="${d.id}" class="btn-excluir-destino h-8 w-8 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer" title="Excluir Destino">
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <!-- Coluna da Direita: Formulário de Destino (1/3) -->
              <div class="space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors sticky top-24">
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
                    ${this.editandoDestinoId ? 'Editar Destino' : 'Novo Destino'}
                  </h2>

                  <form id="form-cadastro-destino" class="space-y-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Cidade / Nome do Destino *</label>
                      <input id="input-destino-nome" type="text" required value="${destinoEmEdicao ? (destinoEmEdicao.nome.startsWith('ARRUMAR | ') ? destinoEmEdicao.nome.replace('ARRUMAR | ', '') : destinoEmEdicao.nome) : ''}" placeholder="ex: Buenos Aires, Maceió" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition" />
                    </div>

                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">País *</label>
                      <input id="input-destino-pais" type="text" required value="${destinoEmEdicao && destinoEmEdicao.pais !== 'ARRUMAR' ? destinoEmEdicao.pais : ''}" placeholder="ex: Argentina, Brasil" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition" />
                    </div>

                    <!-- Ações do Form -->
                    <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      ${this.editandoDestinoId ? `
                        <button id="btn-cancelar-destino-edicao" type="button" class="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase cursor-pointer">
                          Cancelar
                        </button>
                      ` : ''}
                      <button id="btn-salvar-destino" type="submit" class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase cursor-pointer">
                        ${this.editandoDestinoId ? 'Salvar Alterações' : 'Cadastrar Destino'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>

            </div>
          ` : this.activeTab === 'formas' ? `
            <!-- ABA: FORMAS DE RECEBIMENTO -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              <!-- Coluna da Esquerda: Listagem de Formas (2/3) -->
              <div class="lg:col-span-2 space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Formas de Recebimento Cadastradas</h2>
                      <p class="text-xs text-slate-400 font-medium">Métodos de pagamento disponíveis para quitação de vendas</p>
                    </div>
                    <span class="text-xs font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full">
                      ${this.formasRecebimento.length} ${this.formasRecebimento.length === 1 ? 'forma' : 'formas'}
                    </span>
                  </div>
                  
                  <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                    <table class="w-full text-left border-collapse min-w-[640px]">
                      <thead>
                        <tr class="border-b border-slate-100 dark:border-slate-800 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 dark:bg-slate-950">
                          <th class="py-2.5 px-3 w-14 text-center">Ícone</th>
                          <th class="py-2.5 px-3">Tipo de Recebimento</th>
                          <th class="py-2.5 px-3 w-36 text-center">Entra no Banco?</th>
                          <th class="py-2.5 px-3 w-28 text-center">Status</th>
                          <th class="py-2.5 px-3 text-center w-36 whitespace-nowrap">Ações</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100/60 dark:divide-slate-800/60">
                        ${this.formasRecebimento.length === 0 ? `
                          <tr>
                            <td colspan="5" class="py-8 text-center text-xs text-slate-400 dark:text-slate-400 font-semibold">
                              Nenhuma forma de recebimento cadastrada.
                            </td>
                          </tr>
                        ` : this.formasRecebimento.map(f => {
                          const isFixo = ['DESCONTO', 'PREJUÍZO'].includes((f.nome || '').trim().toUpperCase());
                          const entraBanco = !isFixo && f.entra_no_banco !== false;
                          return `
                            <tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                              <td class="py-2.5 px-3 text-center text-lg leading-none">${f.icone || '💵'}</td>
                              <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">${f.nome}</td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${entraBanco ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}">
                                  ${entraBanco ? '🏦 Sim (Agência)' : '🏢 Não / Operadora'}
                                </span>
                              </td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${f.ativo ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50'}">
                                  <span class="w-1.5 h-1.5 rounded-full ${f.ativo ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
                                  ${f.ativo ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <div class="inline-flex items-center justify-center gap-1.5">
                                  ${isFixo ? `
                                    <span class="text-[10px] text-slate-400 dark:text-slate-400 font-bold italic select-none pr-2">
                                      Fixo do Sistema
                                    </span>
                                  ` : `
                                    <button data-id="${f.id}" class="btn-editar-forma h-8 w-8 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Editar Forma de Recebimento">
                                      ✏️
                                    </button>
                                    <button data-id="${f.id}" class="btn-toggle-ativo-forma h-8 px-2.5 text-[11px] font-bold rounded-lg transition cursor-pointer ${f.ativo ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-900/40' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-900/40'}" title="${f.ativo ? 'Desativar' : 'Ativar'}">
                                      ${f.ativo ? 'Desativar' : 'Ativar'}
                                    </button>
                                  `}
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              
              <!-- Coluna da Direita: Formulário de Cadastro/Edição (1/3) -->
              <div class="lg:col-span-1">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors sticky top-24">
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
                    ${this.editandoFormaId ? 'Editar Forma de Recebimento' : 'Nova Forma de Recebimento'}
                  </h2>
                  
                  <form id="form-cadastro-forma" class="space-y-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Tipo de Recebimento *</label>
                      <input id="input-forma-nome" type="text" required value="${this.editandoFormaId ? (this.formasRecebimento.find(f => f.id === this.editandoFormaId)?.nome || '') : ''}" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs" placeholder="ex: Pix, Dinheiro, Cartão..." />
                    </div>
                    
                    <div>
                      <div class="flex items-center justify-between mb-1.5">
                        <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Ícone *</label>
                        <span class="text-xs font-bold text-slate-400">Selecionado: <span id="preview-icone-forma" class="text-base font-normal ml-0.5">${this.selectedIconForma}</span></span>
                      </div>
                      <div class="grid grid-cols-5 gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-800" id="grid-forma-icones">
                        ${this.iconesFormaDisponiveis.map(ico => {
                          const isSelected = this.selectedIconForma === ico;
                          return `
                            <button type="button" data-icon="${ico}" class="btn-select-icone-forma h-9 w-full flex items-center justify-center text-base rounded-lg transition ${isSelected ? 'border-2 border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 shadow-sm scale-105' : 'border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}" style="outline: none;">
                              ${ico}
                            </button>
                          `;
                        }).join('')}
                      </div>
                      <input type="hidden" id="input-forma-icone" value="${this.selectedIconForma}" />
                    </div>

                    <label class="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
                      <input type="checkbox" id="input-forma-entra-banco" ${this.editandoFormaId ? (this.formasRecebimento.find(f => f.id === this.editandoFormaId)?.entra_no_banco !== false ? 'checked' : '') : 'checked'} class="w-4 h-4 mt-0.5 accent-indigo-600 rounded cursor-pointer" />
                      <div>
                        <span class="block text-xs font-bold text-slate-700 dark:text-slate-200">🏦 Entra no banco da agência?</span>
                        <span class="block text-[10px] text-slate-400">Marque Sim para PIX, Getnet, Depósito, etc. (compõe o Medidor 1 na Conciliação). Desmarque se for pago direto na operadora.</span>
                      </div>
                    </label>
                    
                    <div class="flex gap-2 pt-1">
                      <button id="btn-salvar-forma" type="submit" class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase cursor-pointer">
                        ${this.editandoFormaId ? 'Salvar Alterações' : 'Cadastrar Forma'}
                      </button>
                      ${this.editandoFormaId ? `
                        <button type="button" id="btn-cancelar-forma-edicao" class="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase cursor-pointer">
                          Cancelar
                        </button>
                      ` : ''}
                    </div>
                  </form>
                </div>
              </div>
              
            </div>
          ` : this.activeTab === 'origens' ? `
            <!-- ABA: ORIGENS DE LEAD -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              <!-- Coluna da Esquerda: Listagem de Origens (2/3) -->
              <div class="lg:col-span-2 space-y-4">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors">
                  <div class="flex items-center justify-between mb-4">
                    <div>
                      <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Origens de Lead Cadastradas</h2>
                      <p class="text-xs text-slate-400 font-medium">Canais de captação disponíveis nos orçamentos e relatórios</p>
                    </div>
                    <span class="text-xs font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full">
                      ${this.origensLead.length} ${this.origensLead.length === 1 ? 'origem' : 'origens'}
                    </span>
                  </div>
                  
                  <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                    <table class="w-full text-left border-collapse min-w-[640px]">
                      <thead>
                        <tr class="border-b border-slate-100 dark:border-slate-800 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 dark:bg-slate-950">
                          <th class="py-2.5 px-3 w-14 text-center">Ícone</th>
                          <th class="py-2.5 px-3">Canal / Origem</th>
                          <th class="py-2.5 px-3 w-28 text-center">Status</th>
                          <th class="py-2.5 px-3 text-center w-36 whitespace-nowrap">Ações</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100/60 dark:divide-slate-800/60">
                        ${this.origensLead.length === 0 ? `
                          <tr>
                            <td colspan="4" class="py-8 text-center text-xs text-slate-400 dark:text-slate-400 font-semibold">
                              Nenhuma origem de lead cadastrada.
                            </td>
                          </tr>
                        ` : this.origensLead.map(o => {
                          return `
                            <tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                              <td class="py-2.5 px-3 text-center text-lg leading-none">${o.icone || '📣'}</td>
                              <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">${o.nome}</td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${o.ativo ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'}">
                                  <span class="w-1.5 h-1.5 rounded-full ${o.ativo ? 'bg-emerald-500' : 'bg-slate-400'}"></span>
                                  ${o.ativo ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                <div class="inline-flex items-center justify-center gap-1.5">
                                  <button data-id="${o.id}" class="btn-editar-origem h-8 w-8 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Editar Origem">
                                    ✏️
                                  </button>
                                  <button data-id="${o.id}" class="btn-toggle-ativo-origem h-8 px-2.5 text-[11px] font-bold rounded-lg transition cursor-pointer ${o.ativo ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-900/40' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-900/40'}" title="${o.ativo ? 'Desativar Canal' : 'Ativar Canal'}">
                                    ${o.ativo ? 'Desativar' : 'Ativar'}
                                  </button>
                                  <button data-id="${o.id}" class="btn-excluir-origem h-8 w-8 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer" title="Excluir Origem">
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              
              <!-- Coluna da Direita: Formulário de Cadastro/Edição (1/3) -->
              <div class="lg:col-span-1">
                <div class="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors sticky top-24">
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
                    ${this.editandoOrigemId ? 'Editar Origem do Lead' : 'Nova Origem do Lead'}
                  </h2>
                  
                  <form id="form-cadastro-origem" class="space-y-4">
                    <div>
                      <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Nome da Origem *</label>
                      <input id="input-origem-nome" type="text" required value="${this.editandoOrigemId ? (this.origensLead.find(o => o.id === this.editandoOrigemId)?.nome || '') : ''}" class="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs" placeholder="ex: TikTok, Feira de Noivas..." />
                    </div>
                    
                    <div>
                      <div class="flex items-center justify-between mb-1.5">
                        <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Ícone / Emoji *</label>
                        <span class="text-xs font-bold text-slate-400">Selecionado: <span id="preview-icone-origem" class="text-base font-normal ml-0.5">${this.selectedIconOrigem}</span></span>
                      </div>
                      <div class="grid grid-cols-5 gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-800" id="grid-origem-icones">
                        ${this.iconesOrigemDisponiveis.map(ico => {
                          const isSelected = this.selectedIconOrigem === ico;
                          return `
                            <button type="button" data-icon="${ico}" class="btn-select-icone-origem h-9 w-full flex items-center justify-center text-base rounded-lg transition ${isSelected ? 'border-2 border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 shadow-sm scale-105' : 'border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}" style="outline: none;">
                              ${ico}
                            </button>
                          `;
                        }).join('')}
                      </div>
                      <input type="hidden" id="input-origem-icone" value="${this.selectedIconOrigem}" />
                    </div>
                    
                    <div class="flex gap-2 pt-1">
                      <button id="btn-salvar-origem" type="submit" class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase cursor-pointer">
                        ${this.editandoOrigemId ? 'Salvar Alterações' : 'Cadastrar Origem'}
                      </button>
                      ${this.editandoOrigemId ? `
                        <button type="button" id="btn-cancelar-origem-edicao" class="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase cursor-pointer">
                          Cancelar
                        </button>
                      ` : ''}
                    </div>
                  </form>
                </div>
              </div>
              
            </div>
          ` : this.activeTab === 'campanhas' ? `
            <!-- ABA: CAMPANHAS -->
            <div class="max-w-4xl mx-auto w-full flex flex-col gap-6 text-slate-850 dark:text-slate-100">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Campanhas Internas</h2>
                  <p class="text-xs text-slate-400 dark:text-slate-400 font-medium">Criação, ativação e controle de metas por período</p>
                </div>
                <button id="btn-nova-campanha" class="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-1.5 transition transform hover:-translate-y-0.5 uppercase">
                  Nova Campanha
                </button>
              </div>

              <!-- Tabela de Campanhas -->
              <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-colors">
                <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                  <table class="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr class="bg-slate-50 dark:bg-slate-950 text-[9px] text-slate-400 dark:text-slate-400 font-black uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                        <th class="py-2.5 px-3.5">Título</th>
                        <th class="py-2.5 px-3.5">Parâmetro de Meta</th>
                        <th class="py-2.5 px-3.5 text-center">Período</th>
                        <th class="py-2.5 px-3.5 text-center">Medalha</th>
                        <th class="py-2.5 px-3.5 text-center">Status</th>
                        <th class="py-2.5 px-3.5 text-center w-52">Ações</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300 font-semibold bg-white/50 dark:bg-slate-900/30">
                      ${this.campaigns.length === 0 ? `
                        <tr>
                          <td colspan="6" class="py-8 px-3.5 text-center text-slate-400 dark:text-slate-400 font-medium italic">
                            Nenhuma campanha cadastrada até o momento.
                          </td>
                        </tr>
                      ` : this.campaigns.map(cam => {
                        const hoje = new Date().toISOString().split('T')[0];
                        const isExpired = cam.data_fim < hoje;
                        const statusBadge = cam.ativa && !isExpired
                          ? `<span class="inline-flex px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 text-[10px] font-bold rounded">Ativa</span>`
                          : isExpired
                            ? `<span class="inline-flex px-2 py-0.5 bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40 text-[10px] font-bold rounded">Expirada</span>`
                            : `<span class="inline-flex px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-800 text-[10px] font-bold rounded">Inativa</span>`;
                        
                        const badgeObj = BADGE_DEFINITIONS.find(b => b.key === cam.badge_key);
                        const badgeDisplay = badgeObj ? `${badgeObj.emoji} ${badgeObj.nome}` : 'Nenhuma';

                        let metaLabel = '';
                        if (cam.tipo_meta === 'xp_acumulado') metaLabel = `${cam.meta_quantidade} XP`;
                        else if (cam.tipo_meta === 'cliente_criado') metaLabel = `${cam.meta_quantidade} Clientes`;
                        else if (cam.tipo_meta === 'orcamento_criado') metaLabel = `${cam.meta_quantidade} Orç. Criados`;
                        else if (cam.tipo_meta === 'orcamento_andamento') metaLabel = `${cam.meta_quantidade} Orç. em Andamento`;
                        else if (cam.tipo_meta === 'venda_aceita' || cam.tipo_meta === 'orcamento_fechado') metaLabel = `${cam.meta_quantidade} Orç. Fechados`;
                        else if (cam.tipo_meta === 'lembrete_criado') metaLabel = `${cam.meta_quantidade} Lembretes`;
                        else if (cam.tipo_meta === 'reembolso_pago') metaLabel = `${cam.meta_quantidade} Reembolsos`;
                        else if (cam.tipo_meta === 'produto_detalhado') metaLabel = `${cam.meta_quantidade} Produtos`;

                        const formatarData = (dStr: string) => {
                          const parts = dStr.split('-');
                          return `${parts[2]}/${parts[1]}/${parts[0]}`;
                        };

                        return `
                          <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
                            <td class="py-2.5 px-3.5">
                              <span class="block text-slate-800 dark:text-slate-200 font-bold">${cam.titulo}</span>
                              <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold max-w-[250px] truncate">${cam.descricao}</span>
                            </td>
                            <td class="py-2.5 px-3.5 text-slate-600 dark:text-slate-400 font-medium">
                              ${metaLabel}
                            </td>
                            <td class="py-2.5 px-3.5 text-center text-slate-500 dark:text-slate-400 text-xs font-semibold whitespace-nowrap">
                              ${formatarData(cam.data_inicio)} até ${formatarData(cam.data_fim)}
                            </td>
                            <td class="py-2.5 px-3.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              ${badgeDisplay}
                            </td>
                            <td class="py-2.5 px-3.5 text-center whitespace-nowrap">
                              ${statusBadge}
                            </td>
                            <td class="py-2.5 px-3.5 text-center whitespace-nowrap">
                              <div class="inline-flex items-center justify-center gap-1.5">
                                <button data-id="${cam.id}" class="btn-editar-campanha h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 transition border border-indigo-200/60 dark:border-indigo-800/60 uppercase">
                                  Editar
                                </button>
                                <button data-id="${cam.id}" data-active="${cam.ativa}" class="btn-toggle-status-campanha h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold transition border uppercase ${
                                  cam.ativa 
                                    ? 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/60' 
                                    : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60'
                                }">
                                  ${cam.ativa ? 'Pausar' : 'Ativar'}
                                </button>
                                <button data-id="${cam.id}" class="btn-excluir-campanha h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-slate-50 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition border border-slate-200/60 dark:border-slate-700/60 uppercase">
                                  Excluir
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ` : this.activeTab === 'templates' ? `
            <!-- ABA: MODELOS DE MENSAGENS -->
            <div class="max-w-4xl mx-auto w-full flex flex-col gap-6 text-slate-850 dark:text-slate-100">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Modelos de Mensagem</h2>
                  <p class="text-xs text-slate-400 dark:text-slate-400 font-medium">Configure os textos de WhatsApp que serão enviados aos clientes</p>
                </div>
                <button id="btn-novo-template" class="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-1.5 transition transform hover:-translate-y-0.5 uppercase">
                  Novo Modelo
                </button>
              </div>

              <!-- Tabela de Templates -->
              <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-colors">
                <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                  <table class="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr class="bg-slate-50 dark:bg-slate-950 text-[9px] text-slate-400 dark:text-slate-400 font-black uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                        <th class="py-2.5 px-3.5">Título / Descrição</th>
                        <th class="py-2.5 px-3.5">Variáveis Mapeadas</th>
                        <th class="py-2.5 px-3.5 text-center w-36">Ações</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300 font-semibold bg-white/50 dark:bg-slate-900/30">
                      ${this.templates.length === 0 ? `
                        <tr>
                          <td colspan="3" class="py-8 px-3.5 text-center text-slate-400 dark:text-slate-400 font-medium italic">
                            Nenhum modelo de mensagem cadastrado.
                          </td>
                        </tr>
                      ` : this.templates.map(tem => {
                        const tagsHTML = tem.variaveis_suportadas && tem.variaveis_suportadas.length > 0 
                          ? tem.variaveis_suportadas.map((v: string) => `<span class="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100/30 dark:border-indigo-900/30 rounded text-[9px] font-bold font-mono">{{${v}}}</span>`).join(' ')
                          : '<span class="text-slate-400 text-xs italic">Nenhuma</span>';

                        return `
                          <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
                            <td class="py-2.5 px-3.5">
                              <span class="block text-slate-800 dark:text-slate-200 font-bold">${tem.titulo}</span>
                              <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-semibold max-w-[400px] truncate">${tem.descricao}</span>
                            </td>
                            <td class="py-2.5 px-3.5 text-slate-600 dark:text-slate-400 font-medium">
                              <div class="flex flex-wrap gap-1">
                                ${tagsHTML}
                              </div>
                            </td>
                            <td class="py-2.5 px-3.5 text-center whitespace-nowrap">
                              <div class="inline-flex items-center justify-center gap-1.5">
                                <button data-id="${tem.id}" class="btn-editar-template h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 transition border border-indigo-200/60 dark:border-indigo-800/60 uppercase">
                                  Editar
                                </button>
                                <button data-id="${tem.id}" class="btn-excluir-template h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-slate-50 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition border border-slate-200/60 dark:border-slate-700/60 uppercase">
                                  Excluir
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ` : this.activeTab === 'metas' ? `
            <!-- ABA: METAS FINANCEIRAS -->
            <div class="max-w-4xl mx-auto w-full flex flex-col gap-6 text-slate-850 dark:text-slate-100">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Metas Financeiras & Campanhas</h2>
                  <p class="text-xs text-slate-400 dark:text-slate-400 font-medium">Cadastre períodos de metas financeiras (bruto/lucro) e faixas de prêmios por consultor</p>
                </div>
                <button id="btn-nova-meta" class="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition transform hover:-translate-y-0.5 uppercase">
                  Nova Meta
                </button>
              </div>

              <!-- Tabela de Metas -->
              <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-colors">
                <div class="overflow-x-auto custom-scrollbar scroll-indicator-fade">
                  <table class="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr class="bg-slate-50 dark:bg-slate-950 text-[9px] text-slate-400 dark:text-slate-400 font-black uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                        <th class="py-2.5 px-3.5">Nome / Tipo</th>
                        <th class="py-2.5 px-3.5">Período</th>
                        <th class="py-2.5 px-3.5">Cálculo</th>
                        <th class="py-2.5 px-3.5">Faixas de Premiação</th>
                        <th class="py-2.5 px-3.5 text-center w-36">Ações</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300 font-semibold bg-white/50 dark:bg-slate-900/30">
                      ${this.metas.length === 0 ? 
                        '<tr>' +
                          '<td colspan="5" class="py-8 px-3.5 text-center text-slate-400 dark:text-slate-400 font-medium italic">' +
                            'Nenhum período de metas cadastrado.' +
                          '</td>' +
                        '</tr>'
                       : this.metas.map(meta => {
                        const formatarData = (dStr: string) => {
                          if (!dStr) return '';
                          const clean = dStr.substring(0, 10);
                          const parts = clean.split('-');
                          if (parts.length < 3) return dStr;
                          return parts[2] + '/' + parts[1] + '/' + parts[0];
                        };

                        const formatRecompensa = (rec: string) => {
                          if (!rec) return '';
                          const parsed = parseBrFloat(rec);
                          if (parsed !== null && !isNaN(parsed)) {
                            return 'R$ ' + parsed.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                          }
                          return rec;
                        };

                        const isMetricaNumerica = meta.tipo_calculo === 'orcamentos' || meta.tipo_calculo === 'qtd_orcamentos' || meta.tipo_calculo === 'vendas' || meta.tipo_calculo === 'qtd_vendas';
                        const unidadeNome = (meta.tipo_calculo === 'orcamentos' || meta.tipo_calculo === 'qtd_orcamentos') ? 'orçamentos' : (isMetricaNumerica ? 'vendas' : 'R$');

                        const faixasHTML = meta.is_meta_loja
                          ? '<div class="text-xs text-emerald-600 dark:text-emerald-400 font-black">Meta Alvo: ' + (isMetricaNumerica ? `${meta.valor_meta || 0} ${unidadeNome}` : 'R$ ' + (meta.valor_meta || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + '</div>'
                          : (meta.faixas && meta.faixas.length > 0 
                              ? meta.faixas.map(f => 
                                  '<div class="text-xs text-slate-600 dark:text-slate-400 font-bold mb-0.5 flex items-center gap-1.5">' +
                                  '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ' + (f.cor || '#6366f1') + '"></span>' +
                                  '• <span style="color: ' + (f.cor || '#6366f1') + '" class="font-black">' + f.nome + '</span>: >= ' + (isMetricaNumerica ? `${f.valor_minimo} ${unidadeNome}` : 'R$ ' + f.valor_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) +
                                  (f.recompensa ? ' <span class="text-[10px] text-slate-400 dark:text-slate-400 font-normal italic">(' + formatRecompensa(f.recompensa) + ')</span>' : '') +
                                  '</div>'
                                ).join('')
                              : '<span class="text-slate-400 text-xs italic">Nenhuma faixa cadastrada</span>');

                        let tipoCalculoBadge = '';
                        if (meta.tipo_calculo === 'orcamentos' || meta.tipo_calculo === 'qtd_orcamentos') {
                          tipoCalculoBadge = '<span class="inline-flex px-2 py-0.5 bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[9px] font-black uppercase rounded">Qtd. Orçamentos</span>';
                        } else if (meta.tipo_calculo === 'vendas' || meta.tipo_calculo === 'qtd_vendas') {
                          tipoCalculoBadge = '<span class="inline-flex px-2 py-0.5 bg-sky-50 dark:bg-sky-950/45 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-900/40 text-[9px] font-black uppercase rounded">Qtd. Vendas</span>';
                        } else if (meta.tipo_calculo === 'bruto') {
                          tipoCalculoBadge = '<span class="inline-flex px-2 py-0.5 bg-blue-50 dark:bg-blue-950/45 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 text-[9px] font-black uppercase rounded">Faturamento Bruto</span>';
                        } else {
                          tipoCalculoBadge = '<span class="inline-flex px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 text-[9px] font-black uppercase rounded">Rentabilidade</span>';
                        }

                        const tipoPeriodoBadge = meta.is_meta_loja
                          ? '<span class="inline-flex px-2 py-0.5 bg-teal-50 dark:bg-teal-950/45 text-teal-700 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40 text-[9px] font-black uppercase rounded font-bold">Meta Loja</span>'
                          : (meta.is_campanha
                              ? '<span class="inline-flex px-2 py-0.5 bg-purple-50 dark:bg-purple-950/45 text-purple-700 dark:text-purple-400 border border-purple-100 dark:border-purple-900/40 text-[9px] font-black uppercase rounded">Campanha</span>'
                              : '<span class="inline-flex px-2 py-0.5 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[9px] font-black uppercase rounded">Regular</span>');

                        return '<tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">' +
                            '<td class="py-2.5 px-3.5">' +
                              '<span class="block text-slate-800 dark:text-slate-200 font-bold">' + meta.nome + '</span>' +
                              '<div class="flex items-center gap-1.5 mt-1">' +
                                tipoPeriodoBadge +
                              '</div>' +
                            '</td>' +
                            '<td class="py-2.5 px-3.5 text-slate-600 dark:text-slate-400 font-semibold text-xs whitespace-nowrap">' +
                              formatarData(meta.data_inicio) + ' até ' + formatarData(meta.data_fim) +
                            '</td>' +
                            '<td class="py-2.5 px-3.5 whitespace-nowrap">' +
                              tipoCalculoBadge +
                            '</td>' +
                            '<td class="py-2.5 px-3.5">' +
                              '<div class="flex flex-col">' +
                                faixasHTML +
                              '</div>' +
                            '</td>' +
                            '<td class="py-2.5 px-3.5 text-center whitespace-nowrap">' +
                              '<div class="inline-flex items-center justify-center gap-1.5">' +
                                '<button data-id="' + meta.id + '" class="btn-editar-meta h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 transition border border-indigo-200/60 dark:border-indigo-800/60 uppercase">' +
                                  'Editar' +
                                '</button>' +
                                '<button data-id="' + meta.id + '" class="btn-excluir-meta h-7 px-2.5 inline-flex items-center justify-center rounded-lg text-[11px] font-bold bg-slate-50 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition border border-slate-200/60 dark:border-slate-700/60 uppercase">' +
                                  'Excluir' +
                                '</button>' +
                              '</div>' +
                            '</td>' +
                          '</tr>';
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ` : ''}
        </main>

      </div>
    `;

    if (this.activeTab === 'tipos') {
      this.renderCamposAdicionaisList();
    }
  }

  /**
   * Renderiza a lista de campos adicionais em edição no painel lateral
   */
  private renderCamposAdicionaisList(): void {
    const container = document.getElementById('lista-campos-adicionais-container');
    if (!container) return;

    if (this.camposAdicionaisEmEdicao.length === 0) {
      container.innerHTML = `
        <p class="text-center text-[10px] text-slate-400 dark:text-slate-400 font-semibold py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          Nenhum campo dinâmico configurado.
        </p>
      `;
      return;
    }

    container.innerHTML = this.camposAdicionaisEmEdicao.map((campo, idx) => {
      const isSelect = campo.tipo === 'select';
      return `
        <div class="p-3 bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/50 dark:border-slate-800/80 rounded-xl space-y-2 relative animate-fade-in">
          
          <!-- Botão Remover no canto superior direito -->
          <button type="button" data-idx="${idx}" class="btn-remover-campo absolute top-2 right-2 text-slate-400 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 transition font-bold text-xs">
            ✕
          </button>

          <div class="grid grid-cols-2 gap-2 pr-4">
            <div>
              <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase">Código/ID *</label>
              <input type="text" data-idx="${idx}" data-field="id" required value="${campo.id || ''}" placeholder="ex: cia_aerea" class="input-campo-adicional w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-[10px] transition" />
            </div>
            <div>
              <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase">Rótulo/Label *</label>
              <input type="text" data-idx="${idx}" data-field="label" required value="${campo.label || ''}" placeholder="ex: Cia Aérea" class="input-campo-adicional w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-[10px] transition" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase">Tipo *</label>
              <select data-idx="${idx}" data-field="tipo" class="select-campo-adicional w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-[10px]">
                <option value="text" ${campo.tipo === 'text' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Texto</option>
                <option value="number" ${campo.tipo === 'number' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Número</option>
                <option value="select" ${campo.tipo === 'select' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Opções (Dropdown)</option>
              </select>
            </div>
            <div>
              <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase">Destino *</label>
              <select data-idx="${idx}" data-field="alvo" class="select-campo-adicional w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-[10px]">
                <option value="dados_adicionais" ${campo.alvo === 'dados_adicionais' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Metadados</option>
                <option value="fornecedor" ${campo.alvo === 'fornecedor' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Fornecedor</option>
                <option value="descricao" ${campo.alvo === 'descricao' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Descrição</option>
              </select>
            </div>
          </div>

          <!-- Campo de Opções (Visível apenas se tipo for Select) -->
          <div class="${isSelect ? '' : 'hidden'} select-opcoes-container">
            <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase">Opções (Separadas por vírgula) *</label>
            <input type="text" data-idx="${idx}" data-field="opcoes" placeholder="ex: MSC, Costa, Royal" value="${campo.opcoes ? campo.opcoes.join(', ') : ''}" class="input-campo-adicional w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-[10px] transition" />
          </div>

          <div class="flex items-center mt-1">
            <label class="inline-flex items-center cursor-pointer select-none">
              <input type="checkbox" data-idx="${idx}" data-field="obrigatorio" ${campo.obrigatorio ? 'checked' : ''} class="check-campo-adicional sr-only peer" />
              <div class="w-7 h-4 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-500 relative"></div>
              <span class="ml-1.5 text-[9px] font-bold text-slate-500 dark:text-slate-400">Obrigatório</span>
            </label>
          </div>

        </div>
      `;
    }).join('');

    this.setupCamposAdicionaisEvents();
  }

  /**
   * Associa os listeners dos campos adicionais dinâmicos
   */
  private setupCamposAdicionaisEvents(): void {
    const container = document.getElementById('lista-campos-adicionais-container');
    if (!container) return;

    // Sincronizar inputs normais
    container.querySelectorAll('.input-campo-adicional').forEach(input => {
      input.addEventListener('input', (e) => {
        const el = e.target as HTMLInputElement;
        const idx = Number(el.getAttribute('data-idx'));
        const field = el.getAttribute('data-field') as keyof CampoAdicional;
        
        if (field === 'opcoes') {
          this.camposAdicionaisEmEdicao[idx].opcoes = el.value.split(',').map(s => s.trim()).filter(s => s.length > 0);
        } else if (field === 'id') {
          // Normaliza o ID para slug (apenas letras, números e underlines)
          const slug = el.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
          el.value = slug;
          this.camposAdicionaisEmEdicao[idx].id = slug;
        } else {
          (this.camposAdicionaisEmEdicao[idx] as any)[field] = el.value;
        }
      });
    });

    // Sincronizar select
    container.querySelectorAll('.select-campo-adicional').forEach(select => {
      select.addEventListener('change', (e) => {
        const el = e.target as HTMLSelectElement;
        const idx = Number(el.getAttribute('data-idx'));
        const field = el.getAttribute('data-field') as keyof CampoAdicional;

        (this.camposAdicionaisEmEdicao[idx] as any)[field] = el.value;
        this.formDirty = true;

        // Se o tipo mudou, re-renderizar para mostrar/esconder o campo de opções
        if (field === 'tipo') {
          if (el.value !== 'select') {
            delete this.camposAdicionaisEmEdicao[idx].opcoes;
          } else {
            this.camposAdicionaisEmEdicao[idx].opcoes = [];
          }
          this.renderCamposAdicionaisList();
        }
      });
    });

    // Sincronizar checkbox de obrigatoriedade
    container.querySelectorAll('.check-campo-adicional').forEach(check => {
      check.addEventListener('change', (e) => {
        const el = e.target as HTMLInputElement;
        const idx = Number(el.getAttribute('data-idx'));
        this.camposAdicionaisEmEdicao[idx].obrigatorio = el.checked;
        this.formDirty = true;
      });
    });

    // Remover campo
    container.querySelectorAll('.btn-remover-campo').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const el = e.currentTarget as HTMLButtonElement;
        const idx = Number(el.getAttribute('data-idx'));
        this.camposAdicionaisEmEdicao.splice(idx, 1);
        this.formDirty = true;
        this.renderCamposAdicionaisList();
      });
    });
  }

  /**
   * Associa os eventos gerais da tela
   */
  private setupEventListeners(): void {
    const trocarAba = async (novaAba: typeof this.activeTab) => {
      if (this.activeTab === novaAba) return;
      if (this.formDirty) {
        const confirmar = await showCustomConfirm(
          'Existem alterações não salvas no formulário atual. Deseja descartá-las e trocar de aba?',
          'Descartar Alterações'
        );
        if (!confirmar) return;
      }
      this.formDirty = false;
      this.activeTab = novaAba;
      this.render();
      this.setupEventListeners();
    };

    // 0. Alternar Abas (Tabs)
    document.getElementById('tab-tipos-servicos')?.addEventListener('click', () => void trocarAba('tipos'));
    document.getElementById('tab-gestao-destinos')?.addEventListener('click', () => void trocarAba('destinos'));
    document.getElementById('tab-formas-recebimento')?.addEventListener('click', () => void trocarAba('formas'));
    document.getElementById('tab-origens-lead')?.addEventListener('click', () => void trocarAba('origens'));
    document.getElementById('tab-campanhas-btn')?.addEventListener('click', () => void trocarAba('campanhas'));
    document.getElementById('tab-templates-btn')?.addEventListener('click', () => void trocarAba('templates'));
    document.getElementById('tab-metas-btn')?.addEventListener('click', () => void trocarAba('metas'));

    if (this.activeTab === 'campanhas') {
      this.setupCampanhasEvents();
    }

    if (this.activeTab === 'templates') {
      this.setupTemplatesEvents();
    }

    if (this.activeTab === 'metas') {
      this.setupMetasEvents();
    }

    if (this.activeTab === 'tipos') {
      // 1. Botão Adicionar Campo Adicional
      document.getElementById('btn-adicionar-campo-adicional')?.addEventListener('click', () => {
        this.camposAdicionaisEmEdicao.push({
          id: 'campo_' + Date.now().toString().slice(-4),
          label: '',
          tipo: 'text',
          obrigatorio: false,
          alvo: 'dados_adicionais'
        });
        this.formDirty = true;
        this.renderCamposAdicionaisList();
      });

      // 1.1. Botões da Paleta Rápida de Emojis
      this.container.querySelectorAll('.btn-select-preset-icone').forEach(btn => {
        btn.addEventListener('click', () => {
          const emoji = btn.getAttribute('data-emoji');
          const input = document.getElementById('input-tipo-icone') as HTMLInputElement;
          if (emoji && input) {
            input.value = emoji;
            this.formDirty = true;
            input.focus();
          }
        });
      });

      // 2. Submissão do Formulário de Tipo
      const form = document.getElementById('form-cadastro-tipo') as HTMLFormElement;
      form?.addEventListener('input', () => { this.formDirty = true; });
      form?.addEventListener('change', () => { this.formDirty = true; });
      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-salvar-tipo') as HTMLButtonElement | null;
        await withButtonLoading(btn, '⏳ Salvando...', async () => {
          const ok = await this.salvarTipoProduto();
          if (ok) this.formDirty = false;
        });
      });

      // 3. Botão Cancelar Edição
      document.getElementById('btn-cancelar-edicao')?.addEventListener('click', () => {
        this.formDirty = false;
        this.resetForm();
      });

      // 4. Botões de Ação na Tabela (Editar e Toggle Status)
      const btnEditar = this.container.querySelectorAll('.btn-editar-tipo');
      btnEditar.forEach(btn => {
        btn.addEventListener('click', async () => {
          if (this.formDirty) {
            const ok = await showCustomConfirm('Existem alterações não salvas. Deseja descartá-las para editar outro registro?', 'Descartar Alterações');
            if (!ok) return;
          }
          this.formDirty = false;
          const id = btn.getAttribute('data-id');
          const tipo = this.tiposProduto.find(t => t.id === id);
          if (tipo) {
            this.prepararEdicao(tipo);
          }
        });
      });

      const btnToggle = this.container.querySelectorAll('.btn-toggle-ativo-tipo');
      btnToggle.forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const tipo = this.tiposProduto.find(t => t.id === id);
          if (tipo) {
            await this.toggleAtivoTipo(tipo);
          }
        });
      });
    } else if (this.activeTab === 'destinos') {
      // ABA: GESTÃO DE DESTINOS
      // A. Input de Busca
      const inputBusca = document.getElementById('input-busca-destino') as HTMLInputElement;
      inputBusca?.addEventListener('input', () => {
        this.buscaDestinoTermo = inputBusca.value;
        this.renderDestinosTableBodyOnly();
      });

      // B. Submissão do Formulário de Destino
      const formDestino = document.getElementById('form-cadastro-destino') as HTMLFormElement;
      formDestino?.addEventListener('input', () => { this.formDirty = true; });
      formDestino?.addEventListener('change', () => { this.formDirty = true; });
      formDestino?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-salvar-destino') as HTMLButtonElement | null;
        await withButtonLoading(btn, '⏳ Salvando...', async () => {
          const ok = await this.salvarDestino();
          if (ok) this.formDirty = false;
        });
      });

      // C. Cancelar Edição de Destino
      document.getElementById('btn-cancelar-destino-edicao')?.addEventListener('click', () => {
        this.formDirty = false;
        this.editandoDestinoId = null;
        this.render();
        this.setupEventListeners();
      });

      // D. Botões de Ação na Tabela (Editar e Excluir)
      this.container.querySelectorAll('.btn-editar-destino').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (this.formDirty) {
            const ok = await showCustomConfirm('Existem alterações não salvas. Deseja descartá-las para editar outro registro?', 'Descartar Alterações');
            if (!ok) return;
          }
          this.formDirty = false;
          const id = btn.getAttribute('data-id');
          if (id) {
            this.editandoDestinoId = id;
            this.render();
            this.setupEventListeners();
          }
        });
      });

      this.container.querySelectorAll('.btn-excluir-destino').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          if (id) {
            await this.excluirDestino(id);
          }
        });
      });
    } else if (this.activeTab === 'formas') {
      // 1. Seleção de ícones no grid (sem re-renderizar para preservar inputs preenchidos)
      this.container.querySelectorAll('.btn-select-icone-forma').forEach(btn => {
        btn.addEventListener('click', () => {
          const ico = btn.getAttribute('data-icon') || '💵';
          this.selectedIconForma = ico;
          this.formDirty = true;
          const inputIcone = document.getElementById('input-forma-icone') as HTMLInputElement;
          if (inputIcone) inputIcone.value = ico;
          const previewEl = document.getElementById('preview-icone-forma');
          if (previewEl) previewEl.textContent = ico;
          this.container.querySelectorAll('.btn-select-icone-forma').forEach(b => {
            b.classList.remove('border-2', 'border-indigo-600', 'bg-indigo-50', 'dark:bg-indigo-950/60', 'shadow-sm', 'scale-105');
            b.classList.add('border', 'border-transparent', 'hover:border-slate-200', 'dark:hover:border-slate-700', 'hover:bg-white', 'dark:hover:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');
          });
          btn.classList.remove('border', 'border-transparent', 'hover:border-slate-200', 'dark:hover:border-slate-700', 'hover:bg-white', 'dark:hover:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');
          btn.classList.add('border-2', 'border-indigo-600', 'bg-indigo-50', 'dark:bg-indigo-950/60', 'shadow-sm', 'scale-105');
        });
      });

      // 2. Submissão do formulário de forma
      const formForma = document.getElementById('form-cadastro-forma') as HTMLFormElement;
      formForma?.addEventListener('input', () => { this.formDirty = true; });
      formForma?.addEventListener('change', () => { this.formDirty = true; });
      formForma?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-salvar-forma') as HTMLButtonElement | null;
        await withButtonLoading(btn, '⏳ Salvando...', async () => {
          const ok = await this.salvarFormaRecebimento();
          if (ok) this.formDirty = false;
        });
      });

      // 3. Cancelar Edição de Forma
      document.getElementById('btn-cancelar-forma-edicao')?.addEventListener('click', () => {
        this.formDirty = false;
        this.editandoFormaId = null;
        this.selectedIconForma = '💵';
        this.render();
        this.setupEventListeners();
      });

      // 4. Botão Editar Forma
      this.container.querySelectorAll('.btn-editar-forma').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (this.formDirty) {
            const ok = await showCustomConfirm('Existem alterações não salvas. Deseja descartá-las para editar outro registro?', 'Descartar Alterações');
            if (!ok) return;
          }
          this.formDirty = false;
          const id = btn.getAttribute('data-id');
          const forma = this.formasRecebimento.find(f => f.id === id);
          if (forma) {
            this.prepararEdicaoForma(forma);
          }
        });
      });

      // 5. Botão Toggle Ativo (Tomara)
      this.container.querySelectorAll('.btn-toggle-ativo-forma').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const forma = this.formasRecebimento.find(f => f.id === id);
          if (forma) {
            await this.toggleAtivoForma(forma);
          }
        });
      });
    } else if (this.activeTab === 'origens') {
      // 1. Seleção de ícones no grid (sem re-renderizar para preservar inputs preenchidos)
      this.container.querySelectorAll('.btn-select-icone-origem').forEach(btn => {
        btn.addEventListener('click', () => {
          const ico = btn.getAttribute('data-icon') || '📣';
          this.selectedIconOrigem = ico;
          this.formDirty = true;
          const inputIcone = document.getElementById('input-origem-icone') as HTMLInputElement;
          if (inputIcone) inputIcone.value = ico;
          const previewEl = document.getElementById('preview-icone-origem');
          if (previewEl) previewEl.textContent = ico;
          this.container.querySelectorAll('.btn-select-icone-origem').forEach(b => {
            b.classList.remove('border-2', 'border-indigo-600', 'bg-indigo-50', 'dark:bg-indigo-950/60', 'shadow-sm', 'scale-105');
            b.classList.add('border', 'border-transparent', 'hover:border-slate-200', 'dark:hover:border-slate-700', 'hover:bg-white', 'dark:hover:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');
          });
          btn.classList.remove('border', 'border-transparent', 'hover:border-slate-200', 'dark:hover:border-slate-700', 'hover:bg-white', 'dark:hover:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');
          btn.classList.add('border-2', 'border-indigo-600', 'bg-indigo-50', 'dark:bg-indigo-950/60', 'shadow-sm', 'scale-105');
        });
      });

      // 2. Submissão do formulário de origem
      const formOrigem = document.getElementById('form-cadastro-origem') as HTMLFormElement;
      formOrigem?.addEventListener('input', () => { this.formDirty = true; });
      formOrigem?.addEventListener('change', () => { this.formDirty = true; });
      formOrigem?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-salvar-origem') as HTMLButtonElement | null;
        await withButtonLoading(btn, '⏳ Salvando...', async () => {
          const ok = await this.salvarOrigemLead();
          if (ok) this.formDirty = false;
        });
      });

      // 3. Cancelar Edição de Origem
      document.getElementById('btn-cancelar-origem-edicao')?.addEventListener('click', () => {
        this.cancelarEdicaoOrigem();
      });

      // 4. Botão Editar Origem
      this.container.querySelectorAll('.btn-editar-origem').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (this.formDirty) {
            const ok = await showCustomConfirm('Existem alterações não salvas. Deseja descartá-las para editar outro registro?', 'Descartar Alterações');
            if (!ok) return;
          }
          this.formDirty = false;
          const id = btn.getAttribute('data-id');
          const origem = this.origensLead.find(o => o.id === id);
          if (origem) {
            this.prepararEdicaoOrigem(origem);
          }
        });
      });

      // 5. Botão Toggle Ativo Origem
      this.container.querySelectorAll('.btn-toggle-ativo-origem').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const origem = this.origensLead.find(o => o.id === id);
          if (origem) {
            await this.toggleAtivoOrigem(origem);
          }
        });
      });

      // 6. Botão Excluir Origem
      this.container.querySelectorAll('.btn-excluir-origem').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const origem = this.origensLead.find(o => o.id === id);
          if (origem) {
            await this.excluirOrigem(origem);
          }
        });
      });
    }
  }

  /**
   * Atualiza apenas o corpo da tabela de destinos para evitar re-renderizar todo o formulário
   */
  private renderDestinosTableBodyOnly(): void {
    const tbody = document.getElementById('lista-destinos-body');
    if (!tbody) return;

    const query = this.buscaDestinoTermo.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const filtered = this.destinos.filter(d => {
      const nomeClean = d.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const paisClean = d.pais.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return nomeClean.includes(query) || paisClean.includes(query);
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="3" class="py-8 text-center text-xs text-slate-400 dark:text-slate-400 font-semibold">
            Nenhum destino encontrado.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const isArrumar = d.nome.startsWith('ARRUMAR | ');
      const displayName = isArrumar ? d.nome.replace('ARRUMAR | ', '⚠️ Arrumar: ') : d.nome;
      const displayPais = isArrumar ? '<span class="text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full text-[10px] font-black uppercase">Pendente</span>' : d.pais;
      return `
        <tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors">
          <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">${displayName}</td>
          <td class="py-2.5 px-3">${displayPais}</td>
          <td class="py-2.5 px-3 text-center whitespace-nowrap">
            <div class="inline-flex items-center justify-center gap-1.5">
              <button data-id="${d.id}" class="btn-editar-destino h-8 w-8 inline-flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Editar Destino">
                ✏️
              </button>
              <button data-id="${d.id}" class="btn-excluir-destino h-8 w-8 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer" title="Excluir Destino">
                🗑️
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Reassociar eventos aos botões
    tbody.querySelectorAll('.btn-editar-destino').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.formDirty) {
          const ok = await showCustomConfirm('Existem alterações não salvas. Deseja descartá-las para editar outro registro?', 'Descartar Alterações');
          if (!ok) return;
        }
        this.formDirty = false;
        const id = btn.getAttribute('data-id');
        if (id) {
          this.editandoDestinoId = id;
          this.render();
          this.setupEventListeners();
        }
      });
    });

    tbody.querySelectorAll('.btn-excluir-destino').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (id) {
          await this.excluirDestino(id);
        }
      });
    });
  }

  /**
   * Salva ou atualiza o destino no Supabase
   */
  private async salvarDestino(): Promise<boolean> {
    const nomeVal = (document.getElementById('input-destino-nome') as HTMLInputElement).value.trim();
    const paisVal = (document.getElementById('input-destino-pais') as HTMLInputElement).value.trim();

    if (!nomeVal || !paisVal) {
      this.showToast('Por favor, preencha todos os campos obrigatórios.', 'error');
      return false;
    }

    // Verificar duplicidade antes de inserir/atualizar (case-insensitive)
    const normalizedNome = nomeVal.toLowerCase();
    const normalizedPais = paisVal.toLowerCase();

    const duplicado = this.destinos.find(d => 
      d.id !== this.editandoDestinoId && 
      d.nome.toLowerCase() === normalizedNome && 
      d.pais.toLowerCase() === normalizedPais
    );

    if (duplicado) {
      this.showToast(`O destino "${nomeVal}, ${paisVal}" já está cadastrado.`, 'error');
      return false;
    }

    const payload = {
      nome: nomeVal,
      pais: paisVal,
      updated_at: new Date().toISOString()
    };

    try {
      if (this.editandoDestinoId) {
        const { error } = await supabase
          .from('destinos')
          .update(payload)
          .eq('id', this.editandoDestinoId);

        if (error) throw error;
        this.showToast('Destino atualizado com sucesso!', 'success');
      } else {
        const { error } = await supabase
          .from('destinos')
          .insert(payload);

        if (error) throw error;
        this.showToast('Destino cadastrado com sucesso!', 'success');
      }

      this.editandoDestinoId = null;
      this.formDirty = false;
      await this.loadDestinos();
      this.render();
      this.setupEventListeners();
      return true;
    } catch (err: any) {
      console.error('Erro ao salvar destino:', err);
      this.showToast('Falha ao salvar destino.', 'error', err);
      return false;
    }
  }

  /**
   * Exclui um destino do banco de dados
   */
  private async excluirDestino(id: string): Promise<void> {
    const destino = this.destinos.find(d => d.id === id);
    if (!destino) return;

    const confirm = await showCustomConfirm(
      `Tem certeza que deseja excluir o destino "${destino.nome}, ${destino.pais}"? O histórico de viagens e orçamentos que utilizam este destino permanecerá, mas o vínculo de destino_id será removido.`,
      'Excluir Destino'
    );

    if (!confirm) return;

    try {
      const { error } = await supabase
        .from('destinos')
        .delete()
        .eq('id', id);

      if (error) throw error;

      if (this.editandoDestinoId === id) {
        this.editandoDestinoId = null;
        this.formDirty = false;
      }

      this.showToast('Destino excluído com sucesso!', 'success');
      await this.loadDestinos();
      this.render();
      this.setupEventListeners();
    } catch (err: any) {
      console.error('Erro ao excluir destino:', err);
      this.showToast('Falha ao excluir destino do banco.', 'error', err);
    }
  }

  private async loadFormasRecebimento(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('formas_recebimento')
        .select('*')
        .order('nome', { ascending: true });

      if (error) {
        console.error('Erro ao carregar formas de recebimento do Supabase:', error);
        this.formasRecebimento = [];
        this.showToast('Erro ao carregar formas de recebimento do servidor.', 'error');
      } else {
        this.formasRecebimento = data || [];
      }
    } catch (err: any) {
      console.error('Erro ao buscar formas de recebimento:', err);
      this.formasRecebimento = [];
      this.showToast('Erro ao buscar formas de recebimento do servidor.', 'error');
    }
  }

  private async salvarFormaRecebimento(): Promise<boolean> {
    const nomeVal = (document.getElementById('input-forma-nome') as HTMLInputElement).value.trim();
    const iconeVal = (document.getElementById('input-forma-icone') as HTMLInputElement).value;
    const entraNoBancoVal = (document.getElementById('input-forma-entra-banco') as HTMLInputElement)?.checked !== false;

    if (!nomeVal) {
      this.showToast('Por favor, insira o Tipo de Recebimento.', 'error');
      return false;
    }

    const payload = {
      nome: nomeVal,
      icone: iconeVal,
      entra_no_banco: entraNoBancoVal,
      ativo: true
    };

    try {
      if (this.editandoFormaId) {
        const { error } = await supabase
          .from('formas_recebimento')
          .update(payload)
          .eq('id', this.editandoFormaId);

        if (error) throw error;
        this.showToast('Forma de recebimento atualizada com sucesso!', 'success');
      } else {
        const { error } = await supabase
          .from('formas_recebimento')
          .insert(payload);

        if (error) throw error;
        this.showToast('Forma de recebimento cadastrada com sucesso!', 'success');
      }

      this.editandoFormaId = null;
      this.selectedIconForma = '💵';
      this.formDirty = false;
      await this.loadFormasRecebimento();
      this.render();
      this.setupEventListeners();
      return true;
    } catch (err: any) {
      console.error('Erro ao salvar forma de recebimento no Supabase:', err);
      this.showToast('Erro ao salvar forma de recebimento no banco de dados.', 'error', err);
      return false;
    }
  }

  private async toggleAtivoForma(forma: any): Promise<void> {
    if (['DESCONTO', 'PREJUÍZO'].includes((forma.nome || '').trim().toUpperCase())) {
      this.showToast('Este método de recebimento é fixo do sistema e não pode ser desativado.', 'error');
      return;
    }
    const novoStatus = !forma.ativo;
    try {
      const { error } = await supabase
        .from('formas_recebimento')
        .update({ ativo: novoStatus })
        .eq('id', forma.id);

      if (error) throw error;
      this.showToast(`Forma de recebimento ${novoStatus ? 'ativada' : 'desativada'} com sucesso!`, 'success');
      
      await this.loadFormasRecebimento();
      this.render();
      this.setupEventListeners();
    } catch (err: any) {
      console.error('Erro ao atualizar forma de recebimento no Supabase:', err);
      this.showToast('Erro ao atualizar forma de recebimento no banco de dados.', 'error', err);
    }
  }

  private prepararEdicaoForma(forma: any): void {
    this.editandoFormaId = forma.id;
    this.selectedIconForma = forma.icone;
    this.render();
    this.setupEventListeners();
  }

  // ==========================================
  // GESTÃO DE ORIGENS DE LEAD
  // ==========================================

  private async loadOrigensLead(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('origens_lead')
        .select('*')
        .order('ordem', { ascending: true })
        .order('nome', { ascending: true });

      if (error) {
        // Fallback Zero-Break caso a migration ainda não tenha sido executada
        if (error.code === '42703' || error.code === '42P01' || error.message?.includes('does not exist')) {
          console.warn('Tabela origens_lead não encontrada no banco. Usando dados padrão.', error);
          this.origensLead = [...ORIGENS_LEAD_PADRAO];
          return;
        }
        console.error('Erro ao carregar origens de lead:', error);
        this.origensLead = [...ORIGENS_LEAD_PADRAO];
        this.showToast('Aviso: usando origens padrão devido a erro na consulta.', 'error');
      } else {
        this.origensLead = data && data.length > 0 ? data : [...ORIGENS_LEAD_PADRAO];
      }
    } catch (err: any) {
      console.error('Erro ao buscar origens de lead:', err);
      this.origensLead = [...ORIGENS_LEAD_PADRAO];
    }
  }

  private async salvarOrigemLead(): Promise<boolean> {
    const inputNome = document.getElementById('input-origem-nome') as HTMLInputElement;
    const nomeVal = inputNome?.value || '';
    const iconeVal = this.selectedIconOrigem || '📣';

    const validacao = sanitizarOrigemLead(nomeVal, iconeVal, this.origensLead, this.editandoOrigemId || undefined);
    if (!validacao.valido) {
      this.showToast(validacao.erro || 'Erro na validação da origem.', 'error');
      return false;
    }

    try {
      if (this.editandoOrigemId) {
        const payload = {
          nome: validacao.nome,
          icone: validacao.icone,
          updated_at: new Date().toISOString()
        };
        const { error } = await supabase
          .from('origens_lead')
          .update(payload)
          .eq('id', this.editandoOrigemId);

        if (error) {
          if (error.code === '42703' || error.code === '42P01') {
            this.showToast('Banco não migrado. Execute a migration SQL no Supabase.', 'error');
            return false;
          }
          throw error;
        }
        this.showToast('Origem de lead atualizada com sucesso!', 'success');
      } else {
        const maxOrdem = this.origensLead.reduce((max, item) => Math.max(max, item.ordem || 0), 0);
        const payload = {
          nome: validacao.nome,
          icone: validacao.icone,
          ativo: true,
          ordem: maxOrdem + 10
        };
        const { error } = await supabase
          .from('origens_lead')
          .insert(payload);

        if (error) {
          if (error.code === '42703' || error.code === '42P01') {
            this.showToast('Banco não migrado. Execute a migration SQL no Supabase.', 'error');
            return false;
          }
          throw error;
        }
        this.showToast('Origem de lead cadastrada com sucesso!', 'success');
      }

      this.editandoOrigemId = null;
      this.selectedIconOrigem = '📣';
      this.formDirty = false;
      await this.loadOrigensLead();
      this.render();
      this.setupEventListeners();
      return true;
    } catch (err: any) {
      console.error('Erro ao salvar origem de lead:', err);
      this.showToast('Erro ao salvar origem de lead no banco.', 'error', err);
      return false;
    }
  }

  private async toggleAtivoOrigem(origem: OrigemLead): Promise<void> {
    const novoStatus = !origem.ativo;
    try {
      const { error } = await supabase
        .from('origens_lead')
        .update({ ativo: novoStatus, updated_at: new Date().toISOString() })
        .eq('id', origem.id);

      if (error) throw error;
      this.showToast(`Origem "${origem.nome}" ${novoStatus ? 'ativada' : 'desativada'} com sucesso!`, 'success');
      await this.loadOrigensLead();
      this.render();
      this.setupEventListeners();
    } catch (err: any) {
      console.error('Erro ao alternar status da origem:', err);
      this.showToast('Erro ao atualizar status da origem.', 'error', err);
    }
  }

  private async excluirOrigem(origem: OrigemLead): Promise<void> {
    try {
      // 1. Checar se está em uso em orçamentos
      const checagemUso = await verificarOrigemEmUso(supabase, origem.nome);
      if (checagemUso.emUso) {
        await showCustomAlert(
          `A origem "${origem.nome}" não pode ser excluída porque já foi utilizada em ${checagemUso.totalUso > 1 ? checagemUso.totalUso + ' orçamentos' : 'orçamento existente'}. Você pode desativá-la para não aparecer em novos orçamentos.`,
          'Origem em Uso'
        );
        return;
      }

      const confirmou = await showCustomConfirm(
        `Tem certeza que deseja excluir permanentemente a origem "${origem.nome}"?`,
        'Excluir Origem de Lead',
        { confirmText: 'Excluir', cancelText: 'Cancelar', isDestructive: true }
      );

      if (!confirmou) return;

      const { error } = await supabase
        .from('origens_lead')
        .delete()
        .eq('id', origem.id);

      if (error) throw error;
      if (this.editandoOrigemId === origem.id) {
        this.editandoOrigemId = null;
        this.selectedIconOrigem = '📣';
        this.formDirty = false;
      }
      this.showToast(`Origem "${origem.nome}" excluída com sucesso!`, 'success');
      await this.loadOrigensLead();
      this.render();
      this.setupEventListeners();
    } catch (err: any) {
      console.error('Erro ao excluir origem:', err);
      this.showToast('Erro ao excluir origem de lead.', 'error', err);
    }
  }

  private prepararEdicaoOrigem(origem: OrigemLead): void {
    this.editandoOrigemId = origem.id;
    this.selectedIconOrigem = origem.icone || '📣';
    this.render();
    this.setupEventListeners();
  }

  private cancelarEdicaoOrigem(): void {
    this.formDirty = false;
    this.editandoOrigemId = null;
    this.selectedIconOrigem = '📣';
    this.render();
    this.setupEventListeners();
  }

  /**
   * Prepara o formulário para edição de um tipo existente
   */
  private prepararEdicao(tipo: TipoProduto): void {
    this.editandoTipoId = tipo.id;

    // Copia os campos adicionais para edição
    this.camposAdicionaisEmEdicao = JSON.parse(JSON.stringify(tipo.campos_adicionais || []));

    // Re-renderiza o form
    this.render();
    this.setupEventListeners();
  }

  /**
   * Reseta o formulário para o estado de "Adicionar Novo"
   */
  private resetForm(): void {
    this.editandoTipoId = null;
    this.camposAdicionaisEmEdicao = [];
    
    this.render();
    this.setupEventListeners();
  }

  /**
   * Envia as alterações ou inserções para o Supabase (Tipos de Produto)
   */
  private async salvarTipoProduto(): Promise<boolean> {
    const nomeVal = (document.getElementById('input-tipo-nome') as HTMLInputElement).value.trim();
    let iconeVal = (document.getElementById('input-tipo-icone') as HTMLInputElement).value.trim();
    const ativoVal = (document.getElementById('check-tipo-ativo') as HTMLInputElement).checked;

    if (!nomeVal) {
      this.showToast('Por favor, informe o nome do tipo de produto/serviço.', 'error');
      return false;
    }

    if (!iconeVal) {
      iconeVal = '📦';
    }

    // Validar slugs dos campos dinâmicos
    const idsSet = new Set<string>();
    for (const campo of this.camposAdicionaisEmEdicao) {
      if (!campo.id) {
        this.showToast('Todos os campos adicionais precisam ter um código/ID.', 'error');
        return false;
      }
      if (!campo.label) {
        this.showToast(`O campo com ID "${campo.id}" precisa ter um rótulo/label.`, 'error');
        return false;
      }
      if (idsSet.has(campo.id)) {
        this.showToast(`O ID de campo "${campo.id}" está duplicado. Use identificadores únicos.`, 'error');
        return false;
      }
      if (campo.tipo === 'select' && (!campo.opcoes || campo.opcoes.length === 0)) {
        this.showToast(`O campo do tipo opções "${campo.label}" precisa ter pelo menos uma opção definida.`, 'error');
        return false;
      }
      idsSet.add(campo.id);
    }

    const payload = {
      nome: nomeVal,
      icone: iconeVal,
      ativo: ativoVal,
      campos_adicionais: this.camposAdicionaisEmEdicao,
      updated_at: new Date().toISOString()
    };

    try {
      if (this.editandoTipoId) {
        const { error } = await supabase
          .from('tipos_produto')
          .update(payload)
          .eq('id', this.editandoTipoId);

        if (error) throw error;
        this.showToast('Tipo de produto atualizado com sucesso!', 'success');
      } else {
        const { error } = await supabase
          .from('tipos_produto')
          .insert(payload);

        if (error) throw error;
        this.showToast('Tipo de produto cadastrado com sucesso!', 'success');
      }

      // Recarregar e resetar
      this.formDirty = false;
      this.resetForm();
      await this.loadTiposProduto();
      this.render();
      this.setupEventListeners();
      return true;

    } catch (err: any) {
      console.error('Erro ao salvar tipo de produto:', err);
      this.showToast('Falha ao salvar tipo de produto.', 'error', err);
      return false;
    }
  }

  /**
   * Ativa ou desativa um tipo de produto/serviço
   */
  private async toggleAtivoTipo(tipo: TipoProduto): Promise<void> {
    const confirm = await showCustomConfirm(
      `Deseja realmente ${tipo.ativo ? 'desativar' : 'ativar'} o tipo de serviço "${tipo.nome}"?`,
      'Alterar Status'
    );

    if (!confirm) return;

    try {
      const { error } = await supabase
        .from('tipos_produto')
        .update({ ativo: !tipo.ativo })
        .eq('id', tipo.id);

      if (error) throw error;

      this.showToast(`Tipo "${tipo.nome}" ${!tipo.ativo ? 'ativado' : 'desativado'} com sucesso!`, 'success');
      await this.loadTiposProduto();
      this.render();
      this.setupEventListeners();
    } catch (err: any) {
      console.error('Erro ao alternar status do tipo:', err);
      this.showToast('Erro ao atualizar status do tipo.', 'error', err);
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

  private renderAcessoNegado(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div class="max-w-md w-full bg-white border border-slate-200/80 p-8 rounded-3xl shadow-2xl text-center">
          <div class="w-18 h-18 bg-rose-50 border border-rose-100 text-rose-500 rounded-2xl flex items-center justify-center text-4xl mx-auto mb-5 shadow-inner">
            🔒
          </div>
          <h2 class="text-xl font-black text-slate-800 mb-2">Acesso Restrito</h2>
          <p class="text-slate-400 text-xs font-semibold max-w-xs mx-auto mb-6 leading-relaxed">
            Esta área é destinada exclusivamente a administradores do PaxFlow. Suas credenciais não possuem o nível de acesso necessário.
          </p>
          <button id="btn-login-voltar" class="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/20 transition uppercase">
            Voltar ao Dashboard
          </button>
        </div>
      </div>
    `;
    
    document.getElementById('btn-login-voltar')?.addEventListener('click', () => {
      window.location.reload();
    });
  }

  private renderAuthError(msg: string): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div class="max-w-md w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl text-center">
          <div class="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">🔒</div>
          <h2 class="text-xl font-bold text-slate-800 mb-2">Erro de Carregamento</h2>
          <p class="text-slate-500 text-sm mb-6">${msg}</p>
        </div>
      </div>
    `;
  }

  // --- MIGRATED METHODS FOR CAMPAIGNS, TEMPLATES AND GOALS ---

  private async loadCampaigns(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      this.campaigns = data || [];
    } catch (err: any) {
      console.error('Erro ao carregar campanhas:', err);
    }
  }

  private async loadTemplates(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('templates_mensagem')
        .select('*')
        .order('titulo', { ascending: true });

      if (error) throw error;
      this.templates = data || [];
    } catch (err: any) {
      console.error('Erro ao carregar templates de mensagem:', err);
      this.showToast('Erro ao carregar modelos de mensagens do banco.', 'error', err);
    }
  }

  private async loadMetas(): Promise<void> {
    try {
      this.metas = await MetasService.obterMetaPeriodos();
    } catch (err: any) {
      console.error('Erro ao carregar metas financeiras:', err);
    }
  }

  private setupCampanhasEvents(): void {
    // Abrir modal de criação
    document.getElementById('btn-nova-campanha')?.addEventListener('click', () => this.abrirModalNovaCampanha());

    // Editar campanha
    document.querySelectorAll('.btn-editar-campanha').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-id');
        if (!id) return;
        const cam = this.campaigns.find((c: any) => c.id === id);
        if (cam) {
          this.abrirModalEditarCampanha(cam);
        }
      });
    });

    // Toggle status ativa/inativa
    document.querySelectorAll('.btn-toggle-status-campanha').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-id');
        const active = (e.currentTarget as HTMLElement).getAttribute('data-active') === 'true';
        if (!id) return;
        
        try {
          const { error } = await supabase
            .from('campaigns')
            .update({ ativa: !active })
            .eq('id', id);

          if (error) throw error;
          
          this.showToast(`Campanha ${!active ? 'ativada' : 'pausada'} com sucesso!`, 'success');
          await this.loadCampaigns();
          this.render();
          this.setupEventListeners();
        } catch (err: any) {
          console.error(err);
          this.showToast('Erro ao atualizar status da campanha.', 'error');
        }
      });
    });

    // Excluir campanha
    document.querySelectorAll('.btn-excluir-campanha').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-id');
        if (!id) return;
        
        const confirmResult = await showCustomConfirm('Deseja realmente excluir esta campanha permanentemente?', 'Excluir Campanha');
        if (confirmResult) {
          try {
            const { error } = await supabase
              .from('campaigns')
              .delete()
              .eq('id', id);

            if (error) throw error;
            
            this.showToast('Campanha excluída com sucesso!', 'success');
            await this.loadCampaigns();
            this.render();
            this.setupEventListeners();
          } catch (err: any) {
            console.error(err);
            this.showToast('Erro ao excluir campanha.', 'error');
          }
        }
      });
    });
  }

  private setupTemplatesEvents(): void {
    // Abrir modal de criação
    document.getElementById('btn-novo-template')?.addEventListener('click', () => this.abrirModalNovoTemplate());

    // Editar template
    document.querySelectorAll('.btn-editar-template').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-id');
        if (id) this.abrirModalNovoTemplate(id);
      });
    });

    // Excluir template
    document.querySelectorAll('.btn-excluir-template').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-id');
        if (!id) return;
        
        const confirmResult = await showCustomConfirm('Deseja realmente excluir este modelo de mensagem permanentemente?', 'Excluir Modelo');
        if (confirmResult) {
          try {
            const { error } = await supabase
              .from('templates_mensagem')
              .delete()
              .eq('id', id);

            if (error) throw error;
            
            this.showToast('Modelo de mensagem excluído com sucesso!', 'success');
            await this.loadTemplates();
            this.render();
            this.setupEventListeners();
          } catch (err: any) {
            console.error(err);
            this.showToast('Erro ao excluir modelo de mensagem.', 'error');
          }
        }
      });
    });
  }

  private setupMetasEvents(): void {
    const deleteButtons = document.querySelectorAll('.btn-excluir-meta');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;

        const confirm = await showCustomConfirm(
          'Deseja realmente excluir este período de meta? Todas as faixas associadas serão excluídas definitivamente.',
          'Confirmar Exclusão de Meta'
        );

        if (confirm) {
          try {
            await MetasService.excluirMetaPeriodo(id);
            this.showToast('Período de meta excluído com sucesso!', 'success');
            await this.loadMetas();
            this.render();
            this.setupEventListeners();
          } catch (err: any) {
            this.showToast('Erro ao excluir meta.', 'error');
          }
        }
      });
    });

    const editButtons = document.querySelectorAll('.btn-editar-meta');
    editButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;
        this.abrirModalEditarMeta(id);
      });
    });

    document.getElementById('btn-nova-meta')?.addEventListener('click', () => {
      this.abrirModalNovaMeta();
    });
  }

  private abrirModalNovoTemplate(templateId?: string): void {
    const editando = this.templates.find(t => t.id === templateId);
    
    this.limparModalDismiss();
    document.getElementById('editar-meta-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'novo-template-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    
    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[500px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar relative" id="novo-template-card">
        
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div class="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold rounded-2xl flex items-center justify-center text-xl border border-indigo-100/40 mb-3">
            💬
          </div>
          <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">${editando ? 'Editar Modelo' : 'Criar Novo Modelo'}</h2>
          <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mt-1">Configure o texto da mensagem e as variáveis de substituição</p>
        </div>

        <form id="form-novo-template" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Título do Modelo *</label>
            <input id="input-tem-titulo" type="text" required value="${editando ? editando.titulo : ''}" placeholder="Ex: Boas-vindas Pós-Viagem" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Descrição / Finalidade *</label>
            <input id="input-tem-descricao" type="text" required value="${editando ? editando.descricao : ''}" placeholder="Ex: Mensagem enviada após o retorno, com NPS." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 flex items-center justify-between">
              <span>Conteúdo da Mensagem *</span>
              <span class="text-[9px] text-slate-400 dark:text-slate-400 font-semibold lowercase">variáveis suportadas: {{cliente}}, {{destino}}, {{localizador}}, etc.</span>
            </label>
            <div class="flex flex-wrap gap-1.5 mb-2.5 select-none" id="container-variaveis-pills">
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{cliente}}">📋 {{cliente}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{destino}}">✈️ {{destino}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{localizador}}">🔑 {{localizador}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{consultor}}">👤 {{consultor}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{link_itinerario}}">🔗 {{link_itinerario}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{link_feedback}}">⭐ {{link_feedback}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{data_ida}}">📅 {{data_ida}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{data_volta}}">📅 {{data_volta}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{valor_total}}">💰 {{valor_total}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{nome_agencia}}">🏢 {{nome_agencia}}</span>
              <span class="var-pill cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-lg text-[9px] font-bold border border-indigo-100/50 dark:border-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition flex items-center gap-1" draggable="true" data-var="{{contato_consultor}}">📞 {{contato_consultor}}</span>
            </div>
            <textarea id="input-tem-conteudo" required rows="6" placeholder="Olá, {{cliente}}! Como foi sua viagem para {{destino}}?..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs resize-none">${editando ? editando.conteudo : ''}</textarea>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 flex items-center">
              Variáveis do Sistema Utilizadas (separadas por vírgula) * ${renderHelpIcon('editor-templates-drag-drop')}
            </label>
            <input id="input-tem-variaveis" type="text" required value="${editando && editando.variaveis_suportadas ? editando.variaveis_suportadas.join(', ') : 'cliente, destino, consultor'}" placeholder="cliente, destino, localizador, consultor, link_itinerario, link_feedback" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            <p class="text-[9px] text-slate-400 dark:text-slate-400 font-semibold mt-1">Insira exatamente as variáveis que você usou entre {{ }} no texto (ex: cliente, destino, consultor).</p>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-tem-cancel" type="button" class="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-bold text-xs rounded-xl transition uppercase">
              Cancelar
            </button>
            <button id="btn-tem-submit" type="submit" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-indigo-600/20 uppercase tracking-wider flex items-center justify-center">
              ${editando ? 'Salvar Alterações' : 'Criar Modelo'}
            </button>
          </div>
        </form>
      </div>
    `;

    this.limparModalDismiss();
    document.getElementById('novo-template-overlay')?.remove();
    document.body.appendChild(overlay);
    const textarea = overlay.querySelector('#input-tem-conteudo') as HTMLTextAreaElement;
    const inputVariaveis = overlay.querySelector('#input-tem-variaveis') as HTMLInputElement;
    const pills = overlay.querySelectorAll('.var-pill');

    const sincronizarVariavelNoInput = (varName: string) => {
      const cleanVarName = varName.replace(/[{}]/g, '').trim();
      const currentVars = inputVariaveis.value.split(',').map(v => v.trim()).filter(v => v !== '');
      if (!currentVars.includes(cleanVarName)) {
        currentVars.push(cleanVarName);
        inputVariaveis.value = currentVars.join(', ');
      }
    };

    const inserirTextoNaPosicaoCursor = (textoParaInserir: string) => {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const originalText = textarea.value;
      textarea.value = originalText.substring(0, start) + textoParaInserir + originalText.substring(end);
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + textoParaInserir.length;
      sincronizarVariavelNoInput(textoParaInserir);
    };

    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const varName = (pill as HTMLElement).dataset.var || '';
        inserirTextoNaPosicaoCursor(varName);
      });

      pill.addEventListener('dragstart', (e: any) => {
        e.dataTransfer.setData('text/plain', (pill as HTMLElement).dataset.var || '');
      });
    });

    textarea.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    textarea.addEventListener('drop', (e: any) => {
      e.preventDefault();
      const varName = e.dataTransfer.getData('text/plain');
      if (varName && varName.startsWith('{{')) {
        inserirTextoNaPosicaoCursor(varName);
      }
    });

    setTimeout(() => {
      overlay.classList.add('opacity-100');
      overlay.querySelector('#novo-template-card')?.classList.remove('scale-95');
      overlay.querySelector('#novo-template-card')?.classList.add('scale-100');
    }, 10);

    const fechar = () => {
      this.limparModalDismiss();
      overlay.classList.remove('opacity-100');
      overlay.querySelector('#novo-template-card')?.classList.remove('scale-100');
      overlay.querySelector('#novo-template-card')?.classList.add('scale-95');
      setTimeout(() => overlay.remove(), 300);
    };
    this.modalDismissCleanup = attachModalDismiss({ overlay, onClose: fechar });

    overlay.querySelector('#btn-tem-cancel')?.addEventListener('click', fechar);

    const form = overlay.querySelector('#form-novo-template') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = overlay.querySelector('#btn-tem-submit') as HTMLButtonElement;
      const titulo = (overlay.querySelector('#input-tem-titulo') as HTMLInputElement).value;
      const descricao = (overlay.querySelector('#input-tem-descricao') as HTMLInputElement).value;
      const conteudo = (overlay.querySelector('#input-tem-conteudo') as HTMLTextAreaElement).value;
      const variaveisRaw = (overlay.querySelector('#input-tem-variaveis') as HTMLInputElement).value;
      const variaveis = variaveisRaw.split(',').map(v => v.trim()).filter(v => v !== '');

      submitBtn.disabled = true;
      submitBtn.textContent = 'Gravando...';

      try {
        const payload = {
          titulo,
          descricao,
          conteudo,
          variaveis_suportadas: variaveis
        };

        let dbResult;
        if (editando) {
          dbResult = await supabase
            .from('templates_mensagem')
            .update(payload)
            .eq('id', editando.id);
        } else {
          dbResult = await supabase
            .from('templates_mensagem')
            .insert(payload);
        }

        if (dbResult.error) throw dbResult.error;

        this.showToast(editando ? 'Modelo atualizado com sucesso!' : 'Modelo criado com sucesso!', 'success');
        fechar();
        await this.loadTemplates();
        this.render();
        this.setupEventListeners();

      } catch (err: any) {
        console.error('Erro ao gravar modelo de mensagem:', err);
        submitBtn.disabled = false;
        submitBtn.textContent = editando ? 'Salvar Alterações' : 'Criar Modelo';
        showCustomAlert('Erro ao gravar modelo de mensagem.', 'Erro');
      }
    });
  }

  private abrirModalNovaCampanha(): void {
    this.limparModalDismiss();
    document.getElementById('editar-meta-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'nova-campanha-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    
    // Obter lista de medalhas do BADGE_DEFINITIONS
    const badgeOptions = BADGE_DEFINITIONS.map(b => `
      <option value="${b.key}">${b.emoji} ${b.nome} (${b.categoria})</option>
    `).join('');

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[500px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar relative" id="nova-campanha-card">
        
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div class="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold rounded-2xl flex items-center justify-center text-xl border border-indigo-100/40 mb-3">
            🎯
          </div>
          <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">Criar Nova Campanha</h2>
          <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mt-1">Configure o período, o parâmetro do processo e a recompensa</p>
        </div>

        <form id="form-nova-campanha" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Título da Campanha *</label>
            <input id="input-cam-titulo" type="text" required placeholder="Ex: Meta de Vendas de Agosto" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Descrição / Regras *</label>
            <textarea id="input-cam-descricao" required rows="3" placeholder="Descreva os detalhes e regras da campanha..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm resize-none"></textarea>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Início *</label>
              <input id="input-cam-inicio" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Fim *</label>
              <input id="input-cam-fim" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Métrica da Meta *</label>
              <select id="select-cam-tipo" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                <option value="orcamento_criado" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📥 Orçamentos Criados (Captação)</option>
                <option value="orcamento_andamento" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🔄 Orçamentos em Andamento (Negociação)</option>
                <option value="orcamento_fechado" selected class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">✅ Orçamentos Fechados (Vendas Concluídas)</option>
                <option value="cliente_criado" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">👤 Clientes Cadastrados</option>
                <option value="xp_acumulado" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">⚡ XP Acumulado</option>
                <option value="lembrete_criado" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🔔 Lembretes Criados</option>
                <option value="reembolso_pago" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">💸 Reembolsos Pagos</option>
                <option value="produto_detalhado" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📦 Produtos Detalhados</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Quantidade Meta *</label>
              <input id="input-cam-quantidade" type="number" min="1" required value="5" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Medalha de Recompensa (Badge) *</label>
            <select id="select-cam-badge" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm select-badge-campaign">
              ${badgeOptions}
            </select>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-cam-cancel" type="button" class="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-bold text-xs rounded-xl transition uppercase">
              Cancelar
            </button>
            <button id="btn-cam-submit" type="submit" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-indigo-600/20 uppercase tracking-wider flex items-center justify-center">
              Criar Campanha
            </button>
          </div>
        </form>
      </div>
    `;

    this.limparModalDismiss();
    document.getElementById('nova-campanha-overlay')?.remove();
    document.body.appendChild(overlay);

    setTimeout(() => {
      overlay.classList.add('opacity-100');
      overlay.querySelector('#nova-campanha-card')?.classList.remove('scale-95');
      overlay.querySelector('#nova-campanha-card')?.classList.add('scale-100');
    }, 10);

    const fechar = () => {
      this.limparModalDismiss();
      overlay.classList.remove('opacity-100');
      overlay.querySelector('#nova-campanha-card')?.classList.remove('scale-100');
      overlay.querySelector('#nova-campanha-card')?.classList.add('scale-95');
      setTimeout(() => overlay.remove(), 300);
    };
    this.modalDismissCleanup = attachModalDismiss({ overlay, onClose: fechar });

    overlay.querySelector('#btn-cam-cancel')?.addEventListener('click', fechar);

    const form = overlay.querySelector('#form-nova-campanha') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = overlay.querySelector('#btn-cam-submit') as HTMLButtonElement;
      const titulo = (overlay.querySelector('#input-cam-titulo') as HTMLInputElement).value;
      const descricao = (overlay.querySelector('#input-cam-descricao') as HTMLInputElement).value;
      const data_inicio = (overlay.querySelector('#input-cam-inicio') as HTMLInputElement).value;
      const data_fim = (overlay.querySelector('#input-cam-fim') as HTMLInputElement).value;
      const tipo_meta = (overlay.querySelector('#select-cam-tipo') as HTMLSelectElement).value;
      const meta_quantidade = Number((overlay.querySelector('#input-cam-quantidade') as HTMLInputElement).value);
      const badge_key = (overlay.querySelector('#select-cam-badge') as HTMLSelectElement).value;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Criando...';

      try {
        // 1. Inserir campanha no banco
        const { data: camData, error: camError } = await supabase
          .from('campaigns')
          .insert({
            titulo,
            descricao,
            data_inicio: formatBrDateToIso(data_inicio) || data_inicio,
            data_fim: formatBrDateToIso(data_fim) || data_fim,
            tipo_meta,
            meta_quantidade,
            badge_key,
            ativa: true
          })
          .select()
          .single();

        if (camError) throw camError;

        // 2. Criar notificações para todos os consultores (para que eles vejam no Inbox e no login)
        const { data: perfis, error: pErr } = await supabase
          .from('profiles')
          .select('id')
          .eq('ativo', true);

        if (!pErr && perfis && perfis.length > 0) {
          const notificationsPayload = perfis.map(p => ({
            user_id: p.id,
            tipo_item: 'campanha',
            comentario_id: null,
            item_id: camData.id,
            parent_id: camData.id,
            campaign_id: camData.id,
            lida: false,
            arquivada: false
          }));

          await supabase.from('notificacoes').insert(notificationsPayload);
        }

        this.showToast('Campanha criada com sucesso e equipe notificada!', 'success');
        fechar();
        await this.loadCampaigns();
        this.render();
        this.setupEventListeners();

      } catch (err: any) {
        console.error('Erro ao criar campanha:', err);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Criar Campanha';
        showCustomAlert(`Falha ao criar campanha: ${err.message}`, 'Erro');
      }
    });
  }

  /**
   * Abre o Modal Interativo de Edição de Campanha
   */
  private abrirModalEditarCampanha(cam: any): void {
    this.limparModalDismiss();
    document.getElementById('editar-meta-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'editar-campanha-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    
    const badgeOptions = BADGE_DEFINITIONS.map(b => `
      <option value="${b.key}" ${cam.badge_key === b.key ? 'selected' : ''}>${b.emoji} ${b.nome} (${b.categoria})</option>
    `).join('');

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[500px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar relative" id="editar-campanha-card">
        
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div class="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold rounded-2xl flex items-center justify-center text-xl border border-indigo-100/40 mb-3">
            ✏️
          </div>
          <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">Editar Campanha</h2>
          <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mt-1">Atualize os parâmetros e a meta da campanha em andamento</p>
        </div>

        <form id="form-editar-campanha" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Título da Campanha *</label>
            <input id="input-edit-cam-titulo" type="text" required value="${cam.titulo || ''}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Descrição / Regras *</label>
            <textarea id="input-edit-cam-descricao" required rows="3" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm resize-none">${cam.descricao || ''}</textarea>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Início *</label>
              <input id="input-edit-cam-inicio" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required value="${cam.data_inicio ? formatIsoDateToBr(cam.data_inicio) : ''}" class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Fim *</label>
              <input id="input-edit-cam-fim" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required value="${cam.data_fim ? formatIsoDateToBr(cam.data_fim) : ''}" class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Métrica da Meta *</label>
              <select id="select-edit-cam-tipo" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                <option value="orcamento_criado" ${cam.tipo_meta === 'orcamento_criado' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📥 Orçamentos Criados (Captação)</option>
                <option value="orcamento_andamento" ${cam.tipo_meta === 'orcamento_andamento' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🔄 Orçamentos em Andamento (Negociação)</option>
                <option value="orcamento_fechado" ${cam.tipo_meta === 'orcamento_fechado' || cam.tipo_meta === 'venda_aceita' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">✅ Orçamentos Fechados (Vendas Concluídas)</option>
                <option value="cliente_criado" ${cam.tipo_meta === 'cliente_criado' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">👤 Clientes Cadastrados</option>
                <option value="xp_acumulado" ${cam.tipo_meta === 'xp_acumulado' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">⚡ XP Acumulado</option>
                <option value="lembrete_criado" ${cam.tipo_meta === 'lembrete_criado' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">🔔 Lembretes Criados</option>
                <option value="reembolso_pago" ${cam.tipo_meta === 'reembolso_pago' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">💸 Reembolsos Pagos</option>
                <option value="produto_detalhado" ${cam.tipo_meta === 'produto_detalhado' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">📦 Produtos Detalhados</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Quantidade Meta *</label>
              <input id="input-edit-cam-quantidade" type="number" min="1" required value="${cam.meta_quantidade || 1}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Medalha de Recompensa (Badge) *</label>
            <select id="select-edit-cam-badge" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm select-badge-campaign">
              ${badgeOptions}
            </select>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-edit-cam-cancel" type="button" class="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-bold text-xs rounded-xl transition uppercase">
              Cancelar
            </button>
            <button id="btn-edit-cam-submit" type="submit" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-indigo-600/20 uppercase tracking-wider flex items-center justify-center">
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    `;

    this.limparModalDismiss();
    document.getElementById('editar-campanha-overlay')?.remove();
    document.body.appendChild(overlay);

    setTimeout(() => {
      overlay.classList.add('opacity-100');
      overlay.querySelector('#editar-campanha-card')?.classList.remove('scale-95');
      overlay.querySelector('#editar-campanha-card')?.classList.add('scale-100');
    }, 10);

    const fechar = () => {
      this.limparModalDismiss();
      overlay.classList.remove('opacity-100');
      overlay.querySelector('#editar-campanha-card')?.classList.remove('scale-100');
      overlay.querySelector('#editar-campanha-card')?.classList.add('scale-95');
      setTimeout(() => overlay.remove(), 300);
    };
    this.modalDismissCleanup = attachModalDismiss({ overlay, onClose: fechar });

    overlay.querySelector('#btn-edit-cam-cancel')?.addEventListener('click', fechar);

    const form = overlay.querySelector('#form-editar-campanha') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = overlay.querySelector('#btn-edit-cam-submit') as HTMLButtonElement;
      const titulo = (overlay.querySelector('#input-edit-cam-titulo') as HTMLInputElement).value;
      const descricao = (overlay.querySelector('#input-edit-cam-descricao') as HTMLInputElement).value;
      const data_inicio = (overlay.querySelector('#input-edit-cam-inicio') as HTMLInputElement).value;
      const data_fim = (overlay.querySelector('#input-edit-cam-fim') as HTMLInputElement).value;
      const tipo_meta = (overlay.querySelector('#select-edit-cam-tipo') as HTMLSelectElement).value;
      const meta_quantidade = Number((overlay.querySelector('#input-edit-cam-quantidade') as HTMLInputElement).value);
      const badge_key = (overlay.querySelector('#select-edit-cam-badge') as HTMLSelectElement).value;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Salvando...';

      try {
        const { error } = await supabase
          .from('campaigns')
          .update({
            titulo,
            descricao,
            data_inicio: formatBrDateToIso(data_inicio) || data_inicio,
            data_fim: formatBrDateToIso(data_fim) || data_fim,
            tipo_meta,
            meta_quantidade,
            badge_key
          })
          .eq('id', cam.id);
        if (error) throw error;

        // Notificar a equipe sobre a atualização da campanha
        const { data: perfis, error: pErr } = await supabase
          .from('profiles')
          .select('id')
          .eq('ativo', true);

        if (!pErr && perfis && perfis.length > 0) {
          const notificationsPayload = perfis.map(p => ({
            user_id: p.id,
            tipo_item: 'campanha',
            comentario_id: null,
            item_id: cam.id,
            parent_id: cam.id,
            campaign_id: cam.id,
            lida: false,
            arquivada: false
          }));

          await supabase.from('notificacoes').insert(notificationsPayload);
        }

        this.showToast('Campanha atualizada com sucesso!', 'success');
        fechar();
        await this.loadCampaigns();
        this.render();
        this.setupEventListeners();

      } catch (err: any) {
        console.error('Erro ao atualizar campanha:', err);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Salvar Alterações';
        showCustomAlert(`Falha ao atualizar campanha: ${err.message}`, 'Erro');
      }
    });
  }

  private abrirModalNovaMeta(): void {
    const aplicarMascaraMonetaria = (inputEl: HTMLInputElement) => {
      attachCurrencyMask(inputEl);
    };

    this.limparModalDismiss();
    document.getElementById('editar-meta-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'nova-meta-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[550px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar" id="nova-meta-card">
        
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div class="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold rounded-2xl flex items-center justify-center text-xl border border-emerald-100 mb-3">
            📅
          </div>
          <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">Criar Período de Metas</h2>
          <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mt-1">Crie metas financeiras de faturamento e faixas de premiação</p>
        </div>

        <form id="form-nova-meta" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Nome do Período *</label>
            <input id="input-meta-nome" type="text" required placeholder="Ex: Metas de Agosto 2026, Campanha Ouro..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Início *</label>
              <input id="input-meta-inicio" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Fim *</label>
              <input id="input-meta-fim" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Cálculo baseado em *</label>
              <select id="select-meta-calculo" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                <option value="bruto" selected class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Faturamento Bruto (Total das Vendas R$)</option>
                <option value="lucro" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Rentabilidade (Comissão + Markup + RAV R$)</option>
                <option value="orcamentos" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Qtd. de Orçamentos Criados (Unidades)</option>
                <option value="vendas" class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Qtd. de Vendas Fechadas (Unidades)</option>
              </select>
            </div>

            <div class="flex items-center gap-6 pt-5">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input id="input-meta-campanha" type="checkbox" class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4.5 w-4.5" />
                <span class="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase">É Campanha</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input id="input-meta-loja" type="checkbox" class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4.5 w-4.5" />
                <span class="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase">Meta Global Loja</span>
              </label>
            </div>
          </div>

          <div id="wrapper-meta-loja" class="hidden">
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Valor da Meta Global da Loja (R$) *</label>
            <input id="input-meta-valor-loja" type="text" value="0,00" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-bold text-sm text-right" />
          </div>

          <!-- Seção de Faixas de Premiação -->
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">Faixas de Premiação / Metas</h3>
              <button id="btn-add-faixa" type="button" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-155 text-indigo-650 rounded-lg text-[10px] font-black uppercase tracking-wider transition">
                + Adicionar Faixa
              </button>
            </div>
            
            <div class="space-y-2" id="container-faixas-premios">
              <!-- Grid dinâmico de faixas -->
              <div class="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-950/40 p-3 rounded-xl border border-slate-150/40 dark:border-slate-800/40 target-faixa-row">
                <div class="col-span-3">
                  <input type="text" placeholder="Nome Faixa" class="input-faixa-nome w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100" value="Bronze" />
                </div>
                <div class="col-span-3">
                  <input type="text" placeholder="Valor Mín. (R$)" class="input-faixa-valor w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 text-right" value="10.000,00" />
                </div>
                <div class="col-span-4">
                  <input type="text" placeholder="Recompensa / Bônus" class="input-faixa-recompensa w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100" value="Recompensa Bronze" />
                </div>
                <div class="col-span-1.5 flex items-center justify-center">
                  <input type="color" class="input-faixa-cor w-7 h-7 rounded border border-slate-250 cursor-pointer" value="#b45309" />
                </div>
                <div class="col-span-0.5 flex justify-end">
                  <button type="button" class="btn-remove-faixa text-rose-500 hover:text-rose-700 font-bold text-xs p-1">❌</button>
                </div>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-meta-cancel" type="button" class="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-bold text-xs rounded-xl transition uppercase">
              Cancelar
            </button>
            <button id="btn-meta-submit" type="submit" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-emerald-600/20 uppercase tracking-wider flex items-center justify-center">
              Criar Meta / Campanha
            </button>
          </div>
        </form>
      </div>
    `;

    this.limparModalDismiss();
    document.getElementById('nova-meta-overlay')?.remove();
    document.body.appendChild(overlay);

    // Aplicar máscaras
    aplicarMascaraMonetaria(overlay.querySelector('#input-meta-valor-loja') as HTMLInputElement);
    aplicarMascaraMonetaria(overlay.querySelector('.input-faixa-valor') as HTMLInputElement);

    setTimeout(() => {
      overlay.classList.add('opacity-100');
      overlay.querySelector('#nova-meta-card')?.classList.remove('scale-95');
      overlay.querySelector('#nova-meta-card')?.classList.add('scale-100');
    }, 10);

    // Toggle meta loja
    overlay.querySelector('#input-meta-loja')?.addEventListener('change', (e) => {
      const active = (e.target as HTMLInputElement).checked;
      const wrap = overlay.querySelector('#wrapper-meta-loja');
      if (active) {
        wrap?.classList.remove('hidden');
      } else {
        wrap?.classList.add('hidden');
      }
    });

    // Add Faixa click
    overlay.querySelector('#btn-add-faixa')?.addEventListener('click', () => {

      const container = overlay.querySelector('#container-faixas-premios');
      if (!container) return;

      const row = document.createElement('div');
      row.className = 'grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-950/40 p-3 rounded-xl border border-slate-150/40 dark:border-slate-800/40 target-faixa-row';
      row.innerHTML = `
        <div class="col-span-3">
          <input type="text" placeholder="Nome Faixa" class="input-faixa-nome w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100" />
        </div>
        <div class="col-span-3">
          <input type="text" placeholder="Valor Mín. (R$)" class="input-faixa-valor w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 text-right" value="0,00" />
        </div>
        <div class="col-span-4">
          <input type="text" placeholder="Recompensa / Bônus" class="input-faixa-recompensa w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100" />
        </div>
        <div class="col-span-1.5 flex items-center justify-center">
          <input type="color" class="input-faixa-cor w-7 h-7 rounded border border-slate-250 cursor-pointer" value="#6366f1" />
        </div>
        <div class="col-span-0.5 flex justify-end">
          <button type="button" class="btn-remove-faixa text-rose-500 hover:text-rose-700 font-bold text-xs p-1">❌</button>
        </div>
      `;
      container.appendChild(row);
      aplicarMascaraMonetaria(row.querySelector('.input-faixa-valor') as HTMLInputElement);

      row.querySelector('.btn-remove-faixa')?.addEventListener('click', () => {
        row.remove();
      });
    });

    // Remove first row trigger
    overlay.querySelector('.btn-remove-faixa')?.addEventListener('click', (e) => {
      (e.target as HTMLElement).closest('.target-faixa-row')?.remove();
    });

    this.modalDismissCleanup = attachModalDismiss({
      overlay,
      onClose: () => this.fecharModalNovaMeta()
    });
    overlay.querySelector('#btn-meta-cancel')?.addEventListener('click', () => this.fecharModalNovaMeta());

    const form = overlay.querySelector('#form-nova-meta') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn = overlay.querySelector('#btn-meta-submit') as HTMLButtonElement;
      const nome = (overlay.querySelector('#input-meta-nome') as HTMLInputElement).value;
      const dataInicioRaw = (overlay.querySelector('#input-meta-inicio') as HTMLInputElement).value.trim();
      const dataFimRaw = (overlay.querySelector('#input-meta-fim') as HTMLInputElement).value.trim();
      const dataInicio = formatBrDateToIso(dataInicioRaw) || dataInicioRaw;
      const dataFim = formatBrDateToIso(dataFimRaw) || dataFimRaw;
      const tipoCalculo = (overlay.querySelector('#select-meta-calculo') as HTMLSelectElement).value as 'bruto' | 'lucro';
      const isCampanha = (overlay.querySelector('#input-meta-campanha') as HTMLInputElement).checked;
      const isMetaLoja = (overlay.querySelector('#input-meta-loja') as HTMLInputElement).checked;
      const valorMetaLojaRaw = (overlay.querySelector('#input-meta-valor-loja') as HTMLInputElement).value;
      const valorMetaLoja = isMetaLoja ? (parseBrFloat(valorMetaLojaRaw) || 0) : 0;

      const faixas: any[] = [];
      const rows = overlay.querySelectorAll('.target-faixa-row');
      rows.forEach(row => {
        const fNome = (row.querySelector('.input-faixa-nome') as HTMLInputElement).value;
        const fValorRaw = (row.querySelector('.input-faixa-valor') as HTMLInputElement).value;
        const fValor = parseBrFloat(fValorRaw) || 0;
        const fRecompensa = (row.querySelector('.input-faixa-recompensa') as HTMLInputElement).value || '';
        const fCor = (row.querySelector('.input-faixa-cor') as HTMLInputElement).value || '#6366f1';
        if (fNome && fValor > 0) {
          faixas.push({
            nome: fNome,
            valor_minimo: fValor,
            bonus_xp: Math.round(fValor * 0.1),
            recompensa: fRecompensa,
            cor: fCor
          });
        }
      });

      if (!isMetaLoja && faixas.length === 0) {
        this.showToast('Por favor, adicione pelo menos uma faixa de premiação válida.', 'error');
        return;
      }

      if (isMetaLoja && valorMetaLoja <= 0) {
        this.showToast('Por favor, informe o valor da Meta Global da Loja.', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Criando...';

      try {
        await MetasService.criarMetaPeriodo({
          nome,
          data_inicio: dataInicio,
          data_fim: dataFim,
          tipo_calculo: tipoCalculo,
          is_campanha: isCampanha,
          is_meta_loja: isMetaLoja,
          valor_meta: valorMetaLoja
        }, faixas);

        this.showToast('Período de meta criado com sucesso!', 'success');
        this.fecharModalNovaMeta();
        await this.loadMetas();
        this.render();
        this.setupEventListeners();
      } catch (err: any) {
        console.error('Erro ao criar metas:', err);
        this.showToast('Erro ao criar período de metas.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Criar Meta / Campanha';
      }
    });
  }

  private fecharModalNovaMeta(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    const overlay = document.getElementById('nova-meta-overlay');
    if (!overlay) return;
    document.getElementById('nova-meta-card')?.classList.remove('scale-100');
    document.getElementById('nova-meta-card')?.classList.add('scale-95');
    overlay.classList.remove('opacity-100');
    overlay.classList.add('opacity-0');
    setTimeout(() => {
      overlay.remove();
    }, 300);
  }

  private abrirModalEditarMeta(metaId: string): void {
    const meta = this.metas.find(m => m.id === metaId);
    if (!meta) {
      this.showToast('Meta não encontrada.', 'error');
      return;
    }

    const aplicarMascaraMonetaria = (inputEl: HTMLInputElement) => {
      attachCurrencyMask(inputEl);
    };

    this.limparModalDismiss();
    document.getElementById('editar-meta-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'editar-meta-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    const renderFaixasHTML = (meta.faixas || []).map(f => {
      const formattedMin = f.valor_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return `
        <div class="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-950/40 p-3 rounded-xl border border-slate-150/40 dark:border-slate-800/40 target-faixa-row">
          <div class="col-span-3">
            <input type="text" placeholder="Nome Faixa" required class="input-faixa-nome w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100" value="${f.nome}" />
          </div>
          <div class="col-span-3">
            <input type="text" placeholder="Valor Mín. (R$)" required class="input-faixa-valor w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 text-right" value="${formattedMin}" />
          </div>
          <div class="col-span-4">
            <input type="text" placeholder="Recompensa / Bônus" class="input-faixa-recompensa w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100" value="${f.recompensa || ''}" />
          </div>
          <div class="col-span-1.5 flex items-center justify-center">
            <input type="color" class="input-faixa-cor w-7 h-7 rounded border border-slate-250 cursor-pointer" value="${f.cor || '#6366f1'}" />
          </div>
          <div class="col-span-0.5 flex justify-end">
            <button type="button" class="btn-remove-faixa text-rose-500 hover:text-rose-700 font-bold text-xs p-1">❌</button>
          </div>
        </div>
      `;
    }).join('');

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[550px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar" id="editar-meta-card">
        
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div class="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold rounded-2xl flex items-center justify-center text-xl border border-indigo-100 mb-3">
            ✏️
          </div>
          <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">Editar Período de Metas</h2>
          <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mt-1">Atualize as regras e faixas de premiação</p>
        </div>

        <form id="form-editar-meta" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Nome do Período *</label>
            <input id="input-meta-nome" type="text" required value="${meta.nome}" placeholder="Ex: Metas de Agosto 2026, Campanha Ouro..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Início *</label>
              <input id="input-meta-inicio" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required value="${meta.data_inicio ? formatIsoDateToBr(meta.data_inicio) : ''}" class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Data de Fim *</label>
              <input id="input-meta-fim" type="text" data-mask="date" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required value="${meta.data_fim ? formatIsoDateToBr(meta.data_fim) : ''}" class="date-input w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Cálculo baseado em *</label>
              <select id="select-meta-calculo" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-semibold text-sm">
                <option value="bruto" ${meta.tipo_calculo === 'bruto' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Faturamento Bruto (Total das Vendas R$)</option>
                <option value="lucro" ${meta.tipo_calculo === 'lucro' || (meta.tipo_calculo as string) === 'liquido' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Rentabilidade (Comissão + Markup + RAV R$)</option>
                <option value="orcamentos" ${meta.tipo_calculo === 'orcamentos' || meta.tipo_calculo === 'qtd_orcamentos' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Qtd. de Orçamentos Criados (Unidades)</option>
                <option value="vendas" ${meta.tipo_calculo === 'vendas' || meta.tipo_calculo === 'qtd_vendas' ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Qtd. de Vendas Fechadas (Unidades)</option>
              </select>
            </div>

            <div class="flex items-center gap-6 pt-5">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input id="input-meta-campanha" type="checkbox" ${meta.is_campanha ? 'checked' : ''} class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4.5 w-4.5" />
                <span class="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase">É Campanha</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input id="input-meta-loja" type="checkbox" ${meta.is_meta_loja ? 'checked' : ''} class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4.5 w-4.5" />
                <span class="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase">Meta Global Loja</span>
              </label>
            </div>
          </div>

          <div id="wrapper-meta-loja" class="${meta.is_meta_loja ? '' : 'hidden'}">
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Valor da Meta Global da Loja (R$) *</label>
            <input id="input-meta-valor-loja" type="text" value="${(meta.valor_meta || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-bold text-sm text-right" />
          </div>

          <!-- Seção de Faixas de Premiação -->
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">Faixas de Premiação / Metas</h3>
              <button id="btn-add-faixa" type="button" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-155 text-indigo-650 rounded-lg text-[10px] font-black uppercase tracking-wider transition">
                + Adicionar Faixa
              </button>
            </div>
            
            <div class="space-y-2" id="container-faixas-premios">
              ${renderFaixasHTML}
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button id="btn-meta-cancel" type="button" class="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-bold text-xs rounded-xl transition uppercase">
              Cancelar
            </button>
            <button id="btn-meta-submit" type="submit" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-emerald-600/20 uppercase tracking-wider flex items-center justify-center">
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);

    aplicarMascaraMonetaria(overlay.querySelector('#input-meta-valor-loja') as HTMLInputElement);
    overlay.querySelectorAll('.input-faixa-valor').forEach(inp => aplicarMascaraMonetaria(inp as HTMLInputElement));

    setTimeout(() => {
      overlay.classList.add('opacity-100');
      document.getElementById('editar-meta-card')?.classList.remove('scale-95');
      document.getElementById('editar-meta-card')?.classList.add('scale-100');
    }, 10);

    // Toggle meta loja
    overlay.querySelector('#input-meta-loja')?.addEventListener('change', (e) => {
      const active = (e.target as HTMLInputElement).checked;
      const wrap = document.getElementById('wrapper-meta-loja');
      if (active) {
        wrap?.classList.remove('hidden');
      } else {
        wrap?.classList.add('hidden');
      }
    });

    // Add Faixa click
    overlay.querySelector('#btn-add-faixa')?.addEventListener('click', () => {

      const container = document.getElementById('container-faixas-premios');
      if (!container) return;

      const row = document.createElement('div');
      row.className = 'grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-950/40 p-3 rounded-xl border border-slate-150/40 dark:border-slate-800/40 target-faixa-row';
      row.innerHTML = `
        <div class="col-span-3">
          <input type="text" placeholder="Nome Faixa" required class="input-faixa-nome w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100" />
        </div>
        <div class="col-span-3">
          <input type="text" placeholder="Valor Mín. (R$)" required class="input-faixa-valor w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 text-right" value="0,00" />
        </div>
        <div class="col-span-4">
          <input type="text" placeholder="Recompensa / Bônus" class="input-faixa-recompensa w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100" />
        </div>
        <div class="col-span-1.5 flex items-center justify-center">
          <input type="color" class="input-faixa-cor w-7 h-7 rounded border border-slate-250 cursor-pointer" value="#6366f1" />
        </div>
        <div class="col-span-0.5 flex justify-end">
          <button type="button" class="btn-remove-faixa text-rose-500 hover:text-rose-700 font-bold text-xs p-1">❌</button>
        </div>
      `;
      container.appendChild(row);
      aplicarMascaraMonetaria(row.querySelector('.input-faixa-valor') as HTMLInputElement);

      row.querySelector('.btn-remove-faixa')?.addEventListener('click', () => {
        row.remove();
      });
    });

    // Remove row triggers
    overlay.querySelectorAll('.btn-remove-faixa').forEach(btn => {
      btn.addEventListener('click', (e) => {
        (e.target as HTMLElement).closest('.target-faixa-row')?.remove();
      });
    });

    this.modalDismissCleanup = attachModalDismiss({
      overlay,
      onClose: () => this.fecharModalEditarMeta()
    });
    overlay.querySelector('#btn-meta-cancel')?.addEventListener('click', () => this.fecharModalEditarMeta());

    const form = overlay.querySelector('#form-editar-meta') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn = overlay.querySelector('#btn-meta-submit') as HTMLButtonElement;
      const nome = (overlay.querySelector('#input-meta-nome') as HTMLInputElement).value;
      const dataInicioRaw = (overlay.querySelector('#input-meta-inicio') as HTMLInputElement).value.trim();
      const dataFimRaw = (overlay.querySelector('#input-meta-fim') as HTMLInputElement).value.trim();
      const dataInicio = formatBrDateToIso(dataInicioRaw) || dataInicioRaw;
      const dataFim = formatBrDateToIso(dataFimRaw) || dataFimRaw;
      const tipoCalculo = (overlay.querySelector('#select-meta-calculo') as HTMLSelectElement).value as 'bruto' | 'lucro';
      const isCampanha = (overlay.querySelector('#input-meta-campanha') as HTMLInputElement).checked;
      const isMetaLoja = (overlay.querySelector('#input-meta-loja') as HTMLInputElement).checked;
      const valorMetaLojaRaw = (overlay.querySelector('#input-meta-valor-loja') as HTMLInputElement).value;
      const valorMetaLoja = isMetaLoja ? (parseBrFloat(valorMetaLojaRaw) || 0) : 0;

      const faixas: any[] = [];
      const rows = overlay.querySelectorAll('.target-faixa-row');
      rows.forEach(row => {
        const fNome = (row.querySelector('.input-faixa-nome') as HTMLInputElement).value;
        const fValorRaw = (row.querySelector('.input-faixa-valor') as HTMLInputElement).value;
        const fValor = parseBrFloat(fValorRaw) || 0;
        const fRecompensa = (row.querySelector('.input-faixa-recompensa') as HTMLInputElement).value || '';
        const fCor = (row.querySelector('.input-faixa-cor') as HTMLInputElement).value || '#6366f1';
        if (fNome && fValor > 0) {
          faixas.push({
            nome: fNome,
            valor_minimo: fValor,
            bonus_xp: Math.round(fValor * 0.1),
            recompensa: fRecompensa,
            cor: fCor
          });
        }
      });

      if (!isMetaLoja && faixas.length === 0) {
        this.showToast('Por favor, adicione pelo menos uma faixa de premiação válida.', 'error');
        return;
      }

      if (isMetaLoja && valorMetaLoja <= 0) {
        this.showToast('Por favor, informe o valor da Meta Global da Loja.', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Salvando...';

      try {
        await MetasService.atualizarMetaPeriodo(meta.id, {
          nome,
          data_inicio: dataInicio,
          data_fim: dataFim,
          tipo_calculo: tipoCalculo,
          is_campanha: isCampanha,
          is_meta_loja: isMetaLoja,
          valor_meta: valorMetaLoja
        }, faixas);

        this.showToast('Período de meta atualizado com sucesso!', 'success');
        this.fecharModalEditarMeta();
        await this.loadMetas();
        this.render();
        this.setupEventListeners();
      } catch (err: any) {
        console.error('Erro ao atualizar metas:', err);
        this.showToast('Erro ao atualizar período de metas.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Salvar Alterações';
      }
    });
  }

  private fecharModalEditarMeta(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    const overlay = document.getElementById('editar-meta-overlay');
    if (!overlay) return;
    document.getElementById('editar-meta-card')?.classList.remove('scale-100');
    document.getElementById('editar-meta-card')?.classList.add('scale-95');
    overlay.classList.remove('opacity-100');
    overlay.classList.add('opacity-0');
    setTimeout(() => {
      overlay.remove();
    }, 300);
  }
}
