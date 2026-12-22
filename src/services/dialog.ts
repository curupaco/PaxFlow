/**
 * Global Premium Dialog Utility for PaxFlow
 * Replaces native browser alert() and confirm() with stunning custom modals.
 */

import { traduzirErro } from '../utils/errorTranslator';

const activeDialogEscStack: Array<() => void> = [];
let dialogEscCaptureAttached = false;

function ensureDialogEscCapture(): void {
  if (dialogEscCaptureAttached || typeof document === 'undefined') return;
  dialogEscCaptureAttached = true;
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || activeDialogEscStack.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof (e as any).stopImmediatePropagation === 'function') {
      (e as any).stopImmediatePropagation();
    }
    const topClose = activeDialogEscStack[activeDialogEscStack.length - 1];
    topClose();
  }, true);
}

function attachBackdropClickGuard(overlay: HTMLElement, onBackdropClose: () => void): void {
  let pointerDownOnOverlay = false;
  overlay.addEventListener('mousedown', (e) => {
    pointerDownOnOverlay = e.target === overlay;
  });
  overlay.addEventListener('click', (e) => {
    if (pointerDownOnOverlay && e.target === overlay) {
      onBackdropClose();
    }
    pointerDownOnOverlay = false;
  });
}

export function showCustomAlert(message: string, title: string = 'Aviso'): Promise<void> {
  const translatedMessage = traduzirErro(message);
  return new Promise((resolve) => {
    ensureDialogEscCapture();
    document.getElementById('paxflow-alert-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'paxflow-alert-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100000] flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    
    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[380px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col relative overflow-hidden" id="paxflow-custom-alert-card">
        <!-- Top decorative gradient line -->
        <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600"></div>
        
        <div class="p-6 pt-7 text-center flex flex-col items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 dark:text-amber-400 flex items-center justify-center text-xl font-bold border border-amber-100/40 dark:border-amber-900/30 shadow-inner">
            ⚠️
          </div>
          <h3 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">${title}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed whitespace-pre-line">${translatedMessage}</p>
        </div>
        
        <div class="px-6 pb-6 pt-2 flex justify-center">
          <button id="paxflow-alert-btn-ok" class="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/15 hover:shadow-indigo-600/25 transition duration-200 uppercase focus:outline-none">
            Ok
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Dynamic fade-in
    setTimeout(() => {
      overlay.classList.add('opacity-100');
      const card = overlay.querySelector('#paxflow-custom-alert-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-95');
        card.classList.add('scale-100');
      }
    }, 10);

    let closed = false;
    const closeAlert = () => {
      if (closed) return;
      closed = true;
      overlay.setAttribute('data-closing', 'true');
      const idx = activeDialogEscStack.indexOf(escHandler);
      if (idx !== -1) activeDialogEscStack.splice(idx, 1);
      const card = overlay.querySelector('#paxflow-custom-alert-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-100');
        card.classList.add('scale-95');
      }
      overlay.classList.remove('opacity-100');
      overlay.classList.add('opacity-0');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 250);
    };
    const escHandler = () => closeAlert();
    activeDialogEscStack.push(escHandler);

    attachBackdropClickGuard(overlay, closeAlert);
    overlay.querySelector('#paxflow-alert-btn-ok')?.addEventListener('click', closeAlert);
  });
}

