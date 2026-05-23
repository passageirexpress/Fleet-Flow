import { useState } from 'react';
import { Target, Landmark, Coins, TrendingUp, Compass, CheckCircle } from 'lucide-react';

export default function StrategyHub() {
  const [activeTab, setActiveTab] = useState<'roadmap' | 'monetization' | 'regulations' | 'taxes'>('roadmap');

  const roadmapPhases = [
    {
      quarter: 'Fase 1: Consolidação Portugal (Agora - Mês 3)',
      title: 'Plataforma TVDE Completa',
      items: [
        'Integração profunda dos parsers de relatórios de motorista da Uber CSV e Bolt CSV.',
        'Contratos de prestação de serviços ajustados com a legislação Lei n.º 45/2018 PT.',
        'Módulo financeiro de repasses automáticos com cálculo automático de retenção fiscal.',
        'Lançamento do aplicativo simulador do motorista para acompanhamento transparente.'
      ],
      status: 'Current'
    },
    {
      quarter: 'Fase 2: Expansão p/ Espanha (Mês 4 - Mês 8)',
      title: 'Adequação VTC Espanha',
      items: [
        'Suporte à gestão de licenças VTC regionais (AMB Barcelona, Madrid).',
        'Integração de pagamentos SEPA em lotes para bancos espanhóis.',
        'Tradução completa e conformidade fiscal (modelo de impostos espanhol IVA + regime autónomos).',
        'Parceria estratégica com seguradoras espanholas de frotas de transporte.'
      ],
      status: 'Plan'
    },
    {
      quarter: 'Fase 3: Expansão p/ França (Mês 9 - Mês 12)',
      title: 'Adequação VTC França',
      items: [
        'Validação automática da Carte Professionnelle VTC emitida pela DRIE de Paris.',
        'Parser dos CSVs franceses com suporte ao IVA de 10% de transporte coletivo.',
        'Adesão à previdência francesa (URSSAF) com dedução em folha para subcontratados.',
        'Dashboard multiempresa com consolidação para holdings transfronteiriças.'
      ],
      status: 'Plan'
    }
  ];

  const monetizationPlans = [
    {
      name: 'Starter Frota',
      price: '€19',
      interval: 'mês',
      bestFor: 'Pequenos frotistas (até 3 carros)',
      features: [
        'Upload ilimitado de CSV Uber/Bolt',
        'Até 3 motoristas ativos',
        'Relatórios de repasses básicos',
        'Alertas documentais simples'
      ]
    },
    {
      name: 'Pro Operator TVDE/VTC',
      price: '€79',
      interval: 'mês',
      bestFor: 'Frotas em crescimento (até 20 carros)',
      features: [
        'Tudo do Starter',
        'Até 20 motoristas ativos',
        'Contratos digitais ilimitados',
        'Alertas instantâneos integrados',
        'Extratos consolidados em PDF'
      ],
      popular: true
    },
    {
      name: 'SaaS Enterprise / Holdings',
      price: '€199',
      interval: 'mês',
      bestFor: 'Grandes frotas multiempresa',
      features: [
        'Tudo do Pro mais:',
        'Carros e motoristas ilimitados',
        'Isolamento multiempresa e cambial',
        'Integração com cartões de combustível',
        'Gerente dedicado'
      ]
    }
  ];

  const regulationsByCountry = {
    PT: {
      title: 'Portugal (TVDE - Lei 45/2018)',
      points: [
        'Obrigatoriedade de licença de operador de TVDE concedida pelo IMT (válida por 5 anos).',
        'Formação certificada de 125h para motoristas e certificado de motorista TVDE.',
        'Carros com limite máximo de 10 anos de matrícula e uso obrigatório de dístico.',
        'Taxa de 5% de contribuição sobre comissão para a autoridade IMT.'
      ]
    },
    ES: {
      title: 'Espanha (VTC - Real Decreto 13/2018)',
      points: [
        'Proporção teórica limite de 1 licença VTC para cada 30 táxis citadinos.',
        'Gestão rígida de licenças em Barcelona, Madrid e outras Áreas Metropolitanas.',
        'Obrigatoriedade de pré-contratação com tempo mínimo de espera em certas municiplidades.',
        'Registo burocrático minucioso exigido pelas Finanças autónomas.'
      ]
    },
    FR: {
      title: 'França (VTC - Loi Grandguillaume)',
      points: [
        'Carte Professionnelle de VTC emitida exclusivamente sob certificação da DRIE.',
        'Inscrição periódica no Registo Nacional de Operadores de VTC (REVTC).',
        'Veículos limpos ou elétricos, com limite estrito de idade (ideal 6 anos).',
        'Conformidade com IVA de 10% para serviços nacionais de aluguer profissional.'
      ]
    }
  };

  const taxComplianceData = {
    PT: {
      title: 'Portugal',
      vat: 'IVA normal 6% (transporte de passageiros) / Isenção Art. 9º em alguns casos.',
      specificTax: 'Contribuição IMT de 5% cobrada sobre a percentagem da plataforma (ex: 5% sobre os 25% da Uber). Pagamento especial por conta IRC aplicável.',
      socialSecurity: 'Segurança Social: Taxa de 21,4% (entidade) sobre salários ou SS Trabalhadores Independentes. Relação contratual vs Recibos Verdes sob escrutínio rígido com a presunção de laboralidade.',
      alertLevel: 'warning'
    },
    ES: {
      title: 'Espanha',
      vat: 'IVA de 10% (transporte de viajantes). As faturas B2B retém e limitam a dedução do IVA da gasolina em 50%.',
      specificTax: 'Retenção na fonte do IRPF para motoristas "Autónomos" (normalmente 15% ou 7% nos novos).',
      socialSecurity: 'Cuota de Autónomos / RETA (~300€/mês base) ou Régimen General para frota assalariada (~31% para o empregador).',
      alertLevel: 'danger' // because of autonomous vs contracted strict rules
    },
    FR: {
      title: 'França',
      vat: 'IVA de 10% para transporte de passageiros VTC (TVA réduite). Gasolina (essence) pode reter 80% dedução, Diesel 100%.',
      specificTax: 'Contribution Économique Territoriale (CET) + CFE (Cotisation Foncière des Entreprises) aplicável aos operadores.',
      socialSecurity: 'URSSAF: Contribuições pesadas (~22% p/ Micro-entrepreneurs, pode chegar a ~45% sobre salário base de empregado).',
      alertLevel: 'warning'
    }
  };

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
      <div className="bg-slate-900 text-white p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <Compass className="w-4 h-4 text-blue-500" />
              <h2 className="text-xs font-bold tracking-tight">Hub Estratégico & Expansão de Negócio</h2>
            </div>
            <p className="text-slate-400 text-[10px]">
              Visão comercial unificada, estrutura tributária europeia e planos de escala TVDE/VTC.
            </p>
          </div>
          <div className="flex bg-slate-950 border border-slate-800 p-0.5 rounded self-start shrink-0">
            <button
              onClick={() => setActiveTab('roadmap')}
              className={`px-2 py-1 text-[10px] font-bold rounded-sm cursor-pointer transition-all ${
                activeTab === 'roadmap' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Roadmap Expansão
            </button>
            <button
              onClick={() => setActiveTab('monetization')}
              className={`px-2 py-1 text-[10px] font-bold rounded-sm cursor-pointer transition-all ${
                activeTab === 'monetization' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Preços SaaS
            </button>
            <button
              onClick={() => setActiveTab('regulations')}
              className={`px-2 py-1 text-[10px] font-bold rounded-sm cursor-pointer transition-all ${
                activeTab === 'regulations' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Regulamentações
            </button>
            <button
              onClick={() => setActiveTab('taxes')}
              className={`px-2 py-1 text-[10px] font-bold rounded-sm cursor-pointer transition-all ${
                activeTab === 'taxes' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Conformidade Fiscal
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {activeTab === 'roadmap' && (
          <div className="space-y-6 relative before:absolute before:inset-0 before:left-2 before:border-l before:border-slate-100 pb-2">
            {roadmapPhases.map((phase, idx) => (
              <div key={idx} className="relative pl-6">
                <div className={`absolute left-0.5 top-1 w-3 h-3 rounded-full border ${
                  phase.status === 'Current' ? 'bg-blue-600 border-white' : 'bg-slate-200 border-white'
                }`} />
                <div>
                  <span className="text-[8px] font-bold text-blue-600 block mb-0.5 uppercase tracking-wider">{phase.quarter}</span>
                  <h3 className="font-bold text-slate-900 text-xs mb-1">{phase.title}</h3>
                  <ul className="text-[10.5px] text-slate-500 space-y-1 pl-3 list-disc leading-relaxed">
                    {phase.items.map((item, itemIdx) => (
                      <li key={itemIdx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'monetization' && (
          <div className="space-y-4">
            <div className="p-3 rounded bg-blue-50/70 border border-blue-150 text-slate-800 text-[10.5px] leading-relaxed">
              💡 <strong>Regra de Cobrança Híbrida SaaS:</strong> A Fleet Flow Manage oferece cobrança justa mista: plano de entrada para o frotista principal acrescido de <strong>€1,50 por motorista operante verificado no fecho de lote semanal</strong>. O software escala linearmente ajudando o seu fluxo de caixa operatório.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {monetizationPlans.map((plan, idx) => (
                <div
                  key={idx}
                  className={`border rounded p-3 relative flex flex-col justify-between bg-white transition-all ${
                    plan.popular ? 'border-blue-600 shadow-xs' : 'border-slate-200'
                  }`}
                >
                  {plan.popular && (
                    <span className="absolute -top-2 right-4 bg-blue-600 text-white text-[8px] font-bold py-0.5 px-2 rounded-full uppercase tracking-wider">
                      Melhor Opção
                    </span>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-950 text-xs mb-0.5">{plan.name}</h3>
                    <p className="text-[9px] text-slate-400 mb-2 leading-none">{plan.bestFor}</p>

                    <div className="flex items-baseline gap-1 mb-3">
                      <span className="text-lg font-mono font-black text-slate-950">{plan.price}</span>
                      <span className="text-slate-400 text-[10px]">/{plan.interval}</span>
                    </div>

                    <ul className="space-y-1 text-[10.5px] text-slate-600 pt-2.5 border-t border-slate-100">
                      {plan.features.map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-1">
                          <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button className={`w-full mt-4 py-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                    plan.popular
                      ? 'bg-blue-600 hover:bg-slate-950 text-white'
                      : 'bg-slate-900 hover:bg-blue-600 text-white'
                  }`}>
                    Assinar Plano
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'regulations' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(regulationsByCountry).map(([code, reg], idx) => (
              <div key={idx} className="bg-slate-50 border border-slate-200 rounded p-3 space-y-2">
                <div className="flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <span className="bg-slate-900 text-white w-4 h-4 rounded text-[9px] font-bold font-mono flex items-center justify-center">
                    {code}
                  </span>
                  <h4 className="font-bold text-slate-900 text-[11px]">{reg.title}</h4>
                </div>
                <ul className="text-[10px] leading-relaxed text-slate-500 space-y-1.5">
                  {reg.points.map((pt, ptIdx) => (
                    <li key={ptIdx} className="relative pl-2.5 before:absolute before:left-0 before:top-1.5 before:w-1 before:h-1 before:bg-blue-500 before:rounded-full">
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'taxes' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(taxComplianceData).map(([code, data], idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded p-4 relative overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors">
                {data.alertLevel === 'danger' && (
                  <div className="absolute top-0 right-0 w-1.5 h-full bg-red-500" />
                )}
                {data.alertLevel === 'warning' && (
                  <div className="absolute top-0 right-0 w-1.5 h-full bg-amber-500" />
                )}
                
                <div>
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
                    <span className="bg-slate-900 text-white w-5 h-5 rounded text-[10px] font-bold font-mono flex items-center justify-center">
                      {code}
                    </span>
                    <h4 className="font-bold text-slate-950 text-xs">Conformidade {data.title}</h4>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Regime de IVA (VAT)</span>
                      <p className="text-[10px] text-slate-700 leading-relaxed font-medium bg-slate-50 p-1.5 rounded border border-slate-100">{data.vat}</p>
                    </div>
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Impostos Específicos TVDE/VTC</span>
                      <p className="text-[10px] text-slate-700 leading-relaxed bg-slate-50 p-1.5 rounded border border-slate-100">{data.specificTax}</p>
                    </div>
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Segurança Social / Contratação</span>
                      <p className="text-[10px] text-slate-700 leading-relaxed bg-slate-50 p-1.5 rounded border border-slate-100">{data.socialSecurity}</p>
                    </div>
                  </div>
                </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[9px]">
                      <span className="font-bold text-slate-500 flex items-center gap-1">
                          <CheckCircle className={`w-3 h-3 ${data.alertLevel === 'danger' ? 'text-red-500' : 'text-emerald-500'}`} />
                          Monitoramento Ativo
                      </span>
                      <div className="flex gap-2">
                        <button className="text-blue-600 font-bold hover:underline cursor-pointer">Exportar PDF</button>
                        <button className="text-blue-600 font-bold hover:underline cursor-pointer">Exportar CSV</button>
                      </div>
                  </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
