import { escapeHtml } from '../utils/textHelper';

export class ClaudiaPresentationPage {
  private container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public init(): void {
    document.documentElement.classList.add('dark');
    document.body.style.backgroundColor = '#0b0f19';
    document.body.style.color = '#f8fafc';
    document.title = 'PaxFlow Claudia™ — A Nova Inteligência Comercial da Agência';
    this.render();
    this.setupEventListeners();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-[#0b0f19] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
        
        <!-- Navigation Header -->
        <header class="sticky top-0 z-50 bg-[#0b0f19]/80 backdrop-blur-xl border-b border-slate-800/80 px-6 py-4">
          <div class="max-w-7xl mx-auto flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-sky-400 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white font-black text-xl">
                C
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-black text-lg text-white tracking-tight">PaxFlow</span>
                  <span class="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Claudia™ AI</span>
                </div>
                <p class="text-[11px] text-slate-400 font-medium">Apresentação Estratégica para Diretoria & Sócios</p>
              </div>
            </div>

            <div class="flex items-center gap-3">
              <a href="#/login" class="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-xl transition">
                Acessar PaxFlow
              </a>
              <button id="btn-print-presentation" class="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg shadow-indigo-600/20 transition flex items-center gap-2">
                <span>Imprimir / Salvar PDF</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Hero Section -->
        <section class="relative pt-20 pb-16 px-6 overflow-hidden">
          <div class="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(99,102,241,0.25),rgba(255,255,255,0))]"></div>
          
          <div class="max-w-5xl mx-auto text-center relative z-10 space-y-6">
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-bold tracking-wide">
              <span>✨ Nova Oportunidade Tecnológica</span>
              <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span>
              <span>100% Integrada ao Digisac e Instagram</span>
            </div>

            <h1 class="text-4xl sm:text-6xl font-black text-white tracking-tight leading-[1.1]">
              Conheça a <span class="bg-gradient-to-r from-indigo-400 via-sky-300 to-indigo-200 bg-clip-text text-transparent">Claudia</span>.<br/>
              A Concierge de Vendas que Trabalha 24/7 para a Sua Agência.
            </h1>

            <p class="text-base sm:text-xl text-slate-300 max-w-3xl mx-auto font-normal leading-relaxed">
              Transforme comentários do Instagram e mensagens soltas de WhatsApp em <strong>orçamentos qualificados no PaxFlow</strong>. O vendedor humano entra em cena apenas com os dados essenciais prontos para fechar.
            </p>

            <!-- KPI Summary Cards -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 pt-10 text-left">
              <div class="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
                <span class="text-2xl">⚡</span>
                <div class="text-2xl font-black text-white mt-2">Menos de 3s</div>
                <div class="text-xs text-slate-400 font-medium">Tempo de resposta inicial dia e noite</div>
              </div>
              <div class="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
                <span class="text-2xl">🎯</span>
                <div class="text-2xl font-black text-emerald-400 mt-2">Zero Curiosos</div>
                <div class="text-xs text-slate-400 font-medium">Filtra contatos vazios antes da equipe</div>
              </div>
              <div class="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
                <span class="text-2xl">🤝</span>
                <div class="text-2xl font-black text-indigo-400 mt-2">Sem Troca de App</div>
                <div class="text-xs text-slate-400 font-medium">Vendedor atende no Digisac atual</div>
              </div>
              <div class="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
                <span class="text-2xl">💰</span>
                <div class="text-2xl font-black text-amber-300 mt-2">R$ 2,40</div>
                <div class="text-xs text-slate-400 font-medium">Por lead qualificado e entregue</div>
              </div>
            </div>
          </div>
        </section>

        <!-- O Problema Real vs A Solução -->
        <section class="py-16 px-6 border-t border-slate-850 bg-slate-950/40">
          <div class="max-w-6xl mx-auto space-y-12">
            <div class="text-center max-w-3xl mx-auto">
              <h2 class="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Diagnóstico Atual</h2>
              <p class="text-2xl sm:text-3xl font-black text-white">Por que o modelo atual drena o tempo dos vendedores?</p>
            </div>

            <div class="grid md:grid-cols-2 gap-8">
              <!-- Hoje -->
              <div class="bg-rose-950/20 border border-rose-900/40 rounded-3xl p-8 space-y-6">
                <div class="flex items-center gap-3">
                  <span class="h-9 w-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">✕</span>
                  <h3 class="text-xl font-bold text-white">O Modelo Atual (Manual)</h3>
                </div>
                <ul class="space-y-4 text-sm text-slate-300">
                  <li class="flex items-start gap-3">
                    <span class="text-rose-400 mt-0.5">•</span>
                    <span>O cliente comenta "preço" no Instagram ou manda "oi" no WhatsApp. Alguém tem que parar o que está fazendo para responder o básico.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-400 mt-0.5">•</span>
                    <span>Consultores perdem horas interrogando curiosos que sequer sabem quando vão viajar ou somem na segunda pergunta.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-400 mt-0.5">•</span>
                    <span>Leads que chegam à noite ou finais de semana esfriam por falta de acolhimento rápido, e fecham com outra agência.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-400 mt-0.5">•</span>
                    <span>Vendedores precisam cadastrar manualmente nome, telefone e destino no PaxFlow, gerando atrito e esquecimento.</span>
                  </li>
                </ul>
              </div>

              <!-- Com a Claudia -->
              <div class="bg-emerald-950/20 border border-emerald-900/40 rounded-3xl p-8 space-y-6">
                <div class="flex items-center gap-3">
                  <span class="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">✓</span>
                  <h3 class="text-xl font-bold text-white">Com a Claudia (PaxFlow)</h3>
                </div>
                <ul class="space-y-4 text-sm text-slate-300">
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-400 mt-0.5">•</span>
                    <span>A Claudia acolhe o cliente em 3 segundos, seja 14h da tarde ou 23h do domingo, com tom educado e profissional.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-400 mt-0.5">•</span>
                    <span>Conduz uma conversa natural e amigável colhendo Nome, Destino, Período e Passageiros (inclusive ouvindo áudios).</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-400 mt-0.5">•</span>
                    <span>Cadastra o cliente em <code>clientes</code> e cria o orçamento no Kanban de <code>orcamentos</code> automaticamente.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-400 mt-0.5">•</span>
                    <span>Transfere o ticket no Digisac diretamente para a fila dos vendedores com um resumo pronto de fechamento.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Como Funciona na Prática (O Fluxo em 4 Etapas) -->
        <section class="py-20 px-6">
          <div class="max-w-6xl mx-auto space-y-14">
            <div class="text-center max-w-3xl mx-auto">
              <h2 class="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Engenharia do Fluxo</h2>
              <p class="text-3xl font-black text-white">Como a Claudia trabalha passo a passo?</p>
            </div>

            <div class="grid md:grid-cols-4 gap-6">
              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
                <div class="text-3xl font-black text-indigo-500/40">01</div>
                <h3 class="text-lg font-bold text-white">1. Recepção Invisível</h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  O cliente manda mensagem no WhatsApp (via Digisac) ou comenta no Instagram. A Claudia recebe o webhook e responde na hora pelo próprio canal.
                </p>
                <div class="p-3 bg-slate-950 rounded-xl text-[11px] text-slate-300 border border-slate-800 font-mono">
                  "Olá! Sou a Claudia da agência! ✈️ Quantas pessoas vão com você?"
                </div>
              </div>

              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
                <div class="text-3xl font-black text-indigo-500/40">02</div>
                <h3 class="text-lg font-bold text-white">2. Qualificação com IA</h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  A IA lê textos e transcreve áudios do cliente, extraindo semântica progressiva: Destino, Mês/Ano e Passageiros, sem nunca inventar preços.
                </p>
                <div class="p-3 bg-slate-950 rounded-xl text-[11px] text-slate-300 border border-slate-800 font-mono">
                  { destino: "Cancun", periodo: "Julho", adultos: 2, criancas: 1 }
                </div>
              </div>

              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
                <div class="text-3xl font-black text-indigo-500/40">03</div>
                <h3 class="text-lg font-bold text-white">3. Injeção no PaxFlow</h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  Qualificado! O cliente é salvo no banco, um card surge no funil de Orçamentos e um rascunho de proposta é sugerido no PaxFlow Studio™.
                </p>
                <div class="p-3 bg-slate-950 rounded-xl text-[11px] text-emerald-400 border border-emerald-950 font-bold">
                  Card criado: "Carlos Silva - Cancun (Julho)"
                </div>
              </div>

              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 relative">
                <div class="text-3xl font-black text-indigo-500/40">04</div>
                <h3 class="text-lg font-bold text-white">4. Handoff no Digisac</h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  A Claudia pausa o atendimento e move o ticket no Digisac para a fila de Vendas. O vendedor assume e fecha pelo WhatsApp normalmente.
                </p>
                <div class="p-3 bg-slate-950 rounded-xl text-[11px] text-indigo-300 border border-slate-800 font-mono">
                  "O Rafael vai te chamar agora mesmo com as cotações!"
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Possibilidades e Evolução Ponto por Ponto -->
        <section class="py-16 px-6 bg-slate-950/60 border-t border-slate-850">
          <div class="max-w-6xl mx-auto space-y-12">
            <div class="text-center max-w-3xl mx-auto">
              <h2 class="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Roadmap Estratégico</h2>
              <p class="text-3xl font-black text-white">Como a Claudia pode evoluir ponto por ponto?</p>
            </div>

            <div class="grid md:grid-cols-3 gap-6">
              <!-- Etapa 1 -->
              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-500/10 text-indigo-400 font-bold text-[10px] uppercase tracking-wider">
                  Fase 1 — Inicial
                </div>
                <h3 class="text-lg font-bold text-white">Triagem Atenta e Cadastro Automático</h3>
                <ul class="text-xs text-slate-300 space-y-2.5">
                  <li class="flex items-start gap-2"><span>✔</span> Acolhimento 24/7 de WhatsApp e Instagram.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Transcrição e entendimento de áudios no WhatsApp.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Criação automática de Cliente e Orçamento.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Transferência de fila transparente no Digisac.</li>
                </ul>
              </div>

              <!-- Etapa 2 -->
              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/10 text-sky-400 font-bold text-[10px] uppercase tracking-wider">
                  Fase 2 — Inteligência Comercial
                </div>
                <h3 class="text-lg font-bold text-white">Cheat Sheet & Risk Score Pré-Venda</h3>
                <ul class="text-xs text-slate-300 space-y-2.5">
                  <li class="flex items-start gap-2"><span>✔</span> Detecção de sensibilidade a preço e ocasião (Lua de Mel, Família).</li>
                  <li class="flex items-start gap-2"><span>✔</span> Alerta de Visto e Passaporte na triagem (PaxFlow Risk Score™).</li>
                  <li class="flex items-start gap-2"><span>✔</span> Separação automática de múltiplos destinos em cards dedicados.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Pré-geração de rascunho de proposta no PaxFlow Studio™.</li>
                </ul>
              </div>

              <!-- Etapa 3 -->
              <div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 font-bold text-[10px] uppercase tracking-wider">
                  Fase 3 — Recuperação e Recompra
                </div>
                <h3 class="text-lg font-bold text-white">Follow-Up de Orçamentos e Reativação</h3>
                <ul class="text-xs text-slate-300 space-y-2.5">
                  <li class="flex items-start gap-2"><span>✔</span> Claudia manda lembrete gentil após 48h de proposta sem resposta.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Reconhecimento de clientes antigos com direcionamento ao consultor original.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Integração com o Next Trip Engine™ para reengajamento pós-viagem.</li>
                  <li class="flex items-start gap-2"><span>✔</span> Painel executivo de ROI cruzando anúncios com faturamento.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Estimativa Realista de Custos e Sustentação -->
        <section class="py-16 px-6">
          <div class="max-w-5xl mx-auto space-y-10">
            <div class="text-center max-w-2xl mx-auto">
              <h2 class="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Transparência Financeira</h2>
              <p class="text-3xl font-black text-white">Quanto custa para rodar a Claudia?</p>
              <p class="text-sm text-slate-400 mt-2">Modelo sob medida por lead qualificado entregue: sem desperdício e com margem para sustentação e curadoria.</p>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider font-black border-b border-slate-800">
                  <tr>
                    <th class="p-5">Componente</th>
                    <th class="p-5">O que contempla</th>
                    <th class="p-5 text-right">Volume (~50 a 100 leads qualificados/mês)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800 text-slate-300">
                  <tr>
                    <td class="p-5 font-bold text-white">WhatsApp Oficial (via Digisac)</td>
                    <td class="p-5 text-xs text-slate-400">Tráfego de mensagens pela API do Digisac que a agência já contrata mensalmente</td>
                    <td class="p-5 text-right font-black text-emerald-400">R$ 0,00 (Já contratado)</td>
                  </tr>
                  <tr>
                    <td class="p-5 font-bold text-white">Instagram Graph API</td>
                    <td class="p-5 text-xs text-slate-400">Cota oficial gratuita da Meta para atendimento a clientes</td>
                    <td class="p-5 text-right font-black text-emerald-400">R$ 0,00</td>
                  </tr>
                  <tr>
                    <td class="p-5 font-bold text-white">Infraestrutura Backend (Supabase)</td>
                    <td class="p-5 text-xs text-slate-400">Funções Edge e banco relacional no plano ativo do PaxFlow</td>
                    <td class="p-5 text-right font-black text-emerald-400">R$ 0,00 (Incluso)</td>
                  </tr>
                  <tr>
                    <td class="p-5 font-bold text-white">Claudia: IA, Curadoria & Sustentação</td>
                    <td class="p-5 text-xs text-slate-400">
                      <strong>R$ 2,40 por lead qualificado entregue pronto</strong><br/>
                      <span class="text-slate-500">Inclui consumo de tokens de IA (áudios e textos), calibração contínua de prompts, monitoramento de webhooks e garantia de estabilidade técnica.</span>
                    </td>
                    <td class="p-5 text-right font-black text-amber-300">~R$ 120,00 a R$ 240,00 /mês</td>
                  </tr>
                  <tr class="bg-indigo-950/20 font-bold text-white border-t-2 border-indigo-500/30">
                    <td class="p-5 text-base">INVESTIMENTO MENSAL ESTIMADO</td>
                    <td class="p-5 text-xs text-indigo-300">
                      Comparação: Plataformas de bot cobram R$ 400 a R$ 800 fixos e ainda exigem trabalho manual para cadastrar no PaxFlow.
                    </td>
                    <td class="p-5 text-right text-xl font-black text-indigo-300">~R$ 120,00 a R$ 240,00 /mês</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Box explicativo de ROI -->
            <div class="bg-indigo-950/30 border border-indigo-500/30 rounded-2xl p-6 text-sm text-slate-300 flex items-start gap-4">
              <span class="text-3xl">💡</span>
              <div class="space-y-1">
                <div class="font-black text-white text-base">O Raciocínio de Retorno sobre Investimento (ROI)</div>
                <p class="text-xs text-slate-400 leading-relaxed">
                  No tráfego pago (Google e Meta Ads), a agência investe entre R$ 20 e R$ 50 para gerar um clique que muitas vezes é um curioso descompromissado. Ter a Claudia acolhendo, filtrando curiosos e entregando um lead <strong>com nome, destino, período, passageiros e cadastro no PaxFlow por R$ 2,40</strong> significa que uma única venda de pacote fechada no mês (comissão média de R$ 800 a R$ 1.500) paga a operação da Claudia pelo ano inteiro.
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Prós e Contras Transparentes -->
        <section class="py-16 px-6 bg-slate-950/40 border-t border-slate-850">
          <div class="max-w-6xl mx-auto space-y-12">
            <div class="text-center max-w-2xl mx-auto">
              <h2 class="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">Visão Crítica e Realista</h2>
              <p class="text-3xl font-black text-white">Prós e Contras da Implantação</p>
            </div>

            <div class="grid md:grid-cols-2 gap-8">
              <!-- Prós -->
              <div class="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 space-y-5">
                <div class="flex items-center gap-3">
                  <span class="text-emerald-400 font-bold text-xl">👍</span>
                  <h3 class="text-xl font-bold text-white">Principais Vantagens</h3>
                </div>
                <ul class="text-sm text-slate-300 space-y-3">
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-400 font-bold">1.</span>
                    <span><strong>Aumento de Conversão por Velocidade</strong>: Nenhum cliente espera minutos ou horas para ter o primeiro retorno; a agência responde instantaneamente.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-400 font-bold">2.</span>
                    <span><strong>Foco Total da Equipe em Fechar</strong>: Vendedores deixam de ser "digitadores de dados" e passam a negociar apenas com quem tem data e passageiros definidos.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-400 font-bold">3.</span>
                    <span><strong>Soberania e Privacidade (LGPD)</strong>: Nenhum dado de cliente é vendido ou armazenado em plataformas de terceiros. Fica tudo no Supabase da agência.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-400 font-bold">4.</span>
                    <span><strong>Fidelização de Clientes Históricos</strong>: A Claudia reconhece quem já viajou com a agência e devolve o contato com prioridade para o mesmo consultor.</span>
                  </li>
                </ul>
              </div>

              <!-- Contras e Cuidados -->
              <div class="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 space-y-5">
                <div class="flex items-center gap-3">
                  <span class="text-amber-400 font-bold text-xl">⚠️</span>
                  <h3 class="text-xl font-bold text-white">Cuidados e Limitações</h3>
                </div>
                <ul class="text-sm text-slate-300 space-y-3">
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-400 font-bold">1.</span>
                    <span><strong>Não Substitui o Vendedor Humano</strong>: A Claudia NÃO cota passagens nem calcula comissões em tempo real. O papel dela é ser a recepcionista perfeita, e não o agente de viagens.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-400 font-bold">2.</span>
                    <span><strong>Dependência da Estabilidade das APIs</strong>: Se a Meta ou o Digisac passarem por instabilidade pontual, a triagem temporariamente volta a ser atendida diretamente pelos humanos.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-400 font-bold">3.</span>
                    <span><strong>Necessidade de Curadoria Inicial</strong>: Nas primeiras duas semanas, a diretoria deve acompanhar algumas transcrições para calibrar eventuais gírias ou ajustes no tom de voz da Claudia.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-400 font-bold">4.</span>
                    <span><strong>Disciplina de SLA dos Consultores</strong>: Não adianta a Claudia qualificar o lead em 2 minutos se o vendedor humano demorar 4 horas para responder no Digisac após o transfer.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Conclusão e Próximo Passo -->
        <section class="py-20 px-6 text-center">
          <div class="max-w-3xl mx-auto space-y-6">
            <h2 class="text-3xl font-black text-white">O que precisamos para ligar a Claudia?</h2>
            <p class="text-slate-300 text-sm leading-relaxed">
              Toda a documentação técnica já está pronta nos documentos <code>01_pre_requisitos_automacao_meta.md</code> e <code>02_plano_diretor_triagem_autonoma.md</code>. Com o aval da diretoria e a geração do Token de API no Digisac, podemos colocar a Claudia em teste piloto em <strong>menos de 2 semanas</strong>.
            </p>
            <div class="pt-4 flex flex-wrap items-center justify-center gap-4">
              <a href="#/login" class="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 font-black text-sm text-white shadow-xl shadow-indigo-600/25 transition">
                Voltar ao PaxFlow
              </a>
              <button onclick="window.scrollTo({ top: 0, behavior: 'smooth' })" class="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 font-bold text-sm text-slate-300 transition">
                Voltar ao Topo
              </button>
            </div>
          </div>
        </section>

        <!-- Footer -->
        <footer class="py-8 px-6 border-t border-slate-900 text-center text-xs text-slate-500">
          PaxFlow Claudia™ — Desenvolvido com exclusividade para o ecossistema PaxFlow. © 2026.
        </footer>
      </div>
    `;
  }

  private setupEventListeners(): void {
    document.getElementById('btn-print-presentation')?.addEventListener('click', () => {
      window.print();
    });
  }
}
