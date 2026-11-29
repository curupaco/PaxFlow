import './index.css';

// Em produção, silencia logs informativos e avisos para evitar poluição e vazamento de informações.
// Apenas console.error é mantido para monitoramento de falhas reais.
if (import.meta.env.PROD) {
  console.log = () => {};
  console.info = () => {};
  console.debug = () => {};
  console.warn = () => {};
}

import { getSessaoAtual, supabase, logoutConsultor } from './services/supabase';
import { LoginPage } from './pages/Login';
import { MeuPerfilModal } from './components/profile/MeuPerfilModal';
import { PerfilConsultor } from './types';
import { getAvatarSvg } from './services/avatars';
import { showCustomAlert, showCustomConfirm } from './services/dialog';
import { obterProgressoNivel, obterCampanhasAtivas, obterProgressoCampanha, concederMedalha, obterMedalhasUsuario, BADGE_DEFINITIONS, registrarCelebracaoConquista, obterCelebracoesPendentes, marcarCelebracaoVisualizada, sincronizarCelebracoesCampanhasAtivas } from './services/gamification';
import { showBadgeCelebrationModal, showLevelUpModal } from './utils/celebrations';
import { traduzirErro } from './utils/errorTranslator';
import { Router } from './router';
import { LandingPage } from './pages/LandingPage';
import { GlobalHeaderSearch } from './components/GlobalHeaderSearch';
import { RealtimeMessagingService } from './services/realtimeMessaging';
import { VersionChecker } from './services/versionChecker';
import { escapeHtml } from './utils/textHelper';
import { VersionToast } from './components/VersionToast';

import { PushNotificationService } from './services/pushNotificationService';
import { isNextTripEnabled, isStudioEnabled } from './utils/featureFlags';
import { initGlobalDateMask } from './utils/masks';
import { podeAcessarFinanceiro } from './utils/permissaoFinanceiro';

(window as any).traduzirErro = traduzirErro;

// Limpa marcadores de auto-recuperação de cache somente após 15 segundos de estabilidade
try {
  setTimeout(() => {
    try {
      sessionStorage.removeItem('paxflow_stale_reload');
      sessionStorage.removeItem('paxflow_entry_reload');
    } catch (_) {}
  }, 15000);
} catch (_) {}

// Inicializa interceptador global de digitação direta para 100% dos campos de data
initGlobalDateMask();

// Trata desincronia de hash de pacotes JS ao publicar novas versões no servidor
window.addEventListener('vite:preloadError', (event) => {
  console.warn('[PaxFlow] Nova versão detectada durante o carregamento de módulo. Recarregando...');
  event.preventDefault();
  window.location.reload();
});

// Handler global para rejeições de promises não tratadas (defensivo contra crashes silenciosos)
window.addEventListener('unhandledrejection', (event) => {
  console.error('[PaxFlow Global Handler] Rejeição assíncrona não tratada:', event.reason);
});

// Inicializa mecanismo anti-cache e detector de novas versões
VersionChecker.getInstance().init();
VersionToast.init();

// Expurgo preventivo de resíduos legados de dados operacionais que possam ter ficado no localStorage
try {
  const chavesParaRemover: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (
      k.startsWith('paxflow-produtos-viagem-') ||
      k.startsWith('paxflow-processo-conferido-') ||
      k.startsWith('paxflow-loc-conferencias-') ||
      k === 'paxflow-viagens-local' ||
      k === 'paxflow-clientes-backup'
    )) {
      chavesParaRemover.push(k);
    }
  }
  chavesParaRemover.forEach(k => localStorage.removeItem(k));
} catch (e) {
  // Ignora se localStorage for restrito pelo navegador
}

class App {
  private container: HTMLElement;
  private user: any = null;
  private perfil: PerfilConsultor | null = null;
  private settings: any = null;
  private router!: Router;
  private theme: 'light' | 'dark' = 'light';
  private sidebarCollapsed: boolean = false;
  private mobileMenuOpen: boolean = false;
  private finSubmenuOpen: boolean = true;
  private activeFinSubView: string = 'contas-pagar';

  constructor(container: HTMLElement) {
    this.container = container;
    this.sidebarCollapsed = localStorage.getItem('paxflow-sidebar-collapsed') === 'true';
    this.finSubmenuOpen = localStorage.getItem('paxflow-fin-submenu-open') !== 'false';
    
    // Delegação global de eventos (alternância de tema e atalhos de ajuda)
    document.addEventListener('click', async (e) => {
      const target = e.target as HTMLElement;
      
      const themeBtn = target.closest('#theme-toggle-btn');
      if (themeBtn) {
        e.preventDefault();
        this.toggleTheme();
        return;
      }

      const helpShortcut = target.closest('.help-shortcut');
      if (helpShortcut) {
        e.preventDefault();
        const helpId = helpShortcut.getAttribute('data-help-id');
        if (helpId) {
          const { HelpModal } = await import('./components/help/HelpModal');
          HelpModal.open(helpId);
        }
      }
    });

    // Ouvinte para reatividade do perfil atualizado
    window.addEventListener('paxflow-profile-updated', (e: any) => {
      const detail = e.detail;
      const oldAcessoFin = podeAcessarFinanceiro(this.perfil);
      if (this.perfil && detail) {
        Object.assign(this.perfil, detail);
      }
      const newAcessoFin = podeAcessarFinanceiro(this.perfil);
      if (oldAcessoFin !== newAcessoFin) {
        this.renderAppShell();
        if (!newAcessoFin && window.location.hash.startsWith('#financeiro')) {
          this.navigate('analytics');
        }
      } else {
        this.atualizarSidebarProfileFooter();
      }
    });

    // Ouvinte para reatividade do inbox atualizado
    window.addEventListener('paxflow-inbox-updated', () => {
      this.atualizarInboxBadge();
    });

    // Ouvinte para reatividade do financeiro atualizado
    window.addEventListener('paxflow-financeiro-updated', () => {
      this.atualizarFinanceiroBadge();
    });

    // Ouvinte para reatividade de viagens atualizadas
    window.addEventListener('paxflow-viagens-updated', () => {
      this.atualizarViagensRiscoBadge();
    });
  }