export function showCustomConfirm(
  message: string,
  title: string = 'Confirmação',
  options?: { confirmText?: string; cancelText?: string; isDestructive?: boolean }
): Promise<boolean> {
  return new Promise((resolve) => {
    ensureDialogEscCapture();
    document.getElementById('paxflow-confirm-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'paxflow-confirm-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100000] flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    
    const confirmText = options?.confirmText || 'Confirmar';
    const cancelText = options?.cancelText || 'Cancelar';
    const isDestructive = options?.isDestructive || false;

    // Custom aesthetics based on context
    const icon = isDestructive ? '🗑️' : '❓';
    const iconBgClass = isDestructive 
      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-500 dark:text-rose-400 border border-rose-100/40 dark:border-rose-900/30' 
      : 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500 dark:text-indigo-400 border border-indigo-100/40 dark:border-indigo-900/30';
    const activeBtnClass = isDestructive
      ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/15 hover:shadow-rose-600/25'
      : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/15 hover:shadow-indigo-600/25';
    
    const topBarGradient = isDestructive 
      ? 'from-rose-500 via-red-500 to-rose-600' 
      : 'from-indigo-500 via-purple-500 to-indigo-600';

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[380px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col relative overflow-hidden" id="paxflow-custom-confirm-card">
        <!-- Top decorative gradient line -->
        <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${topBarGradient}"></div>
        
        <div class="p-6 pt-7 text-center flex flex-col items-center gap-3">
          <div class="w-12 h-12 rounded-2xl ${iconBgClass} flex items-center justify-center text-xl font-bold shadow-inner">
            ${icon}
          </div>
          <h3 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">${title}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed whitespace-pre-line">${message}</p>
        </div>
        
        <div class="px-6 pb-6 pt-2 flex gap-3">
          <button id="paxflow-confirm-btn-cancel" class="flex-1 py-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white font-extrabold text-xs tracking-wider rounded-xl transition duration-200 uppercase focus:outline-none border border-slate-200/50 dark:border-slate-700/50">
            ${cancelText}
          </button>
          <button id="paxflow-confirm-btn-ok" class="flex-1 py-3 ${activeBtnClass} text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg transition duration-200 uppercase focus:outline-none">
            ${confirmText}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Dynamic fade-in
    setTimeout(() => {
      overlay.classList.add('opacity-100');
      const card = overlay.querySelector('#paxflow-custom-confirm-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-95');
        card.classList.add('scale-100');
      }
    }, 10);

    let closed = false;
    const closeConfirm = (result: boolean) => {
      if (closed) return;
      closed = true;
      overlay.setAttribute('data-closing', 'true');
      const idx = activeDialogEscStack.indexOf(escHandler);
      if (idx !== -1) activeDialogEscStack.splice(idx, 1);
      const card = overlay.querySelector('#paxflow-custom-confirm-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-100');
        card.classList.add('scale-95');
      }
      overlay.classList.remove('opacity-100');
      overlay.classList.add('opacity-0');
      setTimeout(() => {
        overlay.remove();
        resolve(result);
      }, 250);
    };
    const escHandler = () => closeConfirm(false);
    activeDialogEscStack.push(escHandler);

    attachBackdropClickGuard(overlay, () => closeConfirm(false));
    overlay.querySelector('#paxflow-confirm-btn-ok')?.addEventListener('click', () => closeConfirm(true));
    overlay.querySelector('#paxflow-confirm-btn-cancel')?.addEventListener('click', () => closeConfirm(false));
  });
}

