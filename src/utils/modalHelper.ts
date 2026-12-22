import { showCustomConfirm } from '../services/dialog';

export interface ModalDismissOptions {
  overlay: HTMLElement;
  card?: HTMLElement | null;
  onClose: () => void | Promise<void>;
  hasUnsavedChanges?: () => boolean;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  confirmTitle?: string;
  confirmMessage?: string;
}

interface ModalStackEntry {
  overlay: HTMLElement;
  requestClose: () => void;
}

const modalStack: ModalStackEntry[] = [];
let globalEscListenerAttached = false;

function ensureGlobalEscListener(): void {
  if (globalEscListenerAttached || typeof document === 'undefined') return;
  globalEscListenerAttached = true;

  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (modalStack.length === 0) return;

    // Se houver algum diálogo global do sistema (Alert/Confirm/Prompt) aberto acima, ele próprio trata o Esc
    const dialogIds = ['paxflow-alert-overlay', 'paxflow-confirm-overlay', 'paxflow-prompt-overlay'];
    const algumDialogAberto = dialogIds.some(id => {
      const el = document.getElementById(id);
      return el && el.isConnected && !el.hasAttribute('data-closing');
    });
    if (algumDialogAberto) return;

    // Fecha apenas o modal mais alto ainda conectado e visível no DOM
    for (let i = modalStack.length - 1; i >= 0; i--) {
      const entry = modalStack[i];
      if (!entry.overlay.isConnected) {
        modalStack.splice(i, 1);
        continue;
      }
      const oculto =
        entry.overlay.classList.contains('hidden') ||
        entry.overlay.classList.contains('pointer-events-none') ||
        entry.overlay.style?.display === 'none';
      if (oculto) {
        continue;
      }
      e.preventDefault();
      e.stopPropagation();
      if (typeof (e as any).stopImmediatePropagation === 'function') {
        (e as any).stopImmediatePropagation();
      }
      entry.requestClose();
      break;
    }
  });
}

/**
 * Conecta fechamento padronizado por tecla Esc e clique no fundo escuro (sem fechar ao arrastar texto),
 * com suporte a confirmação quando houver alterações não salvas. Retorna função de limpeza.
 */
export function attachModalDismiss(options: ModalDismissOptions): () => void {
  const {
    overlay,
    onClose,
    hasUnsavedChanges,
    closeOnBackdrop = true,
    closeOnEsc = true,
    confirmTitle = 'Alterações não Salvas',
    confirmMessage = 'Existem alterações não salvas. Deseja realmente fechar e descartar?'
  } = options;

  let fechando = false;
  let limpo = false;
  let mouseDownNoBackdrop = false;

  const requestClose = async () => {
    if (fechando || limpo) return;
    fechando = true;
    try {
      if (hasUnsavedChanges && hasUnsavedChanges()) {
        const confirmou = await showCustomConfirm(confirmMessage, confirmTitle, {
          isDestructive: true,
          confirmText: 'Descartar',
          cancelText: 'Continuar editando'
        });
        if (!confirmou || limpo) {
          fechando = false;
          return;
        }
      }
      if (limpo) {
        fechando = false;
        return;
      }
      cleanup();
      await onClose();
    } catch (err) {
      fechando = false;
      console.error('[modalHelper] Erro ao fechar modal:', err);
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    mouseDownNoBackdrop = closeOnBackdrop && e.target === overlay;
  };

  const onClick = (e: MouseEvent) => {
    if (!closeOnBackdrop) return;
    if (mouseDownNoBackdrop && e.target === overlay) {
      void requestClose();
    }
    mouseDownNoBackdrop = false;
  };

  if (closeOnBackdrop) {
    overlay.addEventListener('mousedown', onMouseDown);
    overlay.addEventListener('click', onClick);
  }

  const stackEntry: ModalStackEntry = {
    overlay,
    requestClose: () => {
      void requestClose();
    }
  };

  if (closeOnEsc) {
    ensureGlobalEscListener();
    modalStack.push(stackEntry);
  }

  const cleanup = () => {
    if (limpo) return;
    limpo = true;
    overlay.removeEventListener('mousedown', onMouseDown);
    overlay.removeEventListener('click', onClick);
    const idx = modalStack.indexOf(stackEntry);
    if (idx !== -1) {
      modalStack.splice(idx, 1);
    }
  };

  return cleanup;
}

/**
 * Executa uma operação assíncrona travando o botão com texto de carregamento e restaurando no finally.
 */
export async function withButtonLoading<T>(
  btn: HTMLButtonElement | null | undefined,
  loadingText: string,
  fn: () => Promise<T>
): Promise<T | undefined> {
  if (btn?.disabled) return undefined;

  const originalHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = loadingText;
  }

  try {
    return await fn();
  } finally {
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
}
