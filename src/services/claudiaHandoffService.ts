import { supabase } from './supabase';
import {
  ClaudiaAtendimentoRecord,
  ClaudiaConfig,
  ClaudiaDepartamentoDigisac,
  ClaudiaDiagnosticoCliente,
  ClaudiaMetricasExecutivas
} from '../types';

const STATUS_VIAGEM_ATIVA = new Set([
  'fechado',
  'confirmada',
  'pos_venda',
  'pre_embarque',
  'em_viagem',
  'em_andamento',
  'reembolso_solicitado'
]);

export class ClaudiaHandoffService {
  /**
   * Busca os atendimentos da Claudia vinculados aos orçamentos visíveis no Kanban.
   * Fail-Fast Transparente: erros de banco são propagados ao chamador.
   */
  public static async listarAtendimentosPorOrcamentos(
    orcamentosIds: string[]
  ): Promise<Record<string, ClaudiaAtendimentoRecord>> {
    if (!orcamentosIds || orcamentosIds.length === 0) {
      return {};
    }

    const { data, error } = await supabase
      .from('claudia_atendimentos')
      .select('*')
      .in('orcamento_id', orcamentosIds)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    const mapa: Record<string, ClaudiaAtendimentoRecord> = {};
    for (const row of (data || []) as ClaudiaAtendimentoRecord[]) {
      if (row.orcamento_id && !mapa[row.orcamento_id]) {
        mapa[row.orcamento_id] = row;
      }
    }
    return mapa;
  }

  /**
   * Lista atendimentos recentes da Claudia para o painel executivo de Relatórios.
   */
  public static async listarAtendimentosRecentes(params?: {
    incluirTestes?: boolean;
    dataInicio?: string;
    dataFim?: string;
  }): Promise<ClaudiaAtendimentoRecord[]> {
    let query = supabase
      .from('claudia_atendimentos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (params?.dataInicio) {
      query = query.gte('created_at', `${params.dataInicio}T00:00:00`);
    }
    if (params?.dataFim) {
      query = query.lte('created_at', `${params.dataFim}T23:59:59`);
    }
    if (params?.incluirTestes === false) {
      query = query.eq('is_teste', false);
    }

    const { data, error } = await query;
    if (error) {
      throw error;
    }

    return (data || []) as ClaudiaAtendimentoRecord[];
  }

  /**
   * Pausa defensivamente a Claudia em um atendimento, marcando que um humano assumiu a conversa.
   */
  public static async assumirAtendimentoHumano(params: {
    atendimentoId: string;
    usuarioId: string;
    usuarioNome?: string;
  }): Promise<{ sucesso: boolean; erro?: string }> {
    try {
      const { error } = await supabase
        .from('claudia_atendimentos')
        .update({
          status: 'humano_assumiu',
          consultor_atribuido_id: params.usuarioId,
          motivo_transbordo: `Atendimento assumido manualmente por ${params.usuarioNome || 'Consultor'}`,
          updated_at: new Date().toISOString()
        })
        .eq('id', params.atendimentoId);

      if (error) throw error;
      return { sucesso: true };
    } catch (err: any) {
      console.error('[ClaudiaHandoffService] Erro ao assumir atendimento:', err);
      return { sucesso: false, erro: err.message || 'Falha ao assumir atendimento' };
    }
  }