  /**
   * Inicializa o aplicativo verificando a sessão ativa
   */
  public async init(): Promise<void> {
    this.applyInitialTheme();

    // Detecção de rotas
    const path = window.location.pathname;
    const isLoginRoute = path.includes('/login') || window.location.search.includes('login') || window.location.hash.includes('login');
    const isConhecaOldRoute =
      path.includes('/conheca/old') ||
      window.location.search.includes('conheca/old') ||
      window.location.hash.includes('conheca/old');

    // Detecção de rotas públicas (Itinerário, Proposta Studio e NPS/Feedback)
    const isPublicItineraryRoute = window.location.hash.includes('itinerario');
    const isPublicPropostaRoute = window.location.hash.includes('proposta') || window.location.search.includes('proposta');
    const isPublicFeedbackRoute = window.location.hash.includes('feedback') || window.location.hash.includes('nps');

    if (isPublicItineraryRoute || isPublicFeedbackRoute || isPublicPropostaRoute) {
      try {
        const { PublicViews } = await import('./pages/PublicViews');
        const views = new PublicViews(this.container);
        
        const hash = window.location.hash;
        const queryIndex = hash.indexOf('?');
        const params = new URLSearchParams(queryIndex >= 0 ? hash.substring(queryIndex) : window.location.search);
        let entityId = params.get('id') || params.get('propostaId') || params.get('viagemId');
        if (!entityId) {
          const cleanHash = (queryIndex >= 0 ? hash.substring(0, queryIndex) : hash).replace(/^#/, '');
          const parts = cleanHash.split('/');
          if (parts.length > 1 && parts[1].trim()) {
            entityId = parts[1].trim();
          }
        }

        if (!entityId) {
          this.container.innerHTML = `
            <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 text-center">
              <div class="bg-white dark:bg-slate-900 p-8 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-xl">
                <span class="text-3xl">⚠️</span>
                <h3 class="text-md font-extrabold text-slate-800 dark:text-slate-200 mt-3">Identificador ausente na URL.</h3>
                <p class="text-xs text-slate-400 mt-1">Por favor, verifique o link recebido e tente novamente.</p>
              </div>
            </div>
          `;
          return;
        }

        if (isPublicPropostaRoute) {
          await views.initPropostaStudio(entityId);
        } else if (isPublicItineraryRoute) {
          await views.initItinerario(entityId);
        } else {
          await views.initNps(entityId);
        }
        return;
      } catch (err: any) {
        console.error('Erro ao inicializar rota pública:', err);
        this.container.innerHTML = `<div class="p-6 text-center text-rose-500">Erro ao carregar a página: ${escapeHtml(err?.message || 'Erro desconhecido')}</div>`;
        return;
      }
    }

    if (sessionStorage.getItem('paxflowSandbox') === 'true') {
      (window as any).paxflowSandbox = true;
      // Garante o comportamento 'reiniciou, perdeu': limpa as chaves temporárias do localStorage para carregar os dados novos do mock
      Object.keys(localStorage).forEach(key => {
        if ((key.startsWith('sandbox-') || key.startsWith('paxflow-')) && key !== 'theme' && key !== 'paxflow-sidebar-collapsed') {
          localStorage.removeItem(key);
        }
      });
    }

    const isSandbox = (window as any).paxflowSandbox === true;

    // Rota pública de apresentação da Claudia (acessível via /claudia, ?claudia ou #claudia)
    const isClaudiaRoute =
      path.includes('/claudia') ||
      window.location.search.includes('claudia') ||
      window.location.hash.includes('claudia');

    if (isClaudiaRoute) {
      try {
        const { ClaudiaPresentationPage } = await import('./pages/ClaudiaPresentationPage');
        const page = new ClaudiaPresentationPage(this.container);
        page.init();
        return;
      } catch (err: any) {
        console.error('Erro ao inicializar página da Claudia:', err);
      }
    }

    const isConhecaRoute =
      !isSandbox && (
        path.includes('/conheca') ||
        window.location.search.includes('conheca') ||
        window.location.hash.includes('conheca')
      );

    // Se o usuário acessar explicitamente /conheca (e não estiver em modo demo), exibe a Landing Page comercial
    if (isConhecaRoute) {
      this.renderLandingPage();
      return;
    }

    // Se o visitante não possui token de autenticação no localStorage (e não está no modo demo/sandbox),
    // direciona por padrão para a página de Login
    const hasAuthToken = isSandbox || Object.keys(localStorage).some(k => k.includes('sb-') && k.includes('-auth-token'));
    if (!hasAuthToken) {
      this.renderLogin();
      return;
    }

    try {
      const [{ user, perfil, error }, { data: settingsData }] = await Promise.all([
        getSessaoAtual(),
        supabase.from('global_settings').select('*').limit(1).maybeSingle()
      ]);
      this.settings = settingsData || null;

      if (!isSandbox && (error || !user)) {
        this.renderLogin();
      } else if (!isSandbox && !perfil) {
        console.error('Perfil de consultor não encontrado no Supabase para o usuário:', user?.id);
        this.renderLogin('Perfil de consultor não localizado no banco de dados. Contate o administrador da agência.');
      } else {
        const currentUser = user!;
        const currentPerfil: PerfilConsultor = perfil!;

        // Detecção de rotas por hash na URL (ex: #inbox, #orcamentos, #inbox?extraId=xxx)
        let initialPage = (currentPerfil && currentPerfil.role === 'admin') ? 'analytics' : 'inbox';
        let initialExtraId: string | undefined = undefined;

        const paginasValidas = ['analytics', 'inbox', 'orcamentos', 'studio', 'dashboard', 'reembolsos', 'financeiro', 'clientes', 'next-trip', 'relatorios', 'cadastros', 'configuracoes'];

        const currentHash = window.location.hash;
        if (currentHash && currentHash.length > 1) {
          const hashClean = currentHash.substring(1);
          let [pagePart, queryPart] = hashClean.split('?');
          if (pagePart === 'conciliacao') {
            pagePart = 'financeiro';
            initialExtraId = 'conciliacao';
          } else if (pagePart && paginasValidas.includes(pagePart)) {
            initialPage = pagePart;
          }
          if (queryPart) {
            const params = new URLSearchParams(queryPart);
            initialExtraId = params.get('sub') || params.get('extraId') || params.get('alertId') || params.get('messageId') || params.get('id') || initialExtraId;
          }
          if (pagePart === 'financeiro' && initialExtraId) {
            this.activeFinSubView = initialExtraId;
          }
        }

        this.inicializarSessaoUsuario(currentUser, currentPerfil, initialPage, initialExtraId);

        // Escuta mudanças de autenticação do Supabase (ex: logout em outra aba ou token expirado)
        if (supabase.auth && typeof supabase.auth.onAuthStateChange === 'function') {
          supabase.auth.onAuthStateChange((event, session) => {
            if (!isSandbox && (event === 'SIGNED_OUT' || !session)) {
              this.user = null;
              this.perfil = null;
              this.renderLogin();
            }
          });
        }

        // Escuta mudanças de Hash em tempo real quando o usuário clica numa notificação Push com o app já aberto
        window.addEventListener('hashchange', () => {
          const h = window.location.hash;
          if (h && h.length > 1) {
            const hClean = h.substring(1);
            let [pPart, qPart] = hClean.split('?');
            let eId: string | undefined = undefined;
            if (pPart === 'conciliacao') {
              pPart = 'financeiro';
              eId = 'conciliacao';
            }
            if (qPart) {
              const params = new URLSearchParams(qPart);
              eId = params.get('sub') || params.get('extraId') || params.get('alertId') || params.get('messageId') || params.get('id') || eId;
            }
            if (pPart && paginasValidas.includes(pPart)) {
              if (pPart === 'financeiro' && eId) {
                this.activeFinSubView = eId;
              }
              this.navigate(pPart, eId);
            }
          }
        });
      }
    } catch (err) {
      console.error('Erro ao inicializar app:', err);
      if (isSandbox) {
        const mockUser = { id: 'sandbox-user-id', email: 'consultor.fake@paxflowdemo.com' };
        const mockPerfil: PerfilConsultor = {
          id: 'sandbox-user-id',
          nome: 'Consultor Demonstrativo',
          email: 'consultor.fake@paxflowdemo.com',
          role: 'admin',
          ativo: true,
          xp: 1500,
          nivel: 4,
          avatar_url: 'lion'
        };
        this.inicializarSessaoUsuario(mockUser, mockPerfil, 'analytics');
      } else {
        this.renderLogin();
      }
    }
  }

  /**
   * Renderiza a Landing Page comercial
   */
  private renderLandingPage(): void {
    const page = new LandingPage(this.container);
    page.init();

    // Escuta transição para o Modo Sandbox
    window.addEventListener('paxflow-navigate-to-demo', () => {
      if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
        window.location.href = '/';
      } else {
        window.location.reload();
      }
    }, { once: true });

    // Escuta transição para a Tela de Login a partir da Landing Page
    window.addEventListener('paxflow-navigate-to-login', () => {
      this.renderLogin();
    }, { once: true });
  }


