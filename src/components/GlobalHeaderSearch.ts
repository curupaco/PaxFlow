import { BalcaoService, ResultadoBuscaBalcao } from '../services/balcaoService';
import { escapeHtml } from '../utils/textHelper';

export interface ComandoNavegacao {
  id: string;
  titulo: string;
  subtitulo: string;
  icone: string;
  page: string;
  extraId?: string;
  palavrasChave: string[];
  requerFinanceiro?: boolean;
  requerAdmin?: boolean;
  requerNextTrip?: boolean;
  requerStudio?: boolean;
}

export interface GlobalSearchOptions {
  podeFinanceiro?: boolean;
  isAdmin?: boolean;
  nextTripEnabled?: boolean;
  studioEnabled?: boolean;
}

const COMANDOS_NAVEGACAO: ComandoNavegacao[] = [
  {
    id: 'nav-analytics',
    titulo: 'Painel Comercial',
    subtitulo: 'Metas, ritmo de vendas e comparativo',
    icone: '📊',
    page: 'analytics',
    palavrasChave: ['painel', 'comercial', 'metas', 'analytics', 'dashboard']
  },
  {
    id: 'nav-inbox',
    titulo: 'Inbox / Mensagens',
    subtitulo: 'Atendimento, alertas e escala',
    icone: '💬',
    page: 'inbox',
    palavrasChave: ['inbox', 'mensagens', 'whatsapp', 'escala', 'alertas']
  },
  {
    id: 'nav-dashboard',
    titulo: 'Viagens',
    subtitulo: 'Acompanhamento operacional e pós-venda',
    icone: '✈️',
    page: 'dashboard',
    palavrasChave: ['viagens', 'viagem', 'embarques', 'operacional', 'nova viagem']
  },
  {
    id: 'nav-orcamentos',
    titulo: 'Orçamentos',
    subtitulo: 'Funil comercial e cotações',
    icone: '📋',
    page: 'orcamentos',
    palavrasChave: ['orcamentos', 'orçamentos', 'cotacao', 'cotação', 'funil', 'kanban']
  },
  {
    id: 'nav-studio',
    titulo: 'PaxFlow Studio',
    subtitulo: 'Propostas interativas e caderno PDF',
    icone: '✨',
    page: 'studio',
    palavrasChave: ['studio', 'proposta', 'roteiro', 'pdf'],
    requerStudio: true
  },
  {
    id: 'nav-clientes',
    titulo: 'Clientes',
    subtitulo: 'Base de passageiros e histórico',
    icone: '👥',
    page: 'clientes',
    palavrasChave: ['clientes', 'passageiros', 'cadastro', 'cpf']
  },
  {
    id: 'nav-reembolsos',
    titulo: 'Reembolsos',
    subtitulo: 'Solicitações e SLA de devoluções',
    icone: '💸',
    page: 'reembolsos',
    palavrasChave: ['reembolsos', 'reembolso', 'estorno', 'sla']
  },
  {
    id: 'nav-next-trip',
    titulo: 'Next Trip Engine',
    subtitulo: 'Oportunidades de recompra de clientes',
    icone: '🔮',
    page: 'next-trip',
    palavrasChave: ['next trip', 'recompra', 'oportunidades'],
    requerNextTrip: true
  },
  {
    id: 'nav-fin-contas',
    titulo: 'Financeiro › Contas a Pagar',
    subtitulo: 'Títulos, remessas e baixas',
    icone: '💳',
    page: 'financeiro',
    extraId: 'contas-pagar',
    palavrasChave: ['contas', 'pagar', 'financeiro', 'remessa', 'boletos'],
    requerFinanceiro: true
  },
  {
    id: 'nav-fin-fluxo',
    titulo: 'Financeiro › Fluxo de Caixa & DRE',
    subtitulo: 'Consolidado e demonstrativo',
    icone: '📈',
    page: 'financeiro',
    extraId: 'fluxo-caixa',
    palavrasChave: ['fluxo', 'dre', 'caixa', 'financeiro'],
    requerFinanceiro: true
  },
  {
    id: 'nav-fin-conciliacao',
    titulo: 'Financeiro › Conciliação Bancária',
    subtitulo: 'Extratos, vendas × banco e fechamentos',
    icone: '🪙',
    page: 'financeiro',
    extraId: 'conciliacao',
    palavrasChave: ['conciliacao', 'conciliação', 'extrato', 'banco', 'santander', 'getnet', 'xp'],
    requerFinanceiro: true
  },
  {
    id: 'nav-relatorios',
    titulo: 'Relatórios',
    subtitulo: 'Faturamento, embarques, NPS e origens',
    icone: '📑',
    page: 'relatorios',
    palavrasChave: ['relatorios', 'relatórios', 'faturamento', 'auditoria', 'nps']
  },
  {
    id: 'nav-cadastros',
    titulo: 'Cadastros',
    subtitulo: 'Destinos, formas de recebimento e origens',
    icone: '🗂️',
    page: 'cadastros',
    palavrasChave: ['cadastros', 'destinos', 'formas', 'origens'],
    requerAdmin: true
  },
  {
    id: 'nav-configuracoes',
    titulo: 'Configurações',
    subtitulo: 'Equipe, permissões, SLAs e integrações',
    icone: '⚙️',
    page: 'configuracoes',
    palavrasChave: ['configuracoes', 'configurações', 'usuarios', 'usuários', 'permissoes', 'claudia'],
    requerAdmin: true
  }
];