export function showCustomPrompt(
  message: string,
  title: string = 'Entrada de Dados',
  defaultValue: string = '',
  placeholder: string = 'Digite aqui...'
): Promise<string | null> {
  return new Promise((resolve) => {
    ensureDialogEscCapture();
    document.getElementById('paxflow-prompt-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'paxflow-prompt-overlay';
    overlay.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100000] flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[420px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col relative overflow-hidden" id="paxflow-custom-prompt-card">
        <!-- Top decorative gradient line -->
        <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500"></div>

        <div class="p-6 pt-7 flex flex-col gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500 dark:text-indigo-400 flex items-center justify-center text-lg font-bold border border-indigo-100/40 dark:border-indigo-900/30 shadow-inner shrink-0">
              ✍️
            </div>
            <h3 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug">${title}</h3>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed">${message}</p>
          <textarea id="paxflow-prompt-input" rows="3" placeholder="${placeholder}" class="w-full mt-1 p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none">${defaultValue}</textarea>
        </div>

        <div class="px-6 pb-6 pt-1 flex gap-3">
          <button id="paxflow-prompt-btn-cancel" class="flex-1 py-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white font-extrabold text-xs tracking-wider rounded-xl transition duration-200 uppercase focus:outline-none border border-slate-200/50 dark:border-slate-700/50">
            Cancelar
          </button>
          <button id="paxflow-prompt-btn-ok" class="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg shadow-indigo-600/15 hover:shadow-indigo-600/25 transition duration-200 uppercase focus:outline-none">
            Salvar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Focus input
    const input = overlay.querySelector('#paxflow-prompt-input') as HTMLTextAreaElement;
    setTimeout(() => {
      overlay.classList.add('opacity-100');
      const card = overlay.querySelector('#paxflow-custom-prompt-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-95');
        card.classList.add('scale-100');
      }
      input?.focus();
    }, 10);

    let closed = false;
    const closePrompt = (result: string | null) => {
      if (closed) return;
      closed = true;
      overlay.setAttribute('data-closing', 'true');
      const idx = activeDialogEscStack.indexOf(escHandler);
      if (idx !== -1) activeDialogEscStack.splice(idx, 1);
      const card = overlay.querySelector('#paxflow-custom-prompt-card') as HTMLElement;
      if (card) {
        card.classList.remove('scale-100');
        card.classList.add('scale-95');
      }
      overlay.classList.remove('opacity-100');
      overlay.classList.add('opacity-0');
      setTimeout(() => {
        overlay.remove();
        resolve(result);
      }, 250);
    };
    const escHandler = () => closePrompt(null);
    activeDialogEscStack.push(escHandler);

    attachBackdropClickGuard(overlay, () => closePrompt(null));

    overlay.querySelector('#paxflow-prompt-btn-ok')?.addEventListener('click', () => {
      const val = input?.value?.trim() || '';
      closePrompt(val || null);
    });

    overlay.querySelector('#paxflow-prompt-btn-cancel')?.addEventListener('click', () => closePrompt(null));
  });
}

let activeToastTimer: any = null;

/**
 * Exibe um toast padronizado do PaxFlow em tela com gerenciamento seguro de timers para notificações concorrentes
 */
export function showPaxFlowToast(message: string, type: 'success' | 'error' = 'success', err?: any): void {
  if (typeof document === 'undefined') return;
  let finalMessage = message;
  if (err) {
    const translatedErr = traduzirErro(err);
    if (translatedErr && !message.includes(translatedErr)) {
      finalMessage = `${message} Detalhes: ${translatedErr}`;
    }
  }
  const translatedMessage = traduzirErro(finalMessage);
  const toastId = 'paxflow-toast';
  let toast = document.getElementById(toastId);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = toastId;
    toast.className = 'fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[100010] transition-all duration-300 transform translate-y-10 opacity-0 flex items-center gap-2';
    document.body.appendChild(toast);
  }

  // Cancela qualquer timeout pendente anterior para impedir fechamento prematuro
  if (activeToastTimer) {
    clearTimeout(activeToastTimer);
    activeToastTimer = null;
  }

  const isSuccess = type === 'success';
  toast.className = `fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[100010] transition-all duration-300 transform translate-y-0 opacity-100 flex items-center gap-2 ${
    isSuccess ? 'bg-emerald-600 shadow-emerald-600/20' : 'bg-rose-600 shadow-rose-600/20'
  }`;
  toast.textContent = `${isSuccess ? '✅' : '❌'} ${translatedMessage}`;

  const duration = isSuccess ? 3500 : 5500;
  activeToastTimer = setTimeout(() => {
    if (toast) {
      toast.className = 'fixed bottom-5 right-5 px-5 py-3.5 rounded-xl shadow-2xl text-white font-semibold text-sm z-[100010] transition-all duration-300 transform translate-y-10 opacity-0 flex items-center gap-2 pointer-events-none';
    }
    activeToastTimer = null;
  }, duration);
}

export { showPaxFlowToast as showToast };


