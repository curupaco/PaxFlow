import { ClaudiaHandoffService } from '../../services/claudiaHandoffService';
import { showCustomAlert } from '../../services/dialog';
import { ClaudiaAtendimentoRecord, Orcamento } from '../../types';
import { escapeHtml } from '../../utils/textHelper';

export class ClaudiaHistoricoModal {
  public static open(params: {
    atendimento: ClaudiaAtendimentoRecord;
    orcamento: Orcamento;
    usuarioId: string;
    usuarioNome?: string;
    onAssumido: () => Promise<void>;
  }): void {
    const { atendimento, orcamento, usuarioId, usuarioNome, onAssumido } = params;
    const dados = atendimento.dados_coletados || { dados_faltantes: [] };
    const cs = dados.cheat_sheet || {};
    const jaAssumido = atendimento.status === 'humano_assumiu';

    const overlay = document.createElement('div');
    overlay.className =
      'fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in';

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
        <div class="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800 flex items-center justify-center text-xl">
              🤖
            </div>
            <div>
              <h3 class="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                Triagem Claudia™ — ${escapeHtml(orcamento.nomeCliente)}
              </h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                Canal: <strong class="uppercase">${escapeHtml(atendimento.canal)}</strong> • Status: <strong class="uppercase text-indigo-600 dark:text-indigo-400">${escapeHtml(atendimento.status)}</strong> • ${atendimento.turnos_ia_count || 0} turno(s)
              </p>
            </div>
          </div>
          <button type="button" id="btn-fechar-claudia-modal" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg cursor-pointer">✕</button>
        </div>

        <!-- Cheat Sheet do Vendedor -->
        <div class="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 space-y-2 shrink-0">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">🎯 Cheat Sheet do Vendedor</span>
            ${atendimento.is_teste ? `<span class="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[9px] font-black uppercase">Simulação / Teste</span>` : ''}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-200">
            <div><span class="text-slate-400 font-bold">Destino:</span> <strong>${escapeHtml(dados.destino || orcamento.destino || 'A definir')}</strong></div>
            <div><span class="text-slate-400 font-bold">Período:</span> <strong>${escapeHtml(dados.periodo_estimado || 'A definir')}</strong></div>
            <div><span class="text-slate-400 font-bold">Passageiros:</span> <strong>${dados.quantidade_adultos || 1} adulto(s)${dados.quantidade_criancas ? `, ${dados.quantidade_criancas} criança(s)` : ''}</strong></div>
            ${cs.ocasiao ? `<div><span class="text-slate-400 font-bold">Ocasião:</span> <strong>${escapeHtml(cs.ocasiao)}</strong></div>` : ''}
            ${cs.perfil_compra ? `<div class="sm:col-span-2"><span class="text-slate-400 font-bold">Perfil:</span> <strong>${escapeHtml(cs.perfil_compra)}</strong></div>` : ''}
            ${cs.alerta_documental ? `<div class="sm:col-span-2 text-amber-700 dark:text-amber-300 font-bold">${escapeHtml(cs.alerta_documental)}</div>` : ''}
          </div>
        </div>

        <!-- Transcrição Completa -->
        <div class="flex-1 overflow-y-auto custom-scrollbar space-y-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 min-h-[200px]">
          ${(atendimento.historico_mensagens || []).length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-8">Nenhuma mensagem registrada nesta sessão.</p>
          ` : (atendimento.historico_mensagens || []).map(m => {
            const ehCliente = m.autor === 'cliente';
            return `
              <div class="flex ${ehCliente ? 'justify-end' : 'justify-start'}">
                <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                  ehCliente
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-sm'
                }">
                  ${m.guardrail ? `<span class="block text-[9px] font-black uppercase text-rose-500 mb-1">🛡️ ${escapeHtml(m.guardrail)}</span>` : ''}
                  <span>${escapeHtml(m.texto)}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
          ${jaAssumido ? `
            <span class="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black">
              ✓ Atendimento assumido por humano (Claudia pausada)
            </span>
          ` : `
            <button type="button" id="btn-claudia-modal-assumir" class="h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md transition active:scale-95 cursor-pointer flex items-center gap-1.5">
              <span>🙋</span> Assumir Atendimento (Pausar Claudia)
            </button>
          `}
          <button type="button" id="btn-fechar-claudia-modal-rodape" class="h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 cursor-pointer">
            Fechar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const fechar = () => overlay.remove();

    overlay.querySelector('#btn-fechar-claudia-modal')?.addEventListener('click', fechar);
    overlay.querySelector('#btn-fechar-claudia-modal-rodape')?.addEventListener('click', fechar);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) fechar();
    });

    overlay.querySelector('#btn-claudia-modal-assumir')?.addEventListener('click', async () => {
      const btn = overlay.querySelector('#btn-claudia-modal-assumir') as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Pausando Claudia...';
      }
      const res = await ClaudiaHandoffService.assumirAtendimentoHumano({
        atendimentoId: atendimento.id,
        usuarioId,
        usuarioNome
      });
      if (res.sucesso) {
        fechar();
        await onAssumido();
        await showCustomAlert('Atendimento assumido! A Claudia foi pausada permanentemente para esta conversa.', 'Sucesso');
      } else {
        await showCustomAlert(res.erro || 'Não foi possível assumir o atendimento.', 'Erro');
        if (btn) {
          btn.disabled = false;
          btn.textContent = '🙋 Assumir Atendimento (Pausar Claudia)';
        }
      }
    });
  }
}