function normalizarBusca(txt: string): string {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function buscarComandosNavegacao(
  termo: string,
  opcoes: GlobalSearchOptions = {}
): ComandoNavegacao[] {
  const q = normalizarBusca(termo);
  if (q.length < 2) return [];

  return COMANDOS_NAVEGACAO.filter(cmd => {
    if (cmd.requerFinanceiro && !opcoes.podeFinanceiro) return false;
    if (cmd.requerAdmin && !opcoes.isAdmin) return false;
    if (cmd.requerNextTrip && opcoes.nextTripEnabled === false) return false;
    if (cmd.requerStudio && opcoes.studioEnabled === false) return false;

    const alvo = normalizarBusca(`${cmd.titulo} ${cmd.subtitulo} ${cmd.palavrasChave.join(' ')}`);
    return alvo.includes(q);
  }).slice(0, 5);
}

export class GlobalHeaderSearch {
  private static instance: GlobalHeaderSearch | null = null;
  private static globalListenersAttached = false;

  private container: HTMLElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private dropdownEl: HTMLElement | null = null;
  private searchTimeout: any = null;
  private options: GlobalSearchOptions = {};
  private activeResultIndex: number = -1;
  private latestSearchSeq: number = 0;

  public static init(container: HTMLElement, options?: GlobalSearchOptions): GlobalHeaderSearch {
    if (!GlobalHeaderSearch.instance) {
      GlobalHeaderSearch.instance = new GlobalHeaderSearch(container, options);
    } else {
      GlobalHeaderSearch.instance.container = container;
      if (options) GlobalHeaderSearch.instance.options = options;
      GlobalHeaderSearch.instance.render();
    }
    return GlobalHeaderSearch.instance;
  }

  constructor(container: HTMLElement, options: GlobalSearchOptions = {}) {
    this.container = container;
    this.options = options;
    this.render();
  }

  private render(): void {
    if (!this.container) return;

    const html = `
      <header id="global-header-bar" class="min-h-12 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 md:px-6 md:pt-safe py-2 flex items-center justify-between gap-4 shrink-0 z-40 w-full max-w-full">
        <div class="relative flex-1 max-w-xl">
          <div class="relative">
            <button id="btn-global-search-icon" type="button" class="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer" title="Filtrar resultados na tela">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
            <input id="global-search-input" type="text" placeholder="Pesquisar clientes, viagens ou ir para uma tela..." class="w-full text-xs font-semibold pl-10 pr-20 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-inner" />
            <kbd class="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono rounded border border-slate-300/60 dark:border-slate-700/60 absolute right-8 top-1/2 -translate-y-1/2 pointer-events-none select-none font-bold">Ctrl K</kbd>
            <button id="btn-clear-global-search" type="button" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 hidden text-xs font-bold cursor-pointer" title="Limpar busca">✕</button>
          </div>

          <!-- Dropdown Instantâneo Co-Piloto -->
          <div id="global-search-dropdown" class="hidden absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-y-auto z-[999] max-h-[75vh] custom-scrollbar p-2">
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/50 rounded-xl text-[11px] font-black text-indigo-600 dark:text-indigo-400 shrink-0">
            <span>🤝</span> Modo Co-Piloto Ativo
          </div>
        </div>
      </header>
    `;

    this.container.innerHTML = html;
    this.inputEl = this.container.querySelector('#global-search-input');
    this.dropdownEl = this.container.querySelector('#global-search-dropdown');

    this.setupListeners();
  }

  private getNavigableItems(): HTMLElement[] {
    if (!this.dropdownEl) return [];
    return (Array.from(
      this.dropdownEl.querySelectorAll('.global-nav-item, .global-open-trip, .global-open-orc')
    ) as HTMLElement[]).filter(el => !el.closest('.hidden'));
  }

  private updateActiveHighlight(): void {
    const items = this.getNavigableItems();
    items.forEach((el, idx) => {
      if (idx === this.activeResultIndex) {
        el.classList.add('ring-2', 'ring-indigo-500', 'bg-indigo-50/70', 'dark:bg-indigo-950/60');
        el.scrollIntoView({ block: 'nearest' });
      } else {
        el.classList.remove('ring-2', 'ring-indigo-500', 'bg-indigo-50/70', 'dark:bg-indigo-950/60');
      }
    });
  }

  private closeDropdown(blurInput: boolean = false): void {
    this.latestSearchSeq++;
    clearTimeout(this.searchTimeout);
    if (this.dropdownEl) {
      this.dropdownEl.classList.add('hidden');
    }
    this.activeResultIndex = -1;
    if (blurInput) {
      this.inputEl?.blur();
    }
  }

  private setupListeners(): void {
    if (!this.inputEl || !this.dropdownEl) return;

    const clearBtn = this.container?.querySelector('#btn-clear-global-search') as HTMLElement;
    const lupaBtn = this.container?.querySelector('#btn-global-search-icon') as HTMLElement;

    const submitSearch = () => {
      const q = (this.inputEl?.value || '').trim();
      clearTimeout(this.searchTimeout);

      window.dispatchEvent(new CustomEvent('paxflow-global-search-submit', { detail: { termo: q } }));
      this.closeDropdown(true);
    };

    this.inputEl.addEventListener('input', (e) => {
      const q = (e.target as HTMLInputElement).value;
      this.activeResultIndex = -1;

      if (clearBtn) {
        clearBtn.classList.toggle('hidden', q.length === 0);
      }

      clearTimeout(this.searchTimeout);
      const seq = ++this.latestSearchSeq;

      if (q.length === 0) {
        this.closeDropdown(false);
        window.dispatchEvent(new CustomEvent('paxflow-global-search-submit', { detail: { termo: '' } }));
        return;
      }

      if (q.trim().length < 2) {
        this.closeDropdown(false);
        return;
      }

      const comandos = buscarComandosNavegacao(q, this.options);
      this.dropdownEl!.classList.remove('hidden');
      this.dropdownEl!.innerHTML = `
        ${this.renderComandosHtml(comandos)}
        <div class="p-4 text-center text-xs font-bold text-indigo-600 dark:text-indigo-400 animate-pulse">
          🔍 Consultando base de dados em tempo real...
        </div>
      `;
      this.attachComandosListeners();

      this.searchTimeout = setTimeout(async () => {
        const resultados = await BalcaoService.buscarMulticriterio(q);
        if (seq !== this.latestSearchSeq) return;
        if (!this.inputEl || this.inputEl.value !== q) return;
        if (!this.dropdownEl || this.dropdownEl.classList.contains('hidden')) return;
        this.renderSearchResults(q, resultados, comandos);
      }, 250);
    });

    this.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
      const dropdownAberto = this.dropdownEl && !this.dropdownEl.classList.contains('hidden');
      if (e.key === 'Escape') {
        if (dropdownAberto) {
          e.preventDefault();
          e.stopPropagation();
          this.latestSearchSeq++;
          clearTimeout(this.searchTimeout);
          this.closeDropdown(true);
        }
        return;
      }

      if (dropdownAberto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        const items = this.getNavigableItems();
        if (items.length > 0) {
          e.preventDefault();
          if (e.key === 'ArrowDown') {
            this.activeResultIndex = (this.activeResultIndex + 1) % items.length;
          } else {
            this.activeResultIndex = this.activeResultIndex <= 0 ? items.length - 1 : this.activeResultIndex - 1;
          }
          this.updateActiveHighlight();
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const items = this.getNavigableItems();
        if (dropdownAberto && this.activeResultIndex >= 0 && items[this.activeResultIndex]) {
          items[this.activeResultIndex].click();
          return;
        }
        submitSearch();
      }
    });

    lupaBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      submitSearch();
    });

    clearBtn?.addEventListener('click', () => {
      this.latestSearchSeq++;
      clearTimeout(this.searchTimeout);
      if (this.inputEl) {
        this.inputEl.value = '';
        this.inputEl.focus();
      }
      if (clearBtn) clearBtn.classList.add('hidden');
      this.closeDropdown(false);

      window.dispatchEvent(new CustomEvent('paxflow-global-search-submit', { detail: { termo: '' } }));
    });

    if (!GlobalHeaderSearch.globalListenersAttached) {
      GlobalHeaderSearch.globalListenersAttached = true;

      document.addEventListener('keydown', (e: KeyboardEvent) => {
        const inst = GlobalHeaderSearch.instance;
        if (!inst?.inputEl?.isConnected) return;

        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl?.isContentEditable) return;

        const modalAberto =
          Boolean(document.getElementById('paxflow-alert-overlay')) ||
          Boolean(document.getElementById('paxflow-confirm-overlay')) ||
          Boolean(document.getElementById('paxflow-prompt-overlay')) ||
          Boolean(document.querySelector('.fixed.inset-0:not(.hidden):not(.pointer-events-none)'));
        if (modalAberto) return;

        const isCtrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
        const isSlash = e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((activeEl?.tagName || ''));

        if (isCtrlK || isSlash) {
          e.preventDefault();
          inst.inputEl.focus();
          inst.inputEl.select();
        }
      });

      document.addEventListener('click', (e) => {
        const inst = GlobalHeaderSearch.instance;
        if (!inst) return;
        const target = e.target as HTMLElement;
        if (!inst.container?.contains(target)) {
          inst.closeDropdown(false);
        }
      });
    }
  }

  private renderComandosHtml(comandos: ComandoNavegacao[]): string {
    if (!comandos || comandos.length === 0) return '';
    return `
      <div class="mb-2 pb-2 border-b border-slate-100 dark:border-slate-800 space-y-1">
        <span class="block px-2 py-1 text-[9px] font-black uppercase tracking-widest text-slate-400">⚡ Ir rápido para...</span>
        ${comandos.map(cmd => `
          <button type="button" class="global-nav-item w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 transition cursor-pointer" data-nav-page="${escapeHtml(cmd.page)}" data-nav-extra="${escapeHtml(cmd.extraId || '')}">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-base shrink-0">${cmd.icone}</span>
              <div class="min-w-0">
                <div class="text-xs font-black text-slate-800 dark:text-slate-100 truncate">${escapeHtml(cmd.titulo)}</div>
                <div class="text-[10px] text-slate-400 truncate">${escapeHtml(cmd.subtitulo)}</div>
              </div>
            </div>
            <span class="text-[10px] font-black text-indigo-600 dark:text-indigo-400 shrink-0">Abrir ↵</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  private attachComandosListeners(): void {
    this.dropdownEl?.querySelectorAll('.global-nav-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const page = btn.getAttribute('data-nav-page');
        const extraId = btn.getAttribute('data-nav-extra') || undefined;
        if (page) {
          this.closeDropdown(true);
          window.dispatchEvent(new CustomEvent('paxflow-navigate', { detail: { page, extraId } }));
        }
      });
    });
  }

  private renderSearchResults(
    query: string,
    resultados: ResultadoBuscaBalcao[],
    comandos: ComandoNavegacao[] = []
  ): void {
    if (!this.dropdownEl) return;
    this.activeResultIndex = -1;

    const resultadosSanitizados = resultados.map(res => {
      const vMap = new Map<string, any>();
      (res.viagens || []).forEach(v => {
        if (v && v.id && !vMap.has(v.id)) vMap.set(v.id, v);
      });

      const oMap = new Map<string, any>();
      (res.orcamentos || []).forEach(o => {
        if (o && o.id && !oMap.has(o.id)) oMap.set(o.id, o);
      });

      return {
        ...res,
        viagens: Array.from(vMap.values()),
        orcamentos: Array.from(oMap.values())
      };
    });

    let totalViagens = 0;
    let totalOrcamentos = 0;
    resultadosSanitizados.forEach(r => {
      totalViagens += r.viagens.length;
      totalOrcamentos += r.orcamentos.length;
    });

    const totalItens = resultadosSanitizados.length + totalViagens + totalOrcamentos;
    const comandosHtml = this.renderComandosHtml(comandos);

    if (totalItens === 0) {
      this.dropdownEl.innerHTML = `
        ${comandosHtml}
        <div class="p-5 text-center space-y-2">
          <div class="text-3xl">🔎</div>
          <h4 class="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wide">Nenhum registro encontrado para "${escapeHtml(query)}"</h4>
          <p class="text-[11px] text-slate-400 max-w-sm mx-auto leading-relaxed">
            Pesquisado em toda a agência nas tabelas <strong>clientes</strong> (nome, cpf, email, tel), <strong>viagens</strong> (destino, loc da viagem, produtos, aéreos, hotéis) e <strong>orçamentos</strong>.
          </p>
        </div>
      `;
      this.attachComandosListeners();
      return;
    }

    const autoExpand = resultadosSanitizados.length === 1;

    let html = `
      ${comandosHtml}
      <div class="p-2 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/40 rounded-xl mb-2 gap-2">
        <span class="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider truncate">
          🤝 Balcão (${resultadosSanitizados.length} cliente${resultadosSanitizados.length > 1 ? 's' : ''} · ${totalViagens} viagem${totalViagens > 1 ? 'ns' : ''} · ${totalOrcamentos} orç.)
        </span>
        ${resultadosSanitizados.length > 1 ? `
          <button id="btn-toggle-all-search-groups" type="button" class="shrink-0 text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 rounded-md transition shadow-xs cursor-pointer">
            ${autoExpand ? 'Recolher Todos ▴' : 'Expandir Todos ▾'}
          </button>
        ` : ''}
      </div>
      <div class="space-y-2.5" id="search-results-groups">
    `;

    resultadosSanitizados.forEach((res, idx) => {
      const isExpanded = autoExpand;
      const countViagens = res.viagens.length;
      const countOrcs = res.orcamentos.length;

      html += `
        <div class="client-search-card bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-2.5 transition">
          <div class="client-search-header flex items-center justify-between gap-2 cursor-pointer select-none rounded-lg p-1 hover:bg-slate-200/40 dark:hover:bg-slate-700/40 transition" data-client-card-idx="${idx}">
            <div class="flex items-center gap-2 truncate">
              <span class="chevron-icon text-slate-400 text-xs font-black transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}">▶</span>
              <div class="truncate">
                <span class="font-black text-xs text-slate-800 dark:text-slate-100 block truncate">👤 ${escapeHtml(res.cliente.nome)}</span>
                <span class="text-[10px] text-slate-400 font-mono">
                  ${res.cliente.cpf ? `CPF: ${escapeHtml(res.cliente.cpf)}` : ''} 
                  ${res.cliente.telefone ? `· Tel: ${escapeHtml(res.cliente.telefone)}` : ''}
                  ${res.cliente.email ? `· ${escapeHtml(res.cliente.email)}` : ''}
                </span>
              </div>
            </div>
            
            <div class="flex items-center gap-1.5 shrink-0">
              ${countViagens > 0 ? `
                <span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[9px] font-extrabold border border-blue-500/20">
                  ✈️ ${countViagens}
                </span>
              ` : ''}
              ${countOrcs > 0 ? `
                <span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[9px] font-extrabold border border-amber-500/20">
                  📋 ${countOrcs}
                </span>
              ` : ''}
            </div>
          </div>

          <div class="client-search-body space-y-2 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 mt-2 ${isExpanded ? '' : 'hidden'}">
            ${countViagens === 0 && countOrcs === 0 ? `
              <div class="text-[11px] text-slate-400 italic px-2 py-1">Nenhuma viagem ou orçamento vinculado no momento.</div>
            ` : ''}

            ${res.viagens.map(v => `
              <div class="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200/90 dark:border-slate-700/90 text-xs shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition">
                <div class="truncate space-y-0.5 flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-bold text-slate-800 dark:text-slate-100 truncate">✈️ ${escapeHtml(v.titulo)}</span>
                    <span class="px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                      v.status === 'confirmada' || v.status === 'concluida' 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                    }">
                      ${escapeHtml(v.status)}
                    </span>
                  </div>
                  <div class="flex items-center gap-2 flex-wrap text-[10px]">
                    <span class="inline-flex items-center font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                      🗓️ ${escapeHtml(v.periodoFormatado || 'Data a definir')}
                    </span>
                    <span class="text-indigo-500 font-semibold">Consultor: ${escapeHtml(v.consultorNome)}</span>
                  </div>
                </div>
                <button type="button" class="global-open-trip shrink-0 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase transition shadow-sm cursor-pointer" data-trip-id="${escapeHtml(v.id)}">
                  Atender 🤝
                </button>
              </div>
            `).join('')}

            ${res.orcamentos.map(o => `
              <div class="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200/90 dark:border-slate-700/90 text-xs shadow-xs hover:border-amber-300 dark:hover:border-amber-700 transition">
                <div class="truncate space-y-0.5 flex-1 min-w-0">
                  <span class="block font-bold text-slate-800 dark:text-slate-100 truncate">📋 ${escapeHtml(o.titulo)}</span>
                  <div class="flex items-center gap-2 flex-wrap text-[10px]">
                    <span class="inline-flex items-center font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded border border-amber-200/80 dark:border-amber-800/50">
                      📅 ${escapeHtml(o.dataFormatada || o.data || 'Sem data')}
                    </span>
                    <span class="font-extrabold text-slate-700 dark:text-slate-200">${escapeHtml(o.total)}</span>
                    <span class="text-slate-400">· Consultor: ${escapeHtml(o.consultorNome)}</span>
                  </div>
                </div>
                <button type="button" class="global-open-orc shrink-0 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-black uppercase transition shadow-sm cursor-pointer" data-orc-id="${escapeHtml(o.id)}">
                  Atender 🤝
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    });

    html += `</div>`;
    this.dropdownEl.innerHTML = html;

    this.attachComandosListeners();

    this.dropdownEl.querySelectorAll('.client-search-header').forEach(header => {
      header.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = header.closest('.client-search-card');
        if (!card) return;
        const body = card.querySelector('.client-search-body');
        const chevron = header.querySelector('.chevron-icon');
        if (body) {
          const isHidden = body.classList.toggle('hidden');
          if (chevron) {
            chevron.classList.toggle('rotate-90', !isHidden);
          }
        }
      });
    });

    const toggleAllBtn = this.dropdownEl.querySelector('#btn-toggle-all-search-groups');
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const allBodies = this.dropdownEl!.querySelectorAll('.client-search-body');
        const allChevrons = this.dropdownEl!.querySelectorAll('.chevron-icon');
        const isAnyHidden = Array.from(allBodies).some(b => b.classList.contains('hidden'));

        allBodies.forEach(b => b.classList.toggle('hidden', !isAnyHidden));
        allChevrons.forEach(c => c.classList.toggle('rotate-90', isAnyHidden));
        toggleAllBtn.textContent = isAnyHidden ? 'Recolher Todos ▴' : 'Expandir Todos ▾';
      });
    }

    this.dropdownEl.querySelectorAll('.global-open-trip').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tripId = btn.getAttribute('data-trip-id');
        if (tripId) {
          this.closeDropdown(true);
          window.dispatchEvent(new CustomEvent('paxflow-navigate', { detail: { page: 'dashboard', extraId: tripId } }));
        }
      });
    });

    this.dropdownEl.querySelectorAll('.global-open-orc').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const orcId = btn.getAttribute('data-orc-id');
        if (orcId) {
          this.closeDropdown(true);
          window.dispatchEvent(new CustomEvent('paxflow-navigate', { detail: { page: 'orcamentos', extraId: orcId } }));
        }
      });
    });
  }
}
