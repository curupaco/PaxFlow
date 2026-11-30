import { supabase } from './supabase';
import { 
  FinContaPagar, 
  FinFiltrosContas, 
  FinResumoLiquidez, 
  FinPrevistoVsRealizadoItem,
  FinAuditoria,
  FinFormaPagamento,
  FinDiaCalendario,
  FinCalendarioMensalResumo
} from '../types';

/**
 * Feriados nacionais fixos do Brasil (MM-DD) para conferência de dia útil bancário
 */
export const FERIADOS_NACIONAIS_FIXOS = [
  '01-01', // Confraternização Universal
  '04-21', // Tiradentes
  '05-01', // Dia do Trabalho
  '09-07', // Independência do Brasil
  '10-12', // Nossa Senhora Aparecida
  '11-02', // Finados
  '11-15', // Proclamação da República
  '11-20', // Dia da Consciência Negra
  '12-25'  // Natal
];

export class FinContasPagarService {
  /**
   * Identifica se uma data (YYYY-MM-DD) cai em final de semana ou feriado
   */
  public static ehFimDeSemanaOuFeriado(dataIso: string): boolean {
    const [ano, mes, dia] = dataIso.split('-').map(Number);
    const date = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
    const diaSemana = date.getUTCDay(); // 0 = Domingo, 6 = Sábado

    if (diaSemana === 0 || diaSemana === 6) {
      return true;
    }

    const mmdd = `${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    return FERIADOS_NACIONAIS_FIXOS.includes(mmdd);
  }

  /**
   * Verifica se uma categoria ou descrição corresponde a tributos/impostos
   */
  public static ehCategoriaImposto(nomeCategoria?: string, descricao?: string): boolean {
    const texto = `${nomeCategoria || ''} ${descricao || ''}`.toUpperCase();
    return (
      texto.includes('IMPOSTO') ||
      texto.includes('IPTU') ||
      texto.includes('INSS') ||
      texto.includes('IRPF') ||
      texto.includes('FGTS') ||
      texto.includes('DAS') ||
      texto.includes('DARF') ||
      texto.includes('TRIBUT')
    );
  }

  /**
   * Calcula o vencimento operacional:
   * - Para IMPOSTOS: antecipa para o dia útil anterior
   * - Para os DEMAIS: posterga para o próximo dia útil
   */
  public static calcularVencimentoOperacional(
    dataNominalIso: string, 
    nomeCategoria?: string, 
    descricao?: string
  ): string {
    if (!dataNominalIso) return dataNominalIso;
    const ehImposto = this.ehCategoriaImposto(nomeCategoria, descricao);
    const [ano, mes, dia] = dataNominalIso.split('-').map(Number);
    let date = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));

    // Se já é dia útil, mantém
    let iso = date.toISOString().split('T')[0];
    if (!this.ehFimDeSemanaOuFeriado(iso)) {
      return iso;
    }

    // Regra diferenciada
    if (ehImposto) {
      // Antecipa para dia útil anterior
      while (this.ehFimDeSemanaOuFeriado(iso)) {
        date.setUTCDate(date.getUTCDate() - 1);
        iso = date.toISOString().split('T')[0];
      }
    } else {
      // Posterga para próximo dia útil
      while (this.ehFimDeSemanaOuFeriado(iso)) {
        date.setUTCDate(date.getUTCDate() + 1);
        iso = date.toISOString().split('T')[0];
      }
    }

    return iso;
  }

  /**
   * Retorna a data de referência oficial da conta:
   * - Se paga (realizada): data_pagamento (com fallback para vencimento se não houver data_pagamento)
   * - Se não paga (futura / pendente / atrasada): data_vencimento_operacional ou data_vencimento
   */
  public static obterDataReferenciaConta(conta: Partial<FinContaPagar>): string {
    if (conta.status === 'pago' && conta.data_pagamento) {
      return conta.data_pagamento.split('T')[0];
    }
    return (conta.data_vencimento_operacional || conta.data_vencimento || '').split('T')[0];
  }

  /**
   * Calcula uma data YYYY-MM-DD segura ao avançar meses, limitando o dia ao último dia válido do mês alvo
   * (evita que vencimentos nos dias 29, 30 ou 31 transbordem para o mês seguinte em Fevereiro ou meses de 30 dias).
   */
  public static calcularDataMesSeguinteSegura(anoBase: number, mesAlvo1Based: number, diaDesejado: number): string {
    const refMes = new Date(Date.UTC(anoBase, mesAlvo1Based - 1, 1, 12, 0, 0));
    const anoReal = refMes.getUTCFullYear();
    const mesReal = refMes.getUTCMonth() + 1;
    const ultimoDiaDoMes = new Date(Date.UTC(anoReal, mesReal, 0)).getUTCDate();
    const diaFinal = Math.min(diaDesejado, ultimoDiaDoMes);
    return `${anoReal}-${String(mesReal).padStart(2, '0')}-${String(diaFinal).padStart(2, '0')}`;
  }

  /**
   * Avalia o status financeiro/operacional da Viagem vinculada a uma conta a pagar (Trava Anti-Furo de Caixa).
   */
  public static avaliarAlertaViagemVinculada(conta: FinContaPagar): {
    nivel: 'bloqueio' | 'atencao' | 'ok';
    rotulo: string;
    destino: string;
    localizador?: string;
  } | null {
    const v = conta.viagem;
    if (!v && !conta.viagem_id) return null;
    if (!v) {
      return {
        nivel: 'atencao',
        rotulo: '✈️ Viagem Vinculada',
        destino: `#${conta.viagem_id!.slice(0, 8)}`
      };
    }

    const destino = v.destino || 'Viagem';
    const localizador = v.codigo_localizador;
    if (v.status === 'cancelada' || v.status === 'reembolso_solicitado') {
      return {
        nivel: 'bloqueio',
        rotulo: '🚨 Viagem Cancelada/Reembolso',
        destino,
        localizador
      };
    }
    if (!v.data_financeiro) {
      return {
        nivel: 'atencao',
        rotulo: '⚠️ Fin. Viagem Pendente',
        destino,
        localizador
      };
    }
    return {
      nivel: 'ok',
      rotulo: '✈️ Viagem Quitada',
      destino,
      localizador
    };
  }

  /**
   * Lista todas as contas em atraso históricas (independente do mês selecionado)
   */
  public static async listarContasAtrasadasHistoricas(): Promise<FinContaPagar[]> {
    return this.listarContas({
      periodoTipo: 'mes',
      status: 'atrasado',
      ignorarMes: true
    });
  }

  /**
   * Lista as contas a pagar com filtros combinados e cálculo em tempo real de status de atraso.
   * Quando o status for 'atrasado', ignora travas de mês/ano trazendo todas as atrasadas históricas.
   */
  public static async listarContas(filtros: FinFiltrosContas): Promise<FinContaPagar[]> {
    try {
      let query = supabase
        .from('fin_contas_pagar')
        .select(`
          *,
          tipo_custo:fin_tipos_custo(*),
          categoria:fin_categorias(*),
          subcategoria:fin_subcategorias(*),
          conta_bancaria:fin_contas_bancarias(*),
          remessa:fin_remessas(*)
        `);

      const ehBuscaAtrasadas = filtros.status === 'atrasado';
      let filtroMesesParaValidarEmMemoria: { ano: number; meses: number[] } | null = null;
      let aplicouOrDeDatasNoQuery = false;

      // Se for busca específica por atrasadas ou ignorar mês ativo, não filtra por período
      if (!ehBuscaAtrasadas && !filtros.ignorarMes) {
        const anoFiltro = filtros.ano;
        if (filtros.periodoTipo === 'personalizado') {
          const campoData = filtros.tipoDataFiltro === 'pagamento' ? 'data_pagamento' : 'data_vencimento';
          if (filtros.dataInicio) query = query.gte(campoData, filtros.dataInicio);
          if (filtros.dataFim) query = query.lte(campoData, filtros.dataFim);
        } else if (filtros.periodoTipo === 'mes' && anoFiltro) {
          const mesesSelecionados = (filtros.meses && filtros.meses.length > 0)
            ? filtros.meses
            : (filtros.mes ? [filtros.mes] : []);

          const mesesOrdenados = [...mesesSelecionados].sort((a, b) => a - b);
          const ehContinuo = mesesOrdenados.length > 0 && mesesOrdenados.every((m, idx) => idx === 0 || m === mesesOrdenados[idx - 1] + 1);

          if (ehContinuo) {
            const minM = mesesOrdenados[0];
            const maxM = mesesOrdenados[mesesOrdenados.length - 1];
            const primeiroDia = `${anoFiltro}-${String(minM).padStart(2, '0')}-01`;
            const ultimoDiaDate = new Date(anoFiltro, maxM, 0);
            const ultimoDia = `${anoFiltro}-${String(maxM).padStart(2, '0')}-${String(ultimoDiaDate.getDate()).padStart(2, '0')}`;

            // Busca tanto títulos com vencimento no período quanto títulos pagos cuja data_pagamento caiu no período
            if (typeof (query as any).or === 'function') {
              query = query.or(
                `and(data_vencimento.gte.${primeiroDia},data_vencimento.lte.${ultimoDia}),and(status.eq.pago,data_pagamento.gte.${primeiroDia},data_pagamento.lte.${ultimoDia})`
              );
              aplicouOrDeDatasNoQuery = true;
              filtroMesesParaValidarEmMemoria = { ano: anoFiltro, meses: mesesOrdenados };
            } else {
              query = query.gte('data_vencimento', primeiroDia).lte('data_vencimento', ultimoDia);
            }
          } else if (mesesOrdenados.length > 1) {
            // Meses esparsos não-consecutivos: suporte via cláusula OR (vencimento ou pagamento para realizados)
            const orConditions = mesesOrdenados.flatMap(m => {
              const primeiroDia = `${anoFiltro}-${String(m).padStart(2, '0')}-01`;
              const ultimoDiaDate = new Date(anoFiltro, m, 0);
              const ultimoDia = `${anoFiltro}-${String(m).padStart(2, '0')}-${String(ultimoDiaDate.getDate()).padStart(2, '0')}`;
              return [
                `and(data_vencimento.gte.${primeiroDia},data_vencimento.lte.${ultimoDia})`,
                `and(status.eq.pago,data_pagamento.gte.${primeiroDia},data_pagamento.lte.${ultimoDia})`
              ];
            }).join(',');
            query = query.or(orConditions);
            aplicouOrDeDatasNoQuery = true;
            filtroMesesParaValidarEmMemoria = { ano: anoFiltro, meses: mesesOrdenados };
          }
        }
      }

      if (ehBuscaAtrasadas) {
        // Busca tanto as marcadas explicitamente como 'atrasado' quanto 'pendente' (para conferir vencimento dinâmico)
        query = query.in('status', ['pendente', 'atrasado']);
      } else if (filtros.status && filtros.status !== 'todos') {
        query = query.eq('status', filtros.status);
      }

      if (filtros.tipoCustoId) {
        query = query.eq('tipo_custo_id', filtros.tipoCustoId);
      }
      if (filtros.categoriaId) {
        query = query.eq('categoria_id', filtros.categoriaId);
      }
      if (filtros.contaBancariaId) {
        query = query.eq('conta_bancaria_id', filtros.contaBancariaId);
      }
      if (filtros.formaPagamento && filtros.formaPagamento.trim() !== '') {
        query = query.eq('forma_pagamento', filtros.formaPagamento);
      }
      if (filtros.valorMin !== undefined && filtros.valorMin > 0) {
        query = query.gte('valor_nominal', filtros.valorMin);
      }
      if (filtros.valorMax !== undefined && filtros.valorMax > 0) {
        query = query.lte('valor_nominal', filtros.valorMax);
      }
      if (filtros.buscaFavorecido && filtros.buscaFavorecido.trim() !== '') {
        query = query.ilike('favorecido', `%${filtros.buscaFavorecido.trim()}%`);
      }
      if (filtros.buscaGeral && filtros.buscaGeral.trim() !== '' && !aplicouOrDeDatasNoQuery) {
        const termo = filtros.buscaGeral.trim();
        query = query.or(`favorecido.ilike.%${termo}%,descricao.ilike.%${termo}%,observacoes.ilike.%${termo}%`);
      }

      const { data, error } = await query.order('data_vencimento', { ascending: true });
      if (error) {
        throw error;
      }

      const hojeIso = new Date().toISOString().split('T')[0];

      // Ajusta status de atraso dinamicamente caso a data de vencimento tenha passado
      const processadas = (data || []).map(conta => {
        const vencOperacional = conta.data_vencimento_operacional || this.calcularVencimentoOperacional(
          conta.data_vencimento,
          conta.categoria?.nome,
          conta.descricao
        );

        let statusFinal = conta.status;
        if (statusFinal === 'pendente' && vencOperacional < hojeIso) {
          statusFinal = 'atrasado';
        }

        return {
          ...conta,
          data_vencimento_operacional: vencOperacional,
          status: statusFinal
        };
      });

      let filtradas = ehBuscaAtrasadas ? processadas.filter(c => c.status === 'atrasado') : processadas;

      // Aplica regra estrita de data de referência quando o filtro de período usou OR (Pagamento para realizados / Vencimento para não pagos)
      if (aplicouOrDeDatasNoQuery && filtroMesesParaValidarEmMemoria) {
        const { ano, meses } = filtroMesesParaValidarEmMemoria;
        filtradas = filtradas.filter(c => {
          const dataRef = (c.status === 'pago' && c.data_pagamento)
            ? c.data_pagamento.split('T')[0]
            : (c.data_vencimento || c.data_vencimento_operacional || '').split('T')[0];
          const [yStr, mStr] = dataRef.split('-');
          const yNum = Number(yStr);
          const mNum = Number(mStr);
          return yNum === ano && meses.includes(mNum);
        });
      }

      if (aplicouOrDeDatasNoQuery && filtros.buscaGeral && filtros.buscaGeral.trim() !== '') {
        const termoLower = filtros.buscaGeral.trim().toLowerCase();
        filtradas = filtradas.filter(c =>
          (c.favorecido || '').toLowerCase().includes(termoLower) ||
          (c.descricao || '').toLowerCase().includes(termoLower) ||
          (c.observacoes || '').toLowerCase().includes(termoLower)
        );
      }

      // Filtro por Natureza do Lançamento
      if (filtros.naturezaLancamento && filtros.naturezaLancamento !== 'todos') {
        filtradas = filtradas.filter(c => {
          if (filtros.naturezaLancamento === 'avulso') {
            return !c.recorrente && (!c.parcela_total || c.parcela_total <= 1) && !c.remessa_id;
          }
          if (filtros.naturezaLancamento === 'recorrente') {
            return Boolean(c.recorrente || c.contrato_recorrente_id);
          }
          if (filtros.naturezaLancamento === 'parcelado') {
            return Boolean(c.parcela_total && c.parcela_total > 1);
          }
          if (filtros.naturezaLancamento === 'remessa') {
            return Boolean(c.remessa_id);
          }
          if (filtros.naturezaLancamento === 'estimado') {
            return Boolean(c.valor_estimado && c.status !== 'pago');
          }
          return true;
        });
      }

      // Enriquecimento opcional das viagens vinculadas (viagem_id) para alerta de repasse vs. recebimento
      const viagensIds = [...new Set(filtradas.filter(c => c.viagem_id && !c.viagem).map(c => c.viagem_id!))];
      if (viagensIds.length > 0) {
        try {
          const tbViagens: any = supabase.from('viagens');
          if (tbViagens && typeof tbViagens.select === 'function') {
            const selViagens = tbViagens.select('id, destino, status, codigo_localizador, data_financeiro, processo_conferido');
            if (selViagens && typeof selViagens.in === 'function') {
              const { data: vData } = await selViagens.in('id', viagensIds);
              if (Array.isArray(vData) && vData.length > 0) {
                const mapaViagens = new Map(vData.map((v: any) => [v.id, v]));
                filtradas = filtradas.map(c => (c.viagem_id && mapaViagens.has(c.viagem_id)) ? { ...c, viagem: mapaViagens.get(c.viagem_id) } : c);
              }
            }
          }
        } catch {
          // Mantém listagem caso a consulta auxiliar não esteja disponível no contexto
        }
      }

      return filtradas;
    } catch (err) {
      console.error('[FinContasPagarService] Erro ao listar contas a pagar:', err);
      return [];
    }
  }

  /**
   * Obtém métricas globais de atraso (passivo total acumulado da agência em atraso)
   * independente de mês ou filtros temporais
   */
  public static async obterMetricasAtrasoGlobais(): Promise<{ totalAtrasadas: number; qtdAtrasadas: number }> {
    try {
      const hojeIso = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('fin_contas_pagar')
        .select('id, valor_nominal, data_vencimento, data_vencimento_operacional, status, descricao, categoria:fin_categorias(nome)')
        .in('status', ['pendente', 'atrasado']);

      if (error) {
        throw error;
      }

      let totalAtrasadas = 0;
      let qtdAtrasadas = 0;

      for (const c of (data || [])) {
        const vencOp = c.data_vencimento_operacional || this.calcularVencimentoOperacional(
          c.data_vencimento,
          (c.categoria as any)?.nome,
          c.descricao
        );
        if (c.status === 'atrasado' || (c.status === 'pendente' && vencOp < hojeIso)) {
          totalAtrasadas += Number(c.valor_nominal) || 0;
          qtdAtrasadas++;
        }
      }

      return { totalAtrasadas, qtdAtrasadas };
    } catch (err) {
      console.warn('[FinContasPagarService] Erro ao obter métricas de atraso globais:', err);
      return { totalAtrasadas: 0, qtdAtrasadas: 0 };
    }
  }

  /**
   * Cadastra uma nova conta a pagar (avulsa, parcelada ou recorrente até o fim do ano corrente)
   */
  public static async cadastrarConta(dados: {
    tipoCustoId: string;
    categoriaId: string;
    subcategoriaId?: string;
    contaBancariaId?: string;
    viagemId?: string;
    favorecido: string;
    descricao?: string;
    valorNominal: number;
    valorEstimado?: boolean;
    dataVencimento: string; // YYYY-MM-DD
    formaPagamento?: FinFormaPagamento;
    tipoLancamento: 'avulso' | 'parcelado' | 'recorrente';
    totalParcelas?: number;
    criadoPorId?: string;
    categoriaNome?: string;
  }): Promise<{ sucesso: boolean; ids?: string[]; erro?: string }> {
    try {
      const contratosRecorrenteId = (dados.tipoLancamento !== 'avulso') ? crypto.randomUUID() : undefined;
      const inserts: any[] = [];
      const [anoBase, mesBase, diaBase] = dados.dataVencimento.split('-').map(Number);

      if (dados.tipoLancamento === 'avulso') {
        const vencOp = this.calcularVencimentoOperacional(dados.dataVencimento, dados.categoriaNome, dados.descricao);
        inserts.push({
          tipo_custo_id: dados.tipoCustoId,
          categoria_id: dados.categoriaId,
          subcategoria_id: dados.subcategoriaId || null,
          conta_bancaria_id: dados.contaBancariaId || null,
          viagem_id: dados.viagemId || null,
          favorecido: dados.favorecido.trim(),
          descricao: dados.descricao?.trim() || null,
          valor_nominal: dados.valorNominal,
          valor_estimado: dados.valorEstimado || false,
          data_vencimento: dados.dataVencimento,
          data_vencimento_operacional: vencOp,
          forma_pagamento: dados.formaPagamento || 'pix',
          status: 'pendente',
          parcela_numero: 1,
          parcela_total: 1,
          recorrente: false,
          criado_por: dados.criadoPorId || null
        });
      } else if (dados.tipoLancamento === 'parcelado') {
        const total = dados.totalParcelas && dados.totalParcelas > 1 ? dados.totalParcelas : 2;
        for (let p = 1; p <= total; p++) {
          const vencIso = this.calcularDataMesSeguinteSegura(anoBase, mesBase + (p - 1), diaBase);
          const vencOp = this.calcularVencimentoOperacional(vencIso, dados.categoriaNome, dados.descricao);

          inserts.push({
            contrato_recorrente_id: contratosRecorrenteId,
            tipo_custo_id: dados.tipoCustoId,
            categoria_id: dados.categoriaId,
            subcategoria_id: dados.subcategoriaId || null,
            conta_bancaria_id: dados.contaBancariaId || null,
            viagem_id: dados.viagemId || null,
            favorecido: dados.favorecido.trim(),
            descricao: `${dados.descricao ? dados.descricao + ' ' : ''}(${p}/${total})`,
            valor_nominal: dados.valorNominal,
            valor_estimado: dados.valorEstimado || false,
            data_vencimento: vencIso,
            data_vencimento_operacional: vencOp,
            forma_pagamento: dados.formaPagamento || 'boleto',
            status: 'pendente',
            parcela_numero: p,
            parcela_total: total,
            recorrente: false,
            criado_por: dados.criadoPorId || null
          });
        }
      } else if (dados.tipoLancamento === 'recorrente') {
        // Projeta até 31 de dezembro do ano corrente (exercício fiscal anual)
        let mes = mesBase;
        let parcelaNum = 1;
        while (mes <= 12) {
          const vencIso = this.calcularDataMesSeguinteSegura(anoBase, mes, diaBase);
          const vencOp = this.calcularVencimentoOperacional(vencIso, dados.categoriaNome, dados.descricao);

          inserts.push({
            contrato_recorrente_id: contratosRecorrenteId,
            tipo_custo_id: dados.tipoCustoId,
            categoria_id: dados.categoriaId,
            subcategoria_id: dados.subcategoriaId || null,
            conta_bancaria_id: dados.contaBancariaId || null,
            viagem_id: dados.viagemId || null,
            favorecido: dados.favorecido.trim(),
            descricao: dados.descricao?.trim() || null,
            valor_nominal: dados.valorNominal,
            valor_estimado: dados.valorEstimado || false,
            data_vencimento: vencIso,
            data_vencimento_operacional: vencOp,
            forma_pagamento: dados.formaPagamento || 'pix',
            status: 'pendente',
            parcela_numero: parcelaNum++,
            recorrente: true,
            periodicidade: 'mensal',
            criado_por: dados.criadoPorId || null
          });
          mes++;
        }
      }

      const { data, error } = await supabase
        .from('fin_contas_pagar')
        .insert(inserts)
        .select('id');

      if (error) {
        throw error;
      }

      return { sucesso: true, ids: (data || []).map(r => r.id) };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao cadastrar conta:', err);
      return { sucesso: false, erro: err.message || 'Erro ao persistir conta' };
    }
  }

  /**
   * Atualiza uma conta a pagar existente.
   * Suporta edição avulsa ('apenas_esta') ou em cascata ('esta_e_futuras') para títulos recorrentes ou parcelados.
   */
  public static async editarConta(params: {
    contaId: string;
    modoCascata?: 'apenas_esta' | 'esta_e_futuras';
    tipoCustoId?: string;
    categoriaId?: string;
    subcategoriaId?: string;
    contaBancariaId?: string;
    favorecido?: string;
    descricao?: string;
    valorNominal?: number;
    valorEstimado?: boolean;
    dataVencimento?: string; // YYYY-MM-DD
    formaPagamento?: FinFormaPagamento;
    usuarioId?: string;
    usuarioNome?: string;
    categoriaNome?: string;
    novoTipoLancamento?: 'avulso' | 'recorrente' | 'parcelado';
    totalParcelas?: number;
  }): Promise<{ sucesso: boolean; afetadas?: number; erro?: string }> {
    try {
      // 1. Localiza a conta atual
      const { data: contaAtual, error: fetchErr } = await supabase
        .from('fin_contas_pagar')
        .select('*')
        .eq('id', params.contaId)
        .maybeSingle();

      if (fetchErr) {
        throw fetchErr;
      }

      if (!contaAtual) {
        return { sucesso: false, erro: 'Título não localizado no banco de dados' };
      }

      const modoCascata = params.modoCascata || 'apenas_esta';
      const ehRecorrenteOuParcelado = Boolean(
        contaAtual.contrato_recorrente_id || 
        contaAtual.recorrente || 
        (contaAtual.parcela_total && contaAtual.parcela_total > 1)
      );

      const novaDataVenc = params.dataVencimento || contaAtual.data_vencimento;
      const novoVencOp = this.calcularVencimentoOperacional(
        novaDataVenc,
        params.categoriaNome,
        params.descricao !== undefined ? params.descricao : contaAtual.descricao
      );

      const camposBaseUpdate: any = {
        updated_at: new Date().toISOString()
      };
      if (params.tipoCustoId) camposBaseUpdate.tipo_custo_id = params.tipoCustoId;
      if (params.categoriaId) camposBaseUpdate.categoria_id = params.categoriaId;
      if (params.subcategoriaId !== undefined) camposBaseUpdate.subcategoria_id = params.subcategoriaId || null;
      if (params.contaBancariaId !== undefined) {
        if (contaAtual.status === 'pago' && !params.contaBancariaId.trim()) {
          return {
            sucesso: false,
            erro: 'Não é permitido remover a conta bancária de um título já pago.'
          };
        }
        camposBaseUpdate.conta_bancaria_id = params.contaBancariaId || null;
      }
      if (params.favorecido !== undefined) camposBaseUpdate.favorecido = params.favorecido.trim();
      if (params.valorNominal !== undefined) camposBaseUpdate.valor_nominal = params.valorNominal;
      if (params.valorEstimado !== undefined) camposBaseUpdate.valor_estimado = params.valorEstimado;
      // Se a conta já estiver paga ou liquidada, o valor foi realizado e não pode ser estimado
      if (contaAtual.status === 'pago') {
        camposBaseUpdate.valor_estimado = false;
      }
      if (params.formaPagamento) camposBaseUpdate.forma_pagamento = params.formaPagamento;

      // 1.1 Se o usuário está convertendo um título avulso em recorrente ou parcelado
      if (!ehRecorrenteOuParcelado && params.novoTipoLancamento && params.novoTipoLancamento !== 'avulso') {
        const contratoId = crypto.randomUUID();
        const [anoBase, mesBase, diaBase] = novaDataVenc.split('-').map(Number);
        let novasParcelasCriadas = 0;

        if (params.novoTipoLancamento === 'recorrente') {
          // Atualiza a parcela atual para ser a parcela 1 da série recorrente
          camposBaseUpdate.contrato_recorrente_id = contratoId;
          camposBaseUpdate.recorrente = true;
          camposBaseUpdate.periodicidade = 'mensal';
          camposBaseUpdate.parcela_numero = 1;
          camposBaseUpdate.parcela_total = 1;
          if (params.descricao !== undefined) camposBaseUpdate.descricao = params.descricao.trim() || null;
          camposBaseUpdate.data_vencimento = novaDataVenc;
          camposBaseUpdate.data_vencimento_operacional = novoVencOp;

          await supabase.from('fin_contas_pagar').update(camposBaseUpdate).eq('id', params.contaId);

          // Projeta os meses seguintes até o fim do ano corrente
          const insertsFuturos: any[] = [];
          let mes = mesBase + 1;
          let pNum = 2;
          while (mes <= 12) {
            const vencIso = this.calcularDataMesSeguinteSegura(anoBase, mes, diaBase);
            const vencOp = this.calcularVencimentoOperacional(vencIso, params.categoriaNome, camposBaseUpdate.descricao);

            insertsFuturos.push({
              contrato_recorrente_id: contratoId,
              tipo_custo_id: camposBaseUpdate.tipo_custo_id || contaAtual.tipo_custo_id,
              categoria_id: camposBaseUpdate.categoria_id || contaAtual.categoria_id,
              subcategoria_id: camposBaseUpdate.subcategoria_id || contaAtual.subcategoria_id || null,
              conta_bancaria_id: camposBaseUpdate.conta_bancaria_id || contaAtual.conta_bancaria_id || null,
              viagem_id: contaAtual.viagem_id || null,
              favorecido: camposBaseUpdate.favorecido || contaAtual.favorecido,
              descricao: camposBaseUpdate.descricao || contaAtual.descricao || null,
              valor_nominal: camposBaseUpdate.valor_nominal !== undefined ? camposBaseUpdate.valor_nominal : contaAtual.valor_nominal,
              valor_estimado: camposBaseUpdate.valor_estimado !== undefined ? camposBaseUpdate.valor_estimado : (contaAtual.valor_estimado || false),
              data_vencimento: vencIso,
              data_vencimento_operacional: vencOp,
              forma_pagamento: camposBaseUpdate.forma_pagamento || contaAtual.forma_pagamento || 'pix',
              status: 'pendente',
              parcela_numero: pNum++,
              recorrente: true,
              periodicidade: 'mensal',
              criado_por: params.usuarioId || contaAtual.criado_por || null
            });
            mes++;
          }

          if (insertsFuturos.length > 0) {
            const { error: insErr } = await supabase.from('fin_contas_pagar').insert(insertsFuturos);
            if (!insErr) novasParcelasCriadas = insertsFuturos.length;
          }
        } else if (params.novoTipoLancamento === 'parcelado') {
          const totalParcelas = params.totalParcelas && params.totalParcelas > 1 ? params.totalParcelas : 2;
          const descBase = (params.descricao !== undefined ? params.descricao : (contaAtual.descricao || '')).replace(/\(\d+\/\d+\)/, '').trim();

          camposBaseUpdate.contrato_recorrente_id = contratoId;
          camposBaseUpdate.recorrente = false;
          camposBaseUpdate.parcela_numero = 1;
          camposBaseUpdate.parcela_total = totalParcelas;
          camposBaseUpdate.descricao = `${descBase ? descBase + ' ' : ''}(1/${totalParcelas})`.trim();
          camposBaseUpdate.data_vencimento = novaDataVenc;
          camposBaseUpdate.data_vencimento_operacional = novoVencOp;

          await supabase.from('fin_contas_pagar').update(camposBaseUpdate).eq('id', params.contaId);

          const insertsFuturos: any[] = [];
          for (let p = 2; p <= totalParcelas; p++) {
            const vencIso = this.calcularDataMesSeguinteSegura(anoBase, mesBase + (p - 1), diaBase);
            const descParcela = `${descBase ? descBase + ' ' : ''}(${p}/${totalParcelas})`.trim();
            const vencOp = this.calcularVencimentoOperacional(vencIso, params.categoriaNome, descParcela);

            insertsFuturos.push({
              contrato_recorrente_id: contratoId,
              tipo_custo_id: camposBaseUpdate.tipo_custo_id || contaAtual.tipo_custo_id,
              categoria_id: camposBaseUpdate.categoria_id || contaAtual.categoria_id,
              subcategoria_id: camposBaseUpdate.subcategoria_id || contaAtual.subcategoria_id || null,
              conta_bancaria_id: camposBaseUpdate.conta_bancaria_id || contaAtual.conta_bancaria_id || null,
              viagem_id: contaAtual.viagem_id || null,
              favorecido: camposBaseUpdate.favorecido || contaAtual.favorecido,
              descricao: descParcela,
              valor_nominal: camposBaseUpdate.valor_nominal !== undefined ? camposBaseUpdate.valor_nominal : contaAtual.valor_nominal,
              valor_estimado: camposBaseUpdate.valor_estimado !== undefined ? camposBaseUpdate.valor_estimado : (contaAtual.valor_estimado || false),
              data_vencimento: vencIso,
              data_vencimento_operacional: vencOp,
              forma_pagamento: camposBaseUpdate.forma_pagamento || contaAtual.forma_pagamento || 'boleto',
              status: 'pendente',
              parcela_numero: p,
              parcela_total: totalParcelas,
              recorrente: false,
              criado_por: params.usuarioId || contaAtual.criado_por || null
            });
          }

          if (insertsFuturos.length > 0) {
            const { error: insErr } = await supabase.from('fin_contas_pagar').insert(insertsFuturos);
            if (!insErr) novasParcelasCriadas = insertsFuturos.length;
          }
        }

        await this.registrarAuditoria({
          contaId: params.contaId,
          usuarioId: params.usuarioId || 'sistema',
          usuarioNome: params.usuarioNome,
          acao: 'edicao',
          detalhes: {
            modo: 'conversao_recorrente',
            tipoLancamento: params.novoTipoLancamento,
            parcelasGeradas: novasParcelasCriadas,
            alteracoes: camposBaseUpdate
          }
        });

        return { sucesso: true, afetadas: 1 + novasParcelasCriadas };
      }

      // Se for apenas esta conta ou não for recorrente:
      if (modoCascata === 'apenas_esta' || !ehRecorrenteOuParcelado) {
        if (params.descricao !== undefined) camposBaseUpdate.descricao = params.descricao.trim() || null;
        if (params.dataVencimento) {
          camposBaseUpdate.data_vencimento = novaDataVenc;
          camposBaseUpdate.data_vencimento_operacional = novoVencOp;
        }

        const { error: updErr } = await supabase
          .from('fin_contas_pagar')
          .update(camposBaseUpdate)
          .eq('id', params.contaId);

        if (updErr) throw updErr;

        await this.registrarAuditoria({
          contaId: params.contaId,
          usuarioId: params.usuarioId || 'sistema',
          usuarioNome: params.usuarioNome,
          acao: 'edicao',
          detalhes: {
            modo: 'apenas_esta',
            alteracoes: camposBaseUpdate
          }
        });

        return { sucesso: true, afetadas: 1 };
      }

      // Edição em cascata: esta e todas as parcelas futuras pendentes da mesma série
      let queryFuturas = supabase
        .from('fin_contas_pagar')
        .select('*')
        .eq('status', 'pendente')
        .gte('data_vencimento', contaAtual.data_vencimento);

      if (contaAtual.contrato_recorrente_id) {
        queryFuturas = queryFuturas.eq('contrato_recorrente_id', contaAtual.contrato_recorrente_id);
      } else {
        queryFuturas = queryFuturas
          .eq('favorecido', contaAtual.favorecido)
          .eq('categoria_id', contaAtual.categoria_id);
      }

      const { data: contasFuturas, error: futurasErr } = await queryFuturas;
      if (futurasErr) throw futurasErr;

      const listaParaAtualizar = contasFuturas && contasFuturas.length > 0 ? contasFuturas : [contaAtual];
      let totalAfetadas = 0;

      // Se a data de vencimento foi alterada, detectamos o novo dia do mês (ex: dia 10 para dia 15)
      let novoDiaVenc: number | null = null;
      if (params.dataVencimento) {
        const [, , d] = params.dataVencimento.split('-').map(Number);
        if (!isNaN(d)) novoDiaVenc = d;
      }

      for (const item of listaParaAtualizar) {
        const itemUpdate = { ...camposBaseUpdate };

        // Descrição: se a conta original tem indicação de parcela (ex: "(3/10)"), preserva o sufixo
        if (params.descricao !== undefined) {
          const sufixoParcelaMatch = (item.descricao || '').match(/\(\d+\/\d+\)/);
          const sufixo = sufixoParcelaMatch ? ` ${sufixoParcelaMatch[0]}` : '';
          const descLimpa = params.descricao.replace(/\(\d+\/\d+\)/, '').trim();
          itemUpdate.descricao = `${descLimpa}${sufixo}`.trim() || null;
        }

        // Vencimento: se o dia mudou, calcula o novo vencimento daquele mês específico
        if (novoDiaVenc !== null) {
          const [anoItem, mesItem] = item.data_vencimento.split('-').map(Number);
          const diasNoMes = new Date(anoItem, mesItem, 0).getDate();
          const diaFinal = Math.min(novoDiaVenc, diasNoMes);
          const novaDtIso = `${anoItem}-${String(mesItem).padStart(2, '0')}-${String(diaFinal).padStart(2, '0')}`;
          itemUpdate.data_vencimento = novaDtIso;
          itemUpdate.data_vencimento_operacional = this.calcularVencimentoOperacional(
            novaDtIso,
            params.categoriaNome,
            itemUpdate.descricao || item.descricao
          );
        }

        const { error: updErr } = await supabase
          .from('fin_contas_pagar')
          .update(itemUpdate)
          .eq('id', item.id);

        if (!updErr) {
          totalAfetadas++;
        }
      }

      await this.registrarAuditoria({
        contaId: params.contaId,
        usuarioId: params.usuarioId || 'sistema',
        usuarioNome: params.usuarioNome,
        acao: 'edicao',
        detalhes: {
          modo: 'esta_e_futuras',
          totalAfetadas,
          contratoRecorrenteId: contaAtual.contrato_recorrente_id,
          alteracoes: camposBaseUpdate
        }
      });

      return { sucesso: true, afetadas: totalAfetadas };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao editar conta:', err);
      return { sucesso: false, erro: err.message || 'Erro ao atualizar título' };
    }
  }

  /**
   * Baixa inteligente de conta a pagar com juros, desconto e suporte a baixa parcial
   */
  public static async baixarConta(params: {
    contaId: string;
    dataPagamento: string; // YYYY-MM-DD
    contaBancariaId?: string;
    formaPagamento?: FinFormaPagamento;
    jurosMulta?: number;
    desconto?: number;
    valorPagoTotal: number;
    comprovanteUrl?: string;
    observacoes?: string;
    usuarioId: string;
    usuarioNome?: string;
  }): Promise<{ sucesso: boolean; residualGeradoId?: string; erro?: string }> {
    try {
      // 1. Busca a conta atual para conferência
      const { data: conta, error: buscaErr } = await supabase
        .from('fin_contas_pagar')
        .select('*')
        .eq('id', params.contaId)
        .single();

      if (buscaErr) {
        throw buscaErr;
      }

      const contaBancariaFinal = (params.contaBancariaId || conta.conta_bancaria_id || '').trim();
      if (!contaBancariaFinal) {
        return {
          sucesso: false,
          erro: 'Selecione a conta bancária de saída para registrar a baixa do pagamento.'
        };
      }

      const juros = Number(params.jurosMulta) || 0;
      const desc = Number(params.desconto) || 0;
      const valorDevido = Number(conta.valor_nominal) + juros - desc;
      const valorEfetivamentePago = Number(params.valorPagoTotal);
      const isBaixaParcial = valorEfetivamentePago < valorDevido;

      // 2. Atualiza a conta baixada
      const updatePayload: Partial<FinContaPagar> = {
        status: 'pago',
        data_pagamento: params.dataPagamento,
        conta_bancaria_id: contaBancariaFinal,
        forma_pagamento: params.formaPagamento || conta.forma_pagamento,
        juros_multa: juros,
        desconto: desc,
        valor_pago: valorEfetivamentePago,
        valor_estimado: false, // Valor foi realizado e liquidado, não é mais estimado
        comprovante_url: params.comprovanteUrl || conta.comprovante_url,
        observacoes: params.observacoes || conta.observacoes,
        baixado_por: params.usuarioId,
        updated_at: new Date().toISOString()
      };

      const { error: updErr } = await supabase
        .from('fin_contas_pagar')
        .update(updatePayload)
        .eq('id', params.contaId);

      if (updErr) throw updErr;

      // 3. Registra auditoria
      await this.registrarAuditoria({
        contaId: params.contaId,
        usuarioId: params.usuarioId,
        usuarioNome: params.usuarioNome,
        acao: 'baixa',
        detalhes: {
          valor_nominal: conta.valor_nominal,
          juros_multa: juros,
          desconto: desc,
          valor_pago: valorEfetivamentePago,
          data_pagamento: params.dataPagamento,
          conta_bancaria_id: contaBancariaFinal,
          baixa_parcial: isBaixaParcial
        }
      });

      // 4. Se for baixa parcial, cria saldo residual com a diferença
      let residualId: string | undefined;
      if (isBaixaParcial) {
        const saldoRestante = valorDevido - valorEfetivamentePago;
        const { data: resData } = await supabase
          .from('fin_contas_pagar')
          .insert({
            tipo_custo_id: conta.tipo_custo_id,
            categoria_id: conta.categoria_id,
            subcategoria_id: conta.subcategoria_id,
            conta_bancaria_id: contaBancariaFinal || conta.conta_bancaria_id,
            viagem_id: conta.viagem_id,
            ...((conta as any).fornecedor_id ? { fornecedor_id: (conta as any).fornecedor_id } : {}),
            contrato_recorrente_id: conta.contrato_recorrente_id || null,
            forma_pagamento: params.formaPagamento || conta.forma_pagamento || null,
            favorecido: conta.favorecido,
            descricao: `[SALDO RESIDUAL] ${conta.descricao || 'Conta'}`,
            valor_nominal: saldoRestante,
            data_vencimento: conta.data_vencimento,
            data_vencimento_operacional: conta.data_vencimento_operacional,
            status: 'pendente',
            parcela_numero: conta.parcela_numero,
            parcela_total: conta.parcela_total,
            criado_por: params.usuarioId
          })
          .select('id')
          .single();

        residualId = resData?.id;
      }

      return { sucesso: true, residualGeradoId: residualId };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao baixar conta:', err);
      return { sucesso: false, erro: err.message || 'Falha ao processar baixa de pagamento' };
    }
  }

  /**
   * Estorno de pagamento (reverte para pendente) — Restrito a administradores
   */
  public static async estornarBaixa(
    contaId: string,
    usuarioRole: string,
    usuarioId: string,
    motivo: string,
    usuarioNome?: string
  ): Promise<{ sucesso: boolean; erro?: string }> {
    try {
      if (usuarioRole !== 'admin') {
        return { sucesso: false, erro: 'Apenas administradores possuem autoridade para estornar pagamentos.' };
      }

      const { data: conta, error: buscaErr } = await supabase
        .from('fin_contas_pagar')
        .select('*')
        .eq('id', contaId)
        .single();

      if (buscaErr) throw buscaErr;

      const { error: updErr } = await supabase
        .from('fin_contas_pagar')
        .update({
          status: 'pendente',
          data_pagamento: null,
          valor_pago: 0.00,
          juros_multa: 0.00,
          desconto: 0.00,
          baixado_por: null,
          observacoes: conta.observacoes 
            ? `${conta.observacoes}\n[ESTORNO ${new Date().toLocaleDateString('pt-BR')}] ${motivo}`
            : `[ESTORNO ${new Date().toLocaleDateString('pt-BR')}] ${motivo}`,
          updated_at: new Date().toISOString()
        })
        .eq('id', contaId);

      if (updErr) throw updErr;

      await this.registrarAuditoria({
        contaId,
        usuarioId,
        usuarioNome,
        acao: 'estorno',
        detalhes: { motivo, valor_estornado: conta.valor_pago }
      });

      return { sucesso: true };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao estornar baixa:', err);
      return { sucesso: false, erro: err.message || 'Erro ao estornar pagamento' };
    }
  }

  /**
   * Cancelamento definitivo de título — Restrito a administradores
   */
  public static async cancelarConta(
    contaId: string,
    usuarioRole: string,
    usuarioId: string,
    motivo: string,
    usuarioNome?: string
  ): Promise<{ sucesso: boolean; erro?: string }> {
    try {
      if (usuarioRole !== 'admin') {
        return { sucesso: false, erro: 'Apenas administradores possuem autoridade para cancelar títulos.' };
      }

      const { error: updErr } = await supabase
        .from('fin_contas_pagar')
        .update({
          status: 'cancelado',
          observacoes: `[CANCELAMENTO] ${motivo}`,
          updated_at: new Date().toISOString()
        })
        .eq('id', contaId);

      if (updErr) throw updErr;

      await this.registrarAuditoria({
        contaId,
        usuarioId,
        usuarioNome,
        acao: 'cancelamento',
        detalhes: { motivo }
      });

      return { sucesso: true };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao cancelar conta:', err);
      return { sucesso: false, erro: err.message || 'Erro ao cancelar conta' };
    }
  }

  /**
   * Edição com suporte em cascata para parcelas recorrentes pendentes
   */
  public static async atualizarConta(params: {
    contaId: string;
    valorNominal: number;
    dataVencimento: string;
    favorecido: string;
    descricao?: string;
    contaBancariaId?: string;
    aplicarEmCascata?: boolean;
    contratoRecorrenteId?: string;
    usuarioId: string;
    usuarioNome?: string;
  }): Promise<{ sucesso: boolean; erro?: string }> {
    try {
      if (params.aplicarEmCascata && params.contratoRecorrenteId) {
        // Atualiza a parcela atual e as futuras pendentes do mesmo contrato
        const { error } = await supabase
          .from('fin_contas_pagar')
          .update({
            valor_nominal: params.valorNominal,
            favorecido: params.favorecido.trim(),
            conta_bancaria_id: params.contaBancariaId || null,
            updated_at: new Date().toISOString()
          })
          .eq('contrato_recorrente_id', params.contratoRecorrenteId)
          .gte('data_vencimento', params.dataVencimento)
          .eq('status', 'pendente');

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('fin_contas_pagar')
          .update({
            valor_nominal: params.valorNominal,
            data_vencimento: params.dataVencimento,
            favorecido: params.favorecido.trim(),
            descricao: params.descricao?.trim() || null,
            conta_bancaria_id: params.contaBancariaId || null,
            updated_at: new Date().toISOString()
          })
          .eq('id', params.contaId);

        if (error) throw error;
      }

      await this.registrarAuditoria({
        contaId: params.contaId,
        usuarioId: params.usuarioId,
        usuarioNome: params.usuarioNome,
        acao: 'edicao',
        detalhes: {
          novo_valor: params.valorNominal,
          novo_vencimento: params.dataVencimento,
          cascata: params.aplicarEmCascata
        }
      });

      return { sucesso: true };
    } catch (err: any) {
      console.error('[FinContasPagarService] Erro ao atualizar conta:', err);
      return { sucesso: false, erro: err.message || 'Erro ao atualizar dados' };
    }
  }

  /**
   * Calcula resumo de liquidez para os cards de topo
   */
  public static calcularResumoLiquidez(contas: FinContaPagar[]): FinResumoLiquidez {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const daqui7Dias = new Date(hoje);
    daqui7Dias.setDate(daqui7Dias.getDate() + 7);

    let totalAPagarMes = 0;
    let totalPagoMes = 0;
    let totalAtrasadas = 0;
    let totalProximos7Dias = 0;
    let qtdPendentes = 0;
    let qtdAtrasadas = 0;

    for (const c of contas) {
      const valor = Number(c.valor_nominal) || 0;
      const valorPago = Number(c.valor_pago) || 0;

      if (c.status === 'pago') {
        totalPagoMes += (valorPago > 0 ? valorPago : valor);
      } else if (c.status === 'pendente' || c.status === 'atrasado') {
        totalAPagarMes += valor;
        qtdPendentes++;

        const [y, m, d] = (c.data_vencimento_operacional || c.data_vencimento).split('-').map(Number);
        const dtVenc = new Date(y, m - 1, d);

        if (c.status === 'atrasado' || dtVenc < hoje) {
          totalAtrasadas += valor;
          qtdAtrasadas++;
        }

        if (dtVenc >= hoje && dtVenc <= daqui7Dias) {
          totalProximos7Dias += valor;
        }
      }
    }

    return {
      totalAPagarMes,
      totalPagoMes,
      totalAtrasadas,
      totalProximos7Dias,
      qtdPendentes,
      qtdAtrasadas
    };
  }

  /**
   * Consolida o comparativo Previsto vs Realizado do mês selecionado
   */
  public static calcularPrevistoVsRealizado(contas: FinContaPagar[]): FinPrevistoVsRealizadoItem[] {
    const mapa = new Map<string, FinPrevistoVsRealizadoItem>();

    for (const c of contas) {
      if (c.status === 'cancelado') continue;
      const catId = c.categoria_id || 'sem-categoria';
      const catNome = c.categoria?.nome || 'Outras Despesas';
      const tipoId = c.tipo_custo_id || 'sem-tipo';
      const tipoNome = c.tipo_custo?.nome || 'Custos Gerais';

      const key = `${tipoId}_${catId}`;
      if (!mapa.has(key)) {
        mapa.set(key, {
          tipoCustoId: tipoId,
          tipoCustoNome: tipoNome,
          categoriaId: catId,
          categoriaNome: catNome,
          valorPrevisto: 0,
          valorRealizado: 0,
          variacao: 0,
          percentualVariacao: 0
        });
      }

      const item = mapa.get(key)!;
      item.valorPrevisto += Number(c.valor_nominal) || 0;
      if (c.status === 'pago') {
        item.valorRealizado += (Number(c.valor_pago) > 0 ? Number(c.valor_pago) : Number(c.valor_nominal));
      }
    }

    // Calcula variações
    const resultado = Array.from(mapa.values());
    for (const r of resultado) {
      r.variacao = r.valorRealizado - r.valorPrevisto;
      r.percentualVariacao = r.valorPrevisto > 0 
        ? ((r.valorRealizado - r.valorPrevisto) / r.valorPrevisto) * 100 
        : 0;
    }

    return resultado.sort((a, b) => a.tipoCustoNome.localeCompare(b.tipoCustoNome) || b.valorPrevisto - a.valorPrevisto);
  }

  /**
   * Dias marcados como picos estratégicos de liquidez da agência
   */
  public static readonly DIAS_PICO_FLUXO: readonly number[] = [1, 5, 10, 15, 20, 30];

  /**
   * Consolida a matriz de dias do mês com seus desembolsos e sinalização de dias de pico
   */
  public static calcularCalendarioMensal(
    contas: FinContaPagar[], 
    mes: number, 
    ano: number
  ): FinCalendarioMensalResumo {
    const totalDias = new Date(ano, mes, 0).getDate();
    const labelsSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const dias: FinDiaCalendario[] = [];

    let somaTotalMes = 0;
    let diasComVencimento = 0;
    let maiorDesembolso: { dia: number; total: number } | undefined;

    for (let d = 1; d <= totalDias; d++) {
      const dataIso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dt = new Date(ano, mes - 1, d);
      const diaSemana = dt.getDay();
      const ehFimDeSemana = diaSemana === 0 || diaSemana === 6;
      const ehDiaPico = this.DIAS_PICO_FLUXO.includes(d);

      // Filtra títulos pela regra unificada de data de referência:
      // Realizados (pagos) pela data_pagamento; Futuros/Pendentes/Atrasados pelo vencimento operacional
      const titulosDoDia = contas.filter(c => {
        if (c.status === 'cancelado') return false;
        const dataRef = this.obterDataReferenciaConta(c);
        return dataRef === dataIso;
      });

      let totalNominal = 0;
      let totalPago = 0;
      let qtdPendentes = 0;
      let qtdAtrasadas = 0;
      let qtdPagas = 0;

      for (const t of titulosDoDia) {
        const nominal = Number(t.valor_nominal) || 0;
        const pago = Number(t.valor_pago) || 0;
        totalNominal += nominal;
        totalPago += pago;

        if (t.status === 'pago') {
          qtdPagas++;
        } else if (t.status === 'atrasado') {
          qtdAtrasadas++;
          qtdPendentes++;
        } else {
          qtdPendentes++;
        }
      }

      if (titulosDoDia.length > 0) {
        diasComVencimento++;
        somaTotalMes += totalNominal;

        if (!maiorDesembolso || totalNominal > maiorDesembolso.total) {
          maiorDesembolso = { dia: d, total: totalNominal };
        }
      }

      dias.push({
        dia: d,
        dataIso,
        diaSemana,
        diaSemanaLabel: labelsSemana[diaSemana],
        ehFimDeSemana,
        ehDiaPico,
        totalNominal,
        totalPago,
        qtdTitulos: titulosDoDia.length,
        qtdPendentes,
        qtdAtrasadas,
        qtdPagas,
        titulos: titulosDoDia
      });
    }

    const mediaDiariaDesembolso = diasComVencimento > 0 ? somaTotalMes / diasComVencimento : 0;

    return {
      dias,
      diaMaiorDesembolso: maiorDesembolso,
      mediaDiariaDesembolso,
      diasComVencimento
    };
  }

  /**
   * Registra evento na trilha de auditoria
   */
  public static async registrarAuditoria(params: {
    contaId: string;
    usuarioId: string;
    usuarioNome?: string;
    acao: 'criacao' | 'edicao' | 'baixa' | 'estorno' | 'cancelamento';
    detalhes: Record<string, any>;
  }): Promise<void> {
    try {
      await supabase.from('fin_auditoria').insert({
        conta_id: params.contaId,
        usuario_id: params.usuarioId,
        acao: params.acao,
        detalhes: {
          ...params.detalhes,
          usuario_nome: params.usuarioNome || 'Operador'
        }
      });
    } catch (e) {
      console.warn('[FinContasPagarService] Não foi possível registrar auditoria:', e);
    }
  }

  /**
   * Busca histórico de auditoria de uma conta
   */
  public static async listarAuditoria(contaId: string): Promise<FinAuditoria[]> {
    try {
      const { data, error } = await supabase
        .from('fin_auditoria')
        .select('*')
        .eq('conta_id', contaId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch {
      return [];
    }
  }

  /**
   * Obtém contas a pagar críticas que necessitam de atenção imediata:
   * 1. Contas atrasadas (vencimento operacional < hoje)
   * 2. Contas vencendo hoje
   * 3. Contas vencendo nos próximos N dias (padrão 2 dias / 48 horas)
   */
  public static async obterContasCriticasAlerta(limiteDias = 2): Promise<FinContaPagar[]> {
    try {
      const hoje = new Date();
      const hojeIso = hoje.toISOString().split('T')[0];
      
      const limiteDate = new Date(hoje);
      limiteDate.setDate(limiteDate.getDate() + limiteDias);
      const limiteIso = limiteDate.toISOString().split('T')[0];

      let contasRaw: any[] = [];
      const resPrincipal = await supabase
        .from('fin_contas_pagar')
        .select(`
          *,
          categoria:fin_categorias(id, nome),
          subcategoria:fin_subcategorias(id, nome)
        `)
        .in('status', ['pendente', 'parcial', 'atrasado'])
        .lte('data_vencimento', limiteIso)
        .order('data_vencimento', { ascending: true });

      if (resPrincipal.error) {
        throw resPrincipal.error;
      }
      contasRaw = resPrincipal.data || [];

      const contasMapeadas: FinContaPagar[] = contasRaw.map(conta => {
        const vencOperacional = conta.data_vencimento_operacional || this.calcularVencimentoOperacional(
          conta.data_vencimento,
          conta.categoria?.nome,
          conta.descricao
        );

        let statusFinal = conta.status;
        if ((statusFinal === 'pendente' || statusFinal === 'parcial') && vencOperacional < hojeIso) {
          statusFinal = 'atrasado';
        }

        return {
          ...conta,
          data_vencimento_operacional: vencOperacional,
          status: statusFinal
        };
      });

      // Filtra as que realmente caem até o limite operacional de 48h
      return contasMapeadas.filter(c => {
        const venc = c.data_vencimento_operacional || c.data_vencimento;
        return venc <= limiteIso;
      });
    } catch (err) {
      console.warn('[FinContasPagarService] Erro ao obter contas críticas para alertas:', err);
      return [];
    }
  }

  /**
   * Retorna o resumo consolidado de status e quantidades para o badge da sidebar
   */
  public static async obterResumoBadge(): Promise<{
    totalAtrasadas: number;
    totalVencendoHoje: number;
    totalVencendo48h: number;
    totalCriticas: number;
    nivelAlerta: 'urgente' | 'atencao' | 'normal';
  }> {
    try {
      const contas = await this.obterContasCriticasAlerta(2);
      const hojeIso = new Date().toISOString().split('T')[0];
      
      let totalAtrasadas = 0;
      let totalVencendoHoje = 0;
      let totalVencendo48h = 0;

      for (const conta of contas) {
        const venc = conta.data_vencimento_operacional || conta.data_vencimento;
        if (conta.status === 'atrasado' || venc < hojeIso) {
          totalAtrasadas++;
        } else if (venc === hojeIso) {
          totalVencendoHoje++;
        } else {
          totalVencendo48h++;
        }
      }

      const totalCriticas = totalAtrasadas + totalVencendoHoje + totalVencendo48h;
      const nivelAlerta: 'urgente' | 'atencao' | 'normal' = 
        totalAtrasadas > 0 ? 'urgente' : (totalVencendoHoje > 0 || totalVencendo48h > 0 ? 'atencao' : 'normal');

      return {
        totalAtrasadas,
        totalVencendoHoje,
        totalVencendo48h,
        totalCriticas,
        nivelAlerta
      };
    } catch (e) {
      console.warn('[FinContasPagarService] Erro ao calcular resumo de badge:', e);
      return { totalAtrasadas: 0, totalVencendoHoje: 0, totalVencendo48h: 0, totalCriticas: 0, nivelAlerta: 'normal' };
    }
  }

  /**
   * Regulariza pagamentos já realizados e lotes sem banco vinculado atribuindo-os ao banco SANTANDER.
   */
  public static async regularizarPagamentosSemBancoParaSantander(): Promise<{
    sucesso: boolean;
    santanderId?: string;
    erro?: string;
  }> {
    try {
      // 1. Localiza conta bancária SANTANDER
      const { data: bancos, error: bankErr } = await supabase
        .from('fin_contas_bancarias')
        .select('id, nome_banco, ativo')
        .ilike('nome_banco', '%SANTANDER%');

      if (bankErr) throw bankErr;

      let santanderId = bancos && bancos.length > 0
        ? (bancos.find((b: any) => b.ativo !== false)?.id || bancos[0].id)
        : undefined;

      // Se não existir, cria a conta SANTANDER
      if (!santanderId) {
        const { data: novoBanco, error: createErr } = await supabase
          .from('fin_contas_bancarias')
          .insert({
            nome_banco: 'SANTANDER',
            tipo: 'corrente',
            saldo_inicial: 0,
            ativo: true
          })
          .select('id')
          .single();

        if (createErr) throw createErr;
        santanderId = novoBanco?.id;
      }

      if (!santanderId) {
        return { sucesso: false, erro: 'Não foi possível localizar ou criar a conta bancária SANTANDER.' };
      }

      const nowIso = new Date().toISOString();

      // 2. Atualiza todos os lotes (fin_remessas) sem banco definido
      await supabase
        .from('fin_remessas')
        .update({
          conta_bancaria_id: santanderId,
          updated_at: nowIso
        })
        .is('conta_bancaria_id', null);

      // 3. Atualiza todos os pagamentos (status = 'pago') ou itens de lote (remessa_id IS NOT NULL) sem banco
      await supabase
        .from('fin_contas_pagar')
        .update({
          conta_bancaria_id: santanderId,
          updated_at: nowIso
        })
        .is('conta_bancaria_id', null)
        .or('status.eq.pago,remessa_id.not.is.null');

      return { sucesso: true, santanderId };
    } catch (err: any) {
      console.warn('[FinContasPagarService] Aviso ao regularizar pagamentos sem banco para SANTANDER:', err);
      return { sucesso: false, erro: err?.message || 'Erro ao regularizar pagamentos sem banco' };
    }
  }
}

