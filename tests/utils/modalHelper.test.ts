import { describe, it, expect, vi, beforeEach } from 'vitest';
import { attachModalDismiss, withButtonLoading } from '../../src/utils/modalHelper';

vi.mock('../../src/services/dialog', () => ({
  showCustomConfirm: vi.fn()
}));

import { showCustomConfirm } from '../../src/services/dialog';

function createFakeTarget(classes: string[] = []) {
  const listeners: Record<string, Array<(e: any) => void>> = {};
  const classSet = new Set(classes);
  return {
    isConnected: true,
    classList: {
      contains: (c: string) => classSet.has(c),
      add: (c: string) => classSet.add(c),
      remove: (c: string) => classSet.delete(c)
    },
    style: { display: '' },
    addEventListener(type: string, fn: (e: any) => void) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    removeEventListener(type: string, fn: (e: any) => void) {
      listeners[type] = (listeners[type] || []).filter(f => f !== fn);
    },
    dispatch(type: string, event: any) {
      for (const fn of [...(listeners[type] || [])]) {
        fn(event);
      }
    }
  };
}

describe('modalHelper (attachModalDismiss & withButtonLoading)', () => {
  const fakeDoc = {
    ...createFakeTarget(),
    getElementById: () => null
  };
  (globalThis as any).document = fakeDoc;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve fechar apenas o modal mais alto da pilha ao pressionar Escape', () => {
    // Setup
    const overlay1: any = createFakeTarget();
    const overlay2: any = createFakeTarget();
    const onClose1 = vi.fn(() => { overlay1.isConnected = false; });
    const onClose2 = vi.fn(() => { overlay2.isConnected = false; });

    const c1 = attachModalDismiss({ overlay: overlay1, onClose: onClose1 });
    const c2 = attachModalDismiss({ overlay: overlay2, onClose: onClose2 });

    // Action 1
    fakeDoc.dispatch('keydown', { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });
    expect(onClose2).toHaveBeenCalledTimes(1);
    expect(onClose1).not.toHaveBeenCalled();

    // Action 2
    fakeDoc.dispatch('keydown', { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });
    expect(onClose1).toHaveBeenCalledTimes(1);

    c1();
    c2();
  });

  it('deve ignorar overlays ocultos (hidden ou pointer-events-none) ao pressionar Escape', () => {
    // Setup
    const visivel: any = createFakeTarget();
    const oculto: any = createFakeTarget(['pointer-events-none']);
    const onCloseVisivel = vi.fn(() => { visivel.isConnected = false; });
    const onCloseOculto = vi.fn();

    const c1 = attachModalDismiss({ overlay: visivel, onClose: onCloseVisivel });
    const c2 = attachModalDismiss({ overlay: oculto, onClose: onCloseOculto });

    // Action
    fakeDoc.dispatch('keydown', { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });

    // Assert
    expect(onCloseOculto).not.toHaveBeenCalled();
    expect(onCloseVisivel).toHaveBeenCalledTimes(1);

    c1();
    c2();
  });

  it('deve ignorar clique no fundo quando mousedown começou dentro do cartão e fechar quando começou no overlay', () => {
    // Setup
    const overlay: any = createFakeTarget();
    const card: any = createFakeTarget();
    const onClose = vi.fn();
    const cleanup = attachModalDismiss({ overlay, card, onClose });

    // Action 1: arraste iniciado no card e solto no overlay não fecha
    overlay.dispatch('mousedown', { target: card });
    overlay.dispatch('click', { target: overlay });
    expect(onClose).not.toHaveBeenCalled();

    // Action 2: clique completo no overlay fecha
    overlay.dispatch('mousedown', { target: overlay });
    overlay.dispatch('click', { target: overlay });
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
  });

  it('deve pedir confirmação quando hasUnsavedChanges retornar true e abortar se usuário cancelar', async () => {
    // Setup
    const overlay: any = createFakeTarget();
    const onClose = vi.fn();
    (showCustomConfirm as any).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    const cleanup = attachModalDismiss({
      overlay,
      onClose,
      hasUnsavedChanges: () => true
    });

    // Action 1: usuário cancela descarte
    fakeDoc.dispatch('keydown', { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });
    await Promise.resolve();
    await Promise.resolve();
    expect(showCustomConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    // Action 2: usuário confirma descarte
    fakeDoc.dispatch('keydown', { key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });
    await Promise.resolve();
    await Promise.resolve();
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
  });

  it('deve travar botão durante operação assíncrona e restaurar texto original no finally mesmo em erro', async () => {
    // Setup
    const btn: any = {
      disabled: false,
      isConnected: true,
      innerHTML: '<span>💾 Salvar</span>',
      textContent: 'Salvar'
    };

    let estadoDuranteExecucao = false;

    // Action & Assert
    await expect(
      withButtonLoading(btn, 'Salvando...', async () => {
        estadoDuranteExecucao = btn.disabled && btn.textContent === 'Salvando...';
        throw new Error('Falha simulada');
      })
    ).rejects.toThrow('Falha simulada');

    expect(estadoDuranteExecucao).toBe(true);
    expect(btn.disabled).toBe(false);
    expect(btn.innerHTML).toBe('<span>💾 Salvar</span>');
  });
});