  /**
   * Verifica se o telefone pertence a um cliente com viagem ativa (bloqueia a IA)
   * ou a um cliente histórico sem viagem ativa (fideliza como VIP / Recorrente ao consultor anterior).
   */
  public static async verificarClientePorTelefone(telefone: string): Promise<ClaudiaDiagnosticoCliente> {
    const digitos = (telefone || '').replace(/\D/g, '');
    if (digitos.length < 8) {
      return {
        tipo: 'novo_lead',
        deveBloquearIA: false,
        motivo: 'Telefone inválido ou novo contato.'
      };
    }

    const ultimos8 = digitos.slice(-8);
    const { data: clientes, error: cliErr } = await supabase
      .from('clientes')
      .select('id, nome, telefone, consultor_responsavel_id')
      .ilike('telefone', `%${ultimos8}%`)
      .limit(5);

    if (cliErr) throw cliErr;

    if (!clientes || clientes.length === 0) {
      return {
        tipo: 'novo_lead',
        deveBloquearIA: false,
        motivo: 'Lead novo sem cadastro prévio.'
      };
    }

    const cliente = clientes[0];
    const { data: viagens, error: viagErr } = await supabase
      .from('viagens')
      .select('id, destino, status, consultor_id, created_at')
      .eq('cliente_id', cliente.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (viagErr) throw viagErr;

    const viagemAtiva = (viagens || []).find((v: any) => STATUS_VIAGEM_ATIVA.has((v.status || '').toLowerCase()));
    if (viagemAtiva) {
      return {
        tipo: 'viagem_ativa',
        deveBloquearIA: true,
        motivo: 'Cliente possui viagem ativa/em andamento. A Claudia não deve responder; transferir direto ao consultor titular.',
        cliente,
        viagemAtiva,
        consultorSugeridoId: viagemAtiva.consultor_id || cliente.consultor_responsavel_id || null
      };
    }

    const ultimaViagem = (viagens || [])[0];
    return {
      tipo: 'vip_recorrente',
      deveBloquearIA: false,
      motivo: 'Cliente histórico sem viagem ativa. Reconhecer pelo nome e fidelizar ao consultor anterior.',
      cliente,
      consultorSugeridoId: ultimaViagem?.consultor_id || cliente.consultor_responsavel_id || null,
      tagSugerida: 'VIP / Recorrente'
    };
  }

  /**
   * Seleciona o consultor responsável pelo lead qualificado respeitando fidelização VIP,
   * mesa única, fila do gestor ou roleta balanceada na escala do dia.
   */
  public static async selecionarConsultorDistribuicao(params: {
    config: ClaudiaConfig;
    dataIso?: string;
    consultorHistoricoId?: string | null;
  }): Promise<{ consultorId: string | null; nomeConsultor: string; motivo: string }> {
    if (params.consultorHistoricoId) {
      const { data: histPerfil, error: histErr } = await supabase
        .from('profiles')
        .select('id, nome, ativo')
        .eq('id', params.consultorHistoricoId)
        .maybeSingle();

      if (histErr) throw histErr;
      if (histPerfil && histPerfil.ativo !== false) {
        return {
          consultorId: histPerfil.id,
          nomeConsultor: histPerfil.nome,
          motivo: 'Fidelização VIP / Recorrente'
        };
      }
    }

    if (params.config.regra_distribuicao === 'mesa_unica') {
      return {
        consultorId: null,
        nomeConsultor: 'Mesa Única (Fila Aberta)',
        motivo: 'Regra: Mesa Única'
      };
    }

    const { data: perfisAtivos, error: perfErr } = await supabase
      .from('profiles')
      .select('id, nome, role, ativo, participa_escala')
      .eq('ativo', true);

    if (perfErr) throw perfErr;

    const listaPerfis = perfisAtivos || [];

    if (params.config.regra_distribuicao === 'fila_gestor') {
      const admin = listaPerfis.find((p: any) => p.role === 'admin') || listaPerfis[0];
      if (!admin) {
        return { consultorId: null, nomeConsultor: 'Gestão Comercial', motivo: 'Regra: Fila do Gestor' };
      }
      return {
        consultorId: admin.id,
        nomeConsultor: admin.nome,
        motivo: 'Regra: Fila do Gestor'
      };
    }

    const dataAlvo = params.dataIso || new Date().toISOString().split('T')[0];
    const { data: escalaDia, error: escErr } = await supabase
      .from('escala_diaria')
      .select('consultor_nome, turno_codigo, observacao_custom')
      .eq('data', dataAlvo);

    if (escErr) throw escErr;

    const nomesEscalados = new Set<string>();
    for (const row of escalaDia || []) {
      const turnoStr = `${row.turno_codigo || ''} ${row.observacao_custom || ''}`.trim();
      const ehAusencia = /folga|f[eé]rias|\boff\b|atestado|licen[cç]a|falta/i.test(turnoStr);
      if (!ehAusencia && row.consultor_nome) {
        nomesEscalados.add(String(row.consultor_nome).trim().toLowerCase());
      }
    }

    let candidatos = listaPerfis.filter(
      (p: any) => p.participa_escala !== false && nomesEscalados.has(String(p.nome || '').trim().toLowerCase())
    );

    if (candidatos.length === 0) {
      candidatos = listaPerfis.filter((p: any) => p.role === 'consultor' && p.participa_escala !== false);
    }
    if (candidatos.length === 0) {
      candidatos = listaPerfis;
    }
    if (candidatos.length === 0) {
      return { consultorId: null, nomeConsultor: 'Especialista da Escala', motivo: 'Nenhum consultor ativo disponível' };
    }

    const { data: cargasRecentes } = await supabase
      .from('claudia_atendimentos')
      .select('consultor_atribuido_id')
      .not('consultor_atribuido_id', 'is', null)
      .limit(200);

    const contagemPorConsultor: Record<string, number> = {};
    for (const c of cargasRecentes || []) {
      if (c.consultor_atribuido_id) {
        contagemPorConsultor[c.consultor_atribuido_id] = (contagemPorConsultor[c.consultor_atribuido_id] || 0) + 1;
      }
    }

    const ordenados = [...candidatos].sort((a: any, b: any) => {
      const cargaA = contagemPorConsultor[a.id] || 0;
      const cargaB = contagemPorConsultor[b.id] || 0;
      if (cargaA !== cargaB) return cargaA - cargaB;
      return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
    });

    const escolhido = ordenados[0];
    return {
      consultorId: escolhido.id,
      nomeConsultor: escolhido.nome,
      motivo: nomesEscalados.size > 0 ? 'Roleta Balanceada (Escala do Dia)' : 'Roleta Balanceada (Consultores Ativos)'
    };
  }

  /**
   * Lista os departamentos/filas do Digisac via Edge Function digisac-proxy.
   */
  public static async listarDepartamentosDigisac(params: {
    domain: string;
    token: string;
  }): Promise<{ sucesso: boolean; departamentos: ClaudiaDepartamentoDigisac[]; erro?: string }> {
    try {
      if (!params.domain?.trim() || !params.token?.trim()) {
        return {
          sucesso: false,
          departamentos: [],
          erro: 'Informe e salve o Domínio e o Token do Digisac na aba Integrações antes de sincronizar as filas.'
        };
      }

      const { data, error } = await supabase.functions.invoke('digisac-proxy', {
        body: {
          action: 'listDepartments',
          domain: params.domain.trim(),
          token: params.token.trim()
        }
      });

      if (error) throw error;
      if (!data?.success) {
        return {
          sucesso: false,
          departamentos: [],
          erro: data?.error || 'Falha ao consultar departamentos no Digisac.'
        };
      }

      const lista: ClaudiaDepartamentoDigisac[] = (Array.isArray(data.data) ? data.data : [])
        .map((d: any) => ({
          id: String(d.id || ''),
          name: String(d.name || d.title || d.id || 'Departamento')
        }))
        .filter((d: ClaudiaDepartamentoDigisac) => Boolean(d.id))
        .sort((a: ClaudiaDepartamentoDigisac, b: ClaudiaDepartamentoDigisac) =>
          a.name.localeCompare(b.name, 'pt-BR')
        );

      return { sucesso: true, departamentos: lista };
    } catch (err: any) {
      console.error('[ClaudiaHandoffService] Erro ao listar departamentos Digisac:', err);
      return {
        sucesso: false,
        departamentos: [],
        erro: err.message || 'Erro ao conectar no Digisac para listar filas.'
      };
    }
  }

  /**
   * Consolida KPIs executivos da Claudia cruzando atendimentos com orçamentos e viagens faturadas.
   */
  public static calcularMetricasExecutivas(params: {
    atendimentos: ClaudiaAtendimentoRecord[];
    orcamentos: any[];
    viagens: any[];
    incluirTestes?: boolean;
  }): ClaudiaMetricasExecutivas {
    const filtrados = (params.atendimentos || []).filter(a => (params.incluirTestes ? true : !a.is_teste));

    const totalContatos = filtrados.length;
    const totalQualificados = filtrados.filter(a => a.status === 'qualificado').length;
    const taxaConversaoPct = totalContatos > 0 ? Math.round((totalQualificados / totalContatos) * 1000) / 10 : 0;
    const curiososOuAbandonos = filtrados.filter(
      a => a.status === 'arquivado' || a.dados_coletados?.intencao_detectada === 'produto_nao_operado'
    ).length;
    const posVendaTransferidos = filtrados.filter(a => a.status === 'transferido_pos_venda').length;
    const assumidosHumanos = filtrados.filter(a => a.status === 'humano_assumiu').length;

    const orcMap = new Map<string, any>();
    for (const o of params.orcamentos || []) {
      if (o?.id) orcMap.set(o.id, o);
    }

    const viagemPorOrc = new Map<string, any>();
    for (const v of params.viagens || []) {
      const orcId = v?.orcamento_id || v?.orcamentoId;
      if (orcId && v?.status !== 'cancelada') {
        viagemPorOrc.set(orcId, v);
      }
    }

    const orcIdsProcessados = new Set<string>();
    let vendasFechadasCount = 0;
    let receitaFaturada = 0;

    for (const a of filtrados) {
      if (!a.orcamento_id || orcIdsProcessados.has(a.orcamento_id)) continue;
      orcIdsProcessados.add(a.orcamento_id);

      const orc = orcMap.get(a.orcamento_id);
      const viagem = viagemPorOrc.get(a.orcamento_id);

      const fechadoPorViagem = Boolean(viagem);
      const fechadoPorOrcamento = orc && orc.status === 'CONCLUIDO' && orc.subStatus === 'ACEITO';

      if (fechadoPorViagem || fechadoPorOrcamento) {
        vendasFechadasCount++;
        const valor = Number(
          viagem?.valor_total ?? viagem?.valorTotal ?? orc?.valorViagem ?? orc?.valorProposta ?? 0
        );
        if (!Number.isNaN(valor)) receitaFaturada += valor;
      }
    }

    return {
      totalContatos,
      totalQualificados,
      taxaConversaoPct,
      curiososOuAbandonos,
      posVendaTransferidos,
      assumidosHumanos,
      totalOrcamentosVinculados: orcIdsProcessados.size,
      vendasFechadasCount,
      receitaFaturada,
      atendimentosFiltrados: filtrados
    };
  }
}