  /**
   * Verifica e aplica o tema inicial (salvo no localStorage ou preferência do SO)
   */
  private applyInitialTheme(): void {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      this.theme = savedTheme;
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.theme = prefersDark ? 'dark' : 'light';
    }
    this.updateDOMTheme();
  }

  /**
   * Atualiza a classe dark no elemento raiz do documento
   */
  private updateDOMTheme(): void {
    if (this.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }

  /**
   * Alterna o tema de forma interativa com toast de confirmação
   */
  private toggleTheme(): void {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', this.theme);
    this.updateDOMTheme();
    this.showToast(`Modo ${this.theme === 'dark' ? 'Escuro' : 'Claro'} ativado!`, 'success');
  }

  /**
   * Exibe mensagens flutuantes (Toasts) globais do app
   */
  private showToast(message: string, type: 'success' | 'error' = 'success', err?: any): void {
    let finalMessage = message;
    if (err) {
      const translated = traduzirErro(err);
      if (translated && !message.includes(translated)) {
        finalMessage = `${message} Detalhes: ${translated}`;
      }
    }
    const translatedMessage = traduzirErro(finalMessage);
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
   * Exibe tela de carregamento geral
   */
  private renderLoading(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center space-y-4 transition-colors duration-200">
        <div class="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-slate-500 dark:text-slate-400 font-semibold animate-pulse">Inicializando PaxFlow...</p>
      </div>
    `;
  }

  /**
   * Inicializa completamente a sessão do usuário com casca de navegação, realtime e celebrações
   */
  private inicializarSessaoUsuario(user: any, perfil: any, initialPage?: string, initialExtraId?: string): void {
    this.user = user;
    this.perfil = perfil;
    this.renderAppShell();
    this.inicializarRealtimeProfile();
    this.router = new Router(document.getElementById('page-content')!);

    const page = initialPage || ((this.perfil && this.perfil.role === 'admin') ? 'analytics' : 'inbox');
    this.navigate(page, initialExtraId);

    this.checarNotificacoesCampanhaLogin();
    this.checarCelebracoesConquistasLogin();
    PushNotificationService.checkAndPromptAutoPermission(user.id);
  }

  /**
   * Renderiza a tela de login premium com recuperação de senha
   */
  private renderLogin(errorMessage?: string): void {
    const loginPage = new LoginPage(this.container, {
      onLoginSuccess: async (user, perfil) => {
        try {
          const { data: sData } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
          this.settings = sData || null;
        } catch (e) {}
        this.inicializarSessaoUsuario(user, perfil);
      },
      showToast: (message, type) => this.showToast(message, type)
    });
    loginPage.init();
    if (errorMessage) {
      setTimeout(() => {
        this.showToast(errorMessage, 'error');
      }, 100);
    }
  }

  /**
   * Renderiza a estrutura da barra de navegação principal (Sidebar)
   */
  private renderAppShell(): void {
    const isSandbox = (window as any).paxflowSandbox;
    const bannerHtml = isSandbox ? `
      <div class="bg-gradient-to-r from-amber-600 to-amber-700 text-white px-4 py-2.5 flex items-center justify-between text-xs font-black tracking-wide shadow-md z-50">
        <div class="flex items-center gap-2">
          <span>⚠️</span>
          <span>Você está no <strong>Modo de Demonstração (Dados Fictícios)</strong>. As alterações são temporárias e serão perdidas ao atualizar ou sair.</span>
        </div>
        <button id="btn-sair-demo-banner" class="px-3 py-1 bg-white hover:bg-slate-100 text-slate-800 rounded-lg font-black transition uppercase text-[10px] shrink-0">
          Sair da Demo
        </button>
      </div>
    ` : '';

    this.container.innerHTML = `
      ${bannerHtml}
      <div class="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col md:flex-row bg-slate-50/50 dark:bg-slate-950 transition-colors duration-200">
        
        <!-- Mobile Top Bar (Header com Suporte a Safe Area iOS) -->
        <header class="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800/60 px-4 pt-safe pb-3 flex items-center justify-between sticky top-0 z-40 shadow-sm transition-colors duration-200">
          <div class="flex items-center gap-3">
            <button id="mobile-menu-toggle-btn" class="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition focus:outline-none" title="Menu">
              <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div class="flex items-center gap-2">
              <img src="/logo.svg" alt="PaxFlow Logo" class="h-8 w-8 object-contain filter drop-shadow-sm shrink-0" />
              <span class="text-sm font-black text-slate-800 dark:text-white tracking-tight">PaxFlow</span>
            </div>
          </div>
          
          <div class="flex items-center gap-2.5">
            <!-- Theme Toggle on Mobile -->
            <button id="theme-toggle-btn" title="Alternar Tema" class="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 rounded-xl transition border border-slate-200/40 dark:border-slate-700/40 flex items-center justify-center">
              <svg width="18" height="18" class="w-4.5 h-4.5 theme-icon-light" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <svg width="18" height="18" class="w-4.5 h-4.5 theme-icon-dark" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.364l-.707-.707M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>

            <!-- User Avatar on Mobile -->
            <button id="mobile-profile-trigger" class="p-0.5 rounded-full border border-slate-200 dark:border-slate-800 transition focus:outline-none">
              ${this.perfil ? getAvatarSvg(this.perfil.avatar_url, this.perfil.nome || 'Consultor', 'w-8 h-8') : ''}
            </button>
          </div>
        </header>

        <!-- Backdrop Mobile Menu -->
        <div id="mobile-menu-backdrop" class="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-40 transition-opacity duration-300 opacity-0 pointer-events-none md:hidden"></div>
        
        <!-- Sidebar Menu (Drawer no mobile, fixo na lateral no desktop) -->
        <aside id="app-sidebar" class="fixed inset-y-0 left-0 h-screen w-64 md:${this.sidebarCollapsed ? 'w-20 sidebar-collapsed' : 'w-64'} bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex flex-col border-r border-slate-200 dark:border-slate-800/60 shadow-2xl md:shadow-xl z-50 md:z-50 transition-all duration-300 transform -translate-x-full md:translate-x-0 pt-safe pb-safe">
          
          <!-- Logo & Título -->
          <div id="sidebar-header" class="border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5 relative transition-all duration-200 ${this.sidebarCollapsed ? 'p-3.5 justify-center' : 'px-5 py-4'}">
            <img src="/logo.svg" alt="PaxFlow Logo" class="h-8 w-8 object-contain filter drop-shadow-md shrink-0" />
            <span id="sidebar-logo-text" class="text-base font-black text-slate-800 dark:text-white tracking-tight ${this.sidebarCollapsed ? 'md:hidden' : ''}">PaxFlow</span>
            <button id="sidebar-collapse-btn" title="${this.sidebarCollapsed ? 'Expandir Menu' : 'Colapsar Menu'}" class="absolute top-1/2 -translate-y-1/2 right-[-12px] w-6 h-6 p-0 rounded-full bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 shadow-md hidden md:flex items-center justify-center transition duration-200 z-50">
              <svg width="14" height="14" class="w-3.5 h-3.5 transform ${this.sidebarCollapsed ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>

          <!-- Links de Navegação -->
          <nav class="flex-1 ${this.sidebarCollapsed ? 'px-2 py-2' : 'py-2 px-3'} space-y-0.5 flex flex-col justify-between overflow-y-auto overflow-x-hidden custom-scrollbar">
            <div class="space-y-0.5">

              <!-- Link: Dashboard Comercial -->
              <button id="nav-analytics" title="Dashboard Comercial" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Dashboard</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Dashboard</span>
              </button>
              
              <!-- Link: Inbox de Alertas -->
              <button id="nav-inbox" title="Inbox &amp; Escala" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Inbox &amp; Escala</span>
                <span id="nav-inbox-badge" class="hidden"></span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Inbox &amp; Escala</span>
              </button>

              <!-- Link: Kanban de Orçamentos -->
              <button id="nav-orcamentos" title="Orçamentos" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Orçamentos</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Orçamentos</span>
              </button>

              <!-- Link: PaxFlow Studio™ -->
              ${(() => {
                const studioActive = isStudioEnabled(this.user, this.perfil, this.settings);
                if (studioActive) {
                  return `
                    <button id="nav-studio" title="PaxFlow Studio" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                      <svg width="18" height="18" class="w-4.5 h-4.5 text-indigo-400 group-hover:text-indigo-600 dark:text-indigo-400 dark:group-hover:text-indigo-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                      <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">PaxFlow Studio</span>
                      <span class="sidebar-label ml-auto px-1.5 py-0.5 rounded text-[8px] font-black bg-gradient-to-r from-amber-500 to-indigo-600 text-white shadow-xs ${this.sidebarCollapsed ? 'hidden' : ''}">PRO</span>
                      <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">PaxFlow Studio™</span>
                    </button>
                  `;
                } else {
                  return `
                    <button id="nav-studio" title="Recurso desativado nas configurações globais" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left opacity-40 cursor-not-allowed select-none group relative" disabled>
                      <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 dark:text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                      <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">PaxFlow Studio</span>
                      <span class="sidebar-label ml-auto text-[9px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-500 font-bold uppercase ${this.sidebarCollapsed ? 'hidden' : ''}">Off</span>
                      <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">PaxFlow Studio (Off)</span>
                    </button>
                  `;
                }
              })()}

              <!-- Link: Dashboard Kanban -->
              <button id="nav-dashboard" title="Viagens" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Viagens</span>
                <span id="nav-viagens-badge" class="hidden"></span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Viagens</span>
              </button>

              <!-- Link: Reembolsos -->
              <button id="nav-reembolsos" title="Reembolsos" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Reembolsos</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Reembolsos</span>
              </button>

              <!-- Link: Financeiro Expansível com Submenu Indentado -->
              ${(() => {
                const podeAcessar = podeAcessarFinanceiro(this.perfil);
                if (podeAcessar) {
                  return `
                    <div class="w-full flex flex-col">
                      <!-- Botão Pai: Financeiro (Accordion) -->
                      <button id="nav-financeiro" title="Financeiro" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-between'} font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                        <div class="flex items-center gap-2.5 min-w-0">
                          <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Financeiro</span>
                        </div>
                        <div class="sidebar-fin-controls flex items-center gap-1.5 ${this.sidebarCollapsed ? 'hidden' : ''}">
                          <svg id="nav-financeiro-chevron" width="14" height="14" class="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 transition-transform duration-200 ${this.finSubmenuOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                        <span id="nav-financeiro-badge" class="hidden"></span>
                        <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Financeiro</span>
                      </button>

                      <!-- Submenu Indentado (4 Submódulos Unificados) -->
                      <div id="fin-submenu-container" class="${(!this.finSubmenuOpen || this.sidebarCollapsed) ? 'hidden' : 'flex'} flex-col pl-3 pr-1 py-1 space-y-0.5 border-l-2 border-indigo-200/80 dark:border-indigo-900/60 ml-5 my-1 transition-all duration-200">
                        <button id="nav-fin-contas-pagar" data-sub="contas-pagar" class="nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 transition select-none group cursor-pointer">
                          <span class="text-xs">📋</span>
                          <span class="truncate">Contas a Pagar</span>
                        </button>

                        <button id="nav-fin-fluxo-caixa" data-sub="fluxo-caixa" class="nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 transition select-none group cursor-pointer">
                          <span class="text-xs">📈</span>
                          <span class="truncate">Fluxo de Caixa & DRE</span>
                        </button>

                        <button id="nav-fin-conciliacao" data-sub="conciliacao" class="nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 transition select-none group cursor-pointer">
                          <span class="text-xs">🪙</span>
                          <span class="truncate">Conciliação</span>
                        </button>

                        <button id="nav-fin-plano-contas" data-sub="plano-contas" class="nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 transition select-none group cursor-pointer">
                          <span class="text-xs">⚙️</span>
                          <span class="truncate">Plano de Contas</span>
                        </button>
                      </div>
                    </div>
                  `;
                }
                return '';
              })()}

              <!-- Link: Clientes -->
              <button id="nav-clientes" title="Clientes" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Clientes</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Clientes</span>
              </button>

              <!-- Link: Next Trip Engine -->
              ${(() => {
                const nextTripActive = isNextTripEnabled(this.user, this.perfil, this.settings);
                if (nextTripActive) {
                  return `
                    <button id="nav-next-trip" title="Next Trip Engine" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                      <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                        <circle cx="12" cy="12" r="9" />
                        <circle cx="12" cy="12" r="5" />
                        <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                      </svg>
                      <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Next Trip Engine</span>
                      <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Next Trip Engine™</span>
                    </button>
                  `;
                } else {
                  return `
                    <button id="nav-next-trip" title="Recurso desativado nas configurações globais" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left opacity-40 cursor-not-allowed select-none group relative" disabled>
                      <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 dark:text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                        <circle cx="12" cy="12" r="9" />
                        <circle cx="12" cy="12" r="5" />
                        <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                      </svg>
                      <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Next Trip Engine</span>
                      <span class="sidebar-label ml-auto text-[9px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-500 font-bold uppercase ${this.sidebarCollapsed ? 'hidden' : ''}">Off</span>
                      <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Next Trip Engine (Off)</span>
                    </button>
                  `;
                }
              })()}

              <!-- Link: Relatórios -->
              <button id="nav-relatorios" title="Relatórios" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Relatórios</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Relatórios</span>
              </button>

              <!-- Link: Cadastros (Somente ADMIN) -->
              ${this.perfil?.role === 'admin' ? `
                <button id="nav-cadastros" title="Cadastros" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                  <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Cadastros</span>
                  <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Cadastros</span>
                </button>
              ` : ''}

              <!-- Link: Configurações (Somente ADMIN) -->
              ${this.perfil?.role === 'admin' ? `
                <button id="nav-configuracoes" title="Configurações" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none group relative cursor-pointer">
                  <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Configurações</span>
                  <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Configurações</span>
                </button>
              ` : ''}

              <!-- Link: Central de Ajuda -->
              <button id="nav-ajuda" title="Central de Ajuda" class="w-full px-3 py-1.5 rounded-xl flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-2.5 font-semibold text-xs text-left transition select-none text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 group relative cursor-pointer">
                <svg width="18" height="18" class="w-4.5 h-4.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300 group-[.bg-indigo-600]:text-white transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span class="sidebar-label ${this.sidebarCollapsed ? 'hidden' : ''}">Central de Ajuda</span>
                <span class="sidebar-floating-tooltip absolute left-full ml-3 px-2.5 py-1 bg-slate-900/95 dark:bg-slate-800 text-white text-[11px] font-bold rounded-lg shadow-xl z-50 whitespace-nowrap pointer-events-none items-center gap-1.5 border border-slate-700/60">Central de Ajuda</span>
              </button>

            </div>

            <!-- Identidade no rodapé da Sidebar (Tornada Clicável) -->
            <div id="sidebar-profile-footer-container" class="mt-4">
              <!-- Renderizado dinamicamente por atualizarSidebarProfileFooter -->
            </div>
          </nav>
        </aside>

        <!-- Área Principal de Exibição de Conteúdo (Com Cabeçalho Global) -->
        <div id="app-main-content" class="flex-1 flex flex-col min-w-0 max-w-full bg-slate-50/50 dark:bg-slate-950 ${this.sidebarCollapsed ? 'md:pl-20' : 'md:pl-64'} transition-all duration-300">
          <div id="global-header-mount" class="w-full max-w-full relative z-40"></div>
          <div id="page-content" class="flex-1 flex flex-col overflow-x-hidden min-w-0 max-w-full">
            <!-- Injetado dinamicamente via router -->
          </div>
        </div>

      </div>
    `;

    const headerMount = document.getElementById('global-header-mount');
    if (headerMount) {
      GlobalHeaderSearch.init(headerMount);
    }

    this.atualizarSidebarProfileFooter();
    this.setupNavigationListeners();
    this.atualizarInboxBadge();
    this.atualizarFinanceiroBadge();
    this.atualizarViagensRiscoBadge();

    // Event listener para sair do modo Sandbox no banner
    document.getElementById('btn-sair-demo-banner')?.addEventListener('click', async () => {
      const confirmResult = await showCustomConfirm('Deseja realmente sair da demonstração?', 'Encerrar Demonstração');
      if (confirmResult) {
        (window as any).paxflowSandbox = false;
        sessionStorage.removeItem('paxflowSandbox');
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('sandbox-')) {
            localStorage.removeItem(key);
          }
        });
        window.location.href = '/conheca';
      }
    });

    // Event listener para colapsar barra lateral
    document.getElementById('sidebar-collapse-btn')?.addEventListener('click', () => {
      this.toggleSidebar();
    });

    // Event listeners para o menu mobile
    document.getElementById('mobile-menu-toggle-btn')?.addEventListener('click', () => {
      this.toggleMobileMenu();
    });
    document.getElementById('mobile-menu-backdrop')?.addEventListener('click', () => {
      this.toggleMobileMenu(false);
    });
    document.getElementById('mobile-profile-trigger')?.addEventListener('click', () => {
      this.abrirModalMeuPerfil();
    });
  }

  /**
   * Controla a exibição do menu lateral móvel (drawer deslizante)
   */
  private toggleMobileMenu(open?: boolean): void {
    if (window.innerWidth >= 768) return;

    this.mobileMenuOpen = open !== undefined ? open : !this.mobileMenuOpen;
    
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('mobile-menu-backdrop');
    if (!sidebar || !backdrop) return;

    if (this.mobileMenuOpen) {
      sidebar.classList.remove('-translate-x-full');
      sidebar.classList.add('translate-x-0');
      backdrop.classList.remove('opacity-0', 'pointer-events-none');
      backdrop.classList.add('opacity-100', 'pointer-events-auto');
    } else {
      sidebar.classList.remove('translate-x-0');
      sidebar.classList.add('-translate-x-full');
      backdrop.classList.remove('opacity-100', 'pointer-events-auto');
      backdrop.classList.add('opacity-0', 'pointer-events-none');
    }
  }

  /**
   * Renderiza a identidade do consultor logado no rodapé da Sidebar
   */
  /**
   * Renderiza a identidade do consultor logado no rodapé da Sidebar com anel de XP e nível
   */
  private atualizarSidebarProfileFooter(): void {
    if (!this.perfil) return;

    const progress = obterProgressoNivel(this.perfil.xp || 0);
    const footerContainer = document.getElementById('sidebar-profile-footer-container');

    if (footerContainer) {
      footerContainer.innerHTML = `
        <div class="flex flex-col gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 w-full">
          <button id="sidebar-profile-trigger" class="w-full flex items-center ${this.sidebarCollapsed ? 'justify-center' : 'justify-start px-2'} gap-3 hover:bg-slate-100 dark:hover:bg-slate-800/40 p-1 rounded-xl transition duration-200 focus:outline-none">
            <div class="relative shrink-0 flex items-center justify-center w-10 h-10">
              <svg class="absolute inset-0 w-10 h-10 transform -rotate-90 select-none pointer-events-none" viewBox="0 0 36 36">
                <path class="text-slate-200 dark:text-slate-800" stroke-width="2.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path class="text-indigo-600 dark:text-indigo-500 transition-all duration-500 ease-out" stroke-dasharray="${progress.percent}, 100" stroke-width="2.5" stroke-linecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              </svg>
              ${getAvatarSvg(this.perfil.avatar_url, this.perfil.nome || 'Consultor', 'w-7.5 h-7.5 relative z-10')}
              <span class="absolute -bottom-1 -right-1 bg-indigo-600 dark:bg-indigo-500 text-white font-black text-[8px] px-1 py-0.5 rounded-full z-20 shadow-md ring-1 ring-white dark:ring-slate-900 leading-none flex items-center justify-center min-w-[14px] h-[14px]">
                ${progress.nivel}
              </span>
            </div>
            <div id="sidebar-profile-text" class="overflow-hidden flex-1 select-none text-left ${this.sidebarCollapsed ? 'md:hidden' : ''}">
              <span class="block text-[11px] font-extrabold text-slate-700 dark:text-white truncate">${this.perfil.nome || 'Consultor'}</span>
              <span class="block text-[9px] text-slate-400 dark:text-slate-400 font-semibold truncate capitalize leading-tight">${this.perfil.role || 'consultor'}</span>
              <span class="block text-[9px] text-indigo-600 dark:text-indigo-400 font-black truncate mt-0.5 leading-none">${progress.patenteEmoji} ${progress.patente}</span>
            </div>
          </button>
          
          <!-- Campanhas Ativas -->
          <div id="sidebar-campaigns-container" class="w-full"></div>
          
          <div class="flex items-center justify-center gap-1.5 w-full ${this.sidebarCollapsed ? 'flex-col mt-1 px-0' : 'flex-row px-1'}">
            <!-- Theme Toggle -->
            <button id="theme-toggle-btn" title="Alternar Tema" class="${this.sidebarCollapsed ? 'w-9 h-9 p-0 justify-center' : 'flex-1 py-1.5 px-2 justify-center gap-1.5'} bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-xl transition border border-slate-200/50 dark:border-slate-700/50 flex items-center shrink-0 text-xs font-semibold select-none">
              <svg width="16" height="16" class="w-4 h-4 theme-icon-light shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <svg width="16" height="16" class="w-4 h-4 theme-icon-dark shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.364l-.707-.707M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span class="${this.sidebarCollapsed ? 'hidden' : ''}">Tema</span>
            </button>
            <!-- Logout -->
            <button id="sidebar-logout-btn" title="Sair do Sistema" class="${this.sidebarCollapsed ? 'w-9 h-9 p-0 justify-center' : 'flex-1 py-1.5 px-2 justify-center gap-1.5'} bg-slate-50 hover:bg-rose-50 dark:bg-slate-800/60 dark:hover:bg-rose-950/30 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 rounded-xl transition border border-slate-200/50 dark:border-slate-700/50 flex items-center shrink-0 text-xs font-semibold select-none">
              <svg width="16" height="16" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span class="${this.sidebarCollapsed ? 'hidden' : ''}">Sair</span>
            </button>
          </div>
        </div>
      `;

      document.getElementById('sidebar-profile-trigger')?.addEventListener('click', () => {
        this.abrirModalMeuPerfil();
        this.toggleMobileMenu(false);
      });

      document.getElementById('sidebar-logout-btn')?.addEventListener('click', async () => {
        if ((window as any).paxflowSandbox) {
          const confirmResult = await showCustomConfirm('Deseja realmente sair da demonstração?', 'Encerrar Demonstração');
          if (confirmResult) {
            (window as any).paxflowSandbox = false;
            sessionStorage.removeItem('paxflowSandbox');
            Object.keys(localStorage).forEach(key => {
              if (key.startsWith('sandbox-')) {
                localStorage.removeItem(key);
              }
            });
            window.location.href = '/conheca';
          }
          return;
        }
        const confirmResult = await showCustomConfirm('Deseja realmente sair do sistema?', 'Encerrar Sessão');
        if (confirmResult) {
          await logoutConsultor();
          window.location.reload();
        }
      });
      
      this.renderSidebarCampaigns();
    }

    const mobileProfileContainer = document.getElementById('mobile-profile-trigger');
    if (mobileProfileContainer) {
      mobileProfileContainer.innerHTML = `
        <div class="relative shrink-0 flex items-center justify-center w-10 h-10">
          <svg class="absolute inset-0 w-10 h-10 transform -rotate-90 select-none pointer-events-none" viewBox="0 0 36 36">
            <path class="text-slate-200 dark:text-slate-800" stroke-width="2.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            <path class="text-indigo-600 dark:text-indigo-500 transition-all duration-500 ease-out" stroke-dasharray="${progress.percent}, 100" stroke-width="2.5" stroke-linecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
          </svg>
          ${getAvatarSvg(this.perfil.avatar_url, this.perfil.nome || 'Consultor', 'w-7 h-7 relative z-10')}
          <span class="absolute -bottom-1 -right-1 bg-indigo-600 dark:bg-indigo-500 text-white font-black text-[8px] px-1 py-0.5 rounded-full z-20 shadow-md ring-1 ring-white dark:ring-slate-900 leading-none flex items-center justify-center min-w-[13px] h-[13px]">
            ${progress.nivel}
          </span>
        </div>
      `;
    }
  }

  /**
   * Renderiza a listagem de campanhas ativas no rodapé da Sidebar com lógica de conclusão reativa
   */
  private async renderSidebarCampaigns(): Promise<void> {
    if (!this.user || !this.perfil) return;
    const container = document.getElementById('sidebar-campaigns-container');
    if (!container) return;

    if (this.sidebarCollapsed) {
      container.innerHTML = '';
      return;
    }

    try {
      const activeCampaigns = await obterCampanhasAtivas();
      if (activeCampaigns.length === 0) {
        container.innerHTML = '';
        return;
      }

      // Buscar medalhas conquistadas
      const medalhasConquistadas = await obterMedalhasUsuario(this.user.id);
      const medalhasSet = new Set(medalhasConquistadas);

      // Calcular o progresso
      const progresses = await Promise.all(activeCampaigns.map(cam => obterProgressoCampanha(this.user.id, cam)));

      // Validar conclusões de campanhas
      for (const prog of progresses) {
        if (prog.concluida && !medalhasSet.has(prog.campaign.badge_key)) {
          // Conceder medalha
          const concedeu = await concederMedalha(this.user.id, prog.campaign.badge_key);
          if (concedeu) {
            const badgeObj = BADGE_DEFINITIONS.find(b => b.key === prog.campaign.badge_key);
            const badgeNome = badgeObj ? badgeObj.nome : prog.campaign.badge_key;
            const badgeEmoji = badgeObj ? badgeObj.emoji : '🏆';

            // Disparar popup e confetes para o próprio usuário
            showBadgeCelebrationModal(
              badgeNome,
              badgeEmoji,
              prog.campaign.titulo,
              { isSelf: true }
            );
            medalhasSet.add(prog.campaign.badge_key);

            // Registrar celebração no banco para todos os outros usuários logados ou futuros logins
            await registrarCelebracaoConquista({
              profile_id: this.user.id,
              badge_key: prog.campaign.badge_key,
              badge_name: badgeNome,
              badge_emoji: badgeEmoji,
              campaign_id: prog.campaign.id,
              campaign_titulo: prog.campaign.titulo
            });
          }
        }
      }

      // Manter campanhas ativas durante o período de vigência (mesmo se já concluídas)
      const hoje = new Date().toISOString().split('T')[0];
      const activeProgresses = progresses.filter(p => p.campaign.data_fim >= hoje);

      if (activeProgresses.length === 0) {
        container.innerHTML = '';
        return;
      }

      const isExpanded = localStorage.getItem('paxflow-campaigns-accordion-expanded') !== 'false';

      container.innerHTML = `
        <div class="border-t border-slate-100/50 dark:border-slate-800/50 pt-2.5 mt-1 text-left">
          <button id="btn-campaigns-accordion" class="w-full flex items-center justify-between px-2 py-1.5 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition duration-150 focus:outline-none select-none">
            <span class="text-[9px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 font-sans">
              🎯 Campanhas Ativas (${activeProgresses.length})
            </span>
            <svg id="arrow-campaigns-accordion" class="w-3.5 h-3.5 transition-transform duration-200 text-slate-400 ${isExpanded ? 'transform rotate-90' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
          
          <div id="campaigns-accordion-content" class="mt-1.5 space-y-1.5 px-1.5 transition-all duration-300 overflow-hidden ${isExpanded ? 'max-h-[300px] opacity-100' : 'max-h-0 opacity-0'}">
            ${activeProgresses.map(p => {
              const badgeObj = BADGE_DEFINITIONS.find(b => b.key === p.campaign.badge_key);
              const badgeEmoji = badgeObj ? badgeObj.emoji : '🏆';
              const isConcluida = p.concluida || medalhasSet.has(p.campaign.badge_key);
              
              let metaUnit = 'ações';
              if (p.campaign.tipo_meta === 'xp_acumulado') metaUnit = 'XP';
              else if (p.campaign.tipo_meta === 'cliente_criado') metaUnit = 'cli';
              else if (p.campaign.tipo_meta === 'orcamento_criado') metaUnit = 'orç';
              else if (p.campaign.tipo_meta === 'orcamento_andamento') metaUnit = 'and';
              else if (p.campaign.tipo_meta === 'venda_aceita' || p.campaign.tipo_meta === 'orcamento_fechado') metaUnit = 'fech';
              else if (p.campaign.tipo_meta === 'lembrete_criado') metaUnit = 'lembr';
              else if (p.campaign.tipo_meta === 'reembolso_pago') metaUnit = 'reemb';
              else if (p.campaign.tipo_meta === 'produto_detalhado') metaUnit = 'prod';

              return `
                <div class="flex flex-col gap-1 p-2 rounded-xl ${isConcluida ? 'bg-emerald-50/20 dark:bg-emerald-950/10 border border-emerald-400/40 dark:border-emerald-500/30' : 'bg-slate-50/50 dark:bg-slate-800/10 border border-slate-200/40 dark:border-slate-800/50'} hover:border-indigo-500/30 transition duration-200 group relative">
                  <!-- Tooltip Card Flutuante no Hover -->
                  <div class="absolute bottom-full left-0 mb-2 w-64 p-3 bg-slate-900/95 dark:bg-slate-950/95 text-slate-100 rounded-2xl shadow-2xl border border-slate-700/80 backdrop-blur-md opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 z-50 transform group-hover:translate-y-0 translate-y-1">
                    <div class="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                      <span class="text-xs font-black ${isConcluida ? 'text-emerald-400' : 'text-indigo-400'} flex items-center gap-1.5 truncate max-w-[190px]">
                        🎯 ${p.campaign.titulo}
                      </span>
                      <span class="text-xs shrink-0 ${isConcluida ? 'text-emerald-400 ring-1 ring-emerald-400/40 rounded-full px-1 bg-emerald-900/40' : ''}" title="${badgeObj ? badgeObj.nome : ''}">${badgeEmoji}</span>
                    </div>
                    
                    <p class="text-[11px] text-slate-300 font-medium leading-relaxed mb-2.5">
                      ${p.campaign.descricao || 'Sem descrição cadastrada.'}
                    </p>

                    <div class="space-y-1 text-[10px] text-slate-400 font-bold border-t border-slate-800/80 pt-2 flex flex-col">
                      <div class="flex justify-between">
                        <span>📅 Vigência:</span>
                        <span class="text-slate-200">${p.campaign.data_inicio.split('-').reverse().join('/')} até ${p.campaign.data_fim.split('-').reverse().join('/')}</span>
                      </div>
                      <div class="flex justify-between">
                        <span>📊 Meta:</span>
                        <span class="${isConcluida ? 'text-emerald-400' : 'text-indigo-400'} font-black">
                          ${isConcluida ? `100% (Meta Atingida!) 🏆` : `${p.progresso} / ${p.meta} ${metaUnit} (${Math.round(p.percent)}%)`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-1.5">
                    <span class="text-[9px] font-black ${isConcluida ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'} truncate max-w-[125px] group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      ${p.campaign.titulo}
                    </span>
                    <span class="text-xs ${isConcluida ? 'text-emerald-500 ring-1 ring-emerald-400/40 rounded-full px-0.5 bg-emerald-50 dark:bg-emerald-900/30' : 'text-slate-400 dark:text-slate-400'} font-bold shrink-0 leading-none" title="${badgeObj ? badgeObj.nome : ''}">
                      ${badgeEmoji}
                    </span>
                  </div>
                  
                  <!-- Progress Bar -->
                  <div class="flex items-center gap-2 mt-1">
                    <div class="flex-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div class="h-full ${isConcluida ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-gradient-to-r from-indigo-500 to-indigo-600 dark:from-indigo-400 dark:to-indigo-500'} rounded-full transition-all duration-500" style="width: ${p.percent}%"></div>
                    </div>
                    ${isConcluida ? `
                      <span class="text-[8px] text-emerald-600 dark:text-emerald-400 font-black shrink-0 whitespace-nowrap flex items-center gap-0.5">
                        100% • Atingida! 🏆
                      </span>
                    ` : `
                      <span class="text-[8px] text-indigo-600 dark:text-indigo-400 font-black shrink-0 whitespace-nowrap">
                        ${p.progresso}/${p.meta} <span class="text-[7px] text-slate-400 dark:text-slate-400 font-bold">${metaUnit}</span>
                      </span>
                    `}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      // Accordion click handler
      document.getElementById('btn-campaigns-accordion')?.addEventListener('click', () => {
        const content = document.getElementById('campaigns-accordion-content');
        const arrow = document.getElementById('arrow-campaigns-accordion');
        if (!content || !arrow) return;

        const expanded = content.classList.contains('max-h-[300px]');
        if (expanded) {
          content.classList.remove('max-h-[300px]', 'opacity-100');
          content.classList.add('max-h-0', 'opacity-0');
          arrow.classList.remove('transform', 'rotate-90');
          localStorage.setItem('paxflow-campaigns-accordion-expanded', 'false');
        } else {
          content.classList.remove('max-h-0', 'opacity-0');
          content.classList.add('max-h-[300px]', 'opacity-100');
          arrow.classList.add('transform', 'rotate-90');
          localStorage.setItem('paxflow-campaigns-accordion-expanded', 'true');
        }
      });

    } catch (err) {
      console.error('Erro ao renderizar campanhas na Sidebar:', err);
    }
  }

  /**
   * Verifica se existem notificações de novas campanhas não lidas no login e exibe toast explicativo
   */
  private async checarNotificacoesCampanhaLogin(): Promise<void> {
    if (!this.user) return;
    try {
      const { data, error } = await supabase
        .from('notificacoes')
        .select('*, campaign:campaigns(*)')
        .eq('user_id', this.user.id)
        .eq('tipo_item', 'campanha')
        .eq('lida', false);

      if (error) throw error;
      if (data && data.length > 0) {
        // Mostrar toast para cada uma delas (com um pequeno delay entre elas se houver mais de uma)
        data.forEach((not: any, idx: number) => {
          if (not.campaign) {
            setTimeout(() => {
              this.showToast(`🎯 Nova Campanha Ativa: "${not.campaign.titulo}"!`, 'success');
            }, idx * 1000);
          }
        });

        // Marcar todas como lidas
        const notIds = data.map((n: any) => n.id);
        await supabase
          .from('notificacoes')
          .update({ lida: true })
          .in('id', notIds);

        // Atualizar contador do inbox e da sidebar
        this.atualizarInboxBadge();
        this.renderSidebarCampaigns();
      }
    } catch (err) {
      console.error('Erro ao checar notificações de campanha no login:', err);
    }
  }

  /**
   * Verifica se existem celebrações de conquistas de metas/medalhas pendentes no login e as exibe
   */
  private async checarCelebracoesConquistasLogin(): Promise<void> {
    if (!this.user) return;
    try {
      // 1. Sincroniza retroativamente qualquer meta já batida em campanhas ativas
      await sincronizarCelebracoesCampanhasAtivas();

      // 2. Busca celebrações que este usuário ainda não viu
      const pendentes = await obterCelebracoesPendentes(this.user.id);
      if (pendentes.length > 0) {
        for (let i = 0; i < pendentes.length; i++) {
          const cel = pendentes[i];
          const isSelf = cel.profile_id === this.user.id;
          setTimeout(() => {
            showBadgeCelebrationModal(
              cel.badge_name,
              cel.badge_emoji,
              cel.campaign_titulo,
              {
                isSelf,
                consultorNome: cel.consultor_nome
              }
            );
          }, i * 1500);

          await marcarCelebracaoVisualizada(cel.id, this.user.id);
        }
      }
    } catch (err) {
      console.warn('Erro ao checar celebrações de conquistas no login:', err);
    }
  }

  /**
   * Assina escutas em tempo real no Supabase para atualizar o perfil e disparar celebrações
   */
  private inicializarRealtimeProfile(): void {
    if (!this.perfil) return;

    // Inicializa o serviço de tempo real de mensagens e solicitações de escala
    RealtimeMessagingService.init(this.perfil.id, this.perfil.role);

    // Registra ouvinte global para toasts flutuantes de novas mensagens
    window.removeEventListener('paxflow:new-message', (this as any)._onNewMessageBound);
    (this as any)._onNewMessageBound = (e: CustomEvent) => {
      this.atualizarInboxBadge();
      const detail = e.detail;
      const title = detail?.table === 'escala_solicitacoes' 
        ? '📅 Solicitação de Escala Recebida' 
        : detail?.table === 'mensagens_diretas' 
        ? '💬 Nova Mensagem Direta' 
        : '🔔 Nova Notificação Recebida';
      this.showToast(`${title}!`, 'success');

      // Se permissão nativa estiver concedida, exibe pop-up nativo de Desktop (estilo Outlook/Slack/Gmail)
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          const n = new Notification(title, {
            body: 'Você recebeu um novo item na sua Caixa de Entrada do PaxFlow.',
            icon: '/logo.svg'
          });
          n.onclick = () => {
            window.focus();
            this.navigate('inbox');
          };
        } catch (e) {}
      }
    };
    window.addEventListener('paxflow:new-message', (this as any)._onNewMessageBound);

    // Cancela qualquer inscrição anterior
    supabase.channel(`profile-realtime-${this.perfil.id}`).unsubscribe();

    supabase
      .channel(`profile-realtime-${this.perfil.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${this.perfil.id}`
        },
        (payload: any) => {
          const updated = payload.new;
          if (!updated) return;

          const oldLevel = this.perfil?.nivel || 1;
          const oldXp = this.perfil?.xp || 0;

          const newLevel = updated.nivel || 1;
          const newXp = updated.xp || 0;

          // Atualiza dados locais
          const oldAcessoFin = podeAcessarFinanceiro(this.perfil);
          if (this.perfil) {
            Object.assign(this.perfil, updated);
            this.perfil.xp = newXp;
            this.perfil.nivel = newLevel;
          }
          const newAcessoFin = podeAcessarFinanceiro(this.perfil);

          // Se a permissão de acesso ao financeiro mudou em tempo real, re-renderiza a navegação
          if (oldAcessoFin !== newAcessoFin) {
            this.renderAppShell();
            if (!newAcessoFin && window.location.hash.startsWith('#financeiro')) {
              this.navigate('analytics');
            }
          } else {
            this.atualizarSidebarProfileFooter();
          }

          // Checagem de Level Up ou XP recebido
          if (newLevel > oldLevel) {
            const prog = obterProgressoNivel(newXp);
            showLevelUpModal(newLevel, prog.patente, prog.patenteEmoji);
          } else if (newXp > oldXp) {
            this.showToast(`+${newXp - oldXp} XP recebido!`, 'success');
          }
        }
      )
      .subscribe();

    // Inscrição em tempo real para celebrações globais de conquistas na agência
    supabase.channel('global-celebrations-realtime').unsubscribe();
    supabase
      .channel('global-celebrations-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'gamification_celebrations'
        },
        async (payload: any) => {
          const newCel = payload.new;
          if (!newCel || !this.perfil) return;

          // Se for o próprio usuário, ele já comemorou localmente no ato da conquista
          if (newCel.profile_id === this.perfil.id) {
            await marcarCelebracaoVisualizada(newCel.id, this.perfil.id);
            return;
          }

          // Buscar nome do consultor que conquistou a meta
          let consultorNome = 'Colega da agência';
          try {
            const { data: prof } = await supabase
              .from('profiles')
              .select('nome')
              .eq('id', newCel.profile_id)
              .maybeSingle();
            if (prof?.nome) {
              consultorNome = prof.nome;
            }
          } catch (e) {}

          // Disparar celebração com confetes e som na tela de todos os usuários logados
          showBadgeCelebrationModal(
            newCel.badge_name,
            newCel.badge_emoji,
            newCel.campaign_titulo,
            {
              isSelf: false,
              consultorNome
            }
          );

          // Marcar como visualizada imediatamente
          await marcarCelebracaoVisualizada(newCel.id, this.perfil.id);
        }
      )
      .subscribe();
  }

  /**
   * Colapsa ou expande a barra lateral com transições CSS suaves e controle reativo de elementos
   */
  private toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    localStorage.setItem('paxflow-sidebar-collapsed', String(this.sidebarCollapsed));

    const aside = this.container.querySelector('aside');
    if (!aside) return;

    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    const chevron = collapseBtn?.querySelector('svg');

    const header = document.getElementById('sidebar-header');
    const mainContent = document.getElementById('app-main-content');

    if (this.sidebarCollapsed) {
      aside.classList.remove('md:w-64');
      aside.classList.add('md:w-20', 'sidebar-collapsed');
      if (mainContent) {
        mainContent.classList.remove('md:pl-64');
        mainContent.classList.add('md:pl-20');
      }
      chevron?.classList.add('rotate-180');
      if (header) {
        header.classList.remove('p-6');
        header.classList.add('p-5', 'justify-center');
      }
    } else {
      aside.classList.remove('md:w-20', 'sidebar-collapsed');
      aside.classList.add('md:w-64');
      if (mainContent) {
        mainContent.classList.remove('md:pl-20');
        mainContent.classList.add('md:pl-64');
      }
      chevron?.classList.remove('rotate-180');
      if (header) {
        header.classList.remove('p-5', 'justify-center');
        header.classList.add('p-6');
      }
    }

    // Ocultar/Exibir textos do menu lateral
    const textLabels = aside.querySelectorAll('#sidebar-logo-text, .sidebar-label, .sidebar-fin-controls, #sidebar-profile-text');
    textLabels.forEach(el => {
      if (this.sidebarCollapsed) {
        el.classList.add('hidden');
      } else {
        el.classList.remove('hidden');
      }
    });

    // Controle do submenu do financeiro na expansão/colapso
    const finSubmenu = document.getElementById('fin-submenu-container');
    if (finSubmenu) {
      if (this.sidebarCollapsed || !this.finSubmenuOpen) {
        finSubmenu.classList.add('hidden');
        finSubmenu.classList.remove('flex');
      } else {
        finSubmenu.classList.remove('hidden');
        finSubmenu.classList.add('flex');
      }
    }

    // Ajustar alinhamento dos botões de navegação
    const navButtons = aside.querySelectorAll('nav button:not(.nav-fin-subitem)');
    navButtons.forEach(btn => {
      if (btn.id === 'sidebar-profile-trigger') {
        if (this.sidebarCollapsed) {
          btn.classList.remove('justify-start', 'px-2');
          btn.classList.add('justify-center');
        } else {
          btn.classList.remove('justify-center');
          btn.classList.add('justify-start', 'px-2');
        }
      } else if (btn.id === 'nav-financeiro') {
        if (this.sidebarCollapsed) {
          btn.classList.remove('justify-between');
          btn.classList.add('justify-center');
        } else {
          btn.classList.remove('justify-center');
          btn.classList.add('justify-between');
        }
      } else {
        if (this.sidebarCollapsed) {
          btn.classList.remove('justify-start');
          btn.classList.add('justify-center');
        } else {
          btn.classList.remove('justify-center');
          btn.classList.add('justify-start');
        }
      }
    });

    this.atualizarSidebarProfileFooter();
    this.atualizarInboxBadge();
    this.atualizarFinanceiroBadge();
    this.atualizarViagensRiscoBadge();
  }

  /**
   * Abre o modal premium de edição de perfil de consultor ("Meu Perfil")
   */
  private abrirModalMeuPerfil(): void {
    if (!this.perfil) return;
    MeuPerfilModal.open({
      perfil: this.perfil,
      onProfileUpdated: (nome, avatar_url) => {
        if (this.perfil) {
          this.perfil.nome = nome;
          this.perfil.avatar_url = avatar_url;
        }
        // Dispara evento para sincronizar todos os cabeçalhos das telas abertas
        window.dispatchEvent(new CustomEvent('paxflow-profile-updated', {
          detail: { nome, avatar_url }
        }));
      },
      showToast: (message, type) => this.showToast(message, type)
    });
  }

  /**
   * Associa eventos aos botões de navegação lateral
   */
  private setupNavigationListeners(): void {
    const pages = ['analytics', 'inbox', 'orcamentos', 'studio', 'dashboard', 'reembolsos', 'financeiro', 'clientes', 'next-trip', 'relatorios', 'cadastros', 'configuracoes'];

    // Botões de primeiro nível regulares (exceto financeiro que possui accordion)
    pages.filter(p => p !== 'financeiro').forEach(page => {
      const btn = document.getElementById(`nav-${page}`);
      btn?.addEventListener('click', () => {
        this.navigate(page);
        this.toggleMobileMenu(false);
      });
    });

    // Botão Pai: Financeiro (Accordion e Navegação Direta)
    const btnFin = document.getElementById('nav-financeiro');
    btnFin?.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.sidebarCollapsed) {
        this.toggleSidebar();
        this.finSubmenuOpen = true;
        this.navigate('financeiro', this.activeFinSubView || 'contas-pagar');
        return;
      }

      const isCurrentPageFin = this.router.getCurrentPage() === 'financeiro';
      if (isCurrentPageFin) {
        // Alterna o accordion quando já está no financeiro
        this.finSubmenuOpen = !this.finSubmenuOpen;
        localStorage.setItem('paxflow-fin-submenu-open', String(this.finSubmenuOpen));
        const subMenu = document.getElementById('fin-submenu-container');
        const chevron = document.getElementById('nav-financeiro-chevron');
        if (subMenu) {
          if (this.finSubmenuOpen) {
            subMenu.classList.remove('hidden');
            subMenu.classList.add('flex');
            chevron?.classList.add('rotate-180');
          } else {
            subMenu.classList.add('hidden');
            subMenu.classList.remove('flex');
            chevron?.classList.remove('rotate-180');
          }
        }
      } else {
        // Ao abrir a página Financeiro, expande o accordion automaticamente
        this.finSubmenuOpen = true;
        localStorage.setItem('paxflow-fin-submenu-open', 'true');
        const subMenu = document.getElementById('fin-submenu-container');
        const chevron = document.getElementById('nav-financeiro-chevron');
        if (subMenu) {
          subMenu.classList.remove('hidden');
          subMenu.classList.add('flex');
          chevron?.classList.add('rotate-180');
        }
        this.navigate('financeiro', this.activeFinSubView || 'contas-pagar');
        this.toggleMobileMenu(false);
      }
    });

    // Subitens Indentados do Financeiro (4 submódulos unificados)
    const finSubItems = [
      { id: 'nav-fin-contas-pagar', sub: 'contas-pagar' },
      { id: 'nav-fin-fluxo-caixa', sub: 'fluxo-caixa' },
      { id: 'nav-fin-conciliacao', sub: 'conciliacao' },
      { id: 'nav-fin-plano-contas', sub: 'plano-contas' },
    ];

    finSubItems.forEach(({ id, sub }) => {
      document.getElementById(id)?.addEventListener('click', (e) => {
        e.preventDefault();
        this.activeFinSubView = sub;
        this.navigate('financeiro', sub);
        this.toggleMobileMenu(false);
      });
    });

    document.getElementById('nav-ajuda')?.addEventListener('click', async () => {
      const { HelpModal } = await import('./components/help/HelpModal');
      HelpModal.open();
      this.toggleMobileMenu(false);
    });

    // Suporte para rota por Hash (#next-trip, #orcamentos, #financeiro?sub=conciliacao, etc)
    let isInternalNavigating = false;

    window.addEventListener('hashchange', () => {
      if (isInternalNavigating) {
        isInternalNavigating = false;
        return;
      }
      const hashRaw = window.location.hash.replace('#', '');
      let [hashPage, queryString] = hashRaw.split('?');
      let extraId: string | undefined = undefined;
      if (hashPage === 'conciliacao') {
        hashPage = 'financeiro';
        extraId = 'conciliacao';
      }
      if (queryString) {
        const params = new URLSearchParams(queryString);
        extraId = params.get('sub') || params.get('extraId') || params.get('alertId') || params.get('messageId') || params.get('id') || extraId;
      }
      if (hashPage === 'financeiro' && extraId) {
        this.activeFinSubView = extraId;
      }
      if (hashPage && pages.includes(hashPage)) {
        this.navigate(hashPage, extraId);
      }
    });

    // Suporte a disparos globais de navegação da SPA
    window.addEventListener('paxflow-navigate', (e: any) => {
      let page = e.detail?.page;
      let extraId = e.detail?.extraId;
      if (page === 'conciliacao') {
        page = 'financeiro';
        extraId = 'conciliacao';
      }
      if (page) {
        isInternalNavigating = true;
        if (page === 'financeiro') {
          this.activeFinSubView = extraId || 'contas-pagar';
          window.location.hash = `#financeiro?sub=${this.activeFinSubView}`;
        } else {
          window.location.hash = extraId ? `#${page}?extraId=${extraId}` : `#${page}`;
        }
        this.navigate(page, extraId);
      }
    });
  }

  /**
   * Gerencia a navegação e o roteamento entre as diferentes páginas
   */
  private navigate(page: string, extraId?: string): void {
    if (page === 'conciliacao') {
      page = 'financeiro';
      extraId = 'conciliacao';
    }

    if (page === 'next-trip' && !isNextTripEnabled(this.user, this.perfil, this.settings)) {
      this.showToast('O Next Trip Engine está desativado nas configurações globais.', 'error');
      page = (this.perfil && this.perfil.role === 'admin') ? 'analytics' : 'inbox';
    }

    if (page === 'studio' && !isStudioEnabled(this.user, this.perfil, this.settings)) {
      this.showToast('O PaxFlow Studio está desativado nas configurações globais.', 'error');
      page = (this.perfil && this.perfil.role === 'admin') ? 'analytics' : 'inbox';
    }

    if (page === 'financeiro') {
      if (extraId) {
        this.activeFinSubView = extraId;
      } else {
        extraId = this.activeFinSubView || 'contas-pagar';
      }

      // Abre submenu do financeiro se não estiver colapsado
      if (!this.sidebarCollapsed) {
        this.finSubmenuOpen = true;
        const subMenu = document.getElementById('fin-submenu-container');
        const chevron = document.getElementById('nav-financeiro-chevron');
        if (subMenu) {
          subMenu.classList.remove('hidden');
          subMenu.classList.add('flex');
          chevron?.classList.add('rotate-180');
        }
      }

      // Se já está na página de Financeiro, delega a subview sem reconstruir a tela inteira
      const currentInst = this.router.getCurrentInstance();
      if (this.router.getCurrentPage() === 'financeiro' && currentInst && typeof currentInst.setSubView === 'function') {
        currentInst.setSubView(extraId);
      } else {
        this.router.navigate(page, extraId);
      }

      // Sincroniza a hash da URL
      window.location.hash = `#financeiro?sub=${this.activeFinSubView}`;
    } else {
      this.router.navigate(page, extraId);
    }

    // Atualiza os estilos de botões ativos na Sidebar
    const navButtons = ['analytics', 'inbox', 'orcamentos', 'studio', 'dashboard', 'reembolsos', 'financeiro', 'clientes', 'next-trip', 'relatorios', 'cadastros', 'configuracoes', 'ajuda'];
    navButtons.forEach(p => {
      const btn = document.getElementById(`nav-${p}`);
      if (btn) {
        const alignmentClass = this.sidebarCollapsed ? 'justify-center' : (p === 'financeiro' ? 'justify-between' : 'justify-start');
        if (p === page) {
          btn.className = `w-full px-3 py-1.5 rounded-xl flex items-center ${alignmentClass} gap-2.5 font-extrabold text-xs text-left transition select-none bg-indigo-600 text-white shadow-lg shadow-indigo-600/15 group relative cursor-pointer`;
        } else {
          btn.className = `w-full px-3 py-1.5 rounded-xl flex items-center ${alignmentClass} gap-2.5 font-semibold text-xs text-left transition select-none text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 group relative cursor-pointer`;
        }
      }
    });

    // Atualiza os estilos de seleção dos 4 subitens indentados do Financeiro
    const finSubItems = [
      { id: 'nav-fin-contas-pagar', sub: 'contas-pagar' },
      { id: 'nav-fin-fluxo-caixa', sub: 'fluxo-caixa' },
      { id: 'nav-fin-conciliacao', sub: 'conciliacao' },
      { id: 'nav-fin-plano-contas', sub: 'plano-contas' },
    ];
    const mapaSub: Record<string, string> = {
      'contas': 'contas-pagar',
      'contas-pagar': 'contas-pagar',
      'remessas': 'contas-pagar',
      'remessas-agrupadas': 'contas-pagar',
      'fluxo': 'fluxo-caixa',
      'fluxo-caixa': 'fluxo-caixa',
      'conciliacao': 'conciliacao',
      'plano': 'plano-contas',
      'plano-contas': 'plano-contas'
    };
    const subAtivo = mapaSub[extraId || this.activeFinSubView || 'contas-pagar'] || 'contas-pagar';

    finSubItems.forEach(({ id, sub }) => {
      const subBtn = document.getElementById(id);
      if (subBtn) {
        const isActive = (page === 'financeiro' && sub === subAtivo);
        if (isActive) {
          subBtn.className = 'nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-black bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40 shadow-xs transition select-none group cursor-pointer';
        } else {
          subBtn.className = 'nav-fin-subitem w-full pl-2.5 pr-2 py-1.5 rounded-lg flex items-center justify-start gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/40 transition select-none group cursor-pointer';
        }
      }
    });

    this.atualizarSidebarProfileFooter();
    this.atualizarInboxBadge();
    this.atualizarFinanceiroBadge();
    this.atualizarViagensRiscoBadge();
  }

  /**
   * Busca e atualiza o badge de mensagens não lidas no menu lateral de forma assíncrona
   */
  private async atualizarInboxBadge(): Promise<void> {
    if (!this.user) return;
    try {
      const { InboxService } = await import('./services/inboxService');
      const alerts = await InboxService.loadAndBuildAlerts(this.user, this.perfil, 3);
      const readList = await InboxService.getReadAlerts(this.user.id);
      
      const currentPerfil = this.perfil;
      let filteredAlerts = alerts;
      if (currentPerfil && currentPerfil.role === 'admin') {
        const filterId = currentPerfil.id;
        filteredAlerts = alerts.filter(a => {
          if (a.isSent) {
            return a.consultorId === filterId || a.senderId === filterId;
          }
          return (
            a.consultorId === filterId ||
            (a.type === 'manual' && a.criadorId === filterId) ||
            a.type === 'escala_solicitacao'
          );
        });
      }
      
      // Contar estritamente mensagens ativas da Caixa de Entrada que não foram lidas
      const unreadCount = filteredAlerts.filter(a => !a.arquivado && !a.isSent && !a.isDecision && !InboxService.isAlertRead(a, readList)).length;
      
      const badge = document.getElementById('nav-inbox-badge');
      if (badge) {
        if (unreadCount > 0) {
          badge.textContent = String(unreadCount);
          badge.classList.remove('hidden');
          if (this.sidebarCollapsed) {
            badge.className = "absolute top-1.5 right-1.5 px-1 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-rose-500 text-white animate-pulse shadow-sm z-10 pointer-events-none";
          } else {
            badge.className = "ml-auto px-2 py-0.5 rounded-full text-[9px] font-black bg-rose-500 text-white animate-pulse shadow-sm";
          }
        } else {
          badge.classList.add('hidden');
          badge.textContent = '';
        }
      }
    } catch (err) {
      console.warn('Erro ao atualizar badge do inbox:', err);
    }
  }

  /**
   * Busca e atualiza o badge de alertas de contas a pagar no menu lateral de forma assíncrona
   */
  private async atualizarFinanceiroBadge(): Promise<void> {
    if (!this.user) return;
    const badge = document.getElementById('nav-financeiro-badge');
    if (!podeAcessarFinanceiro(this.perfil)) {
      if (badge) badge.classList.add('hidden');
      return;
    }

    try {
      // Verificar se notificações do financeiro estão ativas globalmente com blindagem contra 42703
      const { data: stFinanceiro } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
      if (stFinanceiro && (stFinanceiro as any).notificacoes_financeiro_ativas === false) {
        if (badge) {
          badge.classList.add('hidden');
          badge.textContent = '';
        }
        return;
      }

      const { FinContasPagarService } = await import('./services/finContasPagarService');
      const resumo = await FinContasPagarService.obterResumoBadge();

      if (badge) {
        if (resumo.totalCriticas > 0) {
          badge.textContent = String(resumo.totalCriticas);
          badge.classList.remove('hidden');

          const isCollapsed = this.sidebarCollapsed;
          if (resumo.nivelAlerta === 'urgente') {
            // Há contas atrasadas: destaque vermelho pulsante
            if (isCollapsed) {
              badge.className = "absolute top-1.5 right-1.5 px-1 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-rose-500 text-white animate-pulse shadow-sm z-10 pointer-events-none";
            } else {
              badge.className = "absolute right-7 top-1/2 -translate-y-1/2 px-1.5 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-rose-500 text-white animate-pulse shadow-sm";
            }
          } else {
            // Há contas vencendo hoje ou próximas 48h: destaque âmbar/alerta
            if (isCollapsed) {
              badge.className = "absolute top-1.5 right-1.5 px-1 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-amber-500 text-white shadow-sm z-10 pointer-events-none";
            } else {
              badge.className = "absolute right-7 top-1/2 -translate-y-1/2 px-1.5 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-amber-500 text-white shadow-sm";
            }
          }
        } else {
          badge.classList.add('hidden');
          badge.textContent = '';
        }
      }
    } catch (err) {
      console.warn('Erro ao atualizar badge do financeiro:', err);
    }
  }

  /**
   * Busca e atualiza o badge de viagens em risco operacional crítico (< 15 dias e score < 60) no menu lateral
   */
  private async atualizarViagensRiscoBadge(): Promise<void> {
    if (!this.user) return;
    try {
      const { supabase } = await import('./services/supabase');
      const hoje = new Date();
      const limite15d = new Date();
      limite15d.setDate(limite15d.getDate() + 15);

      const hojeStr = hoje.toISOString().split('T')[0];
      const limiteStr = limite15d.toISOString().split('T')[0];

      // Busca viagens ativas com embarque entre hoje e 15 dias
      const { data: viagens, error } = await supabase
        .from('viagens')
        .select('id, destino, data_ida, status, cliente:clientes(*), produtos:produtos_viagem(*)')
        .gte('data_ida', hojeStr)
        .lte('data_ida', limiteStr)
        .neq('status', 'CANCELADA');

      if (error || !viagens) {
        return;
      }

      const { RiskScoreService } = await import('./services/riskScoreService');
      let viagensCriticasCount = 0;

      for (const v of viagens) {
        const diag = RiskScoreService.calculateTripRiskScore(v as any, v.cliente as any, (v.produtos as any) || []);
        if (diag.score < 60) {
          viagensCriticasCount++;
        }
      }

      const badge = document.getElementById('nav-viagens-badge');
      if (badge) {
        if (viagensCriticasCount > 0) {
          badge.textContent = String(viagensCriticasCount);
          badge.classList.remove('hidden');

          const isCollapsed = this.sidebarCollapsed;
          if (isCollapsed) {
            badge.className = "absolute top-1.5 right-1.5 px-1 py-0.2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full text-[8px] font-black bg-rose-600 text-white animate-pulse shadow-sm z-10 pointer-events-none";
          } else {
            badge.className = "ml-auto px-2 py-0.5 rounded-full text-[9px] font-black bg-rose-600 text-white animate-pulse shadow-sm";
          }
          badge.title = `${viagensCriticasCount} viagem(ns) em risco crítico nos próximos 15 dias!`;
        } else {
          badge.classList.add('hidden');
          badge.textContent = '';
        }
      }
    } catch (err) {
      console.warn('Erro ao atualizar badge de viagens em risco:', err);
    }
  }
}

// Inicia a SPA assim que o DOM estiver carregado
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const rootEl = document.getElementById('app');
    if (rootEl) {
      const app = new App(rootEl);
      app.init();
    }
  });
}
