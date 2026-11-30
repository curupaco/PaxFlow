import { describe, it, expect, vi } from 'vitest';
import { FinContasPagarService } from '../../src/services/finContasPagarService';
import { supabase } from '../../src/services/supabase';

vi.mock('../../src/services/supabase', () => ({
  supabase: {
    from: vi.fn()
  }
}));

describe('FinContasPagarService - Testes Subcutâneos', () => {
  it('deve antecipar o vencimento para o dia útil anterior se for IMPOSTO que cai em fim de semana ou feriado', () => {
    // Setup: 2026-10-10 é Sábado
    const dataNominal = '2026-10-10';
    
    // Action: Imposto
    const vencImposto = FinContasPagarService.calcularVencimentoOperacional(dataNominal, 'IMPOSTO', 'DAS Simples Nacional');
    
    // Assert: Deve antecipar para sexta-feira (2026-10-09)
    expect(vencImposto).toBe('2026-10-09');
  });

  it('deve postergar o vencimento para o próximo dia útil se for despesa COMUM que cai em fim de semana ou feriado', () => {
    // Setup: 2026-10-10 é Sábado
    const dataNominal = '2026-10-10';
    
    // Action: Aluguel
    const vencAluguel = FinContasPagarService.calcularVencimentoOperacional(dataNominal, 'ALUGUEL', 'Aluguel do Ponto');
    
    // Assert: Deve postergar para segunda-feira (2026-10-12 é feriado nacional N. Sra Aparecida! Logo, vai para terça 2026-10-13)
    expect(vencAluguel).toBe('2026-10-13');
  });

  it('deve manter a data nominal inalterada se já for dia útil comercial', () => {
    // Setup: 2026-10-14 é Quarta-feira
    const dataNominal = '2026-10-14';

    // Action
    const venc = FinContasPagarService.calcularVencimentoOperacional(dataNominal, 'SALÁRIO', 'Folha Salarial');

    // Assert
    expect(venc).toBe('2026-10-14');
  });

  it('deve calcular o resumo de liquidez e contadores de atraso com precisão', () => {
    // Setup
    const dataFutura = new Date();
    dataFutura.setDate(dataFutura.getDate() + 3);
    const dataFuturaStr = dataFutura.toISOString().slice(0, 10);

    const contasMock: any[] = [
      { id: '1', valor_nominal: 1000, status: 'pendente', data_vencimento: '2020-01-01', data_vencimento_operacional: '2020-01-01' }, // Atrasada
      { id: '2', valor_nominal: 500, status: 'pago', valor_pago: 480, data_vencimento: '2020-01-05' },
      { id: '3', valor_nominal: 2000, status: 'pendente', data_vencimento: dataFuturaStr, data_vencimento_operacional: dataFuturaStr }
    ];

    // Action
    const resumo = FinContasPagarService.calcularResumoLiquidez(contasMock);

    // Assert
    expect(resumo.totalPagoMes).toBe(480);
    expect(resumo.totalAPagarMes).toBe(3000);
    expect(resumo.totalAtrasadas).toBe(1000);
    expect(resumo.qtdAtrasadas).toBe(1);
    expect(resumo.qtdPendentes).toBe(2);
  });

  it('deve consolidar o painel Previsto vs Realizado com variações monetárias e percentuais', () => {
    // Setup
    const contasMock: any[] = [
      {
        id: '1',
        tipo_custo_id: 'tipo-2',
        tipo_custo: { nome: 'Despesas Fixas' },
        categoria_id: 'cat-aluguel',
        categoria: { nome: 'ALUGUEL' },
        valor_nominal: 28000,
        valor_pago: 28000,
        status: 'pago'
      },
      {
        id: '2',
        tipo_custo_id: 'tipo-2',
        tipo_custo: { nome: 'Despesas Fixas' },
        categoria_id: 'cat-energia',
        categoria: { nome: 'ENERGIA ELÉTRICA' },
        valor_nominal: 800,
        valor_pago: 920,
        status: 'pago'
      }
    ];

    // Action
    const resultado = FinContasPagarService.calcularPrevistoVsRealizado(contasMock);

    // Assert
    const energia = resultado.find(r => r.categoriaNome === 'ENERGIA ELÉTRICA');
    expect(energia).toBeDefined();
    expect(energia?.valorPrevisto).toBe(800);
    expect(energia?.valorRealizado).toBe(920);
    expect(energia?.variacao).toBe(120); // Saiu R$ 120 a mais
    expect(energia?.percentualVariacao).toBe(15); // +15%
  });

  it('deve bloquear estorno de pagamento se o usuário não tiver papel admin (governança RBAC)', async () => {
    // Setup: consultor tentando estornar
    const resultado = await FinContasPagarService.estornarBaixa(
      'conta-1',
      'consultor',
      'user-123',
      'Estorno indevido'
    );

    // Assert
    expect(resultado.sucesso).toBe(false);
    expect(resultado.erro).toContain('Apenas administradores');
  });

  it('deve tratar Schema Drift (código 42P01) com fallback seguro ao listar ou cadastrar contas', async () => {
    // Setup: simula tabela fin_contas_pagar inexistente com query builder completo
    const mockOrder = vi.fn().mockResolvedValue({
      data: null,
      error: { code: '42P01', message: 'relation fin_contas_pagar does not exist' }
    });

    const mockChain: any = {
      order: mockOrder,
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      ilike: vi.fn().mockReturnThis()
    };

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue(mockChain)
    });

    // Action
    const contas = await FinContasPagarService.listarContas({
      periodoTipo: 'mes',
      mes: 10,
      ano: 2026,
      status: 'todos'
    });

    // Assert: não deve estourar erro, deve retornar array vazio resiliente
    expect(contas).toEqual([]);
  });

  it('deve calcular a matriz do calendário mensal de vencimentos identificando dias de pico (1, 5, 10, 15, 20, 30) e fins de semana', () => {
    // Setup: Outubro 2026 (31 dias)
    const contasMock: any[] = [
      { id: '1', valor_nominal: 28434.42, status: 'pendente', data_vencimento: '2026-10-05', data_vencimento_operacional: '2026-10-05' },
      { id: '2', valor_nominal: 26000.00, status: 'pago', valor_pago: 26000.00, data_vencimento: '2026-10-10', data_vencimento_operacional: '2026-10-13' } // Vencimento operacional após feriado
    ];

    // Action
    const cal = FinContasPagarService.calcularCalendarioMensal(contasMock, 10, 2026);

    // Assert
    expect(cal.dias).toHaveLength(31);
    
    // Dia 5 é dia de pico e segunda-feira
    const dia5 = cal.dias.find(d => d.dia === 5)!;
    expect(dia5.ehDiaPico).toBe(true);
    expect(dia5.totalNominal).toBe(28434.42);
    expect(dia5.qtdTitulos).toBe(1);
    expect(dia5.qtdPendentes).toBe(1);

    // Dia 10 (Sábado) é dia de pico, mas o título operou no dia 13
    const dia10 = cal.dias.find(d => d.dia === 10)!;
    expect(dia10.ehDiaPico).toBe(true);
    expect(dia10.ehFimDeSemana).toBe(true);

    // Dia 13 recebeu a conta do dia 10
    const dia13 = cal.dias.find(d => d.dia === 13)!;
    expect(dia13.totalNominal).toBe(26000.00);
    expect(dia13.qtdPagas).toBe(1);

    // Maior desembolso aponta para o dia 5
    expect(cal.diaMaiorDesembolso).toEqual({ dia: 5, total: 28434.42 });
    expect(cal.diasComVencimento).toBe(2);
  });

  it('deve desconsiderar contas canceladas na contabilidade dos dias do calendário', () => {
    // Setup
    const contasMock: any[] = [
      { id: '1', valor_nominal: 5000, status: 'cancelado', data_vencimento: '2026-10-15', data_vencimento_operacional: '2026-10-15' }
    ];

    // Action
    const cal = FinContasPagarService.calcularCalendarioMensal(contasMock, 10, 2026);

    // Assert
    const dia15 = cal.dias.find(d => d.dia === 15)!;
    expect(dia15.totalNominal).toBe(0);
    expect(dia15.qtdTitulos).toBe(0);
    expect(cal.diasComVencimento).toBe(0);
  });

  it('deve obter contas críticas de alerta e classificar nível de urgência do badge', async () => {
    // Setup
    const hoje = new Date();
    const hojeIso = hoje.toISOString().split('T')[0];
    const ontemDate = new Date(hoje);
    ontemDate.setDate(ontemDate.getDate() - 1);
    const ontemIso = ontemDate.toISOString().split('T')[0];

    const mockSelect = vi.fn().mockReturnValue({
      in: vi.fn().mockReturnValue({
        lte: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [
              {
                id: 'conta-atrasada-1',
                descricao: 'Conta de Luz Atrasada',
                valor_nominal: 350,
                status: 'pendente',
                data_vencimento: ontemIso,
                data_vencimento_operacional: ontemIso
              },
              {
                id: 'conta-hoje-2',
                descricao: 'Internet Vence Hoje',
                valor_nominal: 180,
                status: 'pendente',
                data_vencimento: hojeIso,
                data_vencimento_operacional: hojeIso
              }
            ],
            error: null
          })
        })
      })
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelect
    } as any);

    // Action
    const contasCriticas = await FinContasPagarService.obterContasCriticasAlerta(2);
    const resumo = await FinContasPagarService.obterResumoBadge();

    // Assert
    expect(contasCriticas.length).toBe(2);
    expect(contasCriticas[0].status).toBe('atrasado');
    expect(resumo.totalAtrasadas).toBe(1);
    expect(resumo.totalVencendoHoje).toBe(1);
    expect(resumo.totalCriticas).toBe(2);
    expect(resumo.nivelAlerta).toBe('urgente');

    // Verifica que a query não solicita a coluna inexistente "codigo" em fin_categorias
    const queryEnviada = mockSelect.mock.calls[0]?.[0] || '';
    expect(queryEnviada).not.toContain('categoria:fin_categorias(id, nome, codigo)');
    expect(queryEnviada).toContain('categoria:fin_categorias(id, nome)');
  });

  it('deve executar fallback resiliente e retornar vazio de forma segura ao capturar erro 400, 42P01 ou 42703', async () => {
    // Setup: simula erro de relação (ex: 400 Bad Request) e fallback também vazio
    const mockOrder = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST100', message: 'Could not find column' }
    });
    const mockSelect = vi.fn().mockReturnValue({
      in: vi.fn().mockReturnValue({
        lte: vi.fn().mockReturnValue({
          order: mockOrder
        })
      })
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelect
    } as any);

    // Action
    const contas = await FinContasPagarService.obterContasCriticasAlerta(2);
    const resumo = await FinContasPagarService.obterResumoBadge();

    // Assert
    expect(contas).toEqual([]);
    expect(resumo.totalCriticas).toBe(0);
    expect(resumo.nivelAlerta).toBe('normal');
  });

  it('deve editar exclusivamente o título selecionado quando modoCascata for apenas_esta', async () => {
    // Setup
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null })
    });
    const insertAuditSpy = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'fin_auditoria') {
        return { insert: insertAuditSpy } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'conta-aluguel-out',
                contrato_recorrente_id: 'contrato-aluguel-123',
                recorrente: true,
                favorecido: 'Imobiliária Central',
                descricao: 'Aluguel Outubro',
                valor_nominal: 28000,
                data_vencimento: '2026-10-10',
                status: 'pendente'
              },
              error: null
            })
          })
        }),
        update: updateSpy
      } as any;
    });

    // Action
    const res = await FinContasPagarService.editarConta({
      contaId: 'conta-aluguel-out',
      modoCascata: 'apenas_esta',
      valorNominal: 29500,
      descricao: 'Aluguel Outubro com taxa extra'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.afetadas).toBe(1);
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({
      valor_nominal: 29500,
      descricao: 'Aluguel Outubro com taxa extra'
    }));
  });

  it('deve propagar alterações em cascata para parcelas futuras pendentes preservando sufixo de parcelas', async () => {
    // Setup
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null })
    });
    const insertAuditSpy = vi.fn().mockResolvedValue({ error: null });

    const parcelasFuturas = [
      {
        id: 'parcela-3',
        contrato_recorrente_id: 'contrato-seguro-999',
        data_vencimento: '2026-10-15',
        descricao: 'Seguro Empresarial (3/10)',
        valor_nominal: 1200,
        status: 'pendente'
      },
      {
        id: 'parcela-4',
        contrato_recorrente_id: 'contrato-seguro-999',
        data_vencimento: '2026-11-15',
        descricao: 'Seguro Empresarial (4/10)',
        valor_nominal: 1200,
        status: 'pendente'
      }
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'fin_auditoria') {
        return { insert: insertAuditSpy } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: parcelasFuturas[0],
              error: null
            }),
            gte: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({
                data: parcelasFuturas,
                error: null
              })
            })
          })
        }),
        update: updateSpy
      } as any;
    });

    // Action
    const res = await FinContasPagarService.editarConta({
      contaId: 'parcela-3',
      modoCascata: 'esta_e_futuras',
      valorNominal: 1350,
      descricao: 'Seguro Reajustado (3/10)',
      dataVencimento: '2026-10-20' // Mudou dia 15 para 20
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.afetadas).toBe(2);
    expect(updateSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenNthCalledWith(1, expect.objectContaining({
      valor_nominal: 1350,
      data_vencimento: '2026-10-20',
      descricao: 'Seguro Reajustado (3/10)'
    }));
    expect(updateSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({
      valor_nominal: 1350,
      data_vencimento: '2026-11-20', // Propagou dia 20 para novembro
      descricao: 'Seguro Reajustado (4/10)' // Preservou (4/10)
    }));
  });

  it('deve falhar de forma transparente (Fail-Fast) ao capturar erro 42P01 em editarConta', async () => {
    // Setup
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: null,
            error: { code: '42P01', message: 'relation does not exist' }
          })
        })
      })
    } as any);

    // Action
    const res = await FinContasPagarService.editarConta({
      contaId: 'qualquer-id',
      valorNominal: 100
    });

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.erro).toContain('relation does not exist');
  });

  it('deve buscar todas as contas atrasadas históricas ignorando travas de mês quando status for atrasado', async () => {
    // Setup
    const gteMock = vi.fn();
    const lteMock = vi.fn();

    const contasMock = [
      {
        id: 'conta-passada-1',
        favorecido: 'Fornecedor Antigo Jan',
        data_vencimento: '2026-01-15',
        valor_nominal: 1500,
        status: 'pendente'
      },
      {
        id: 'conta-passada-2',
        favorecido: 'Fornecedor Antigo Fev',
        data_vencimento: '2026-02-10',
        valor_nominal: 2000,
        status: 'atrasado'
      }
    ];

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        gte: gteMock,
        lte: lteMock,
        in: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: contasMock,
            error: null
          })
        })
      })
    } as any);

    // Action
    const resultado = await FinContasPagarService.listarContas({
      periodoTipo: 'mes',
      mes: 10,
      ano: 2026,
      status: 'atrasado'
    });

    // Assert
    // Não deve chamar gte ou lte de período
    expect(gteMock).not.toHaveBeenCalled();
    expect(lteMock).not.toHaveBeenCalled();
    // Deve retornar ambas as contas com status atrasado
    expect(resultado.length).toBe(2);
    expect(resultado.every(c => c.status === 'atrasado')).toBe(true);
  });

  it('deve obter métricas globais de atraso consolidando passivo total da agência', async () => {
    // Setup
    const contasAtrasadasBanco = [
      {
        id: 'c-1',
        valor_nominal: 3500,
        data_vencimento: '2026-05-10',
        status: 'atrasado',
        descricao: 'Fatura Maio'
      },
      {
        id: 'c-2',
        valor_nominal: 2500,
        data_vencimento: '2026-08-20',
        status: 'pendente',
        descricao: 'Aluguel Agosto'
      }
    ];

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({
          data: contasAtrasadasBanco,
          error: null
        })
      })
    } as any);

    // Action
    const metricas = await FinContasPagarService.obterMetricasAtrasoGlobais();

    // Assert
    expect(metricas.qtdAtrasadas).toBe(2);
    expect(metricas.totalAtrasadas).toBe(6000);
  });

  it('deve permitir converter título avulso em recorrente na edição gerando as parcelas futuras até o fim do ano', async () => {
    // // Setup
    const contaOriginal = {
      id: 'conta-avulsa-1',
      favorecido: 'Leady',
      descricao: 'Assinatura',
      valor_nominal: 180,
      data_vencimento: '2026-10-30',
      tipo_custo_id: 'tipo-fixo',
      categoria_id: 'cat-sistema',
      recorrente: false,
      parcela_total: 1
    };

    let updateChamado = false;
    let insertsFuturosRecebidos: any[] = [];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: contaOriginal, error: null })
            })
          }),
          update: vi.fn().mockImplementation(() => {
            updateChamado = true;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          }),
          insert: vi.fn().mockImplementation((payload) => {
            insertsFuturosRecebidos = payload;
            return Promise.resolve({ data: payload, error: null });
          })
        } as any;
      }
      if (table === 'fin_auditoria') {
        return {
          insert: vi.fn().mockResolvedValue({ error: null })
        } as any;
      }
      return {} as any;
    });

    // // Action
    const res = await FinContasPagarService.editarConta({
      contaId: 'conta-avulsa-1',
      novoTipoLancamento: 'recorrente',
      dataVencimento: '2026-10-30',
      valorNominal: 180,
      favorecido: 'Leady'
    });

    // // Assert
    expect(res.sucesso).toBe(true);
    expect(updateChamado).toBe(true);
    // Vencimento base em Outubro (10): projeta Novembro (11) e Dezembro (12) -> 2 parcelas futuras
    expect(insertsFuturosRecebidos.length).toBe(2);
    expect(insertsFuturosRecebidos[0].data_vencimento).toBe('2026-11-30');
    expect(insertsFuturosRecebidos[1].data_vencimento).toBe('2026-12-30');
    expect(res.afetadas).toBe(3); // 1 atualizada + 2 criadas
  });

  it('deve usar range contínuo otimizado (gte/lte) ao filtrar meses consecutivos', async () => {
    // // Setup
    let gteRecebido = '';
    let lteRecebido = '';
    const mockOrder = vi.fn().mockResolvedValue({
      data: [{ id: 'c1', valor_nominal: 100, data_vencimento: '2026-10-15', status: 'pendente' }],
      error: null
    });

    const mockLte = vi.fn().mockImplementation((_col: string, val: string) => {
      lteRecebido = val;
      return { order: mockOrder };
    });

    const mockGte = vi.fn().mockImplementation((_col: string, val: string) => {
      gteRecebido = val;
      return { lte: mockLte };
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        gte: mockGte
      })
    } as any);

    // // Action
    const contas = await FinContasPagarService.listarContas({
      periodoTipo: 'mes',
      ano: 2026,
      meses: [10, 11],
      status: 'todos'
    });

    // // Assert
    expect(contas.length).toBe(1);
    expect(gteRecebido).toBe('2026-10-01');
    expect(lteRecebido).toBe('2026-11-30');
  });

  it('deve construir query com cláusula or ao filtrar meses esparsos não-consecutivos', async () => {
    // // Setup
    let orRecebido = '';
    const mockOrder = vi.fn().mockResolvedValue({
      data: [
        { id: 'c1', valor_nominal: 100, data_vencimento: '2026-02-15', status: 'pendente' },
        { id: 'c2', valor_nominal: 200, data_vencimento: '2026-10-20', status: 'pago' }
      ],
      error: null
    });

    const mockOr = vi.fn().mockImplementation((cond: string) => {
      orRecebido = cond;
      return { order: mockOrder };
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        or: mockOr
      })
    } as any);

    // // Action
    const contas = await FinContasPagarService.listarContas({
      periodoTipo: 'mes',
      ano: 2026,
      meses: [2, 10], // Fevereiro e Outubro (não consecutivos)
      status: 'todos'
    });

    // // Assert
    expect(contas.length).toBe(2);
    expect(mockOr).toHaveBeenCalled();
    expect(orRecebido).toContain('data_vencimento.gte.2026-02-01');
    expect(orRecebido).toContain('data_vencimento.gte.2026-10-01');
  });

  it('deve processar baixa parcial gerando automaticamente um título residual com o saldo pendente', async () => {
    // Setup
    const contaOriginal = {
      id: 'conta-original-1000',
      valor_nominal: 1000.00,
      descricao: 'Hospedagem Fornecedor X',
      tipo_custo_id: 'custo-1',
      categoria_id: 'cat-1',
      subcategoria_id: 'sub-1',
      conta_bancaria_id: 'banco-1',
      viagem_id: 'viagem-1',
      favorecido: 'Hotel Central',
      data_vencimento: '2026-11-20',
      data_vencimento_operacional: '2026-11-20',
      status: 'pendente'
    };

    let payloadResidualInserido: any = null;
    let payloadBaixaAtualizado: any = null;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaOriginal, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadBaixaAtualizado = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          }),
          insert: vi.fn().mockImplementation((payload) => {
            payloadResidualInserido = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'residual-gerado-400' }, error: null })
              })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return {
          insert: vi.fn().mockResolvedValue({ error: null })
        } as any;
      }
      return {} as any;
    });

    // Action: Paga R$ 600 de uma conta de R$ 1.000 (baixa parcial)
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-original-1000',
      dataPagamento: '2026-11-15',
      valorPagoTotal: 600.00,
      contaBancariaId: 'banco-1',
      usuarioId: 'admin-uuid-1',
      usuarioNome: 'Financeiro Chefe'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.residualGeradoId).toBe('residual-gerado-400');
    expect(payloadBaixaAtualizado.status).toBe('pago');
    expect(payloadBaixaAtualizado.valor_pago).toBe(600.00);
    expect(payloadResidualInserido).toBeDefined();
    expect(payloadResidualInserido.valor_nominal).toBe(400.00); // Saldo de R$ 400 restante
    expect(payloadResidualInserido.status).toBe('pendente');
    expect(payloadResidualInserido.descricao).toContain('[SALDO RESIDUAL]');
  });

  it('deve processar baixa com juros e multa quitando o título integralmente sem gerar resíduo', async () => {
    // Setup
    const contaOriginal = {
      id: 'conta-juros-1000',
      valor_nominal: 1000.00,
      descricao: 'Boleto em atraso',
      status: 'pendente'
    };

    let payloadBaixa: any = null;
    let insertChamado = false;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaOriginal, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadBaixa = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          }),
          insert: vi.fn().mockImplementation(() => {
            insertChamado = true;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'nao-deve-gerar' }, error: null })
              })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action: R$ 1.000 nominal + R$ 50 juros = R$ 1.050 pago
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-juros-1000',
      dataPagamento: '2026-11-15',
      contaBancariaId: 'banco-itau-1',
      jurosMulta: 50.00,
      valorPagoTotal: 1050.00,
      usuarioId: 'admin-uuid-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.residualGeradoId).toBeUndefined();
    expect(insertChamado).toBe(false);
    expect(payloadBaixa.status).toBe('pago');
    expect(payloadBaixa.valor_pago).toBe(1050.00);
    expect(payloadBaixa.juros_multa).toBe(50.00);
  });

  it('deve processar baixa com desconto comercial quitando o título integralmente sem saldo pendente', async () => {
    // Setup
    const contaOriginal = {
      id: 'conta-desconto-1000',
      valor_nominal: 1000.00,
      descricao: 'Fornecedor com antecipação',
      status: 'pendente'
    };

    let payloadBaixa: any = null;
    let insertChamado = false;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaOriginal, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadBaixa = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          }),
          insert: vi.fn().mockImplementation(() => {
            insertChamado = true;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'nao-deve-gerar' }, error: null })
              })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action: R$ 1.000 nominal - R$ 100 desconto = R$ 900 pago
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-desconto-1000',
      dataPagamento: '2026-11-15',
      contaBancariaId: 'banco-itau-1',
      desconto: 100.00,
      valorPagoTotal: 900.00,
      usuarioId: 'admin-uuid-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.residualGeradoId).toBeUndefined();
    expect(insertChamado).toBe(false);
    expect(payloadBaixa.status).toBe('pago');
    expect(payloadBaixa.valor_pago).toBe(900.00);
    expect(payloadBaixa.desconto).toBe(100.00);
    expect(payloadBaixa.valor_estimado).toBe(false);
  });

  it('deve desmarcar valor_estimado automaticamente ao baixar conta cujo valor era estimado (valor realizado não é mais estimado)', async () => {
    // Setup
    const contaEstimada = {
      id: 'conta-salario-estimada-9000',
      valor_nominal: 9000.00,
      valor_estimado: true,
      descricao: 'Folha de Pagamento - Salário',
      status: 'pendente'
    };

    let payloadBaixa: any = null;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaEstimada, error: null }),
              maybeSingle: vi.fn().mockResolvedValue({ data: contaEstimada, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadBaixa = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          }),
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: 'res-1' }, error: null })
            })
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action: O valor era estimado em R$ 9.000, mas foi realizado e liquidado em R$ 7.356,67
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-salario-estimada-9000',
      dataPagamento: '2026-11-04',
      contaBancariaId: 'banco-itau-1',
      valorPagoTotal: 7356.67,
      usuarioId: 'admin-uuid-1',
      usuarioNome: 'Financeiro'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(payloadBaixa).toBeDefined();
    expect(payloadBaixa.status).toBe('pago');
    expect(payloadBaixa.valor_pago).toBe(7356.67);
    expect(payloadBaixa.valor_estimado).toBe(false);
  });

  it('deve forçar valor_estimado como false ao editar conta já liquidada/paga', async () => {
    // Setup
    const contaPaga = {
      id: 'conta-ja-paga-7356',
      valor_nominal: 7356.67,
      valor_pago: 7356.67,
      valor_estimado: true,
      status: 'pago',
      tipo_lancamento: 'avulso'
    };

    let payloadEdit: any = null;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaPaga, error: null }),
              maybeSingle: vi.fn().mockResolvedValue({ data: contaPaga, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadEdit = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action: Tenta editar conta que já está paga passando valorEstimado = true
    const res = await FinContasPagarService.editarConta({
      contaId: 'conta-ja-paga-7356',
      modoCascata: 'apenas_esta',
      valorNominal: 7356.67,
      valorEstimado: true,
      usuarioId: 'admin-uuid-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(payloadEdit).toBeDefined();
    expect(payloadEdit.valor_estimado).toBe(false);
  });

  it('deve barrar estorno de pagamento se o usuário não for Administrador (RBAC)', async () => {
    // Setup
    const contaId = 'conta-paga-123';
    const roleConsultor = 'consultor';

    // Action
    const res = await FinContasPagarService.estornarBaixa(
      contaId,
      roleConsultor,
      'consultor-id',
      'Tentativa não autorizada de estorno'
    );

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.erro).toContain('Apenas administradores');
  });

  it('deve permitir estorno de pagamento quando executado por Administrador revertendo status para pendente', async () => {
    // Setup
    const contaPaga = {
      id: 'conta-paga-456',
      status: 'pago',
      valor_nominal: 1200.00,
      valor_pago: 1200.00,
      observacoes: 'Pago no dia correto'
    };

    let payloadUpdate: any = null;

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaPaga, error: null })
            })
          }),
          update: vi.fn().mockImplementation((payload) => {
            payloadUpdate = payload;
            return {
              eq: vi.fn().mockResolvedValue({ error: null })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.estornarBaixa(
      'conta-paga-456',
      'admin',
      'admin-id-1',
      'Erro no lançamento bancário',
      'Super Admin'
    );

    // Assert
    expect(res.sucesso).toBe(true);
    expect(payloadUpdate.status).toBe('pendente');
    expect(payloadUpdate.data_pagamento).toBeNull();
    expect(payloadUpdate.valor_pago).toBe(0.00);
    expect(payloadUpdate.baixado_por).toBeNull();
    expect(payloadUpdate.observacoes).toContain('[ESTORNO');
    expect(payloadUpdate.observacoes).toContain('Erro no lançamento bancário');
  });

  it('deve bloquear baixa de pagamento quando nenhuma conta bancária for informada nem existir previamente no título', async () => {
    // Setup
    const contaSemBanco = {
      id: 'conta-sem-banco-1',
      valor_nominal: 500.00,
      conta_bancaria_id: null,
      status: 'pendente'
    };

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaSemBanco, error: null })
            })
          })
        } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-sem-banco-1',
      dataPagamento: '2026-11-25',
      valorPagoTotal: 500.00,
      usuarioId: 'admin-uuid-1'
    });

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.erro).toContain('Selecione a conta bancária de saída');
  });

  it('deve impedir a remoção da conta bancária ao editar um título que já está com status pago', async () => {
    // Setup
    const contaPaga = {
      id: 'conta-paga-banco-1',
      valor_nominal: 1500.00,
      status: 'pago',
      conta_bancaria_id: 'banco-itau-1',
      data_vencimento: '2026-11-20'
    };

    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: contaPaga, error: null })
            })
          })
        } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.editarConta({
      contaId: 'conta-paga-banco-1',
      contaBancariaId: '',
      usuarioId: 'admin-uuid-1'
    });

    // Assert
    expect(res.sucesso).toBe(false);
    expect(res.erro).toContain('Não é permitido remover a conta bancária de um título já pago');
  });

  it('obterDataReferenciaConta deve usar data_pagamento para títulos pagos e data de vencimento para não pagos', () => {
    // Setup
    const contaPaga = {
      id: 'c-paga',
      status: 'pago',
      data_pagamento: '2026-11-12T10:30:00Z',
      data_vencimento: '2026-10-28',
      data_vencimento_operacional: '2026-10-28'
    } as any;
    const contaAtrasada = {
      id: 'c-atrasada',
      status: 'atrasado',
      data_pagamento: null,
      data_vencimento: '2026-10-15',
      data_vencimento_operacional: '2026-10-16'
    } as any;
    const contaPendente = {
      id: 'c-pendente',
      status: 'pendente',
      data_pagamento: null,
      data_vencimento: '2026-11-25'
    } as any;

    // Action
    const refPaga = FinContasPagarService.obterDataReferenciaConta(contaPaga);
    const refAtrasada = FinContasPagarService.obterDataReferenciaConta(contaAtrasada);
    const refPendente = FinContasPagarService.obterDataReferenciaConta(contaPendente);

    // Assert
    expect(refPaga).toBe('2026-11-12');
    expect(refAtrasada).toBe('2026-10-16');
    expect(refPendente).toBe('2026-11-25');
  });

  it('calcularCalendarioMensal deve alocar títulos pagos no dia do pagamento e não pagos no dia do vencimento', () => {
    // Setup
    const contas = [
      {
        id: 'c-1',
        status: 'pago',
        valor_nominal: 800,
        valor_pago: 800,
        data_pagamento: '2026-11-05',
        data_vencimento: '2026-10-30',
        data_vencimento_operacional: '2026-10-30'
      },
      {
        id: 'c-2',
        status: 'atrasado',
        valor_nominal: 300,
        valor_pago: 0,
        data_pagamento: null,
        data_vencimento: '2026-11-10',
        data_vencimento_operacional: '2026-11-10'
      },
      {
        id: 'c-3',
        status: 'pendente',
        valor_nominal: 450,
        valor_pago: 0,
        data_pagamento: null,
        data_vencimento: '2026-11-20',
        data_vencimento_operacional: '2026-11-20'
      }
    ] as any[];

    // Action
    const cal = FinContasPagarService.calcularCalendarioMensal(contas, 11, 2026);
    const dia5 = cal.dias.find(d => d.dia === 5);
    const dia10 = cal.dias.find(d => d.dia === 10);
    const dia20 = cal.dias.find(d => d.dia === 20);
    const dia30 = cal.dias.find(d => d.dia === 30);

    // Assert
    expect(dia5?.titulos.map(t => t.id)).toEqual(['c-1']);
    expect(dia5?.totalPago).toBe(800);
    expect(dia10?.titulos.map(t => t.id)).toEqual(['c-2']);
    expect(dia10?.qtdAtrasadas).toBe(1);
    expect(dia20?.titulos.map(t => t.id)).toEqual(['c-3']);
    expect(dia30?.titulos).toHaveLength(0);
  });

  it('listarContas com filtro mensal deve consultar via .or e manter título pago cuja data_pagamento caiu no mês filtrado', async () => {
    // Setup
    const registrosBanco = [
      {
        id: 'pago-mes-atual-venc-anterior',
        status: 'pago',
        valor_nominal: 1000,
        data_vencimento: '2026-10-25',
        data_vencimento_operacional: '2026-10-26',
        data_pagamento: '2026-11-04',
        fornecedor_nome: 'Fornecedor X'
      },
      {
        id: 'pago-mes-anterior-venc-atual',
        status: 'pago',
        valor_nominal: 500,
        data_vencimento: '2026-11-02',
        data_vencimento_operacional: '2026-11-02',
        data_pagamento: '2026-10-31',
        fornecedor_nome: 'Fornecedor Y'
      }
    ];

    let orExprRecebida = '';
    const mockChain: any = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      or: vi.fn().mockImplementation((expr: string) => {
        orExprRecebida = expr;
        return mockChain;
      }),
      then: (resolve: any) => resolve({ data: registrosBanco, error: null })
    };

    vi.mocked(supabase.from).mockReturnValue(mockChain);

    // Action
    const resultado = await FinContasPagarService.listarContas({ periodoTipo: 'mes', mes: 11, ano: 2026, status: 'todos' });

    // Assert
    expect(orExprRecebida).toContain('data_pagamento.gte.2026-11-01');
    expect(orExprRecebida).toContain('data_vencimento.gte.2026-11-01');
    expect(resultado.map(c => c.id)).toEqual(['pago-mes-atual-venc-anterior']);
  });

  it('cadastrarConta parcelada no dia 31 deve ajustar fevereiro e meses de 30 dias sem transbordo de calendário', async () => {
    // Setup
    let insertsCapturados: any[] = [];
    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          insert: vi.fn().mockImplementation((payload: any[]) => {
            insertsCapturados = payload;
            return {
              select: vi.fn().mockResolvedValue({
                data: payload.map((_, i) => ({ id: `id-${i + 1}` })),
                error: null
              })
            };
          })
        } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.cadastrarConta({
      tipoCustoId: 'tc-1',
      categoriaId: 'cat-1',
      favorecido: 'Fornecedor Dia 31',
      descricao: 'Contrato Mensal',
      valorNominal: 1000,
      dataVencimento: '2026-01-31',
      tipoLancamento: 'parcelado',
      totalParcelas: 4,
      criadoPorId: 'admin-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(insertsCapturados.map(i => i.data_vencimento)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30'
    ]);
  });

  it('baixarConta parcial deve propagar fornecedor_id, forma_pagamento e contrato_recorrente_id para o saldo residual', async () => {
    // Setup
    const contaOriginal = {
      id: 'conta-parcial-1',
      tipo_custo_id: 'tc-1',
      categoria_id: 'cat-1',
      subcategoria_id: null,
      conta_bancaria_id: 'banco-santander',
      viagem_id: 'viagem-99',
      fornecedor_id: 'forn-abc',
      contrato_recorrente_id: 'contrato-xyz',
      forma_pagamento: 'pix',
      favorecido: 'Operadora ABC',
      descricao: 'Repasse Hotel',
      valor_nominal: 1000,
      data_vencimento: '2026-11-25',
      data_vencimento_operacional: '2026-11-25',
      parcela_numero: 1,
      parcela_total: 2,
      status: 'pendente'
    };

    let insertResidual: any = null;
    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaOriginal, error: null })
            })
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null })
          }),
          insert: vi.fn().mockImplementation((payload: any) => {
            insertResidual = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'residual-1' }, error: null })
              })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-parcial-1',
      dataPagamento: '2026-11-25',
      contaBancariaId: 'banco-santander',
      formaPagamento: 'transferencia',
      valorPagoTotal: 600,
      usuarioId: 'admin-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect(res.residualGeradoId).toBe('residual-1');
    expect(insertResidual.valor_nominal).toBe(400);
    expect(insertResidual.fornecedor_id).toBe('forn-abc');
    expect(insertResidual.contrato_recorrente_id).toBe('contrato-xyz');
    expect(insertResidual.forma_pagamento).toBe('transferencia');
    expect(insertResidual.conta_bancaria_id).toBe('banco-santander');
  });

  it('avaliarAlertaViagemVinculada deve classificar viagem cancelada como bloqueio, sem data_financeiro como atencao e quitada como ok', () => {
    // Setup
    const contaCancelada = {
      id: 'c1',
      viagem_id: 'v1',
      viagem: { id: 'v1', destino: 'Cancún', status: 'cancelada', codigo_localizador: 'LOC123', data_financeiro: '2026-11-01' }
    } as any;
    const contaPendenteFin = {
      id: 'c2',
      viagem_id: 'v2',
      viagem: { id: 'v2', destino: 'Paris', status: 'confirmada', codigo_localizador: 'LOC456', data_financeiro: null }
    } as any;
    const contaQuitada = {
      id: 'c3',
      viagem_id: 'v3',
      viagem: { id: 'v3', destino: 'Orlando', status: 'confirmada', codigo_localizador: 'LOC789', data_financeiro: '2026-11-10' }
    } as any;

    // Action
    const alertaCancelada = FinContasPagarService.avaliarAlertaViagemVinculada(contaCancelada);
    const alertaPendente = FinContasPagarService.avaliarAlertaViagemVinculada(contaPendenteFin);
    const alertaQuitada = FinContasPagarService.avaliarAlertaViagemVinculada(contaQuitada);

    // Assert
    expect(alertaCancelada?.nivel).toBe('bloqueio');
    expect(alertaPendente?.nivel).toBe('atencao');
    expect(alertaQuitada?.nivel).toBe('ok');
  });

  it('baixarConta parcial não deve enviar fornecedor_id no insert residual quando a conta do banco não possuir essa coluna', async () => {
    // Setup
    const contaSchemaReal = {
      id: 'conta-real-1',
      tipo_custo_id: 'tc-1',
      categoria_id: 'cat-1',
      subcategoria_id: null,
      conta_bancaria_id: 'banco-santander',
      viagem_id: null,
      contrato_recorrente_id: null,
      forma_pagamento: 'pix',
      favorecido: 'Cia Aérea',
      descricao: 'Bilhete',
      valor_nominal: 500,
      data_vencimento: '2026-11-28',
      data_vencimento_operacional: '2026-11-28',
      parcela_numero: 1,
      parcela_total: 1,
      status: 'pendente'
    };

    let insertResidual: any = null;
    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      if (tabela === 'fin_contas_pagar') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: contaSchemaReal, error: null })
            })
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null })
          }),
          insert: vi.fn().mockImplementation((payload: any) => {
            insertResidual = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'residual-real-1' }, error: null })
              })
            };
          })
        } as any;
      }
      if (tabela === 'fin_auditoria') {
        return { insert: vi.fn().mockResolvedValue({ error: null }) } as any;
      }
      return {} as any;
    });

    // Action
    const res = await FinContasPagarService.baixarConta({
      contaId: 'conta-real-1',
      dataPagamento: '2026-11-28',
      contaBancariaId: 'banco-santander',
      valorPagoTotal: 200,
      usuarioId: 'admin-1'
    });

    // Assert
    expect(res.sucesso).toBe(true);
    expect('fornecedor_id' in insertResidual).toBe(false);
    expect(insertResidual.valor_nominal).toBe(300);
  });

  it('listarContas com filtro mensal e buscaGeral não deve sobrescrever a cláusula .or de datas', async () => {
    // Setup
    const orCalls: string[] = [];
    const registros = [
      {
        id: 'c-match',
        status: 'pendente',
        favorecido: 'Hotel Copacabana',
        descricao: 'Hospedagem',
        data_vencimento: '2026-11-15',
        data_vencimento_operacional: '2026-11-15',
        valor_nominal: 1200
      },
      {
        id: 'c-outro',
        status: 'pendente',
        favorecido: 'Outra Empresa',
        descricao: 'Taxa',
        data_vencimento: '2026-11-16',
        data_vencimento_operacional: '2026-11-16',
        valor_nominal: 300
      }
    ];
    const mockChain: any = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      or: vi.fn().mockImplementation((expr: string) => {
        orCalls.push(expr);
        return mockChain;
      }),
      then: (resolve: any) => resolve({ data: registros, error: null })
    };
    vi.mocked(supabase.from).mockReturnValue(mockChain);

    // Action
    const res = await FinContasPagarService.listarContas({
      periodoTipo: 'mes',
      mes: 11,
      ano: 2026,
      status: 'todos',
      buscaGeral: 'copacabana'
    });

    // Assert
    expect(orCalls).toHaveLength(1);
    expect(orCalls[0]).toContain('data_pagamento.gte.2026-11-01');
    expect(res.map(c => c.id)).toEqual(['c-match']);
  });
});



