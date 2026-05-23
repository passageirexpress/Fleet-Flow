import { useState, useEffect } from 'react';
import {
  FileSpreadsheet, ShieldCheck, Compass, Users, LayoutDashboard, Database,
  Briefcase, Landmark, CheckCircle2, ChevronRight, HelpCircle, Laptop,
  Tv, Sparkles, Building2, ExternalLink, ChevronDown, ChevronLeft, Menu, X, LogOut
} from 'lucide-react';
import { mockCompanies, mockStatements, mockDrivers } from './data/mockData';
import { InvoiceStatement, Driver, Company } from './types';
import { useFirestoreCollection } from './useFirestoreCollection';

// Importing Custom Component Modules
import AdminPanel from './components/AdminPanel';
import DriverPanel from './components/DriverPanel';
import CsvParser from './components/CsvParser';
import SettingsView from './components/SettingsView';
import StrategyHub from './components/StrategyHub';
import DigitalContracts from './components/DigitalContracts';

import { useAuth } from './AuthProvider';
import { auth } from './firebase';

import LandingPage from './components/LandingPage';

export default function App() {
  const { user, loading } = useAuth();
  
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  
  const [companiesList, setCompaniesList, companiesLoading] = useFirestoreCollection<Company>('companies');
  const [statementsList, setStatementsList, statementsLoading] = useFirestoreCollection<InvoiceStatement>('statements');
  const [driversList, setDriversList, driversLoading] = useFirestoreCollection<Driver>('drivers');

  const isDriver = user?.email && driversList.some(d => d.email === user.email);
  const isAdmin = user?.email === 'passageiroexpress@gmail.com' || (user?.email && !isDriver);
  const [activeTab, setActiveTab] = useState<'csv' | 'admin' | 'driver' | 'contracts' | 'config' | 'strategy'>('admin');
  const [adminSubTab, setAdminSubTab] = useState<'kpis' | 'fleet' | 'drivers' | 'docs' | 'payouts'>('kpis');

  const [appAlert, setAppAlert] = useState<string | null>(null);

  // Collapsible left sidebar controllers
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<string[]>(['operation', 'legal', 'config']);

  const currentCompany = companiesList.length > 0
      ? (companiesList.find(c => c.id === selectedCompanyId) || companiesList[0])
      : mockCompanies[0];

  useEffect(() => {
    if (companiesList.length > 0 && !selectedCompanyId) {
      setSelectedCompanyId(companiesList[0].id);
    }
  }, [companiesList, selectedCompanyId]);

  useEffect(() => {
    if (!isAdmin) {
      setActiveTab('driver');
    }
  }, [isAdmin]);

  const triggerAppAlert = (msg: string) => {
    setAppAlert(msg);
    setTimeout(() => setAppAlert(null), 3500);
  };

  const toggleCategory = (catId: string) => {
    setExpandedCategories(prev =>
      prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
    );
  };

  const handleAddGeneratedStatements = (newStms: InvoiceStatement[]) => {
    setStatementsList(prev => [...newStms, ...prev]);
    triggerAppAlert(`Faturas liquidadas calculadas com sucesso! ${newStms.length} extrato(s) integrado(s) ao Caixa.`);
  };

  if (loading || companiesLoading || statementsLoading || driversLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans tracking-tight grid-bg pb-12">
      {appAlert && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-950 text-slate-100 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 border border-slate-800 animate-fade-in text-xs font-semibold">
          <Sparkles className="w-4 h-4 text-blue-500 shrink-0" />
          <span>{appAlert}</span>
        </div>
      )}

      {/* Primary Global Header - Thin high contrast header matching theme */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 h-14 flex items-center">
        <div className="w-full max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-blue-600 text-white rounded flex items-center justify-center font-bold text-xs tracking-wider shadow-sm">
              FF
            </div>
            <div>
              <span className="font-bold text-slate-900 text-sm block tracking-tight">Fleet Flow Manage</span>
              <span className="text-[9px] text-slate-400 font-bold block opacity-75 leading-none mt-0.5 uppercase tracking-widest mono">
                Multi-tenant SaaS Console
              </span>
            </div>
          </div>

          {/* Quick switcher list */}
          <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
            {isAdmin && (
              <>
                <span className="hidden md:inline flex items-center gap-1 text-[11px] text-slate-400">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  Inquilino (Ambiente SaaS):
                </span>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => {
                    setSelectedCompanyId(e.target.value);
                    const comp = companiesList.find(c => c.id === e.target.value) || mockCompanies.find(c => c.id === e.target.value);
                    if (comp) {
                      triggerAppAlert(`Alternado para o frotista de ${comp.city}: ${comp.name}`);
                    }
                  }}
                  className="bg-slate-50 border border-slate-200 text-slate-800 py-1 px-2.5 rounded text-xs focus:ring-1 focus:ring-blue-500/30 outline-none font-medium cursor-pointer"
                >
                  {(companiesList.length > 0 ? companiesList : mockCompanies).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.country})
                    </option>
                  ))}
                </select>
              </>
            )}
            <button onClick={() => auth.signOut()} className="flex items-center gap-1.5 ml-2 hover:text-slate-800 text-slate-500 px-2 py-1 rounded transition-colors text-[10px] uppercase font-bold tracking-wider">
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Main Container Workspace Frame with collapsible left sidebar and main display */}
      <div className="flex-1 flex flex-col md:flex-row relative">
        
        {/* Mobile menu overlay backdrop */}
        {mobileMenuOpen && (
          <div 
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 top-14 bg-slate-950/25 backdrop-blur-xs z-10 transition-all duration-300" 
          />
        )}

        {/* Collapsible Category Sidebar menu */}
        {isAdmin && (
        <aside 
          className={`bg-white border-r border-slate-200 transition-all duration-300 flex flex-col justify-between shrink-0 z-20 
            ${mobileMenuOpen ? 'fixed left-0 top-14 bottom-0 w-64 shadow-xl' : 'hidden md:flex'} 
            ${isSidebarCollapsed ? 'md:w-16' : 'md:w-64'} md:sticky md:top-14 h-[calc(100vh-3.5rem)] select-none`}
        >
          <div className="flex-1 py-4 flex flex-col overflow-y-auto">
            
            {/* Collapse/Expand toggle on Desktop view */}
            <div className="hidden md:flex justify-end px-3 mb-3">
              <button
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded transition-colors cursor-pointer"
                title={isSidebarCollapsed ? "Expandir menu" : "Recolher menu"}
              >
                <div className={`transition-transform duration-300 ${isSidebarCollapsed ? 'rotate-180' : ''}`}>
                  <ChevronLeft className="w-4 h-4" />
                </div>
              </button>
            </div>

            {/* Inquilino Card description */}
            {!isSidebarCollapsed && (
              <div className="px-4 py-3 mb-4 mx-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-[8.5px] text-slate-400 uppercase font-black block tracking-widest leading-none">Inquilino Frotista</span>
                <span className="text-xs font-bold text-slate-800 truncate block mt-1">{currentCompany.name}</span>
                <span className="text-[9px] text-slate-500 block font-medium">{currentCompany.city}, {currentCompany.country}</span>
              </div>
            )}

            {/* Collapsible Categories Navigation */}
            <div className="space-y-4 px-2">
              
              {/* Category 1: Operação Central */}
              <div className="space-y-1">
                <button
                  onClick={() => !isSidebarCollapsed && toggleCategory('operation')}
                  className={`w-full text-left font-black tracking-widest text-[9px] text-slate-400 flex items-center justify-between p-2 uppercase transition-all rounded ${!isSidebarCollapsed ? 'hover:bg-slate-50 cursor-pointer' : 'justify-center cursor-default'}`}
                >
                  {isSidebarCollapsed ? (
                    <span className="h-px bg-slate-200 w-8 block" />
                  ) : (
                    <>
                      <span>Operação Central</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${expandedCategories.includes('operation') ? 'rotate-0' : '-rotate-90'}`} />
                    </>
                  )}
                </button>

                {(isSidebarCollapsed || expandedCategories.includes('operation')) && (
                  <div className="space-y-0.5">
                    <button
                      onClick={() => { setActiveTab('admin'); setAdminSubTab('kpis'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'admin' && adminSubTab === 'kpis'
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Caixa Geral & Dash"
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Caixa Geral & Dash</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('admin'); setAdminSubTab('fleet'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'admin' && adminSubTab === 'fleet'
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Gestão da Frota"
                    >
                      <Briefcase className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Gestão da Frota</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('admin'); setAdminSubTab('drivers'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'admin' && adminSubTab === 'drivers'
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Motoristas"
                    >
                      <Users className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Motoristas</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('admin'); setAdminSubTab('docs'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'admin' && adminSubTab === 'docs'
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Documentação"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Documentação</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('admin'); setAdminSubTab('payouts'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'admin' && adminSubTab === 'payouts'
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Repasses Gerados"
                    >
                      <Landmark className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Repasses Gerados</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('csv'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'csv' 
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-605 hover:text-slate-905 hover:bg-slate-50'
                      }`}
                      title="Conciliação de CSV Uber & Bolt"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Conciliação CSV</span>}
                      {!isSidebarCollapsed && (
                        <span className="ml-auto text-[8px] bg-blue-100 text-blue-700 font-bold px-1 rounded uppercase tracking-wide border border-blue-200">
                          CSV
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Category 2: Motoristas & Legal */}
              <div className="space-y-1">
                <button
                  onClick={() => !isSidebarCollapsed && toggleCategory('legal')}
                  className={`w-full text-left font-black tracking-widest text-[9px] text-slate-400 flex items-center justify-between p-2 uppercase transition-all rounded ${!isSidebarCollapsed ? 'hover:bg-slate-50 cursor-pointer' : 'justify-center cursor-default'}`}
                >
                  {isSidebarCollapsed ? (
                    <span className="h-px bg-slate-200 w-8 block" />
                  ) : (
                    <>
                      <span>Parceiros & Legal</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${expandedCategories.includes('legal') ? 'rotate-0' : '-rotate-90'}`} />
                    </>
                  )}
                </button>

                {(isSidebarCollapsed || expandedCategories.includes('legal')) && (
                  <div className="space-y-0.5">
                    <button
                      onClick={() => { setActiveTab('driver'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'driver' 
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Portal do Motorista TVDE"
                    >
                      <Laptop className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Portal do Motorista</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('contracts'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'contracts' 
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Contratos Digitais"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Contratos Digitais</span>}
                    </button>
                  </div>
                )}
              </div>

              {/* Category 3: SaaS & Config */}
              <div className="space-y-1">
                <button
                  onClick={() => !isSidebarCollapsed && toggleCategory('config')}
                  className={`w-full text-left font-black tracking-widest text-[9px] text-slate-400 flex items-center justify-between p-2 uppercase transition-all rounded ${!isSidebarCollapsed ? 'hover:bg-slate-50 cursor-pointer' : 'justify-center cursor-default'}`}
                >
                  {isSidebarCollapsed ? (
                    <span className="h-px bg-slate-200 w-8 block" />
                  ) : (
                    <>
                      <span>Sistema & SaaS</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${expandedCategories.includes('config') ? 'rotate-0' : '-rotate-90'}`} />
                    </>
                  )}
                </button>

                {(isSidebarCollapsed || expandedCategories.includes('config')) && (
                  <div className="space-y-0.5">
                    <button
                      onClick={() => { setActiveTab('config'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'config' 
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Configurações Gerais"
                    >
                      <Database className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Configurações Gerais</span>}
                    </button>

                    <button
                      onClick={() => { setActiveTab('strategy'); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md font-bold transition-all ${
                        activeTab === 'strategy' 
                          ? 'bg-blue-600 text-white shadow-xs' 
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                      title="Planos & Expansão"
                    >
                      <Compass className="w-4 h-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="text-xs">Estratégia & Planos</span>}
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Bottom Enterprise Badge */}
          {!isSidebarCollapsed && (
            <div className="p-3 m-3 bg-slate-900 text-white rounded-lg space-y-1 border border-slate-800">
               <div className="flex items-center gap-1">
                 <Sparkles className="w-3 h-3 text-blue-400" />
                 <span className="text-[9px] font-bold tracking-wider text-blue-400 uppercase">SaaS Enterprise</span>
               </div>
               <p className="text-[8.5px] text-slate-400 leading-normal">
                 Sincronizador automático ativo com frotistas parceiros.
               </p>
            </div>
          )}
        </aside>
        )}

        {/* Main interactive page section workspace */}
        <main className={`flex-1 min-w-0 overflow-y-auto ${!isAdmin ? 'pt-6' : ''}`}>
          <div className="max-w-7xl mx-auto px-4 py-6 md:p-6 space-y-6">

        {/* Dynamic Inner Tab Router */}
        <div className="space-y-6">
          {activeTab === 'admin' && (
            <AdminPanel
              statementsList={statementsList}
              onSetStatementsList={setStatementsList}
              selectedCompanyId={selectedCompanyId}
              driversList={driversList}
              onSetDriversList={setDriversList}
              adminSection={adminSubTab}
            />
          )}

          {activeTab === 'csv' && (
            <CsvParser
              onAddGeneratedStatements={handleAddGeneratedStatements}
              driversList={driversList}
              onSetDriversList={setDriversList}
            />
          )}

          {activeTab === 'driver' && (
            <DriverPanel
              statementsList={statementsList}
              driversList={driversList}
              onSetDriversList={setDriversList}
              currentCompany={currentCompany}
            />
          )}

          {activeTab === 'contracts' && (
            <DigitalContracts 
              driversList={driversList}
              currentCompany={currentCompany}
            />
          )}

          {activeTab === 'config' && (
            <SettingsView 
              companiesList={companiesList}
              onSetCompaniesList={setCompaniesList}
            />
          )}

          {activeTab === 'strategy' && (
            <StrategyHub />
          )}
        </div>

        {/* Information Showcase Footer and Value Pitch */}
        <div className="mt-12 pt-8 border-t border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-500">
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900">Portugal • Espanha • França</h4>
              <p className="leading-relaxed">
                Legislação TVDE/VTC totalmente unificada em um único workspace. Sincronização impecável com faturas da Uber Driver, Bolt Operator e Cabify Spain.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900">Tecnologia Confiável & Consciência Fiscal</h4>
              <p className="leading-relaxed">
                Processador de dados criptografado que evita retrabalhos manuais, salvaguardando o fluxo financeiro da empresa de frota e com taxas automáticas de portagens da Via Verde.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900">Contratos & Gestão Documental Digital</h4>
              <p className="leading-relaxed">
                Simula o controle e expiração de carteiras profissionais VTC, licenças IMT de operadoras, vistorias IPO obrigatórias e seguros de passageiros em conformidade legal.
              </p>
            </div>
          </div>
          <div className="text-center text-[10px] text-slate-400 mt-8 border-t border-slate-150 pt-4 flex flex-col md:flex-row justify-between gap-4 font-mono">
            <span>© 2026 Fleet Flow Manage Inc. All rights reserved.</span>
            <span className="flex items-center justify-center gap-1 text-slate-505 font-sans">
              Plataforma Multi-inquilino TVDE de alto desempenho para operadores europeus
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </span>
          </div>
        </div>
      </div>
    </main>
  </div>
</div>
  );
}
