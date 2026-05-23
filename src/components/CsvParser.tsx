import { useState, Dispatch, SetStateAction } from 'react';
import { Upload, CheckCircle2, RefreshCw, AlertCircle, FileSpreadsheet, AlertTriangle, UserCheck } from 'lucide-react';
import { demoUberCsvPT, demoBoltCsvPT } from '../data/mockData';
import { InvoiceStatement, Driver } from '../types';

interface CsvParserProps {
  onAddGeneratedStatements: (statements: InvoiceStatement[]) => void;
  driversList: Driver[];
  onSetDriversList: any;
}

export default function CsvParser({ onAddGeneratedStatements, driversList, onSetDriversList }: CsvParserProps) {
  const [csvInput, setCsvInput] = useState('');
  const [platform, setPlatform] = useState<'Uber' | 'Bolt' | 'Transfer'>('Uber');
  const [totals, setTotals] = useState<any | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [weekPeriod, setWeekPeriod] = useState('Semana 20');

  // Settle drivers list for payout calculations
  const [calculatedPayouts, setCalculatedPayouts] = useState<any[]>([]);

  const loadPreset = (plat: 'Uber' | 'Bolt') => {
    setPlatform(plat);
    setCsvInput(plat === 'Uber' ? demoUberCsvPT : demoBoltCsvPT);
    setSuccessMsg(`Preset da ${plat} carregado no campo de texto para teste.`);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const processCsv = () => {
    if (!csvInput.trim()) {
      setErrorMsg('Por favor, cole os dados CSV ou carregue um preset de simulação.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg('');
    setSuccessMsg('');

    setTimeout(() => {
      try {
        const lines = csvInput.trim().split('\n');
        const headerLine = lines[0];
        const delimiter = headerLine.includes(';') ? ';' : ',';

        // Helper to parse line with double quotes
        const parseCsvLine = (line: string, delim: string): string[] => {
          const result: string[] = [];
          let current = '';
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === delim && !inQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += char;
            }
          }
          result.push(current.trim());
          return result;
        };

        const rows = lines.slice(1);

        const tripsCount = rows.filter(r => r.trim()).length;
        let grossAcc = 0;
        let commissionAcc = 0;
        let tipsAcc = 0;
        let tollsAcc = 0;
        let adjustmentsAcc = 0;
        let netOpReceiptAcc = 0;

        // Determine actual platform by header
        let detectedPlatform: 'Uber' | 'Bolt' | 'Transfer' = platform;
        let isNewBoltFormat = false;
        let isNewUberFormat = false;
        
        if (headerLine.includes("UUID do motorista")) {
          detectedPlatform = 'Uber';
          if (headerLine.split(delimiter).length <= 10) {
             isNewUberFormat = true;
          }
        } else if (headerLine.includes("Ganhos brutos (total)") || headerLine.includes("Identificador do motorista")) {
          detectedPlatform = 'Bolt';
          if (headerLine.includes("Gorjetas dos passageiros")) {
             isNewBoltFormat = true;
          }
        }

        // Driver grouped metrics
        const driverMap: { [key: string]: { netOpReceipt: number; gross: number; commission: number; tips: number; tolls: number; adjustments: number; uuid: string } } = {};

        rows.forEach(row => {
          if (!row.trim()) return;
          const cols = parseCsvLine(row, delimiter);

          if (detectedPlatform === 'Uber') {
            const uuid = cols[0]?.trim();
            const firstName = cols[1]?.trim() || '';
            const lastName = cols[2]?.trim() || '';
            const driverName = (firstName + ' ' + lastName).trim();
            
            // Filter fleet master rows or empty names
            if (!driverName || driverName.toLowerCase().includes("passageiro express") || driverName.toLowerCase().includes("unipessoal")) {
              return;
            }

            const netOpReceipt = parseFloat(isNewUberFormat ? cols[3]?.replace(',', '.') : cols[3]) || 0; // Pago a si
            const gross = parseFloat(isNewUberFormat ? cols[3]?.replace(',', '.') : cols[6]) || 0;
            const commission = parseFloat(isNewUberFormat ? "0" : cols[15]) || 0;
            const tips = parseFloat(isNewUberFormat ? cols[4]?.replace(',', '.') : cols[16]) || 0;
            const tolls = parseFloat(isNewUberFormat ? cols[5]?.replace(',', '.') : cols[17]) || 0;
            const adjustments = parseFloat(isNewUberFormat ? "0" : cols[18]) || 0;

            grossAcc += gross;
            commissionAcc += commission;
            tipsAcc += tips;
            tollsAcc += tolls;
            adjustmentsAcc += adjustments;
            netOpReceiptAcc += netOpReceipt;

            if (driverName) {
              const mapKey = driverName.toLowerCase();
              if (!driverMap[mapKey]) {
                driverMap[mapKey] = { netOpReceipt: 0, gross: 0, commission: 0, tips: 0, tolls: 0, adjustments: 0, uuid };
              }
              driverMap[mapKey].netOpReceipt += netOpReceipt;
              driverMap[mapKey].gross += gross;
              driverMap[mapKey].commission += commission;
              driverMap[mapKey].tips += tips;
              driverMap[mapKey].tolls += tolls;
              driverMap[mapKey].adjustments += adjustments;
            }
          } else if (detectedPlatform === 'Bolt') {
            const driverName = cols[0]?.replace(/"/g, '')?.trim();
            const uuid = (isNewBoltFormat ? cols[5] : cols[27])?.replace(/"/g, '')?.trim() || '';
            
            if (!driverName) return;

            let netOpReceipt = 0;
            let gross = 0;
            let commission = 0;
            let tips = 0;
            let tolls = 0;
            let adjustments = 0;

            if (isNewBoltFormat) {
              netOpReceipt = parseFloat(cols[4]?.replace(',', '.')) || 0;
              gross = netOpReceipt; // for new Bolt, gross is taken from net Op Receipt per user request
              tips = parseFloat(cols[2]?.replace(',', '.')) || 0;
              tolls = parseFloat(cols[3]?.replace(',', '.')) || 0;
            } else {
              netOpReceipt = parseFloat(cols[21]?.replace(',', '.')) || 0; // Ganhos líquidos
              gross = parseFloat(cols[3]?.replace(',', '.')) || 0;
              commission = -(parseFloat(cols[18]?.replace(',', '.')) || 0); // represented as deduction
              tips = parseFloat(cols[9]?.replace(',', '.')) || 0;
              tolls = parseFloat(cols[14]?.replace(',', '.')) || 0;
              adjustments = parseFloat(cols[10]?.replace(',', '.')) || 0; // campaign
            }

            grossAcc += gross;
            commissionAcc += commission;
            tipsAcc += tips;
            tollsAcc += tolls;
            adjustmentsAcc += adjustments;
            netOpReceiptAcc += netOpReceipt;

            if (driverName) {
              const mapKey = driverName.toLowerCase();
              if (!driverMap[mapKey]) {
                driverMap[mapKey] = { netOpReceipt: 0, gross: 0, commission: 0, tips: 0, tolls: 0, adjustments: 0, uuid };
              }
              driverMap[mapKey].netOpReceipt += netOpReceipt;
              driverMap[mapKey].gross += gross;
              driverMap[mapKey].commission += commission;
              driverMap[mapKey].tips += tips;
              driverMap[mapKey].tolls += tolls;
              driverMap[mapKey].adjustments += adjustments;
            }
          }
        });

        const calculatedTotals = {
          tripsCount,
          gross: grossAcc,
          commission: commissionAcc,
          tips: tipsAcc,
          tolls: tollsAcc,
          adjustments: adjustmentsAcc,
          netReceipt: netOpReceiptAcc
        };

        setPlatform(detectedPlatform);
        setTotals(calculatedTotals);

        // Map and calculate payouts per driver in conformity with commission rules
        const payoutList = Object.entries(driverMap).map(([mapKey, metrics]) => {
          // Look up driver in driversList (passed from App)
          
          const mapKeyParts = mapKey.split(' ');
          
          const driverDetails = driversList.find(d => {
            if (metrics.uuid) {
              if (detectedPlatform === 'Uber' && d.uberUuid === metrics.uuid) return true;
              if (detectedPlatform === 'Bolt' && d.boltUuid === metrics.uuid) return true;
            }
            const dbName = d.name.toLowerCase();
            if (dbName === mapKey || dbName.includes(mapKey) || mapKey.includes(dbName)) return true;
            if (d.id === 'dr_heleo' && mapKey.includes('heleodino')) return true;
            
            // Check if any significant word (length > 2) matches exactly
            const dbNameParts = dbName.split(' ');
            const matchedParts = mapKeyParts.filter(part => part.length > 2 && dbNameParts.includes(part));
            return matchedParts.length > 0;
          }) || {
            id: 'dr_temp_' + Math.floor(Math.random() * 1000),
            name: mapKey.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
            payoutModel: 'Split' as const,
            fixedWeeklyRent: 0,
            variableCommission: 45, // default
            fixedCommission: 15,    // default
            tempCreated: true
          };

          const rawNameSplitted = mapKey.split(' ');
          const uppercaseName = rawNameSplitted.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
          const finalDriverName = 'tempCreated' in driverDetails ? uppercaseName : driverDetails.name;

          const netOpReceipt = metrics.netOpReceipt; 
          
          // Apply custom variable (%) and fixed (€) commissions
          const varCommPercentage = driverDetails.variableCommission ?? 45; // default 45% to company, 55% driver
          const fixedCommAmount = driverDetails.fixedCommission ?? 15;      // default €15 to company
          
          const driverShareRatio = (100 - varCommPercentage) / 100;
          const baseDriverShare = netOpReceipt * driverShareRatio;
          
          // Deduct fixed commission
          let netPayout = baseDriverShare - fixedCommAmount;
          // Rent deduction if Hybrid/Fixed
          let rentAmount = 0;
          if (driverDetails.payoutModel === 'FixedRental') {
            rentAmount = driverDetails.fixedWeeklyRent ?? 180;
            netPayout = netOpReceipt - rentAmount - fixedCommAmount;
          } else if (driverDetails.payoutModel === 'Hybrid') {
            rentAmount = driverDetails.fixedWeeklyRent ?? 90;
            netPayout = baseDriverShare - rentAmount - fixedCommAmount;
          }

          const companyRev = netOpReceipt - netPayout;

          return {
            driverId: driverDetails.id,
            driverName: finalDriverName,
            model: driverDetails.payoutModel,
            gross: metrics.gross,
            commission: metrics.commission,
            netPlatform: netOpReceipt,
            tips: metrics.tips,
            adjustments: metrics.adjustments + metrics.tolls,
            rentAmount,
            fuelCardMock: 0, // standard card use
            variableCommissionUsed: varCommPercentage,
            fixedCommissionUsed: fixedCommAmount,
            netPayout,
            companyRev,
            unbound: 'tempCreated' in driverDetails ? true : false,
            originalKey: mapKey
          };
        });

        setCalculatedPayouts(payoutList);
        setSuccessMsg(`CSV da ${detectedPlatform} processado! Encontrados ${payoutList.length} motorista(s) vinculado(s).`);
      } catch (err: any) {
        console.error(err);
        setErrorMsg('Erro na formatação automática do arquivo CSV. Verifique o cabeçalho das colunas.');
      } finally {
        setIsProcessing(false);
      }
    }, 800);
  };

  const handleApplyToSystem = () => {
    if (calculatedPayouts.length === 0) return;

    // Auto-create/bind unmatched drivers dynamically so they represent responsible individuals!
    const newDrivers: Driver[] = [];
    calculatedPayouts.forEach(cp => {
      if (cp.unbound) {
        const exists = driversList.some(d => d.name.toLowerCase() === cp.driverName.toLowerCase() || d.id === cp.driverId);
        if (!exists) {
          const autoNif = 'PT' + Math.floor(200000000 + Math.random() * 800000000);
          newDrivers.push({
            id: cp.driverId,
            name: cp.driverName,
            email: cp.driverName.toLowerCase().replace(/\s+/g, '.') + '@client-tvde.pt',
            phone: '+351 924 000 000',
            status: 'Ativo',
            nif: autoNif,
            address: 'Registado via CSV Conciliação',
            iban: 'PT50 0000 0000 0000 0000 0000 0',
            companyId: 'comp_1',
            commissionRate: 50,
            payoutModel: 'Split',
            fixedWeeklyRent: 0,
            variableCommission: cp.variableCommissionUsed,
            fixedCommission: cp.fixedCommissionUsed,
            submittedRecibos: [],
            securityDeposit: 300,
            securityDepositRetained: 0,
            tvdeCertificateNumber: 'TVDE-' + Math.floor(10000 + Math.random() * 90000),
            tvdeCertificateExpiry: '2029-12-31',
            driverLicenseExpiry: '2034-05-21'
          });
        }
      }
    });

    if (newDrivers.length > 0) {
      onSetDriversList(prev => [...prev, ...newDrivers]);
    }

    // Map calculated mock drivers to actual statements objects expected in the admin list
    const statements: InvoiceStatement[] = calculatedPayouts.map((cp, idx) => ({
      id: 'stm_gen_' + (Date.now() + idx),
      weekRange: weekPeriod,
      platform: platform,
      driverId: cp.driverId,
      driverName: cp.driverName,
      grossEarnings: cp.gross,
      platformFees: Math.abs(cp.commission),
      netPlatformEarnings: cp.netPlatform,
      tips: cp.tips,
      adjustments: cp.adjustments,
      transfers: 0,
      fuelCardUsage: cp.fuelCardMock,
      damagesDeduction: 0,
      rentAmount: cp.rentAmount,
      netDriverPayout: Math.max(0, cp.netPayout - cp.fuelCardMock),
      netCompanyRevenue: cp.companyRev,
      vatAmount: 0,
      tvdeTaxAmount: 0,
      status: 'Calculado'
    }));

    onAddGeneratedStatements(statements);
    setSuccessMsg('As faturas semanais de repasse foram calculadas e integradas ao Painel Geral!');
    setCalculatedPayouts([]);
    setTotals(null);
    setCsvInput('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* CSV Paste Area */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4 space-y-3">
        <div className="flex justify-between items-center pb-1 border-b border-slate-100">
          <div className="flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="font-bold text-slate-900 text-xs">Conciliador de CSV Uber & Bolt</span>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => loadPreset('Uber')}
              className="text-[9px] uppercase tracking-wide bg-slate-105 hover:bg-slate-200 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-bold cursor-pointer transition-colors"
            >
              + Preset Uber
            </button>
            <button
              onClick={() => loadPreset('Bolt')}
              className="text-[9px] uppercase tracking-wide bg-slate-105 hover:bg-slate-200 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-bold cursor-pointer transition-colors"
            >
              + Preset Bolt
            </button>
          </div>
        </div>

        <div className="flex justify-between items-center bg-slate-100 p-0.5 rounded border border-slate-200">
          <div className="flex w-2/3">
            <button
              onClick={() => setPlatform('Uber')}
              className={`flex-1 text-center py-1 rounded-sm font-bold text-[11px] cursor-pointer transition-all ${platform === 'Uber' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Uber Driver Statement
            </button>
            <button
              onClick={() => setPlatform('Bolt')}
              className={`flex-1 text-center py-1 rounded-sm font-bold text-[11px] cursor-pointer transition-all ${platform === 'Bolt' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Bolt Operator Report
            </button>
            <button
              onClick={() => setPlatform('Transfer')}
              className={`flex-1 text-center py-1 rounded-sm font-bold text-[11px] cursor-pointer transition-all ${platform === 'Transfer' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Transfer Statement
            </button>
          </div>
          <div className="w-1/3 flex border-l border-slate-200 pl-2 ml-1 items-center">
            <label className="text-[9px] font-bold text-slate-500 uppercase mr-2 whitespace-nowrap">Semana</label>
            <input
               value={weekPeriod}
               onChange={(e) => setWeekPeriod(e.target.value)}
               className="w-full bg-white border border-slate-200 p-1 text-[10px] rounded outline-none focus:border-blue-500 font-mono text-slate-800"
               placeholder="Ex: Semana 20"
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Entradas CSV Brutas</label>
            <label htmlFor="csv-upload" className="cursor-pointer text-[10px] bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-0.5 rounded font-bold transition-colors">
              Importar Ficheiro CSV
              <input 
                id="csv-upload"
                type="file" 
                accept=".csv" 
                className="absolute opacity-0 w-0 h-0" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (typeof ev.target?.result === 'string') {
                      setCsvInput(ev.target.result);
                      setSuccessMsg(`Ficheiro ${file.name} importado com sucesso!`);
                      setTimeout(() => setSuccessMsg(''), 3000);
                    }
                  };
                  reader.readAsText(file);
                }} 
              />
            </label>
          </div>
          <textarea
            value={csvInput}
            onChange={(e) => setCsvInput(e.target.value)}
            placeholder="Copie as colunas do Excel/PDF, carregue um ficheiro CSV ou utilize um preset..."
            className="w-full h-40 bg-slate-50 border border-slate-200 font-mono text-[10px] p-2 text-slate-700 rounded outline-none focus:border-blue-600 focus:bg-white resize-none transition-colors"
          />
        </div>

        {errorMsg && (
          <div className="flex items-center gap-1.5 p-2 bg-red-50 text-red-800 border border-red-150 rounded text-[11px]">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-1.5 p-2 bg-emerald-50 text-emerald-800 border border-emerald-150 rounded text-[11px]">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{successMsg}</span>
          </div>
        )}

        <button
          onClick={processCsv}
          disabled={isProcessing}
          className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-2 rounded text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs border border-transparent hover:border-blue-700"
        >
          {isProcessing ? 'Calculando Repasses de TVDE...' : 'Processar & Calcular Divisão de Vendas'}
          <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Results details */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-4 flex flex-col justify-between">
        <div>
          <div className="pb-1.5 border-b border-slate-200 mb-3">
            <h3 className="font-bold text-slate-950 text-xs">Resumo da Conciliação de Contas</h3>
            <p className="text-slate-400 text-[10px]">Cálculo em conformidade com as retenções frotista. Período: {weekPeriod}</p>
          </div>

          {totals ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-center">
                <div className="bg-slate-50 p-1.5 rounded border border-slate-150">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Faturação</span>
                  <span className="text-xs font-bold text-slate-900 font-mono">€{totals.netReceipt.toFixed(2)}</span>
                </div>
                <div className="bg-slate-50 p-1.5 rounded border border-slate-150">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Comissão {platform}</span>
                  <span className="text-xs font-bold text-rose-600 font-mono">€{totals.commission.toFixed(2)}</span>
                </div>
                <div className="bg-slate-50 p-1.5 rounded border border-slate-150">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Gorjetas s/ TAX</span>
                  <span className="text-xs font-bold text-emerald-600 font-mono">€{totals.tips.toFixed(2)}</span>
                </div>
                <div className="bg-slate-50 p-1.5 rounded border border-slate-150">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Via Verde</span>
                  <span className="text-xs font-bold text-blue-600 font-mono">€{totals.tolls.toFixed(2)}</span>
                </div>
              </div>

              {/* Driver Split detailed card */}
              <div className="border border-slate-200 rounded overflow-hidden mt-3 shadow-xs">
                <div className="bg-slate-950 text-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider flex justify-between items-center">
                  <span>Resultado dos Repasses aos Motoristas</span>
                  <span className="text-blue-400 text-[9px] bg-blue-900/40 border border-blue-800 px-1 py-0.5 rounded mono">EUR</span>
                </div>
                <div className="divide-y divide-slate-150 max-h-40 overflow-y-auto">
                  {calculatedPayouts.map((cp, idx) => (
                    <div key={idx} className="p-2 py-2.5 text-xs flex justify-between items-center hover:bg-slate-100/30 transition-colors border-b border-slate-100 last:border-b-0">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-905 text-[11px]">{cp.driverName}</span>
                          {cp.unbound ? (
                            <span className="flex items-center gap-0.5 text-[8px] bg-amber-50 text-amber-700 border border-amber-200 px-1 rounded font-bold uppercase tracking-wide">
                              <AlertTriangle className="w-2 text-amber-600" />
                              Auto-Vincular
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5 text-[8px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1 rounded font-bold uppercase tracking-wide">
                              <UserCheck className="w-2 text-emerald-600" />
                              Reconhecido
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-2 text-[9px] text-slate-450 font-mono pt-1">
                          <span>Modelo: <strong>{cp.model}</strong></span>
                          <span>Bruto: €{cp.gross.toFixed(1)}</span>
                          <span>Retenções: Variável {cp.variableCommissionUsed}% + Fixa Semanal €{cp.fixedCommissionUsed}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-bold text-emerald-600 block text-xs">€{Math.max(0, cp.netPayout).toFixed(2)} NET</span>
                        <div className="flex flex-col text-[8px] text-slate-400 font-mono mt-0.5">
                          {cp.tips > 0 && <span className="text-amber-500 font-bold">+ €{cp.tips.toFixed(2)} (Gorjeta)</span>}
                          {cp.adjustments > 0 && <span className="text-blue-500 font-bold">+ €{cp.adjustments.toFixed(2)} (Via Verde/Ajustes)</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-slate-300 text-center space-y-2 border border-dashed border-slate-205 rounded-lg bg-slate-50/50">
              <Upload className="w-8 h-8 text-slate-400" />
              <p className="text-[11px] font-semibold max-w-xs text-slate-500">
                Aguardando carregamento de relatório semanal Uber/Bolt para apresentar a demonstração analítica de faturas.
              </p>
            </div>
          )}
        </div>

        {totals && (
          <div className="pt-3 border-t border-slate-200 mt-3 flex gap-2">
            <button
              onClick={() => {
                setTotals(null);
                setCalculatedPayouts([]);
                setCsvInput('');
                setErrorMsg('');
                setSuccessMsg('');
                const input = document.getElementById('csv-upload') as HTMLInputElement;
                if (input) input.value = '';
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors uppercase animate-fade-in"
            >
              Excluir
            </button>
            <button
              onClick={handleApplyToSystem}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-1.5 rounded text-[11px] uppercase tracking-wider transition-colors cursor-pointer shadow-xs border border-transparent"
            >
              Aplicar Extratos ao Geral
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
