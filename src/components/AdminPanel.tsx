import { useState, useEffect, useMemo, Dispatch, SetStateAction } from 'react';
import {
  Users, Car, FileSpreadsheet, Ban, ShieldAlert, CheckCircle,
  FileText, Calendar, Plus, RefreshCw, Phone, UserX,
  Sparkles, Check, DollarSign, Euro, ShieldCheck, Mail, MapPin, Building
} from 'lucide-react';
import {
  mockCompanies,
  mockVehicles as initialVehicles,
  mockDrivers as initialDrivers,
  mockDocuments as initialDocuments,
  mockBalances as initialBalances,
  mockStatements as initialStatements
} from '../data/mockData';
import { Company, Contract, BalanceItem, InvoiceStatement, Driver, Vehicle, Document } from '../types';
import { useFirestoreCollection } from '../useFirestoreCollection';

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, setPersistence, inMemoryPersistence } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

interface AdminPanelProps {
  statementsList: InvoiceStatement[];
  onSetStatementsList: Dispatch<SetStateAction<InvoiceStatement[]>> | any;
  selectedCompanyId: string;
  driversList: Driver[];
  onSetDriversList: Dispatch<SetStateAction<Driver[]>> | any;
  adminSection: 'kpis' | 'fleet' | 'drivers' | 'docs' | 'payouts';
}

