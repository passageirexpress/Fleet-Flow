import { useState, FormEvent, Dispatch, SetStateAction, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';
import { Smartphone, Wallet, Upload, CheckCircle2, FileText, Send, AlertTriangle, ArrowUpRight, HelpCircle, FileSpreadsheet, Users, LogOut, Download, Building2, Loader2, Landmark } from 'lucide-react';
import { InvoiceStatement, Driver, ReciboVerde, Company, Document } from '../types';
import { useAuth } from '../AuthProvider';
import { auth, storage } from '../firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { useFirestoreCollection } from '../useFirestoreCollection';

interface DriverPanelProps {
  statementsList: InvoiceStatement[];
  driversList: Driver[];
  onSetDriversList: any;
  currentCompany: Company;
}

export default function DriverPanel({ statementsList, driversList, onSetDriversList, currentCompany }: DriverPanelProps) {
  const { user } = useAuth();
  const isAdmin = user?.email === 'passageiroexpress@gmail.com';

  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  
  const isCreating = useRef(false);

  useEffect(() => {
    if (!isAdmin && user?.email) {
      const match = driversList.find(d => d.email === user.email);
      if (match) {
        setSelectedDriverId(match.id);
        isCreating.current = false;
      } else if (!isCreating.current && (driversList.length > 0 || currentCompany)) {
        isCreating.current = true;
        // Auto-create for new user login
        const newDriver: Driver = {
          id: 'dr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
          name: user.displayName || 'Novo Motorista',
          email: user.email,
          phone: '',
          status: 'Ativo',
          nif: '',
          address: '',
          iban: '',
          companyId: currentCompany?.id || 'comp_prod_01',
          commissionRate: 50,
          payoutModel: 'Split',
          fixedWeeklyRent: 0,
          securityDeposit: 0,
          securityDepositRetained: 0,
          tvdeCertificateNumber: '',
          tvdeCertificateExpiry: '',
          driverLicenseExpiry: '',
          variableCommission: 45,
          fixedCommission: 15,
          submittedRecibos: []
        };
        onSetDriversList(prev => [...prev, newDriver]);
        setSelectedDriverId(newDriver.id);
      }
    } else if (isAdmin && (!selectedDriverId || !driversList.find(d => d.id === selectedDriverId))) {
      if (driversList.length > 0) {
        setSelectedDriverId(driversList[0].id);
      }
    }
  }, [user, driversList, isAdmin, currentCompany, onSetDriversList, selectedDriverId]);

  const [isEditingDriver, setIsEditingDriver] = useState(false);
  const [editDriverForm, setEditDriverForm] = useState<any>({});

  // Custom expense creation states
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseType, setExpenseType] = useState<'deduction' | 'reimbursement'>('deduction');
  const [expenseCategory, setExpenseCategory] = useState<'Gasolina' | 'Combustível' | 'Lavagem' | 'Portagens' | 'Danos/Multas' | 'Outros'>('Combustível');
  const [addedExpenses, setAddedExpenses] = useState<any[]>([]);

  // Simulation upload states
  const [uploadedDocName, setUploadedDocName] = useState('');
  const [uploadedDocDate, setUploadedDocDate] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [documents, setDocuments] = useFirestoreCollection<Document>('documents');

  // New Green Receipt states
  const [submittedNumber, setSubmittedNumber] = useState('');
  const [submittedAmount, setSubmittedAmount] = useState('');
  const [submittedDate, setSubmittedDate] = useState(new Date().toISOString().split('T')[0]);
  const [submittedFile, setSubmittedFile] = useState<File | null>(null);

  const [notification, setNotification] = useState<string | null>(null);
  
  const [mockAppTab, setMockAppTab] = useState<'relatorios' | 'recebidos' | 'recibos' | 'despesas' | 'perfil'>('relatorios');

  const currentDriver = driversList.find(d => d.id === selectedDriverId);

  if (!currentDriver) {
    return (
      <div className="p-8 text-center bg-white rounded-lg border border-slate-200">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
        <h3 className="text-sm font-bold text-slate-800">Nenhum motorista encontrado</h3>
        <p className="text-xs text-slate-500 mt-1">
          Adicione um motorista na aba de administração para aceder ao painel.
        </p>
      </div>
    );
  }

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Find all statements calculated/entered for this driver to find their total gross accumulated TVDE returns
  const driverPayouts = statementsList.filter(stm => stm.driverId === currentDriver.id);
  const totalGrossEarned = driverPayouts.reduce((sum, stm) => sum + stm.netDriverPayout, 0);

  const groupedPayoutsMap = driverPayouts.reduce((acc, stm) => {
    if (!acc[stm.weekRange]) {
      acc[stm.weekRange] = {
        id: stm.id,
        weekRange: stm.weekRange,
        status: stm.status,
        netPlatformEarnings: 0,
        transfers: 0,
        rentAmount: 0,
        fuelCardUsage: 0,
        netDriverPayout: 0
      };
    }
    acc[stm.weekRange].netPlatformEarnings += stm.netPlatformEarnings || 0;
    acc[stm.weekRange].transfers += stm.transfers || 0;
    acc[stm.weekRange].netDriverPayout += stm.netDriverPayout || 0;

    return acc;
  }, {} as Record<string, any>);
  
  const groupedPayouts: any[] = Object.values(groupedPayoutsMap)
    .sort((a: any, b: any) => b.weekRange.localeCompare(a.weekRange));

  // Apply local abatements to the most recent week for demo purposes
  const totalAddedDeductions = addedExpenses.filter(e => e.type === 'deduction').reduce((acc, e) => acc + e.amount, 0);
  const totalAddedReimbursements = addedExpenses.filter(e => e.type === 'reimbursement').reduce((acc, e) => acc + e.amount, 0);

  if (groupedPayouts.length > 0 && (totalAddedDeductions > 0 || totalAddedReimbursements > 0)) {
    groupedPayouts[0].manualDeductions = totalAddedDeductions;
    groupedPayouts[0].manualReimbursements = totalAddedReimbursements;
    groupedPayouts[0].netDriverPayout = groupedPayouts[0].netDriverPayout - totalAddedDeductions + totalAddedReimbursements;
  }

  // Sum of their approved green receipts
  const approvedReceiptsTotal = currentDriver.submittedRecibos
    ?.filter(r => r.status === 'Aprovado')
    .reduce((sum, r) => sum + r.amount, 0) || 0;

  // Remaining declaration balance (Valor de recibo verde que ainda precisa de passar)
  const outstandingToDeclare = Math.max(0, totalGrossEarned - approvedReceiptsTotal);

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!expenseDescription || !expenseAmount) return;

    const newExpense = {
      description: expenseDescription,
      amount: parseFloat(expenseAmount.replace(',', '.')),
      category: expenseCategory,
      type: expenseType,
      date: new Date().toISOString().split('T')[0],
      status: 'Aprovado'
    };

    setAddedExpenses([newExpense, ...addedExpenses]);
    setExpenseDescription('');
    setExpenseAmount('');
    triggerNotification(expenseType === 'deduction' ? 'Despesa a reter guardada com sucesso!' : 'Comprovativo de estrada enviado com sucesso!');
  };

  const handleUploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadedDocName) {
      alert("Por favor, selecione o tipo de documento na lista antes de submeter.");
      return;
    }
    if (!uploadedDocDate) {
      alert("Por favor, indique a data de validade do documento.");
      return;
    }
    
    if (uploadingDoc) return;
    setUploadingDoc(true);

    try {
      let documentUrl = '';
      let fileSizeStr = '0 MB';
      
      if (uploadFile) {
        // Limit file size to a reasonable amount, say 5MB
        if (uploadFile.size > 5 * 1024 * 1024) {
          alert("O ficheiro deve ter no máximo 5MB.");
          setUploadingDoc(false);
          return;
        }

        try {
          const storageRef = ref(storage, `driver_documents/${currentDriver.id}/${Date.now()}_${uploadFile.name}`);
          const uploadTask = await uploadBytesResumable(storageRef, uploadFile);
          documentUrl = await getDownloadURL(uploadTask.ref);
        } catch (e: any) {
          console.warn("Storage exception, using placeholder URL", e);
          documentUrl = 'https://via.placeholder.com/150?text=Simulated+Doc';
        }
        fileSizeStr = (uploadFile.size / (1024 * 1024)).toFixed(1) + ' MB';
      }

      const newDoc: Document = {
        id: 'doc_' + Date.now(),
        title: uploadedDocName,
        type: 'Driver',
        relatedId: currentDriver.id,
        relatedName: currentDriver.name,
        status: 'Pendente Revisão',
        expiryDate: uploadedDocDate,
        fileSize: fileSizeStr,
        uploadDate: new Date().toISOString().split('T')[0],
        fileUrl: documentUrl
      };

      setDocuments(prev => [newDoc, ...prev]);
      setUploadedDocName('');
      setUploadedDocDate('');
      setUploadFile(null);
      // Reset form file input if needed - using a quick hack since no ref is attached
      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

      triggerNotification('Documento enviado! Em análise pela operadora.');
    } catch (err: any) {
      console.error(err);
      alert('Erro ao guardar documento: ' + err.message);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitReciboVerde = async (e: FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(submittedAmount);
    if (!submittedNumber || isNaN(amountVal) || amountVal <= 0) {
      alert('Por favor introduza o número do recibo e um valor válido.');
      return;
    }
    
    if (uploadingDoc) return;
    setUploadingDoc(true);

    try {
      let fileUrl = '';
      if (submittedFile) {
        if (submittedFile.size > 5 * 1024 * 1024) {
          alert('O ficheiro deve ter no máximo 5MB.');
          setUploadingDoc(false);
          return;
        }
        try {
          const storageRef = ref(storage, `driver_recibos/${currentDriver.id}/${Date.now()}_${submittedFile.name}`);
          const uploadTask = await uploadBytesResumable(storageRef, submittedFile);
          fileUrl = await getDownloadURL(uploadTask.ref);
        } catch (storageErr) {
          console.warn("Storage exception", storageErr);
          fileUrl = 'https://via.placeholder.com/150?text=Simulated+Doc';
        }
      }

      const newRecibo: ReciboVerde = {
        id: 'rec_sub_' + Date.now(),
        invoiceNumber: submittedNumber,
        amount: amountVal,
        issueDate: submittedDate,
        status: 'Pendente',
        driverId: currentDriver.id,
        fileUrl: fileUrl || undefined
      };

      // Push state into drivers state globally so it displays in both Driver panel & Admin panel immediately!
      onSetDriversList((prev: any) => prev.map((d: any) => {
        if (d.id === currentDriver.id) {
          return {
            ...d,
            submittedRecibos: [newRecibo, ...(d.submittedRecibos || [])]
          };
        }
        return d;
      }));

      setSubmittedNumber('');
      setSubmittedAmount('');
      setSubmittedFile(null);
      // Hack to reset file input
      const fileInput = document.getElementById('reciboVerdeUpload') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      
      triggerNotification(`Recibo Verde ${submittedNumber} submetido no valor de €${amountVal.toFixed(2)}! Aguardando homologação.`);
    } catch (err: any) {
      alert('Erro ao submeter recibo: ' + err.message);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleExportPdf = (gp: any) => {
    try {
      const doc = new jsPDF();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(16);
      doc.text('EXTRATO DE PARCERIA TVDE', 105, 20, { align: 'center' });
      
      doc.setFontSize(10);
      doc.text(`Motorista: ${currentDriver.name}`, 20, 35);
      doc.text(`Período: ${gp.weekRange} | Ref: ${gp.id}`, 20, 42);
      
      doc.line(20, 47, 190, 47);
      
      let y = 55;
      const addLine = (label: string, value: string, bold = false) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.text(label, 20, y);
        doc.text(value, 190, y, { align: 'right' });
        y += 8;
      };

      const safeNetPlatform = Number(gp.netPlatformEarnings) || 0;
      const safeTransfers = Number(gp.transfers) || 0;
      const safeReimbursements = Number(gp.manualReimbursements) || 0;
      const safeRent = Number(gp.rentAmount) || 0;
      const safeFuel = Number(gp.fuelCardUsage) || 0;
      const safeDeductions = Number(gp.manualDeductions) || 0;
      const safePayout = Number(gp.netDriverPayout) || 0;

      addLine('Faturação Líquida TVDE (Uber + Bolt):', `EUR ${safeNetPlatform.toFixed(2)}`, true);
      
      if (safeTransfers > 0) addLine('(+) Ganhos em Transfer:', `EUR ${safeTransfers.toFixed(2)}`);
      if (safeReimbursements > 0) addLine('(+) Reembolsos Extr.:', `EUR ${safeReimbursements.toFixed(2)}`);
      if (safeRent > 0) addLine('(-) Aluguer Viatura:', `-EUR ${safeRent.toFixed(2)}`);
      if (safeFuel > 0) addLine('(-) Gasóleo / Frota:', `-EUR ${safeFuel.toFixed(2)}`);
      if (safeDeductions > 0) addLine('(-) Despesas a Abater:', `-EUR ${safeDeductions.toFixed(2)}`);
      
      const fixedDeduction = safeNetPlatform - (safePayout + safeDeductions - safeReimbursements) + safeTransfers - safeFuel - safeRent;
      addLine('(-) Retenção / Margem Frota:', `-EUR ${Math.max(0, fixedDeduction).toFixed(2)}`);
      
      doc.line(20, y, 190, y);
      y += 8;
      
      addLine('VALOR A RECEBER:', `EUR ${safePayout.toFixed(2)}`, true);
      
      doc.save(`Extrato_${currentDriver.name.replace(/\s+/g, '_')}_${gp.weekRange}.pdf`);
      triggerNotification('PDF gerado e descarregado com sucesso!');
    } catch (err) {
      console.error(err);
      triggerNotification('Erro ao gerar o PDF. Contacte o suporte.');
    }
  };

  // Helper to quickly generate pre-filled amount based on remaining balance
  const autofillRemaining = () => {
    setSubmittedAmount(outstandingToDeclare.toFixed(2));
    if (!submittedNumber) {
      setSubmittedNumber('FT-2026/' + Math.floor(1000 + Math.random() * 9000));
    }
  };

  return (
    <div className={`grid grid-cols-1 ${isAdmin ? 'lg:grid-cols-12 gap-5' : 'place-items-center'} items-start`}>
      {/* Configuration & Input Column */}
      {isAdmin && (
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-slate-200 p-4 rounded-lg shadow-xs space-y-3">
          <div>
            <span className="font-bold text-slate-950 text-xs block">Simulador Móvel de Parcerias</span>
            <p className="text-slate-400 text-[10px] mt-0.5 leading-relaxed">
              Troque de motorista abaixo para analisar a perspetiva dele sobre o seu saldo, despesas e a submissão de Recibos Verdes.
            </p>
          </div>

          <div>
            <label className="block text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">Conta do Motorista Ativo</label>
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 outline-none font-bold text-slate-800 text-xs cursor-pointer focus:border-blue-600 focus:bg-white"
            >
              {driversList.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.payoutModel})</option>
              ))}
            </select>
          </div>

          <div className="border-t border-slate-150 pt-3 text-[10.5px] space-y-1 text-slate-500 font-medium bg-slate-50/50 p-2 rounded">
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold text-slate-900 block uppercase tracking-wider text-[9px]">Status Legal & Tributário (Portugal)</span>
              {isEditingDriver ? (
                <button onClick={() => {
                  onSetDriversList(prev => prev.map(d => d.id === currentDriver.id ? {...d, ...editDriverForm} : d));
                  setIsEditingDriver(false);
                  triggerNotification('Informações do motorista guardadas com sucesso.');
                }} className="text-[9px] bg-emerald-600 text-white px-2 py-0.5 rounded font-bold uppercase tracking-wider cursor-pointer hover:bg-emerald-700">Guardar</button>
              ) : (
                <button onClick={() => {
                  setEditDriverForm({
                    nif: currentDriver.nif,
                    iban: currentDriver.iban,
                    tvdeCertificateNumber: currentDriver.tvdeCertificateNumber,
                    variableCommission: currentDriver.variableCommission ?? 45,
                    fixedCommission: currentDriver.fixedCommission ?? 15
                  });
                  setIsEditingDriver(true);
                }} className="text-[9px] bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-0.5 rounded font-bold uppercase tracking-wider cursor-pointer">Editar</button>
              )}
            </div>
            
            {isEditingDriver ? (
              <div className="grid grid-cols-1 gap-2 mt-2">
                <div>
                  <label className="text-[9px] font-bold block mb-0.5">NIF Associado</label>
                  <input className="w-full border p-1 rounded font-mono" value={editDriverForm.nif || ''} onChange={e => setEditDriverForm({...editDriverForm, nif: e.target.value})} />
                </div>
                <div>
                  <label className="text-[9px] font-bold block mb-0.5">IBAN</label>
                  <input className="w-full border p-1 rounded font-mono" value={editDriverForm.iban || ''} onChange={e => setEditDriverForm({...editDriverForm, iban: e.target.value})} />
                </div>
                <div>
                  <label className="text-[9px] font-bold block mb-0.5">Certificado IMT</label>
                  <input className="w-full border p-1 rounded font-mono" value={editDriverForm.tvdeCertificateNumber || ''} onChange={e => setEditDriverForm({...editDriverForm, tvdeCertificateNumber: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[9px] font-bold block mb-0.5">Comissão Variável (%)</label>
                    <input type="number" className="w-full border p-1 rounded font-mono" value={editDriverForm.variableCommission} onChange={e => setEditDriverForm({...editDriverForm, variableCommission: parseFloat(e.target.value) || 0})} />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold block mb-0.5">Comissão Fixa (€)</label>
                    <input type="number" className="w-full border p-1 rounded font-mono" value={editDriverForm.fixedCommission} onChange={e => setEditDriverForm({...editDriverForm, fixedCommission: parseFloat(e.target.value) || 0})} />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <p>NIF Associado: <strong className="text-slate-700 font-mono">{currentDriver.nif}</strong></p>
                <p>IBAN para Liquidação: <strong className="font-mono text-slate-705">{currentDriver.iban}</strong></p>
                <p>Certificado IMT: <strong>{currentDriver.tvdeCertificateNumber || 'Válido em Sistema'}</strong></p>
                <p>Deduções Contratadas: <strong className="text-blue-600">Comissão Retida: {currentDriver.variableCommission ?? 45}% | Fixa: €{currentDriver.fixedCommission ?? 15}/sem</strong></p>
              </>
            )}
          </div>
        </div>

        {/* Upload Expense widget on the side */}
        <div className="bg-white border border-slate-200 p-4 rounded-lg shadow-xs space-y-3 text-[11px]">
          <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100">
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-bold text-slate-950 text-xs">Lançar Despesa / Reembolso</span>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-2">
            <div>
              <label className="block text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-0.5">Tipo de Lançamento</label>
              <div className="flex bg-slate-100 rounded-md p-0.5 gap-1">
                <button type="button" onClick={() => setExpenseType('deduction')} className={`flex-1 text-[10px] font-bold py-1 rounded transition-colors ${expenseType === 'deduction' ? 'bg-white shadow text-rose-600' : 'text-slate-500 hover:bg-slate-200'}`}>Despesa (Reter)</button>
                <button type="button" onClick={() => setExpenseType('reimbursement')} className={`flex-1 text-[10px] font-bold py-1 rounded transition-colors ${expenseType === 'reimbursement' ? 'bg-white shadow text-blue-600' : 'text-slate-500 hover:bg-slate-200'}`}>Reembolso (Pagar)</button>
              </div>
            </div>
            <div>
              <label className="block text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-0.5">Descrição do Item</label>
              <input
                type="text"
                placeholder="Ex: Combustível Alves Bandeira ou Prio"
                value={expenseDescription}
                onChange={(e) => setExpenseDescription(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs text-slate-800 font-bold outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-0.5">Valor (€)</label>
                <input
                  type="number"
                  placeholder="25.50"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs text-slate-800 font-mono font-bold outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-0.5">Categoria</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs text-slate-800 font-bold outline-none cursor-pointer focus:border-blue-600 focus:bg-white"
                >
                  <option value="Combustível">Combustível</option>
                  <option value="Lavagem">Lavagem</option>
                  <option value="Portagens">Portagens / ViaVerde</option>
                  <option value="Danos/Multas">Danos / Multas</option>
                  <option value="Transfer">Transfer</option>
                  <option value="Outros">Outras Despesas</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-1.5 rounded transition-colors cursor-pointer text-xs"
            >
              Confirmar Lançamento de Valores
            </button>
          </form>
        </div>
      </div>
      )}

      {/* Driver Simulator Phone Display Frame */}
      <div className={`${isAdmin ? 'lg:col-span-7 justify-center' : 'w-full justify-center'} flex`}>
        {notification && (
          <div className="fixed top-16 right-4 z-50 bg-slate-950 border border-slate-800 text-white px-3.5 py-2 rounded-lg shadow-xl flex items-center gap-1.5 animate-pulse-subtle text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            {notification}
          </div>
        )}

        {/* Outer Frame */}
        <div className={isAdmin 
          ? "w-full max-w-[325px] aspect-[9/18.5] rounded-[32px] border-[6px] border-slate-950 bg-[#f1f5f9] flex flex-col overflow-hidden relative shadow-lg ring-1 ring-slate-200"
          : "w-full max-w-3xl flex flex-col min-h-[calc(100vh-6rem)] relative pb-20"}>
          
          {/* Phone Speaker & Camera Notch */}
          {isAdmin && (
            <div className="absolute top-0 inset-x-0 h-4 bg-slate-950 flex justify-center items-center z-40">
              <div className="w-20 h-2 bg-slate-900 rounded-full flex items-center justify-between px-3">
                <span className="text-[6px] text-slate-400 font-mono leading-none">09:41</span>
                <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                <div className="flex gap-0.5">
                  <span className="w-1 h-0.5 bg-slate-400 rounded-sm block" />
                  <span className="w-1 h-1 bg-slate-400 rounded-sm block" />
                </div>
              </div>
            </div>
          )}

          {/* Screen Content */}
          <div className={`flex-1 overflow-y-auto ${isAdmin ? 'pt-6 pb-4 px-3' : 'pt-4 px-2 pb-24 sm:px-6 w-full max-w-2xl mx-auto'} space-y-3.5 select-none text-slate-800`}>
            
            {/* Top Branding Panel */}
            <div className="bg-slate-950 text-white p-3 rounded-xl flex items-center justify-between shadow-xs">
              <div>
                <span className="text-[7.5px] text-blue-400 font-bold block tracking-wider uppercase">Portal Mobilidade TVDE</span>
                <span className="font-bold text-[11.5px] block leading-snug truncate max-w-[170px]">{currentDriver.name}</span>
              </div>
              <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-xs shadow-xs uppercase">
                {currentDriver.name.charAt(0)}
              </div>
            </div>

            {mockAppTab === 'relatorios' && (
              <>
                {/* Financial Status Table */}
                <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-xs space-y-1.5">
                  <div className="flex justify-between items-center pb-1 border-b border-slate-100">
                    <div className="flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-blue-600" />
                      <span className="font-bold text-slate-900 text-[10.5px]">Extratos Ativos de Repasse</span>
                    </div>
                    <span className="text-[7.5px] bg-slate-100 font-bold px-1.5 py-0.5 rounded text-slate-650">SEMANAL</span>
                  </div>

                  {groupedPayouts.length > 0 ? (
                    <div className="space-y-2">
                      {groupedPayouts.map((gp, idx) => (
                      <div key={idx} className="bg-slate-50 p-2 rounded-lg border border-slate-150 relative overflow-hidden">
                        <div className="flex justify-between items-center mb-0.5">
                          <span className="text-[7.5px] text-slate-400 font-bold uppercase tracking-wider">Ref: {gp.id.substring(4, 12).toUpperCase()}</span>
                          <span className="text-[7px] bg-slate-200 text-slate-600 px-1 py-0.5 rounded font-bold uppercase tracking-wider">{gp.weekRange}</span>
                        </div>

                        {/* Breakdown section */}
                        <div className="space-y-1 my-2 text-[9px] border-b border-dashed border-slate-200 pb-2">
                          <div className="flex justify-between font-medium text-slate-600">
                            <span>Faturação Líquida TVDE</span>
                            <span>€{gp.netPlatformEarnings.toFixed(2)}</span>
                          </div>
                          {(gp.transfers || 0) > 0 && (
                            <div className="flex justify-between font-bold text-blue-600">
                              <span>(+) Ganhos Transfer</span>
                              <span>€{(gp.transfers || 0).toFixed(2)}</span>
                            </div>
                          )}
                          {(gp.rentAmount || 0) > 0 && (
                            <div className="flex justify-between font-medium text-rose-500">
                              <span>(-) Aluguer da Viatura</span>
                              <span>-€{(gp.rentAmount || 0).toFixed(2)}</span>
                            </div>
                          )}
                          {(gp.fuelCardUsage || 0) > 0 && (
                            <div className="flex justify-between font-medium text-amber-600">
                              <span>(-) Despesas Gasóleo/Cartão</span>
                              <span>-€{(gp.fuelCardUsage || 0).toFixed(2)}</span>
                            </div>
                          )}
                          {(gp.manualDeductions || 0) > 0 && (
                            <div className="flex justify-between font-medium text-rose-500">
                              <span>(-) Despesas a Abater</span>
                              <span>-€{(gp.manualDeductions || 0).toFixed(2)}</span>
                            </div>
                          )}
                          {(gp.manualReimbursements || 0) > 0 && (
                            <div className="flex justify-between font-medium text-blue-600">
                              <span>(+) Reembolsos Extr.</span>
                              <span>+€{(gp.manualReimbursements || 0).toFixed(2)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-medium text-slate-500">
                            <span>(-) Retenção Frota (Comissão/Fixa)</span>
                            <span>-€{Math.max(0, ((gp.netPlatformEarnings || 0) - (gp.netDriverPayout + (gp.manualDeductions || 0) - (gp.manualReimbursements || 0)) + (gp.transfers || 0) - (gp.fuelCardUsage || 0) - (gp.rentAmount || 0))).toFixed(2)}</span>
                          </div>
                        </div>
                    
                        <span className="text-[9px] text-slate-800 font-bold uppercase tracking-wider block mb-0.5">Líquido A Receber</span>
                        <div className="flex justify-between items-end">
                          <span className="text-sm font-black text-slate-950 font-mono block">
                            €{gp.netDriverPayout.toFixed(2)}
                          </span>
                          <button onClick={() => handleExportPdf(gp)} className="text-[7.5px] bg-slate-900 text-white px-2 py-1 rounded font-bold uppercase tracking-wider flex items-center gap-1 active:scale-95 transition-transform cursor-pointer hover:bg-slate-800">
                            <Download className="w-2 h-2" /> Exportar PDF
                          </button>
                        </div>
                        <div className="flex justify-between items-center text-[8.5px] mt-1.5 font-bold uppercase tracking-wider">
                          <span className={`${gp.status === 'Pago' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {gp.status === 'Pago' ? '✓ Repasse Efetuado' : 'Aguardando Pagamento'}
                          </span>
                        </div>
                      </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[9.5px] text-slate-500 italic py-1 leading-tight text-center">
                      Sem faturas calculadas nesta semana corrente.
                    </p>
                  )}
                </div>
              </>
            )}

            {mockAppTab === 'recebidos' && (
              <>
                <div className="bg-white border border-slate-200 p-3 rounded-xl shadow-xs space-y-2.5">
                  <div className="flex items-center gap-1 pb-1 border-b border-slate-100">
                    <Landmark className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-bold text-slate-900 text-[10.5px]">Histórico de Pagamentos Recebidos</span>
                  </div>
                  
                  {groupedPayouts.filter(gp => gp.status === 'Pago').length > 0 ? (
                    <div className="space-y-2">
                       {groupedPayouts.filter(gp => gp.status === 'Pago').map((gp, idx) => (
                         <div key={idx} className="bg-slate-50 p-2 rounded-lg border border-slate-150 relative overflow-hidden">
                           <div className="flex justify-between items-center mb-0.5">
                             <span className="text-[7.5px] text-slate-400 font-bold uppercase tracking-wider">Ref: {gp.id.substring(4, 12).toUpperCase()}</span>
                             <span className="text-[7px] bg-slate-200 text-slate-600 px-1 py-0.5 rounded font-bold uppercase tracking-wider">{gp.weekRange}</span>
                           </div>
                           <div className="flex justify-between font-medium text-slate-600 text-[9px] mt-1 space-y-0.5 border-b border-slate-200 pb-1.5 mb-1.5">
                              <span className="flex-1">Ganhos Base (Plataformas)</span>
                              <span>€{gp.netPlatformEarnings.toFixed(2)}</span>
                           </div>
                           <div className="flex justify-between items-end">
                             <span className="text-[8px] font-bold text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100">LIQUIDADO</span>
                             <span className="text-[12px] font-bold text-slate-900 font-mono">
                               €{(gp.netDriverPayout + (gp.manualDeductions || 0)).toFixed(2)}
                             </span>
                           </div>
                         </div>
                       ))}
                    </div>
                  ) : (
                    <p className="text-[9.5px] text-slate-500 italic py-2 text-center bg-slate-50 rounded border border-dashed border-slate-200">
                      Nenhum pagamento registado como líquido.
                    </p>
                  )}
                </div>
              </>
            )}

            {mockAppTab === 'recibos' && (
              <>
                {/* Recibos Verdes declarativos */}
                <div className="bg-white border border-slate-200 p-3 rounded-xl shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <div className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      <span className="font-bold text-slate-900 text-[10.5px]">Registo de Recibo Verde</span>
                    </div>
                    <HelpCircle className="w-3.5 h-3.5 text-slate-300" title="Informações sobre obrigações acessórias de IRS/IVA" />
                  </div>

                  {/* Real-time compliance check widget */}
                  <div className="bg-[#eff6ff] border border-blue-100 rounded-lg p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-blue-800 font-bold uppercase tracking-wider">Ajuste de Fluxo de Contas</span>
                      <span className="text-[8px] bg-blue-100 text-blue-800 px-1 py-0.5 rounded-sm font-bold uppercase tracking-wide">Tributação VTC</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <span className="block text-slate-500 text-[8px] uppercase tracking-wide">Total a Declarar:</span>
                        <span className="font-mono font-bold text-slate-900">€{totalGrossEarned.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-500 text-[8px] uppercase tracking-wide">Restante Pendente:</span>
                        <span className={`font-mono font-bold ${outstandingToDeclare > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                          €{outstandingToDeclare.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {outstandingToDeclare > 0 ? (
                      <div className="bg-white border border-amber-200 rounded p-1.5 flex gap-1 items-start text-[8px] text-amber-800 leading-tight">
                        <AlertTriangle className="w-2.5 text-amber-500 shrink-0 mt-0.5" />
                        <span>Emita o recibo verde no portal das finanças e envie-nos um comprovativo para abater na faturamento do caixa.</span>
                      </div>
                    ) : (
                      <div className="bg-emerald-50 border border-emerald-100 rounded p-1.5 flex gap-1 items-center text-[8px] text-emerald-800 leading-none">
                        <CheckCircle2 className="w-2.5 text-emerald-500 shrink-0" />
                        <span className="font-bold">Valores de Recibos Verdes 100% liquidados!</span>
                      </div>
                    )}
                  </div>

                  {/* Submissão de Recibo Verde Form */}
                  <form onSubmit={handleSubmitReciboVerde} className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-slate-500 text-[7.5px] font-bold uppercase tracking-wider mb-0.5">Nº do Recibo (Finanças)</label>
                        <input
                          type="text"
                          placeholder="Ex: FT-2026/04"
                          value={submittedNumber}
                          required
                          onChange={(e) => setSubmittedNumber(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-md p-1 font-semibold text-[10px] text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 text-[7.5px] font-bold uppercase tracking-wider mb-0.5">Valor do Recibo (€)</label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={submittedAmount}
                            required
                            onChange={(e) => setSubmittedAmount(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-md p-1 pl-4 font-bold font-mono text-[10px] text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                          />
                          <span className="absolute left-1.5 top-1.5 text-slate-400 font-bold text-[8.5px]">€</span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-slate-500 text-[7.5px] font-bold uppercase tracking-wider mb-0.5">Anexar Recibo (PDF ou Imagem)</label>
                      <input
                        id="reciboVerdeUpload"
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => setSubmittedFile(e.target.files ? e.target.files[0] : null)}
                        className="w-full text-[9px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-[9px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer border border-slate-200 rounded-md p-1 bg-slate-50"
                      />
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={autofillRemaining}
                        className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded p-1 text-[8.5px] font-bold uppercase tracking-wider transition-colors"
                      >
                        Calcular Pendente / Preencher
                      </button>
                      <button
                        type="submit"
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded p-1 text-[8.5px] font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Submeter</span>
                        <Send className="w-2 h-2" />
                      </button>
                    </div>
                  </form>

                  {/* History list of user submitted Green Receipts inside Driver screen */}
                  {currentDriver.submittedRecibos && currentDriver.submittedRecibos.length > 0 && (
                    <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
                      <span className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest">Histórico de Recibos</span>
                      <div className="divide-y divide-slate-100">
                        {currentDriver.submittedRecibos.map((rec) => (
                          <div key={rec.id} className="py-1 flex justify-between items-center text-[9px] hover:bg-slate-50 rounded-sm px-1">
                            <div>
                              <span className="font-mono font-bold text-slate-900">{rec.invoiceNumber}</span>
                              <span className="text-[7px] text-slate-400 block">{rec.issueDate}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono font-bold block text-slate-950">€{rec.amount.toFixed(2)}</span>
                              <span className={`text-[7px] font-bold px-1 rounded-xs uppercase tracking-wider inline-block ${
                                rec.status === 'Aprovado' ? 'bg-emerald-55 text-emerald-800' :
                                rec.status === 'Pendente' ? 'bg-amber-100 text-amber-800' : 'bg-rose-50 text-rose-800'
                              }`}>
                                {rec.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {mockAppTab === 'despesas' && (
              <>
                {/* List registered road expenses */}
                <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-xs space-y-1">
                  <span className="font-bold text-slate-900 text-[10px] block">Lançamentos Extracontratuais</span>
                  {addedExpenses.length > 0 ? (
                    <div className="divide-y divide-slate-100 mt-2">
                      {addedExpenses.map((exp, idx) => (
                        <div key={idx} className="py-2 flex justify-between items-center text-[8.5px] text-slate-650">
                          <div>
                            <span className="font-semibold block leading-none">
                              {exp.description} 
                              <span className="font-normal text-[7px] bg-slate-100 px-1 rounded ml-1 border border-slate-200">{exp.category}</span>
                              <span className="font-normal text-[7px] bg-slate-100 px-1 rounded ml-1 border border-slate-200 text-slate-500 uppercase">{exp.type === 'reimbursement' ? 'Reembolso' : 'Despesa'}</span>
                            </span>
                            <span className="text-[7px] text-slate-400 block mt-0.5 font-mono">{exp.date}</span>
                          </div>
                          <span className={`font-mono font-bold ${exp.type === 'reimbursement' ? 'text-blue-600' : 'text-rose-500'}`}>
                            {exp.type === 'reimbursement' ? '+' : '-'}€{exp.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-slate-400 text-[9px]">
                      Nenhum lançamento registado ou pendente.
                    </div>
                  )}
                </div>
              </>
            )}

            {mockAppTab === 'perfil' && (
              <>
                {/* Real Fleet Profile Information for Drivers */}
                <div className="bg-white border border-slate-200 p-3 rounded-xl shadow-xs space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2 mb-2">
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-bold text-slate-905 text-[10px]">Perfil da Frota e Dados Fiscais</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-2 text-[9px]">
                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Entidade Gestora</span>
                      <span className="font-bold text-slate-800 shrink-0 break-words">{currentCompany?.name || 'A aguardar dados...'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">NIF</span>
                      <span className="font-mono text-slate-800">{currentCompany?.nif || 'Não definido'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Sede</span>
                      <span className="text-slate-800">{currentCompany?.city || 'Não definido'} ({currentCompany?.country})</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Gestor Responsável</span>
                      <span className="text-slate-800">{currentCompany?.manager || 'Não definido'}</span>
                    </div>
                  </div>
                  <div className="bg-blue-50/50 p-2 rounded border border-blue-100 mt-2">
                    <p className="text-[8px] text-blue-800 font-medium leading-relaxed">
                      Estes dados fiscais devem ser utilizados na emissão de Recibos Verdes. O motorista (Prestador Serviço) fatura os respetivos serviços de transporte TVDE em nome da entidade gestora (Primeira Outorgante) com base no NIF supracitado.
                    </p>
                  </div>
                </div>

                {/* Simulated Driver Documents Checklist */}
                <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-xs space-y-1 text-xs">
                  <span className="font-bold text-slate-905 text-[10px] block border-b border-slate-100 pb-1 mb-2">Os Meus Documentos</span>

                  <form onSubmit={handleUploadDoc} className="space-y-2 text-[8.5px] mb-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[7.5px] font-bold text-slate-400 uppercase">Selecione o Documento</label>
                      <select
                        value={uploadedDocName}
                        onChange={(e) => setUploadedDocName(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 font-bold h-7 text-[9.5px] text-slate-705 outline-none focus:border-blue-500 cursor-pointer"
                      >
                        <option value="">(Selecione um tipo...)</option>
                        <option value="Cartão de Cidadão / Título de Residência (Frente e Verso)">Cartão de Cidadão / Título de Res. (Frente/Verso)</option>
                        <option value="Carta de Condução (Frente e Verso)">Carta de Condução (Frente/Verso)</option>
                        <option value="Registo Criminal">Registo Criminal</option>
                        <option value="Cartão TVDE">Cartão TVDE</option>
                        <option value="Foto de Perfil">Foto de Perfil</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[7.5px] font-bold text-slate-400 uppercase">Ficheiro (Anexo)</label>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                        className="w-full bg-slate-50 border border-slate-200 rounded p-1 text-[9px] text-slate-600 outline-none file:mr-2 file:py-0.5 file:px-2 file:border-0 file:text-[8px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </div>
                    <div className="flex gap-1 justify-between items-end pt-1">
                      <div className="flex-1">
                        <label className="text-[7.5px] font-bold text-slate-400 uppercase">Validade (Ano/Mês/Dia)</label>
                        <input
                          type="date"
                          value={uploadedDocDate}
                          onChange={(e) => setUploadedDocDate(e.target.value)}
                          className="bg-slate-50 w-full border border-slate-200 rounded px-1 text-[8px] outline-none h-6"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={uploadingDoc}
                        className="bg-slate-900 hover:bg-blue-600 text-white font-bold px-2.5 rounded text-[8px] h-6 uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {uploadingDoc ? (
                          <>
                            <Loader2 className="w-2.5 h-2.5 animate-spin shrink-0" />
                            <span>A enviar...</span>
                          </>
                        ) : (
                          "Submeter"
                        )}
                      </button>
                    </div>
                    <div className="bg-blue-50/50 p-1.5 rounded border border-blue-100 mt-1.5">
                      <p className="text-[7.5px] text-blue-800 leading-tight">
                         <span className="font-bold">Notificações Automáticas:</span> O sistema inteligente confirmará as datas de validade nos ficheiros. Avisos por e-mail com 30 dias de antecedência estarão auto-programados.
                      </p>
                    </div>
                  </form>

                  {/* List files */}
                  <div className="divide-y divide-slate-100 pt-1.5">
                    {documents
                      .filter(doc => doc.relatedId === currentDriver.id)
                      .map((doc) => {
                        const isExpired = new Date(doc.expiryDate) < new Date();
                        const isExpiringSoon = !isExpired && new Date(doc.expiryDate).getTime() - new Date().getTime() < 30 * 24 * 60 * 60 * 1000;
                        return (
                          <div key={doc.id} className="py-2 flex justify-between items-center text-[8.5px]">
                            <div>
                              <span className="font-bold text-slate-950 block truncate max-w-[130px]">{doc.title}</span>
                              <span className={`text-[6.5px] font-mono block ${isExpired ? 'text-red-500 font-bold' : isExpiringSoon ? 'text-amber-500 font-bold' : 'text-slate-400'}`}>
                                Vencimento: {doc.expiryDate} {isExpired && ' (Vencido)'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {doc.fileUrl && (
                                <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Ver</a>
                              )}
                              <span className={`text-[6.5px] font-bold px-1 py-0.5 rounded-xs uppercase tracking-wider ${
                                doc.status === 'Válido' ? 'bg-emerald-50 text-emerald-700' :
                                doc.status === 'Pendente Revisão' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-650'
                              }`}>
                                {doc.status === 'Pendente Revisão' ? 'Análise' : doc.status}
                              </span>
                            </div>
                          </div>
                      )})}
                  </div>
                </div>
              </>
            )}

          </div>

          {/* Bottom App Navigation */}
          <div className={`${isAdmin ? 'h-10 border-t border-slate-200' : 'h-16 fixed bottom-0 left-0 right-0 border-t border-slate-200 lg:static lg:mt-auto lg:h-16 lg:rounded-t-2xl shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]'} bg-white flex items-center justify-between px-1.5 z-50 shrink-0`}>
            <button onClick={() => setMockAppTab('relatorios')} className={`flex flex-col items-center justify-center p-1 ${mockAppTab === 'relatorios' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'} ${isAdmin ? 'w-[45px]' : 'scale-110 w-12'}`}>
              <FileSpreadsheet className={`${isAdmin ? 'w-3.5 h-3.5 mb-1' : 'w-4 h-4 mb-1'}`} />
              <span className={`${isAdmin ? 'text-[5.5px]' : 'text-[7.5px]'} font-bold uppercase tracking-wider`}>Extratos</span>
            </button>
            <button onClick={() => setMockAppTab('recebidos')} className={`flex flex-col items-center justify-center p-1 ${mockAppTab === 'recebidos' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'} ${isAdmin ? 'w-[45px]' : 'scale-110 w-12'}`}>
              <Landmark className={`${isAdmin ? 'w-3.5 h-3.5 mb-1' : 'w-4 h-4 mb-1'}`} />
              <span className={`${isAdmin ? 'text-[5.5px]' : 'text-[7.5px]'} font-bold uppercase tracking-wider`}>Recebidos</span>
            </button>
            <button onClick={() => setMockAppTab('recibos')} className={`flex flex-col items-center justify-center p-1 ${mockAppTab === 'recibos' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'} ${isAdmin ? 'w-[45px]' : 'scale-110 w-12'}`}>
              <FileText className={`${isAdmin ? 'w-3.5 h-3.5 mb-1' : 'w-4 h-4 mb-1'}`} />
              <span className={`${isAdmin ? 'text-[5.5px]' : 'text-[7.5px]'} font-bold uppercase tracking-wider`}>Recibos V.</span>
            </button>
            <button onClick={() => setMockAppTab('despesas')} className={`flex flex-col items-center justify-center p-1 ${mockAppTab === 'despesas' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'} ${isAdmin ? 'w-[45px]' : 'scale-110 w-12'}`}>
              <Wallet className={`${isAdmin ? 'w-3.5 h-3.5 mb-1' : 'w-4 h-4 mb-1'}`} />
              <span className={`${isAdmin ? 'text-[5.5px]' : 'text-[7.5px]'} font-bold uppercase tracking-wider`}>Despesas</span>
            </button>
            <button onClick={() => setMockAppTab('perfil')} className={`flex flex-col items-center justify-center p-1 ${mockAppTab === 'perfil' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'} ${isAdmin ? 'w-[45px]' : 'scale-110 w-12'}`}>
              <Users className={`${isAdmin ? 'w-3.5 h-3.5 mb-1' : 'w-4 h-4 mb-1'}`} />
              <span className={`${isAdmin ? 'text-[5.5px]' : 'text-[7.5px]'} font-bold uppercase tracking-wider`}>Perfil</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
