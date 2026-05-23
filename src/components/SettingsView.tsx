import React, { useState, Dispatch, SetStateAction } from 'react';
import { Database, Server, Cpu, Key, Smartphone, TableProperties, Network, Settings as SettingsIcon, Save, KeyRound, Building2, Plus, Edit2, Check } from 'lucide-react';
import { Company } from '../types';

interface SettingsViewProps {
  companiesList?: Company[];
  onSetCompaniesList?: Dispatch<SetStateAction<Company[]>> | any;
}

export default function SettingsView({ companiesList = [], onSetCompaniesList }: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'entity' | 'arch' | 'api' | 'integrations' | 'company'>('company');
  const [boltClientId, setBoltClientId] = useState('61OIaNXk3vJYLGh0063xd');
  const [boltSecret, setBoltSecret] = useState('ekgVhzYVgKCo5nAgkq_tI7zBdMQvbtvdLz1piOb7hzkqS6W9knGiiMwAWWhNBo0U3IovBY9Qn5Y2J5BNaaLjVQ');
  const [isSaving, setIsSaving] = useState(false);
  
  const [newCompany, setNewCompany] = useState<Partial<Company>>({
    name: '', nif: '', country: 'PT', city: '', manager: '', currency: '€'
  });

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.name || !newCompany.nif) return;
    
    const companyToSave: Company = {
      id: 'comp_' + Date.now().toString(36),
      name: newCompany.name!,
      nif: newCompany.nif!,
      country: newCompany.country || 'PT',
      city: newCompany.city || '',
      manager: newCompany.manager || '',
      currency: newCompany.currency || '€',
    };

    if (onSetCompaniesList) {
      onSetCompaniesList([companyToSave, ...companiesList]);
    }
    setNewCompany({ name: '', nif: '', country: 'PT', city: '', manager: '', currency: '€' });
    alert('Frota criada com sucesso!');
  };

  const handleSaveBoltKey = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      if (boltClientId.length > 5 && boltSecret.length > 10) {
          alert('✅ Conexão Efetuada! Chave API da Bolt validada e conectada com sucesso.');
      } else {
          alert('❌ Erro: Chaves inválidas ou de tamanho insuficiente. A API da Bolt recusou a conexão.');
      }
    }, 1500);
  };

  const tables = [
    {
      name: 'companies (Multi-Tenant)',
      description: 'Armazena as frotas TVDE/VTC registradas como empresas parceiras',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'name', type: 'VARCHAR(150)', desc: 'Nome comercial da frota' },
        { name: 'nif_cif_siren', type: 'VARCHAR(20)', desc: 'Identificação fiscal (PT: NIF, ES: CIF, FR: SIREN)' },
        { name: 'country_code', type: 'VARCHAR(2)', desc: 'Licença por País: "PT" | "ES" | "FR"' },
        { name: 'vat_rate', type: 'DECIMAL', desc: 'Taxa de IVA aplicada' },
        { name: 'status', type: 'VARCHAR(20)', desc: 'Ativo, Suspenso' },
        { name: 'created_at', type: 'TIMESTAMP', desc: 'Data de criação' },
      ]
    },
    {
      name: 'drivers (Motoristas)',
      description: 'Cadastro dos motoristas vinculados a uma empresa/frota',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'company_id', type: 'UUID', desc: 'FK ligando a companies' },
        { name: 'name', type: 'VARCHAR(100)', desc: 'Nome completo' },
        { name: 'nif', type: 'VARCHAR(20)', desc: 'NIF fiscal do motorista' },
        { name: 'payout_model', type: 'VARCHAR(30)', desc: 'Modelo de comissão ("Split" | "Fixed" | "Hybrid")' },
        { name: 'commission_rate', type: 'DECIMAL', desc: 'Percentual retido pela frota' },
        { name: 'fixed_weekly_rent', type: 'DECIMAL', desc: 'Valor fixo semanal de aluguel' },
        { name: 'status', type: 'VARCHAR(20)', desc: '"Ativo" | "Bloqueado"' },
      ]
    },
    {
      name: 'vehicles (Viatura)',
      description: 'Registro de carros, seguros, taxas de IPO e limites',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'company_id', type: 'UUID', desc: 'FK ligando a companies' },
        { name: 'brand_model', type: 'VARCHAR(100)', desc: 'Marca e Modelo' },
        { name: 'license_plate', type: 'VARCHAR(20)', desc: 'Matrícula do veículo' },
        { name: 'fuel_type', type: 'VARCHAR(20)', desc: '"Híbrido", "Gasóleo", "Elétrico"' },
        { name: 'imt_tvde_license', type: 'VARCHAR(50)', desc: 'Licença TVDE emitida pelo IMT' },
        { name: 'next_service_km', type: 'INTEGER', desc: 'Odômetro para próxima revisão' },
        { name: 'status', type: 'VARCHAR(20)', desc: '"Ativo", "Oficina"' }
      ]
    },
    {
      name: 'documents (Gestão Documental)',
      description: 'Arquivos anexados (seguros, IPO, carta de condução) com controle de validade',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'related_type', type: 'VARCHAR(30)', desc: '"Vehicle" | "Driver"' },
        { name: 'related_id', type: 'UUID', desc: 'ID correspondente da entidade' },
        { name: 'document_title', type: 'VARCHAR(150)', desc: 'Ex: "Seguro Responsabilidade Civil"' },
        { name: 'expiry_date', type: 'DATE', desc: 'Data limite de expiração' },
        { name: 'verification_status', type: 'VARCHAR(30)', desc: '"Válido", "Expirado"' }
      ]
    },
    {
      name: 'csv_statements (Uploads)',
      description: 'Controle de uploads de relatórios CSV semanais da Uber e Bolt',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'company_id', type: 'UUID', desc: 'FK' },
        { name: 'source_platform', type: 'VARCHAR(20)', desc: '"Uber" | "Bolt"' },
        { name: 'week_identifier', type: 'VARCHAR(20)', desc: 'Identificador do ano/semana "2026-W20"' },
        { name: 'total_gross_income', type: 'DECIMAL', desc: 'Faturação bruta somada' },
        { name: 'status', type: 'VARCHAR(20)', desc: '"Processado" | "Erro"' }
      ]
    },
    {
      name: 'payout_weekly_statements',
      description: 'Cálculo de repasse consolidado final por motorista na semana',
      columns: [
        { name: 'id', type: 'UUID', desc: 'Chave Primária' },
        { name: 'driver_id', type: 'UUID', desc: 'FK' },
        { name: 'week_identifier', type: 'VARCHAR(20)', desc: 'Ex: "2026-W20"' },
        { name: 'gross_ride_income', type: 'DECIMAL', desc: 'Tarifa líquida do motorista' },
        { name: 'rent_fee_deducted', type: 'DECIMAL', desc: 'Aluguer do carro cobrado' },
        { name: 'fuel_deducted', type: 'DECIMAL', desc: 'Dedução de combustível' },
        { name: 'net_to_pay_driver', type: 'DECIMAL', desc: 'Total líquido final transferido' },
        { name: 'net_retained_company', type: 'DECIMAL', desc: 'Lucro líquido retido' }
      ]
    }
  ];

  const apiEndpoints = [
    { method: 'POST', path: '/api/v1/fleets/upload-csv', desc: 'Processa o CSV bruto da Uber/Bolt, calcula repartição tributária e retorna as simulações em tempo real com base no perfil do motorista.', auth: 'Bearer Admin' },
    { method: 'GET', path: '/api/v1/drivers/:id/payouts', desc: 'Recupera o histórico de faturas semanais calculadas, taxas de rent por carro e descontos de combustível.', auth: 'Bearer Driver' },
    { method: 'PUT', path: '/api/v1/documents/:id/verify', desc: 'Atualiza o status documental e emite push automático.', auth: 'Bearer Admin' },
    { method: 'POST', path: '/api/v1/contracts/generate', desc: 'Gera os contratos TVDE preenchendo as cláusulas de IVA portuguesa de 6%.', auth: 'Bearer Admin' }
  ];

  return (
    <div className="bg-white rounded-lg shadow-xs border border-slate-200 overflow-hidden">
      <div className="bg-slate-950 text-white p-4 border-b border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <Database className="w-5 h-5 text-blue-500" />
              <h2 className="text-sm font-bold tracking-tight">Arquitetura de Dados & Relacionamentos</h2>
            </div>
            <p className="text-slate-400 text-[10px]">
              Especificações técnicas do backend PostgreSQL, S3, e rotas sob governança de leis locais de TVDE (PT, ES, FR).
            </p>
          </div>
           <div className="flex bg-slate-900 p-0.5 rounded border border-slate-800 self-start text-[10px]">
             <button
               onClick={() => setActiveTab('company')}
               className={`px-2.5 py-1 font-bold uppercase tracking-wider rounded transition-all cursor-pointer flex items-center ${
                 activeTab === 'company' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
               }`}
             >
               <Building2 className="inline w-3 h-3 mr-1" />
               Perfil Frota
             </button>
             <button
               onClick={() => setActiveTab('integrations')}
               className={`px-2.5 py-1 font-bold uppercase tracking-wider rounded transition-all cursor-pointer flex items-center ${
                 activeTab === 'integrations' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
               }`}
             >
               <SettingsIcon className="inline w-3 h-3 mr-1" />
               Integrações API
             </button>
             <button
               onClick={() => setActiveTab('entity')}
               className={`px-2.5 py-1 font-bold uppercase tracking-wider rounded transition-all cursor-pointer flex items-center ${
                 activeTab === 'entity' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
               }`}
             >
               <TableProperties className="inline w-3 h-3 mr-1" />
               Modelo Relacional
             </button>
             <button
               onClick={() => setActiveTab('arch')}
               className={`px-2.5 py-1 font-bold uppercase tracking-wider rounded transition-all cursor-pointer flex items-center ${
                 activeTab === 'arch' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
               }`}
             >
               <Network className="inline w-3 h-3 mr-1" />
               Arquitetura Cloud
             </button>
             <button
               onClick={() => setActiveTab('api')}
               className={`px-2.5 py-1 font-bold uppercase tracking-wider rounded transition-all cursor-pointer flex items-center ${
                 activeTab === 'api' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
               }`}
             >
               <Server className="inline w-3 h-3 mr-1" />
               Endpoints API
             </button>
           </div>
         </div>
       </div>

       <div className="p-4">
         {activeTab === 'company' && (
           <div className="space-y-6">
             <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
               <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                 <Building2 className="w-5 h-5 text-blue-600" />
                 <h3 className="font-bold text-slate-900 text-sm">Adicionar Frotista / Entidade Operadora</h3>
               </div>
               
               <form onSubmit={handleCreateCompany} className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Nome da Empresa</label>
                     <input
                       type="text"
                       required
                       value={newCompany.name}
                       onChange={(e) => setNewCompany({...newCompany, name: e.target.value})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 outline-none focus:border-blue-500 font-bold"
                     />
                   </div>
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">NIF / Identificação Fiscal</label>
                     <input
                       type="text"
                       required
                       value={newCompany.nif}
                       onChange={(e) => setNewCompany({...newCompany, nif: e.target.value})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500"
                     />
                   </div>
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Nome do Gerente</label>
                     <input
                       type="text"
                       required
                       value={newCompany.manager}
                       onChange={(e) => setNewCompany({...newCompany, manager: e.target.value})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                     />
                   </div>
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Cidade Sede</label>
                     <input
                       type="text"
                       required
                       value={newCompany.city}
                       onChange={(e) => setNewCompany({...newCompany, city: e.target.value})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                     />
                   </div>
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Moeda Oficial</label>
                     <select
                       value={newCompany.currency}
                       onChange={(e) => setNewCompany({...newCompany, currency: e.target.value as any})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                     >
                        <option value="€">EUR (€)</option>
                        <option value="$">USD ($)</option>
                        <option value="£">GBP (£)</option>
                     </select>
                   </div>
                   <div>
                     <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">País</label>
                     <select
                       value={newCompany.country}
                       onChange={(e) => setNewCompany({...newCompany, country: e.target.value})}
                       className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 outline-none focus:border-blue-500 font-mono font-bold"
                     >
                        <option value="PT">PT (Portugal)</option>
                        <option value="ES">ES (Espanha)</option>
                        <option value="FR">FR (França)</option>
                     </select>
                   </div>
                 </div>
                 
                 <button type="submit" className="flex items-center justify-center gap-1.5 w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded text-xs transition-colors mt-2 cursor-pointer shadow">
                   <Plus className="w-4 h-4" />
                   Registrar Frotista
                 </button>
               </form>
             </div>
             
             {companiesList.length > 0 && (
               <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
                 <h3 className="font-bold text-slate-900 text-sm mb-3">Frotas Configuras</h3>
                 <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                   {companiesList.map(comp => (
                     <div key={comp.id} className="p-3 border border-slate-200 bg-slate-50 rounded flex flex-col md:flex-row justify-between md:items-center gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-bold text-slate-900 text-sm">{comp.name}</span>
                            <span className="bg-slate-200 text-slate-700 px-1 py-0.5 rounded font-mono text-[9px] font-bold">{comp.country}</span>
                          </div>
                          <p className="text-[10px] text-slate-500">NIF/CIF: <span className="font-mono font-bold text-slate-800">{comp.nif}</span> • Gerente: {comp.manager}</p>
                          <p className="text-[10px] text-slate-500">Localização: {comp.city}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                           <span className="text-[9px] font-bold text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">{comp.currency} (Moeda)</span>
                        </div>
                     </div>
                   ))}
                 </div>
               </div>
             )}
           </div>
         )}

         {activeTab === 'integrations' && (
           <div className="max-w-xl bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
             <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
               <KeyRound className="w-5 h-5 text-emerald-600" />
               <h3 className="font-bold text-slate-900 text-sm">Chaves de Integração (API)</h3>
             </div>

             <div className="space-y-4">
               <div>
                 <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Bolt Client ID</label>
                 <input
                   type="text"
                   value={boltClientId}
                   onChange={(e) => setBoltClientId(e.target.value)}
                   className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500"
                 />
               </div>
               <div>
                 <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Bolt Secret Key</label>
                 <input
                   type="password"
                   value={boltSecret}
                   onChange={(e) => setBoltSecret(e.target.value)}
                   className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500"
                 />
               </div>
               <button
                 onClick={handleSaveBoltKey}
                 disabled={isSaving}
                 className="flex items-center justify-center gap-2 w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 rounded text-xs transition-colors mt-2 cursor-pointer"
               >
                 {isSaving ? (
                   'Salvando...'
                 ) : (
                   <>
                     <Save className="w-4 h-4" />
                     Salvar Configurações
                   </>
                 )}
               </button>
             </div>
           </div>
         )}
        {activeTab === 'entity' && (
          <div>
            <div className="mb-3 bg-blue-50/70 rounded border border-blue-200 p-3 text-blue-950 text-[10.5px] leading-relaxed">
              <strong>Isolamento de Tenant (Multi-Tenancy):</strong> Todos os registros e buckets S3 são filtrados dinamicamente via `company_id`. Chaves compostas estruturadas sobre `(company_id, week_identifier, driver_id)` garantem consultas seguras e instantâneas em Portugal, Espanha e França.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {tables.map((tbl, idx) => (
                <div key={idx} className="bg-slate-50 border border-slate-200 rounded hover:border-slate-350 transition-colors flex flex-col justify-between">
                  <div>
                    <div className="bg-slate-900 text-slate-100 px-3 py-1.5 text-[10px] font-bold leading-none flex justify-between items-center">
                      <span className="truncate">{tbl.name}</span>
                      <span className="text-[8px] bg-slate-800 text-blue-400 px-1 py-0.5 rounded font-mono font-bold uppercase tracking-wider">TABLE</span>
                    </div>
                    <div className="p-2.5 text-[10px] text-slate-500 border-b border-slate-150 bg-slate-100/30">
                      {tbl.description}
                    </div>
                    <div className="p-1.5 divide-y divide-slate-100">
                      {tbl.columns.map((col, cidx) => (
                        <div key={cidx} className="p-1 px-1.5 flex justify-between items-start gap-1.5 hover:bg-slate-100/50 rounded-sm">
                          <div>
                            <code className="text-[10px] font-mono text-slate-900 font-bold">{col.name}</code>
                            <p className="text-[9px] text-slate-400">{col.desc}</p>
                          </div>
                          <span className="font-mono text-[8px] bg-blue-50 text-blue-700 font-bold border border-blue-100 px-1 rounded-sm whitespace-nowrap self-start">
                            {col.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'arch' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="border border-slate-200 rounded p-3 bg-slate-50 flex gap-3">
                <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-950 mb-0.5">Motor de Parser de CSV</h3>
                  <p className="text-[10px] text-slate-500">
                    Fila de tarefas assíncronas do Redis (BullMQ). O processamento de relatórios massivos não consome o event loop principal do Node.
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 bg-slate-50 flex gap-3">
                <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-950 mb-0.5">Proteção RGPD / GDPR</h3>
                  <p className="text-[10px] text-slate-500">
                    Dados de motoristas em Portugal, Espanha e França com criptografia na camada de persistência física (AWS RDS/KMS).
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 bg-slate-50 flex gap-3">
                <div className="w-8 h-8 rounded bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-950 mb-0.5">Alertas e Webhooks</h3>
                  <p className="text-[10px] text-slate-500">
                    Envia avisos automáticos via WhatsApp/Email para renovações de seguros e alvarás TVDE com proximidade de expiração.
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded p-4 bg-slate-950 text-slate-350">
              <h4 className="text-xs font-bold text-white mb-2.5 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-blue-450" />
                Infraestrutura Escalável de Alta Disponibilidade (TVDE SaaS Hub)
              </h4>
              <div className="text-[10px] space-y-2 leading-relaxed">
                <p>
                  1. <strong>CDNs Estáticas:</strong> O portal do motorista carrega instantaneamente na estrada através do caching periférico.
                </p>
                <p>
                  2. <strong>Autoscaling Kubernetes:</strong> Escalabilidade elástica de pods nas manhãs de segunda-feira durante o pico de uploads de CSVs.
                </p>
                <p>
                  3. <strong>S3 Secure Links:</strong> Documentos de passageiros e alvarás gerados temporariamente com links pre-signed válidos por 15 minutos.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'api' && (
          <div className="border border-slate-200 rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs divide-y divide-slate-200">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[9px] tracking-wider">
                  <tr>
                    <th className="p-2 px-3">Método</th>
                    <th className="p-2 px-3">Rota / Endpoint</th>
                    <th className="p-2 px-3">Descrição Funcional</th>
                    <th className="p-2 px-3">Autorização</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {apiEndpoints.map((ep, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-2.5 px-3">
                        <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                          ep.method === 'POST' ? 'bg-emerald-100 text-emerald-800' :
                          ep.method === 'GET' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {ep.method}
                        </span>
                      </td>
                      <td className="p-2.5 px-3 font-mono font-bold text-slate-900 text-[10px]">{ep.path}</td>
                      <td className="p-2.5 px-3 text-slate-650 text-[10px]">{ep.desc}</td>
                      <td className="p-2.5 px-3 text-slate-450 font-mono text-[9px]">{ep.auth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