export default function AdminPanel({
  statementsList,
  onSetStatementsList,
  selectedCompanyId,
  driversList: drivers,
  onSetDriversList: setDrivers,
  adminSection
}: AdminPanelProps) {
  // Shared localized DB simulation state
  const [vehicles, setVehicles] = useFirestoreCollection<Vehicle>('vehicles');
  const [documents, setDocuments] = useFirestoreCollection<Document>('documents');
  const [balances, setBalances] = useFirestoreCollection<BalanceItem>('balances');

  // Administrative filters & control state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDocStatus, setFilterDocStatus] = useState<string>('Todos');

  // Multi-company / region setup
  const currentCompany = useMemo(() => {
    return mockCompanies.find(c => c.id === selectedCompanyId) || mockCompanies[0];
  }, [selectedCompanyId]);

  // Search and Filter states for Fleet
  const [fleetSearchPlate, setFleetSearchPlate] = useState('');
  const [fleetSearchMake, setFleetSearchMake] = useState('');
  const [fleetSearchModel, setFleetSearchModel] = useState('');
  const [fleetSearchStatus, setFleetSearchStatus] = useState('Todos');
  const [fleetSearchYear, setFleetSearchYear] = useState('');
  const [fleetSearchExpiryAlert, setFleetSearchExpiryAlert] = useState('Todos');

  const [showAddDriverModal, setShowAddDriverModal] = useState(false);
  const [newDriverForm, setNewDriverForm] = useState<Partial<Driver> & { password?: string }>({
    name: '', email: '', phone: '', nif: '', address: '', iban: '',
    payoutModel: 'Split', fixedWeeklyRent: 0, variableCommission: 45, fixedCommission: 15,
    securityDeposit: 0,
    uberUuid: '', boltUuid: '', password: ''
  });
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);

  const [showAddStatementModal, setShowAddStatementModal] = useState(false);
  const [newStatementForm, setNewStatementForm] = useState<Partial<InvoiceStatement> & { platform?: string; feeType?: string; feeValue?: number }>({
    weekRange: '', driverName: '', driverId: '', netPlatformEarnings: 0, netDriverPayout: 0, 
    fuelCardUsage: 0, netCompanyRevenue: 0, status: 'Calculado', grossEarnings: 0, platform: 'Uber', feeType: 'Percentagem', feeValue: 0
  });
  const [editingStatementId, setEditingStatementId] = useState<string | null>(null);

  const [timeFilter, setTimeFilter] = useState<'Hoje' | 'Semanal' | 'Quinzenal' | 'Mensal' | 'Trimestral' | 'Tudo'>('Semanal');

  const filteredStatementsList = useMemo(() => {
    if (timeFilter === 'Tudo') return statementsList;
    const now = new Date();
    return statementsList.filter(stm => {
      const dateStr = stm.paymentDate || new Date().toISOString(); 
      const stmDate = new Date(dateStr);
      const diffTime = Math.abs(now.getTime() - stmDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      switch(timeFilter) {
        case 'Hoje': return diffDays <= 1;
        case 'Semanal': return diffDays <= 7;
        case 'Quinzenal': return diffDays <= 15;
        case 'Mensal': return diffDays <= 30;
        case 'Trimestral': return diffDays <= 90;
        default: return true;
      }
    });
  }, [statementsList, timeFilter]);

  // Trigger interactive actions:

  // 1. Toggle Vehicle Maintenance
  const toggleMaintenance = (id: string) => {
    setVehicles(prevVehicles =>
      prevVehicles.map(v => {
        if (v.id === id) {
          const newStatus = v.status === 'Ativo' ? 'Manutenção' : 'Ativo';
          return { ...v, status: newStatus };
        }
        return v;
      })
    );
  };

  // 2. Block/Unblock Driver
  const toggleDriverStatus = (id: string) => {
    setDrivers(prevDrivers =>
      prevDrivers.map(d => {
        if (d.id === id) {
          const newStatus = d.status === 'Ativo' ? 'Bloqueado' : 'Ativo';
          return { ...d, status: newStatus };
        }
        return d;
      })
    );
  };

  // 3. Renew Document on the fly (Updating mock SQL)
  const renewDocument = (id: string) => {
    setDocuments(prevDocs =>
      prevDocs.map(doc => {
        if (doc.id === id) {
          return {
            ...doc,
            status: 'Válido',
            expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // add 1 year
          };
        }
        return doc;
      })
    );
  };

  // Quick renew vehicle documents
  const quickRenewVehicleDoc = (vehicleId: string, type: 'insurance' | 'ipo') => {
    setVehicles(prev => prev.map(v => {
        if (v.id === vehicleId) {
            const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            return type === 'insurance' 
                ? { ...v, insuranceExpiry: nextYear }
                : { ...v, ipoExpiry: nextYear };
        }
        return v;
    }));
  };

  // Generate fleet expiry alert statuses
  const getDaysToExpiry = (dateString: string) => {
    const expiry = new Date(dateString).getTime();
    const now = new Date().getTime();
    return Math.ceil((expiry - now) / (1000 * 3600 * 24));
  };

  // 4. Mark Statement as Paid
  const payStatement = (id: string) => {
    onSetStatementsList(prevStms =>
      prevStms.map(item => {
        if (item.id === id) {
          return { ...item, status: 'Pago', paymentDate: new Date().toISOString().split('T')[0] };
        }
        return item;
      })
    );
  };

  // Dynamic searches and computations
  const totalFleetRevenue = useMemo(() => {
    return statementsList.reduce((acc, stm) => acc + stm.netCompanyRevenue, 0);
  }, [statementsList]);

  const totalDriverDividends = useMemo(() => {
    return statementsList.reduce((acc, stm) => acc + stm.netDriverPayout, 0);
  }, [statementsList]);

  // Calculations for SVGs
  const companyExpensesSum = useMemo(() => {
    return balances
      .filter(item => item.type === 'Despesa')
      .reduce((acc, v) => acc + Math.abs(v.amount), 0);
  }, [balances]);

      // Alert calculations for doc expirations
  const expiredDocsCount = useMemo(() => {
    return documents.filter(d => d.status === 'Expirado' || d.status === 'Prestes a Expirar').length;
  }, [documents]);

  // Dashboard Aggregations derived from `statementsList`
  const companyProfit = useMemo(() => {
    return filteredStatementsList.reduce((acc, stm) => acc + (stm.netCompanyRevenue || 0), 0);
  }, [filteredStatementsList]);

  const uberGross = useMemo(() => {
    // Basic heuristic: check if statement or its metadata has "Uber", defaulting some to Uber for demo
    return filteredStatementsList.reduce((acc, stm) => acc + (stm.netPlatformEarnings * (stm.platform !== 'Bolt' ? 1 : 0)), 0);
  }, [filteredStatementsList]);
  
  const boltGross = useMemo(() => {
    return filteredStatementsList.reduce((acc, stm) => acc + (stm.netPlatformEarnings * (stm.platform === 'Bolt' ? 1 : 0)), 0);
  }, [filteredStatementsList]);

  const totalVAT = useMemo(() => {
    return statementsList.reduce((acc, stm) => acc + (stm.vatAmount || (stm.grossEarnings * 0.06)), 0);
  }, [statementsList]);

  const totalRecibosEsperados = statementsList.length;
  const totalRecibosRecebidos = useMemo(() => {
    return drivers.reduce((acc, d) => acc + (d.submittedRecibos?.length || 0), 0); 
  }, [drivers]);

  return (
    <div className="space-y-6">
      {/* Top Banner indicating company region and currency context */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-[#0f172a] text-blue-500 border border-slate-800 flex items-center justify-center font-bold text-base font-mono">
            {currentCompany.country}
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm leading-none flex items-center gap-1.5">
              <span>{currentCompany.name}</span>
              <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 font-bold px-1.5 py-0.5 rounded uppercase">
                {currentCompany.city}
              </span>
            </h3>
            <p className="text-slate-400 text-[11px] mt-1">
              Controle Fiscal: NIF <span className="mono font-semibold text-slate-600">{currentCompany.nif}</span> • Gerente: <span className="font-medium text-slate-700">{currentCompany.manager}</span>
            </p>
          </div>
        </div>
      </div>

      {/* KPI Section */}
      {adminSection === 'kpis' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white px-4 py-2 border border-slate-200 rounded-lg shadow-xs">
            <span className="text-xs font-bold text-slate-700">Visão Geral Financeira</span>
            <select
              value={timeFilter}
              onChange={(e: any) => setTimeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-bold py-1 px-2 rounded outline-none"
            >
              <option value="Hoje">Hoje</option>
              <option value="Semanal">Semanal</option>
              <option value="Quinzenal">Quinzenal</option>
              <option value="Mensal">Mensal</option>
              <option value="Trimestral">Trimestral (IVA)</option>
              <option value="Tudo">Histórico Completo</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">Lucro da Empresa</span>
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900 mono">
                  {currentCompany.currency}{(companyProfit).toFixed(2)}
                </span>
                <span className="text-emerald-600 text-[10px] font-bold bg-emerald-50 px-1 rounded uppercase">Líquido</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">Faturação gerada de acordo com o período selecionado.</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">Repasses Acumulados</span>
              <div className="flex flex-col mt-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-900">Total Uber:</span>
                  <span className="text-[11px] font-mono text-slate-700">{currentCompany.currency}{uberGross.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-900">Total Bolt:</span>
                  <span className="text-[11px] font-mono text-slate-700">{currentCompany.currency}{boltGross.toFixed(2)}</span>
                </div>
                <div className="h-0.5 bg-slate-200 mt-1.5 w-full overflow-hidden flex">
                  <div className="bg-slate-950 h-full" style={{ width: '60%' }}></div>
                  <div className="bg-emerald-500 h-full" style={{ width: '40%' }}></div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">Obrigações e IVA</span>
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-rose-600 mono">
                  {currentCompany.currency}{(totalVAT).toFixed(2)}
                </span>
                <span className="text-rose-600 text-[10px] font-bold bg-rose-50 px-1 rounded uppercase">A pagar</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">Estimativa 6% sobre faturação bruta.</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">Controlo Recibos Verdes</span>
              <div className="flex items-baseline gap-1">
                <span className={`text-xl font-bold mono ${totalRecibosEsperados - totalRecibosRecebidos > 0 ? 'text-amber-500' : 'text-emerald-600'}`}>
                  {totalRecibosRecebidos} / {totalRecibosEsperados}
                </span>
                <span className="text-slate-500 text-[10px]">Entregues</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 text-amber-600 font-medium">Restam {Math.max(0, totalRecibosEsperados - totalRecibosRecebidos)} recibos pendentes.</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
            <h4 className="font-bold text-slate-900 text-xs mb-3">Histórico de Repasses de Ganhos Semanais</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[9px] uppercase tracking-wider text-slate-500">
                    <th className="p-2 font-bold">Semana</th>
                    <th className="p-2 font-bold">Motorista</th>
                    <th className="p-2 font-bold">Repasse (€)</th>
                    <th className="p-2 font-bold">Status Repasse</th>
                    <th className="p-2 font-bold">Recibo Verde</th>
                  </tr>
                </thead>
                <tbody className="text-[10px] text-slate-800">
                  {statementsList.length > 0 ? statementsList.map((stm) => {
                    const dr = drivers.find(d => d.id === stm.driverId);
                    const reciboValidado = dr?.submittedRecibos?.some(r => r.amount >= stm.netDriverPayout && r.status === 'Aprovado');
                    const isPending = stm.status !== 'Pago';
                    return (
                      <tr key={stm.id} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="p-2 font-mono">{stm.weekRange}</td>
                        <td className="p-2 font-bold">{stm.driverName}</td>
                        <td className="p-2 font-mono font-bold">€{stm.netDriverPayout.toFixed(2)}</td>
                        <td className="p-2">
                          <span className={`px-1.5 py-0.5 rounded uppercase font-bold text-[8px] ${
                            isPending ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {stm.status}
                          </span>
                        </td>
                        <td className="p-2">
                          <span className={`px-1.5 py-0.5 rounded uppercase font-bold text-[8px] ${
                            reciboValidado ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                          }`}>
                            {reciboValidado ? 'Entregue' : 'Pendente'}
                          </span>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500 italic">Nenhum repasse efetuado no sistema yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Graphical representation / SVGs for margins */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Controle de Fluxo de Finanças</h4>
                  <p className="text-slate-400 text-[10px]">Entradas brutas acumuladas versus custos de combustíveis e manutenção preventiva.</p>
                </div>
                <div className="flex gap-3 text-[10px] font-semibold">
                  <span className="flex items-center gap-1 text-emerald-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 block" /> Faturação
                  </span>
                  <span className="flex items-center gap-1 text-rose-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 block" /> Manutenção/Combustível
                  </span>
                </div>
              </div>

              {/* Custom SVG line chart of balance */}
              <div className="h-40 w-full flex items-end bg-slate-50/50 rounded border border-slate-100 p-2">
                <svg className="w-full h-full" viewBox="0 0 500 150" fill="none">
                  {/* Grid Lines */}
                  <line x1="0" y1="30" x2="500" y2="30" stroke="#e2e8f0" strokeWidth="1" />
                  <line x1="0" y1="75" x2="500" y2="75" stroke="#e2e8f0" strokeWidth="1" />
                  <line x1="0" y1="120" x2="500" y2="120" stroke="#e2e8f0" strokeWidth="1" />

                  {/* Revenue Line */}
                  <path
                    d="M 10 130 Q 120 110 250 40 T 490 20"
                    stroke="#10b981"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                  />
                  {/* Expense Line */}
                  <path
                    d="M 10 145 C 150 130 300 110 490 85"
                    stroke="#f43f5e"
                    strokeWidth="1.5"
                    fill="none"
                    strokeDasharray="3"
                  />
                  {/* Chart Dots */}
                  <circle cx="250" cy="40" r="4" fill="#10b981" />
                  <circle cx="490" cy="20" r="4" fill="#10b981" />
                </svg>
              </div>
              <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-2">
                <span>Janeiro</span>
                <span>Março</span>
                <span>Maio 2026 (Atual)</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-col justify-between">
              <div>
                <h4 className="font-bold text-slate-900 text-xs mb-0.5">Divisão de Custos da Frota</h4>
                <p className="text-slate-400 text-[10px] mb-3">Detalhamento para precificação de carros TVDE.</p>

                <div className="space-y-2.5">
                  <div className="text-[11px]">
                    <div className="flex justify-between text-slate-600 mb-0.5">
                      <span>Gasolina/Gasóleo/GPL (PT Isento IVA)</span>
                      <span className="font-bold">45%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full rounded-full" style={{ width: '45%' }} />
                    </div>
                  </div>

                  <div className="text-[11px]">
                    <div className="flex justify-between text-slate-600 mb-0.5">
                      <span>Manutenção Corrente & Pneus</span>
                      <span className="font-bold">25%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: '25%' }} />
                    </div>
                  </div>

                  <div className="text-[11px]">
                    <div className="flex justify-between text-slate-600 mb-0.5">
                      <span>Impostos & Taxas (IMT/REVTC)</span>
                      <span className="font-bold">12%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                      <div className="bg-amber-500 h-full rounded-full" style={{ width: '12%' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live interactive ledger ticker */}
              <div className="mt-3 pt-3 border-t border-slate-150">
                <h5 className="font-bold text-slate-900 text-[9px] uppercase tracking-wider mb-1.5">Últimos Lançamentos Caixa</h5>
                <div className="space-y-1 text-[10px] max-h-20 overflow-y-auto">
                  {balances.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-slate-600">
                      <span>{item.description}</span>
                      <span className={`font-mono font-bold ${item.type === 'Receita' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {item.amount > 0 ? '+' : ''}€{item.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fleet Management */}
      {adminSection === 'fleet' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-3 pb-2 border-b border-slate-200 gap-3">
            <div>
              <h3 className="font-bold text-slate-950 text-xs">Gestão Estruturada da Frota TVDE / VTC</h3>
              <p className="text-slate-400 text-[10px]">Verifique manutenção regular de quilómetros, seguros, matrículas.</p>
            </div>
            <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 py-1 px-2 text-[10px] uppercase tracking-wider rounded cursor-pointer transition-all">
              <Plus className="w-3.5 h-3.5" /> Adicionar Carro
            </button>
          </div>

          {/* Advanced Fleet Search Headers */}
          <div className="mb-4 bg-slate-50 border border-slate-200 p-3 rounded grid grid-cols-2 md:grid-cols-6 gap-2">
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Matrícula</label>
                  <input type="text" value={fleetSearchPlate} onChange={e => setFleetSearchPlate(e.target.value)} placeholder="00-AA-00" className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 font-mono focus:border-blue-500 outline-none" />
              </div>
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Marca</label>
                  <input type="text" value={fleetSearchMake} onChange={e => setFleetSearchMake(e.target.value)} placeholder="Renault, Tesla..." className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 focus:border-blue-500 outline-none" />
              </div>
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Modelo</label>
                  <input type="text" value={fleetSearchModel} onChange={e => setFleetSearchModel(e.target.value)} placeholder="Zoe, Model 3..." className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 focus:border-blue-500 outline-none" />
              </div>
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Ano</label>
                  <input type="text" value={fleetSearchYear} onChange={e => setFleetSearchYear(e.target.value)} placeholder="2022" className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 font-mono focus:border-blue-500 outline-none" />
              </div>
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Status</label>
                  <select value={fleetSearchStatus} onChange={e => setFleetSearchStatus(e.target.value)} className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 focus:border-blue-500 outline-none">
                      <option value="Todos">Todos</option>
                      <option value="Ativo">Ativo</option>
                      <option value="Manutenção">Manutenção</option>
                  </select>
              </div>
              <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Alertas Doc</label>
                  <select value={fleetSearchExpiryAlert} onChange={e => setFleetSearchExpiryAlert(e.target.value)} className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs text-slate-700 focus:border-blue-500 outline-none">
                      <option value="Todos">Visualizar Todos</option>
                      <option value="Prestes a expirar">Vencendo (30d)</option>
                      <option value="Expirado">Docs Vencidos</option>
                  </select>
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vehicles
              .filter(v => {
                  let match = true;
                  if (fleetSearchPlate && !v.plate.toLowerCase().includes(fleetSearchPlate.toLowerCase())) match = false;
                  if (fleetSearchMake && !v.brand.toLowerCase().includes(fleetSearchMake.toLowerCase())) match = false;
                  if (fleetSearchModel && !v.model.toLowerCase().includes(fleetSearchModel.toLowerCase())) match = false;
                  if (fleetSearchYear && !v.year.toString().includes(fleetSearchYear)) match = false;
                  if (fleetSearchStatus !== 'Todos' && v.status !== fleetSearchStatus) match = false;
                  
                  if (fleetSearchExpiryAlert !== 'Todos') {
                      const daysIns = getDaysToExpiry(v.insuranceExpiry);
                      const daysIpo = getDaysToExpiry(v.ipoExpiry);
                      let isExpiring = daysIns <= 30 || daysIpo <= 30;
                      let isExpired = daysIns <= 0 || daysIpo <= 0;
                      
                      if (fleetSearchExpiryAlert === 'Prestes a expirar' && (!isExpiring || isExpired)) match = false;
                      if (fleetSearchExpiryAlert === 'Expirado' && !isExpired) match = false;
                  }
                  return match;
              })
              .map((v) => {
              const daysIns = getDaysToExpiry(v.insuranceExpiry);
              const daysIpo = getDaysToExpiry(v.ipoExpiry);
              return (
              <div key={v.id} className="border border-slate-200 p-3 rounded bg-slate-50/40 hover:bg-white hover:border-slate-300 transition-all flex flex-col justify-between relative overflow-hidden">
                {(daysIns <= 30 || daysIpo <= 30) && (
                    <div className={`absolute top-0 right-0 w-1.5 h-full ${daysIns <= 0 || daysIpo <= 0 ? 'bg-red-500' : 'bg-amber-500'}`} />
                )}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <div>
                      <span className="text-xs font-bold text-slate-950">{v.brand} {v.model}</span>
                      <span className="ml-2 font-mono text-[9px] bg-slate-200 text-slate-800 px-1 py-0.5 rounded font-bold">
                        {v.plate}
                      </span>
                    </div>
                    <span className={`status-pill ${
                      v.status === 'Ativo' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-800'
                    }`}>
                      {v.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-slate-500 mt-1.5">
                    <p>Ano: <span className="text-slate-800 font-medium">{v.year}</span></p>
                    <p>Cmb.: <span className="text-slate-800 font-medium">{v.fuelType}</span></p>
                    <p>Km No Painel: <span className="text-slate-800 font-medium font-mono">{v.currentKm.toLocaleString()} km</span></p>
                    <p>Revisão: <span className="text-blue-600 font-semibold font-mono">{v.nextServiceKm.toLocaleString()} km</span></p>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-150 flex flex-col gap-1.5 text-[9px]">
                    <div className="flex items-center justify-between">
                        <span className="text-slate-500">Seguro TVDE: 
                            <span className={`mono font-semibold ml-1 ${daysIns <= 0 ? 'text-red-600' : daysIns <= 30 ? 'text-amber-600' : 'text-slate-700'}`}>
                                {v.insuranceExpiry} {daysIns <= 30 && daysIns > 0 ? `(${daysIns}d)` : daysIns <= 0 ? '(Vencido)' : ''}
                            </span>
                        </span>
                        {daysIns <= 30 && (
                            <button onClick={() => quickRenewVehicleDoc(v.id, 'insurance')} className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-1.5 py-0.5 rounded font-bold tracking-wider text-[8px] uppercase">
                             Renovar Rápido
                            </button>
                        )}
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-slate-500">Inspeção IPO: 
                            <span className={`mono font-semibold ml-1 ${daysIpo <= 0 ? 'text-red-600' : daysIpo <= 30 ? 'text-amber-600' : 'text-slate-700'}`}>
                                {v.ipoExpiry} {daysIpo <= 30 && daysIpo > 0 ? `(${daysIpo}d)` : daysIpo <= 0 ? '(Vencido)' : ''}
                            </span>
                        </span>
                        {daysIpo <= 30 && (
                            <button onClick={() => quickRenewVehicleDoc(v.id, 'ipo')} className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-1.5 py-0.5 rounded font-bold tracking-wider text-[8px] uppercase">
                             Renovar Rápido
                            </button>
                        )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex gap-2 justify-end">
                  <button
                    onClick={() => toggleMaintenance(v.id)}
                    className="px-2 py-0.5 border border-slate-200 hover:bg-slate-100 text-slate-700 text-[9px] font-bold rounded cursor-pointer transition-colors"
                  >
                    {v.status === 'Ativo' ? 'Mandar p/ Oficina' : 'Liberar Oficina'}
                  </button>
                </div>
              </div>
            )})}
          </div>
        </div>
      )}

      {/* Drivers List */}
      {adminSection === 'drivers' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4">
          <div className="pb-2 border-b border-slate-200 mb-3 flex justify-between items-center text-xs">
            <div>
              <h3 className="font-bold text-slate-950">Controle de Motoristas Registados</h3>
              <p className="text-slate-400 text-[10px]">Definições de splits, IBANs, retenções e dados reguladores locais.</p>
            </div>
            <button
              onClick={() => {
                const plan = currentCompany.plan || 'Starter';
                if (plan === 'Starter' && drivers.length >= 3) {
                  alert('Plano Starter permite até 3 motoristas. Faça upgrade para o plano Pro!');
                  return;
                }
                if (plan === 'Pro' && drivers.length >= 20) {
                  alert('Plano Pro permite até 20 motoristas. Faça upgrade para Holdings!');
                  return;
                }
                setEditingDriverId(null);
                setNewDriverForm({
                  name: '', email: '', phone: '', nif: '', address: '', iban: '',
                  payoutModel: 'Split', fixedWeeklyRent: 0, variableCommission: 45, fixedCommission: 15,
                  securityDeposit: 0, uberUuid: '', boltUuid: '', password: ''
                });
                setShowAddDriverModal(true);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 py-1.5 px-3 uppercase tracking-wider rounded cursor-pointer transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar Motorista
            </button>
          </div>

          <div className="space-y-4">
            {drivers.map((dr) => {
              // Real-time calculation of their TVDE payouts sum, approved receipts and left obligations
              const totalEarned = statementsList
                .filter(stm => stm.driverId === dr.id)
                .reduce((sum, stm) => sum + stm.netDriverPayout, 0);

              const approvedRecibos = dr.submittedRecibos
                ?.filter(r => r.status === 'Aprovado')
                .reduce((sum, r) => sum + r.amount, 0) || 0;

              const outstandingDeclarations = Math.max(0, totalEarned - approvedRecibos);

              return (
                <div key={dr.id} className="p-3.5 border border-slate-200 rounded bg-slate-50/25 flex flex-col justify-between gap-4 hover:bg-white hover:border-slate-300 transition-all">
                  <div className="flex flex-col lg:flex-row justify-between items-start gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <input
                           value={dr.name || ''}
                           onChange={(e) => setDrivers(prev => prev.map(d => d.id === dr.id ? {...d, name: e.target.value} : d))}
                           className="text-xs font-bold text-slate-950 bg-transparent border-b border-dashed border-slate-300 outline-none focus:border-blue-600 focus:bg-white"
                        />
                         <span className={`status-pill ${
                           dr.status === 'Ativo' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                         }`}>
                           {dr.status}
                         </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 text-[10px] text-slate-500">
                        <p>NIF: <span className="text-slate-800 font-semibold mono">{dr.nif}</span></p>
                        <p>Email: <span className="text-slate-700 font-mono text-[10px]">{dr.email}</span></p>
                        <p>Telefone: <span className="text-slate-800 font-medium">{dr.phone}</span></p>
                        <p>Regime Repasse: <span className="text-blue-600 font-bold bg-blue-50/50 px-1 rounded">{dr.payoutModel} ({dr.commissionRate}% split)</span></p>
                      </div>
                      <p className="text-[10px] font-mono text-slate-400">IBAN: <span className="font-semibold text-slate-600">{dr.iban}</span></p>
                    </div>

                    <div className="flex gap-2 shrink-0 self-start lg:self-center">
                      <button
                        onClick={() => {
                          setEditingDriverId(dr.id);
                          setNewDriverForm(dr);
                          setShowAddDriverModal(true);
                        }}
                        className="px-2 py-1 text-[10px] font-bold rounded cursor-pointer transition-colors border bg-blue-50 hover:bg-blue-100 text-blue-750 border-blue-200"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => toggleDriverStatus(dr.id)}
                        className={`px-2 py-1 text-[10px] font-bold rounded cursor-pointer transition-colors border ${
                          dr.status === 'Ativo' ? 'bg-amber-50 hover:bg-amber-100 text-amber-750 border-amber-200' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-750 border-emerald-200'
                        }`}
                      >
                        {dr.status === 'Ativo' ? 'Pausar Atividade' : 'Desbloquear'}
                      </button>
                      <button
                        onClick={() => {
                            setDrivers(prev => prev.filter(d => d.id !== dr.id));
                        }}
                        className="px-2 py-1 text-[10px] font-bold rounded cursor-pointer transition-colors border bg-rose-50 hover:bg-rose-100 text-rose-750 border-rose-200"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">UUID Uber</span>
                      <input
                        type="text"
                        value={dr.uberUuid || ''}
                        onChange={(e) => setDrivers(prev => prev.map(d => d.id === dr.id ? {...d, uberUuid: e.target.value} : d))}
                        className="w-full text-[10px] font-mono text-slate-900 border border-slate-200 rounded p-1 outline-none focus:border-blue-500"
                        placeholder="Ex: 4a614f2a-..."
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Identificador Bolt</span>
                      <input
                        type="text"
                        value={dr.boltUuid || ''}
                        onChange={(e) => setDrivers(prev => prev.map(d => d.id === dr.id ? {...d, boltUuid: e.target.value} : d))}
                        className="w-full text-[10px] font-mono text-slate-900 border border-slate-200 rounded p-1 outline-none focus:border-blue-500"
                        placeholder="Ex: 3bac54a9-..."
                      />
                    </div>
                  </div>

                  {/* Commissions Deduction Setup Section */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Comissão Retida pela Operadora TVDE (%)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={dr.variableCommission !== undefined ? dr.variableCommission : 45}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setDrivers(prev => prev.map(d => d.id === dr.id ? { ...d, variableCommission: isNaN(val) ? 0 : val } : d));
                          }}
                          className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <span className="font-mono text-xs font-bold text-slate-900 w-12 text-right">
                          {dr.variableCommission !== undefined ? dr.variableCommission : 45}%
                        </span>
                      </div>
                      <span className="text-[8.5px] text-slate-400 block mt-0.5">Frotista retém {dr.variableCommission !== undefined ? dr.variableCommission : 45}% e repassa {100 - (dr.variableCommission !== undefined ? dr.variableCommission : 45)}% ao motorista.</span>
                    </div>

                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Taxa de Comissão Fixa Semanal (€)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="500"
                          step="0.01"
                          value={dr.fixedCommission !== undefined ? dr.fixedCommission : 15}
                          onChange={(e) => {
                            const val = e.target.value ? parseFloat(e.target.value) : 0;
                            setDrivers(prev => prev.map(d => d.id === dr.id ? { ...d, fixedCommission: isNaN(val) ? 0 : val } : d));
                          }}
                          className="bg-white border border-slate-200 rounded p-1 w-20 text-center font-mono text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                        />
                        <span className="text-slate-500 text-xs font-bold">€ / semana</span>
                      </div>
                      <span className="text-[8.5px] text-slate-400 block mt-0.5">Valor fixo de custeio administrativo debitado semanalmente do saldo de repasse.</span>
                    </div>
                  </div>

                  {/* Recibos Verdes (Green Receipts) validation block */}
                  <div className="border-t border-slate-150 pt-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-900 uppercase tracking-widest flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        Repasse vs Recibos Verdes
                      </span>
                      <div className="flex gap-4 text-[9.5px]">
                        <span>Exigido p/ Declarar: <strong className="text-slate-905 font-mono">€{totalEarned.toFixed(2)}</strong></span>
                        <span>Confirmado/Batido: <strong className="text-emerald-600 font-mono">€{approvedRecibos.toFixed(2)}</strong></span>
                        <span>Pendente de Recibo: <strong className="text-rose-600 font-mono">€{outstandingDeclarations.toFixed(2)}</strong></span>
                      </div>
                    </div>

                    {dr.submittedRecibos && dr.submittedRecibos.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
                        {dr.submittedRecibos.map((rec) => (
                          <div key={rec.id} className="p-2 bg-slate-50 border border-slate-200 rounded flex justify-between items-center text-[11px] hover:border-slate-300 transition-colors">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-slate-900">{rec.invoiceNumber}</span>
                                <span className={`status-pill block text-[8px] uppercase tracking-wider py-0 px-1 font-bold ${
                                  rec.status === 'Aprovado' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                                  rec.status === 'Pendente' ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-rose-50 text-rose-800 border border-rose-250'
                                }`}>
                                  {rec.status}
                                </span>
                              </div>
                              <span className="text-[9px] text-slate-400 block">{rec.issueDate}</span>
                              <span className="font-semibold text-slate-700 block mt-0.5">Valor Declarado: <span className="text-slate-900 font-mono font-bold">€{rec.amount.toFixed(2)}</span></span>
                            </div>

                            <div className="flex gap-1 items-center">
                              {rec.fileUrl && (
                                <a href={rec.fileUrl} target="_blank" rel="noopener noreferrer" className="p-1 px-2 font-bold text-blue-600 border border-blue-200 hover:bg-blue-50 rounded text-[9px] cursor-pointer transition-colors flex items-center justify-center mr-1" title="Ver Anexo do Recibo">
                                  Ver Anexo
                                </a>
                              )}
                              {rec.status === 'Pendente' && (
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => {
                                      setDrivers(prev => prev.map(d => d.id === dr.id ? {
                                        ...d,
                                        submittedRecibos: d.submittedRecibos?.map(r => r.id === rec.id ? { ...r, status: 'Aprovado' } : r)
                                      } : d));
                                    }}
                                    className="p-1 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] cursor-pointer shadow-xs transition-colors flex items-center justify-center"
                                    title="Aprovar e abater obrigação"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setDrivers(prev => prev.map(d => d.id === dr.id ? {
                                        ...d,
                                        submittedRecibos: d.submittedRecibos?.map(r => r.id === rec.id ? { ...r, status: 'Rejeitado' } : r)
                                      } : d));
                                    }}
                                    className="p-1 font-bold bg-rose-50 border border-rose-250 hover:bg-rose-100 text-rose-700 rounded text-[9px] cursor-pointer transition-colors flex items-center justify-center"
                                    title="Rejeitar anexo"
                                  >
                                    Bloquear
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[9.5px] italic text-slate-400 text-center py-2 border border-dashed border-slate-150 rounded bg-slate-50/25">
                        Nenhum recibo fiscal enviado por este motorista. Aguardando envio no Portal TVDE Mobile.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expiry alerts & renewed action */}
      {adminSection === 'docs' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4">
          <div className="pb-2 border-b border-slate-200 mb-3 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-slate-950 text-xs">Biblioteca de Gestão Documental</h3>
              <p className="text-slate-400 text-[10px]">Exibição de documentos e seguro TVDE por expiração em Portugal, Espanha e França.</p>
            </div>
            <select
              value={filterDocStatus}
              onChange={(e) => setFilterDocStatus(e.target.value)}
              className="bg-white border border-slate-205 rounded p-1 text-[10px] font-bold text-slate-705 outline-none cursor-pointer"
            >
              <option value="Todos">Mostrar Todos</option>
              <option value="Expirado">Expirado/Prestes a Expirar</option>
              <option value="Válido">Válido</option>
            </select>
          </div>

          <div className="space-y-4">
            <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mb-2">Documentos Gerais e Seguros</h4>
            {documents.length === 0 && (
              <p className="text-slate-400 text-xs italic">Nenhum documento geral carregado.</p>
            )}
            {documents
              .filter(d => filterDocStatus === 'Todos' || d.status.toLowerCase().includes(filterDocStatus.toLowerCase()) || (filterDocStatus === 'Expirado' && (d.status === 'Expirado' || d.status === 'Prestes a Expirar')))
              .map((doc) => (
                <div key={doc.id} className="p-3 border border-slate-202 rounded bg-slate-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-white hover:border-slate-350 transition-all">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{doc.title}</span>
                      <span className={`status-pill ${
                        doc.status === 'Válido' ? 'bg-emerald-100 text-emerald-800' :
                        doc.status === 'Pendente Revisão' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {doc.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Entidade: <span className="font-semibold text-slate-700">{doc.relatedName}</span> | Tamanho do arquivo: {doc.fileSize}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      Vencimento: <span className="font-mono text-rose-650 font-semibold">{doc.expiryDate}</span> | Enviado em: {doc.uploadDate}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mt-2 md:mt-0">
                    {(doc.status === 'Expirado' || doc.status === 'Prestes a Expirar') && (
                      <button
                        onClick={() => renewDocument(doc.id)}
                        className="px-2 py-1 bg-blue-600 hover:bg-blue-750 text-white font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer"
                      >
                        Renovar Seguro/Licença
                      </button>
                    )}
                    {doc.status === 'Pendente Revisão' && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => setDocuments(prev => prev.map(d => d.id === doc.id ? { ...d, status: 'Válido' } : d))}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer"
                        >
                          Aprovar
                        </button>
                        <button
                          onClick={() => setDocuments(prev => prev.map(d => d.id === doc.id ? { ...d, status: 'Rejeitado' } : d))}
                           className="px-2 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer"
                        >
                          Rejeitar
                        </button>
                      </div>
                    )}
                    {doc.fileUrl && (
                      <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-1 border border-blue-600 text-blue-600 hover:bg-blue-50 font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer">
                        Ver Anexo
                      </a>
                    )}
                  </div>
                </div>
              ))}
              
            <div className="pt-6">
              <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mb-3">Recibos Verdes (Faturação Motoristas)</h4>
              <div className="space-y-2">
                {drivers.flatMap(d => (d.submittedRecibos || []).map(r => ({ ...r, driverName: d.name }))).length === 0 && (
                  <p className="text-slate-400 text-xs italic">Nenhum recibo verde carregado.</p>
                )}
                {drivers.flatMap(d => (d.submittedRecibos || []).map(r => ({ ...r, driverId: d.id, driverName: d.name })))
                  .filter(r => filterDocStatus === 'Todos' || r.status.toLowerCase().includes(filterDocStatus.toLowerCase()))
                  .map(rec => (
                  <div key={rec.id} className="p-3 border border-slate-202 rounded bg-slate-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-white hover:border-slate-350 transition-all">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">Recibo Verde: {rec.invoiceNumber}</span>
                        <span className={`status-pill ${
                          rec.status === 'Aprovado' ? 'bg-emerald-100 text-emerald-800' :
                          rec.status === 'Pendente' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {rec.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Motorista: <span className="font-semibold text-slate-700">{rec.driverName}</span> | Valor Declarado: <strong className="font-mono text-slate-900">€{rec.amount.toFixed(2)}</strong>
                      </p>
                      <p className="text-[9px] text-slate-400">
                        Data de Emissão: <span className="font-mono text-slate-500 font-semibold">{rec.issueDate}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 mt-2 md:mt-0">
                      {rec.status === 'Pendente' && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => {
                              setDrivers(prev => prev.map(d => d.id === rec.driverId ? {
                                ...d,
                                submittedRecibos: d.submittedRecibos?.map(r => r.id === rec.id ? { ...r, status: 'Aprovado' } : r)
                              } : d));
                            }}
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer"
                          >
                            Aprovar Submissão
                          </button>
                          <button
                            onClick={() => {
                              setDrivers(prev => prev.map(d => d.id === rec.driverId ? {
                                ...d,
                                submittedRecibos: d.submittedRecibos?.map(r => r.id === rec.id ? { ...r, status: 'Rejeitado' } : r)
                              } : d));
                            }}
                             className="px-2 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer"
                          >
                            Rejeitar
                          </button>
                        </div>
                      )}
                      {rec.fileUrl && (
                        <a href={rec.fileUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-1 border border-blue-600 text-blue-600 hover:bg-blue-50 font-bold text-[9px] uppercase tracking-wider rounded transition-colors cursor-pointer">
                          Ver Anexo PDF
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Generated statements summary */}
      {adminSection === 'payouts' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4">
          <div className="pb-2 border-b border-slate-200 mb-3 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-slate-950 text-xs">Extratos Consolidados Prontos para Repasse</h3>
              <p className="text-slate-400 text-[10px]">Abaixo estão as faturas de motoristas calculadas e preparadas de acordo com as conciliações.</p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setShowAddStatementModal(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 text-[10px] font-bold rounded uppercase cursor-pointer"
              >
                + Adicionar Ganhos Manuais
              </button>
              <span className="text-[10px] bg-slate-200 text-slate-800 border border-slate-300 font-bold px-2 py-0.5 rounded flex items-center">
                {statementsList.length} Extratos
              </span>
            </div>
          </div>

          <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
            {statementsList.map((stm) => (
              <div key={stm.id} className="p-3 border border-slate-202 rounded bg-slate-100/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-white hover:border-slate-300 transition-all">
                {editingStatementId === stm.id ? (
                  <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px]">
                    <div>
                      <label>Semana</label>
                      <input className="border p-1 w-full" value={stm.weekRange || ''} onChange={(e) => onSetStatementsList(prev => prev.map(s => s.id === stm.id ? {...s, weekRange: e.target.value} : s))} />
                    </div>
                    <div>
                      <label>Faturação Líquida</label>
                      <input type="number" className="border p-1 w-full" value={stm.netPlatformEarnings || 0} onChange={(e) => onSetStatementsList(prev => prev.map(s => s.id === stm.id ? {...s, netPlatformEarnings: parseFloat(e.target.value)} : s))} />
                    </div>
                    <div>
                      <label>Retido P/ Empresa</label>
                      <input type="number" className="border p-1 w-full" value={stm.netCompanyRevenue || 0} onChange={(e) => onSetStatementsList(prev => prev.map(s => s.id === stm.id ? {...s, netCompanyRevenue: parseFloat(e.target.value)} : s))} />
                    </div>
                    <div>
                      <label>Payout Motorista</label>
                      <input type="number" className="border p-1 w-full" value={stm.netDriverPayout || 0} onChange={(e) => onSetStatementsList(prev => prev.map(s => s.id === stm.id ? {...s, netDriverPayout: parseFloat(e.target.value)} : s))} />
                    </div>
                    <button onClick={() => setEditingStatementId(null)} className="col-span-full mt-1 bg-emerald-600 text-white font-bold py-1 rounded">Desativar Edicão</button>
                  </div>
                ) : (
                  <>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {stm.platform === 'Uber' && (
                          <div className="bg-black text-white w-5 h-5 rounded-md flex items-center justify-center shadow-sm">
                            <span className="font-bold text-[10px] leading-none">U</span>
                          </div>
                        )}
                        {stm.platform === 'Bolt' && (
                          <div className="bg-[#12B76A] text-white w-5 h-5 rounded-md flex items-center justify-center shadow-sm">
                            <span className="font-bold text-[10px] leading-none text-white italic">B</span>
                          </div>
                        )}
                        <span className="text-[11px] font-bold text-slate-950">{stm.driverName}</span>
                        <span className={`status-pill ${
                          stm.status === 'Pago' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-105 text-blue-800'
                        }`}>
                          {stm.status}
                        </span>
                        <button onClick={() => setEditingStatementId(stm.id)} className="text-[9px] text-blue-600 font-bold border border-blue-200 px-1 rounded ml-2 hover:bg-blue-50 cursor-pointer">Editar</button>
                        <button onClick={() => { onSetStatementsList(prev => prev.filter(s => s.id !== stm.id)); }} className="text-[9px] text-rose-600 font-bold border border-rose-200 px-1 rounded ml-1 hover:bg-rose-50 cursor-pointer">Excluir</button>
                      </div>
                      <p className="text-[10px] text-slate-400 mb-1.5 mono">{stm.weekRange}</p>

                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-0.5 text-[9px] text-slate-500">
                        <p>Faturação Líquida: <span className="text-slate-800 font-medium mono">€{stm.netPlatformEarnings.toFixed(2)}</span></p>
                        {stm.fuelCardUsage > 0 && <p>Desconto Combustível: <span className="text-slate-800 font-medium font-mono">€{stm.fuelCardUsage.toFixed(2)}</span></p>}
                        <p>Retido P/ Empresa: <span className="text-slate-800 font-medium mono">€{stm.netCompanyRevenue.toFixed(2)}</span></p>
                        {stm.rentAmount > 0 && (
                          <p>Valor Aluguer: <span className="text-blue-600 font-semibold mono">€{stm.rentAmount.toFixed(2)}</span></p>
                        )}
                      </div>
                    </div>

                    <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Payout Líquido</span>
                        <span className="text-sm font-bold text-blue-600 font-mono">€{stm.netDriverPayout.toFixed(2)}</span>
                      </div>

                      {stm.status !== 'Pago' && (
                        <button
                          onClick={() => payStatement(stm.id)}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] uppercase rounded cursor-pointer transition-colors leading-tight"
                        >
                          Processar via Transferência
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddStatementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold">Lançamento Auxiliar de Ganhos</h3>
              <button onClick={() => setShowAddStatementModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>
            <div className="p-4 space-y-3 font-medium text-xs">
               <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Semana (Ex: Semana 11-05 / 18-05)</label>
                  <input type="text" className="w-full border p-2 rounded" 
                    value={newStatementForm.weekRange} onChange={e => setNewStatementForm({...newStatementForm, weekRange: e.target.value})} />
               </div>
               <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Motorista</label>
                  <select className="w-full border p-2 rounded" onChange={e => setNewStatementForm({...newStatementForm, driverId: e.target.value, driverName: drivers.find(d => d.id === e.target.value)?.name })}>
                    <option value="">Selecionar Motorista...</option>
                    {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
               </div>
               <div className="grid grid-cols-2 gap-2">
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Plataforma</label>
                    <select className="w-full border p-2 rounded" value={newStatementForm.platform} onChange={e => setNewStatementForm({...newStatementForm, platform: e.target.value})}>
                      <option value="Uber">Uber</option>
                      <option value="Bolt">Bolt</option>
                      <option value="Transfer">Transfer</option>
                    </select>
                 </div>
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Faturação Líquida (€)</label>
                    <input type="number" className="w-full border p-2 rounded" 
                      value={newStatementForm.netPlatformEarnings} 
                      onChange={e => {
                        const val = parseFloat(e.target.value) || 0;
                        let payout = 0;
                        if (newStatementForm.feeType === 'Taxa Fixa') {
                          payout = val - (newStatementForm.feeValue || 0);
                        } else {
                          payout = val - (val * ((newStatementForm.feeValue || 0) / 100));
                        }
                        setNewStatementForm({...newStatementForm, netPlatformEarnings: val, netDriverPayout: Math.max(0, payout)});
                      }} />
                 </div>
               </div>
               <div className="grid grid-cols-2 gap-2">
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Tipo de Dedução</label>
                    <select className="w-full border p-2 rounded" value={newStatementForm.feeType} onChange={e => {
                        const feeT = e.target.value;
                        const val = newStatementForm.netPlatformEarnings || 0;
                        let payout = 0;
                        if (feeT === 'Taxa Fixa') {
                          payout = val - (newStatementForm.feeValue || 0);
                        } else {
                          payout = val - (val * ((newStatementForm.feeValue || 0) / 100));
                        }
                        setNewStatementForm({...newStatementForm, feeType: feeT, netDriverPayout: Math.max(0, payout)});
                    }}>
                      <option value="Percentagem">Comissão (%)</option>
                      <option value="Taxa Fixa">Taxa Fixa (€)</option>
                    </select>
                 </div>
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Valor da Dedução</label>
                    <input type="number" className="w-full border p-2 rounded" 
                      value={newStatementForm.feeValue} 
                      onChange={e => {
                        const feeV = parseFloat(e.target.value) || 0;
                        const val = newStatementForm.netPlatformEarnings || 0;
                        let payout = 0;
                        if (newStatementForm.feeType === 'Taxa Fixa') {
                          payout = val - feeV;
                        } else {
                          payout = val - (val * (feeV / 100));
                        }
                        setNewStatementForm({...newStatementForm, feeValue: feeV, netDriverPayout: Math.max(0, payout)});
                      }} />
                 </div>
               </div>
               <div className="grid grid-cols-2 gap-2">
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Deduções Gasóleo (€)</label>
                    <input type="number" className="w-full border p-2 rounded" 
                      value={newStatementForm.fuelCardUsage} 
                      onChange={e => setNewStatementForm({...newStatementForm, fuelCardUsage: parseFloat(e.target.value) || 0})} />
                 </div>
                 <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Ganhos Transfer (€)</label>
                    <input type="number" className="w-full border p-2 rounded" 
                      value={newStatementForm.transfers} 
                      onChange={e => setNewStatementForm({...newStatementForm, transfers: parseFloat(e.target.value) || 0})} />
                 </div>
               </div>
               <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Payout do Motorista (€)</label>
                  <input type="number" className="w-full border p-2 rounded bg-slate-100 font-bold" 
                    value={Math.max(0, (newStatementForm.netDriverPayout || 0) + (newStatementForm.transfers || 0) - (newStatementForm.fuelCardUsage || 0))} readOnly />
               </div>
            </div>
            <div className="p-4 bg-slate-50 flex gap-2 justify-end border-t border-slate-200">
               <button onClick={() => setShowAddStatementModal(false)} className="px-4 py-2 border rounded font-bold text-slate-600">Cancelar</button>
               <button onClick={() => {
                 onSetStatementsList(prev => [{
                   id: 'stm_manual_' + Date.now(),
                   weekRange: newStatementForm.weekRange || 'Semana Manual',
                   driverId: newStatementForm.driverId || 'dr_1',
                   driverName: newStatementForm.driverName || 'Motorista Manual',
                   grossEarnings: newStatementForm.netPlatformEarnings || 0,
                   platformFees: 0,
                   netPlatformEarnings: newStatementForm.netPlatformEarnings || 0,
                   tips: 0, 
                   adjustments: 0, 
                   transfers: newStatementForm.transfers || 0,
                   fuelCardUsage: newStatementForm.fuelCardUsage || 0, 
                   damagesDeduction: 0, 
                   rentAmount: 0,
                   netDriverPayout: Math.max(0, (newStatementForm.netDriverPayout || 0) + (newStatementForm.transfers || 0) - (newStatementForm.fuelCardUsage || 0)),
                   netCompanyRevenue: (newStatementForm.netPlatformEarnings || 0) - (newStatementForm.netDriverPayout || 0),
                   vatAmount: 0, tvdeTaxAmount: 0,
                   status: 'Calculado'
                 }, ...prev]);
                 setShowAddStatementModal(false);
               }} className="px-4 py-2 bg-blue-600 text-white rounded font-bold">Criar Lançamento</button>
            </div>
          </div>
        </div>
      )}

      {showAddDriverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-slate-900 text-white p-4 flex justify-between items-center shrink-0">
              <h3 className="font-bold">{editingDriverId ? 'Editar Motorista' : 'Adicionar Novo Motorista'}</h3>
              <button onClick={() => setShowAddDriverModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto space-y-4 text-sm font-medium">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Nome Completo</label>
                  <input type="text" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none" 
                    value={newDriverForm.name || ''} onChange={e => setNewDriverForm({...newDriverForm, name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Email</label>
                  <input type="email" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                    value={newDriverForm.email || ''} onChange={e => setNewDriverForm({...newDriverForm, email: e.target.value})} placeholder="Para login na plataforma" />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Palavra-passe (Auth) {editingDriverId && <span className="font-normal normal-case text-slate-400">- Opcional para manter a atual</span>}</label>
                  <input type="password" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none text-xs font-mono"
                    value={newDriverForm.password || ''} onChange={e => setNewDriverForm({...newDriverForm, password: e.target.value})} placeholder="Senha inicial (ex: 123mudar)" />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Telemóvel</label>
                  <input type="text" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                    value={newDriverForm.phone || ''} onChange={e => setNewDriverForm({...newDriverForm, phone: e.target.value})} />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">NIF</label>
                  <input type="text" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                    value={newDriverForm.nif || ''} onChange={e => setNewDriverForm({...newDriverForm, nif: e.target.value})} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Morada</label>
                  <input type="text" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                    value={newDriverForm.address || ''} onChange={e => setNewDriverForm({...newDriverForm, address: e.target.value})} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">IBAN</label>
                  <input type="text" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                    value={newDriverForm.iban || ''} onChange={e => setNewDriverForm({...newDriverForm, iban: e.target.value})} />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 mt-2">
                <h4 className="font-bold text-slate-800 text-xs mb-3">Configurações de Remuneração e Caução</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Modelo de Remuneração</label>
                    <select className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                      value={newDriverForm.payoutModel || 'Split'} onChange={e => setNewDriverForm({...newDriverForm, payoutModel: e.target.value as any})}
                    >
                      <option value="Split">Split (Comissão Variável)</option>
                      <option value="Fixed">Taxa Fixa (Renda Semanal)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Valor Caução Retida (€)</label>
                    <input type="number" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                      value={newDriverForm.securityDeposit || 0} onChange={e => setNewDriverForm({...newDriverForm, securityDeposit: Number(e.target.value)})} />
                  </div>
                  
                  {newDriverForm.payoutModel === 'Fixed' ? (
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Renda Fixa Semanal (€)</label>
                      <input type="number" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                        value={newDriverForm.fixedWeeklyRent || 0} onChange={e => setNewDriverForm({...newDriverForm, fixedWeeklyRent: Number(e.target.value)})} />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Comissão Frotista Variável (%)</label>
                        <input type="number" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                          value={newDriverForm.variableCommission || 0} onChange={e => setNewDriverForm({...newDriverForm, variableCommission: Number(e.target.value)})} />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Custo Fixo Extra (Ex: Contabilidade/Telemetria) (€/semana)</label>
                        <input type="number" className="w-full border border-slate-200 rounded p-2 focus:border-blue-500 outline-none"
                          value={newDriverForm.fixedCommission || 0} onChange={e => setNewDriverForm({...newDriverForm, fixedCommission: Number(e.target.value)})} />
                      </div>
                    </>
                  )}
                  
                  <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-blue-700 mb-1">UUID Uber (Identificador)</label>
                      <input type="text" className="w-full border border-blue-200 rounded p-2 focus:border-blue-500 outline-none text-xs font-mono"
                        value={newDriverForm.uberUuid || ''} onChange={e => setNewDriverForm({...newDriverForm, uberUuid: e.target.value})} placeholder="Ex: 4a614f2a-..." />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-blue-700 mb-1">Identificador Bolt</label>
                      <input type="text" className="w-full border border-blue-200 rounded p-2 focus:border-blue-500 outline-none text-xs font-mono"
                        value={newDriverForm.boltUuid || ''} onChange={e => setNewDriverForm({...newDriverForm, boltUuid: e.target.value})} placeholder="Ex: 3bac54a9-..." />
                      <p className="text-[8px] text-blue-500 mt-1">Usado para identificar automaticamente o motorista ao importar CSV</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
              <button 
                onClick={() => setShowAddDriverModal(false)}
                className="px-4 py-2 text-slate-600 font-bold text-xs rounded hover:bg-slate-200 cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={async () => {
                  try {
                    setIsCreatingUser(true);
                    
                    if (newDriverForm.email && newDriverForm.password) {
                        try {
                            const secondaryApp = initializeApp(firebaseConfig, "SecondaryAuthApp" + Date.now());
                            const secondaryAuth = getAuth(secondaryApp);
                            await setPersistence(secondaryAuth, inMemoryPersistence);
                            
                            // Try to create the user. If they already exist, this might throw 'auth/email-already-in-use'
                            // which we can catch and ignore for edit scenarios, or alert the user.
                            await createUserWithEmailAndPassword(secondaryAuth, newDriverForm.email, newDriverForm.password);
                            await secondaryAuth.signOut();
                        } catch (authErr: any) {
                            if (authErr.code !== 'auth/email-already-in-use') {
                                throw authErr; // rethrow if it's a real error like weak password
                            }
                            // If it's already in use during edit, we let it proceed to update Firestore
                        }
                    }

                    if (editingDriverId) {
                      setDrivers(prev => prev.map(d => d.id === editingDriverId ? {
                        ...d,
                        ...newDriverForm,
                        payoutModel: newDriverForm.payoutModel as 'Split' | 'Fixed',
                        commissionRate: newDriverForm.variableCommission !== undefined ? newDriverForm.variableCommission : d.commissionRate
                      } : d));
                      setShowAddDriverModal(false);
                      setEditingDriverId(null);
                      alert("Motorista atualizado com sucesso!");
                    } else {
                      const newId = 'dr_' + Date.now();
                      setDrivers(prev => [{
                        id: newId,
                        name: newDriverForm.name || 'Novo Motorista',
                        email: newDriverForm.email || '',
                        phone: newDriverForm.phone || '',
                        status: 'Ativo',
                        nif: newDriverForm.nif || '',
                        address: newDriverForm.address || '',
                        iban: newDriverForm.iban || '',
                        uberUuid: newDriverForm.uberUuid || '',
                        boltUuid: newDriverForm.boltUuid || '',
                        companyId: currentCompany.id,
                        commissionRate: newDriverForm.variableCommission || 50,
                        payoutModel: newDriverForm.payoutModel as 'Split' | 'Fixed',
                        fixedWeeklyRent: newDriverForm.fixedWeeklyRent || 0,
                        variableCommission: newDriverForm.variableCommission || 0,
                        fixedCommission: newDriverForm.fixedCommission || 0,
                        securityDeposit: newDriverForm.securityDeposit || 0,
                        securityDepositRetained: 0,
                        submittedRecibos: []
                      }, ...prev]);
                      setShowAddDriverModal(false);
                      alert("Motorista adicionado com sucesso. Ele agora pode iniciar sessão no Portal do Motorista!");
                    }
                  } catch (error: any) {
                    alert("Erro ao salvar motorista: " + error.message);
                  } finally {
                    setIsCreatingUser(false);
                  }
                }}
                disabled={isCreatingUser}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded shadow-sm cursor-pointer transition-colors"
              >
                {isCreatingUser ? 'Processando...' : editingDriverId ? 'Guardar Alterações' : 'Adicionar e Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
