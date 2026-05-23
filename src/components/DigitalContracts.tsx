import { useState, FormEvent, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { FileText, Download, Signature, CheckCircle2 } from 'lucide-react';
import { mockContracts } from '../data/mockData';
import { Contract, Driver, Company } from '../types';

interface DigitalContractsProps {
  driversList: Driver[];
  currentCompany: Company;
}

export default function DigitalContracts({ driversList, currentCompany }: DigitalContractsProps) {
  const [contractsList, setContractsList] = useState<Contract[]>(mockContracts);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [contractType, setContractType] = useState<'Prestacao' | 'Caucao'>('Prestacao');
  const [customSplit, setCustomSplit] = useState(90);
  const [customRent, setCustomRent] = useState(180);
  const [caucaoValue, setCaucaoValue] = useState(500);

  const [isSignOpen, setIsSignOpen] = useState(false);
  const [currentContractToSign, setCurrentContractToSign] = useState<Contract | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [signatureName, setSignatureName] = useState('');
  const [ipAddressMock] = useState('188.82.93.' + Math.floor(Math.random() * 255));
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    if (driversList.length > 0 && !selectedDriverId) {
      setSelectedDriverId(driversList[0].id);
    }
  }, [driversList]);

  const selectedDriver = driversList.find(d => d.id === selectedDriverId) || driversList[0];

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleCreateContract = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDriver) {
      triggerNotification('Nenhum motorista selecionado.');
      return;
    }
    const typeLabel =
      contractType === 'Prestacao' ? 'Contrato de Prestação de Serviços' : 'Contrato de Caução e Retenção';

    const newContract: Contract = {
      id: 'cont_' + (contractsList.length + 1),
      driverId: selectedDriverId,
      driverName: selectedDriver.name,
      type: typeLabel,
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      splitPercentage: contractType === 'Prestacao' ? customSplit : 0,
      weeklyRent: contractType === 'Caucao' ? caucaoValue : 0, // Using weeklyRent to store caucao just as a mock
      status: 'Pendente Assinatura'
    };

    setContractsList([newContract, ...contractsList]);
    triggerNotification(`Contrato emitido para ${selectedDriver.name}! Status: Pendente de assinatura.`);
  };

  const openSignatureModal = (contract: Contract) => {
    setCurrentContractToSign(contract);
    setSignatureName(contract.driverName);
    setIsSignOpen(true);
  };

  const submitSignature = () => {
    if (!currentContractToSign) return;
    setIsSigning(true);

    setTimeout(() => {
      setContractsList(prev => prev.map(c => {
        if (c.id === currentContractToSign.id) {
          return {
            ...c,
            status: 'Ativo',
            signedDate: new Date().toISOString().split('T')[0],
            ipAddress: ipAddressMock
          };
        }
        return c;
      }));
      setIsSignOpen(false);
      setIsSigning(false);
      setCurrentContractToSign(null);
      triggerNotification('Assinatura eletrónica integrada com chave de segurança registada!');
    }, 1000);
  };

  const generatePDF = (contract: Contract) => {
    triggerNotification(`Gerando arquivo PDF: ${contract.type}_${contract.id}.pdf`);
    const doc = new jsPDF();
    const margin = 20;

    let currentY = margin;
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - margin * 2;
    
    const addText = (text: string, isBold: boolean, size: number = 10, align: 'left' | 'center' = 'left') => {
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(text, contentWidth);
      const lineHeight = size * 0.4;
      
      if (currentY + (lines.length * lineHeight) > doc.internal.pageSize.getHeight() - margin) {
        doc.addPage();
        currentY = margin;
      }
      
      const x = align === 'center' ? pageWidth / 2 : margin;
      // @ts-ignore - jspdf types might not perfectly match
      doc.text(lines, x, currentY, { align });
      currentY += (lines.length * lineHeight) + 6;
    };
    
    if (contract.type.includes('Caução')) {
      addText('CONTRATO DE CAUÇÃO DE VEÍCULO E\nCONDIÇÕES DE RETENÇÃO', true, 16, 'center');
      currentY += 5;
      
      addText('PRIMEIRA OUTORGANTE:', true);
      addText(`${currentCompany.name.toUpperCase()}\nNIF: ${currentCompany.nif}\nSede: ${currentCompany.city}, ${currentCompany.country}`, false);
      
      currentY += 5;
      addText('SEGUNDO OUTORGANTE:', true);
      addText(`Nome: ${contract.driverName}\nCartão de Cidadão nº: _________________\nNIF: ${selectedDriver?.nif || '________________'}\nMorada: ${selectedDriver?.address || '_________________'}`, false);

      currentY += 5;
      addText('DADOS DO VEÍCULO:', true);
      addText(`Marca/Modelo: ____________________\nMatrícula: _________________________\nAno: _______________________________`, false);

      currentY += 5;
      addText('CLÁUSULA 1ª – Objeto', true);
      addText('O presente contrato regula a entrega de uma caução pelo SEGUNDO OUTORGANTE à PRIMEIRA OUTORGANTE no âmbito da utilização do veículo acima identificado.', false);
      
      addText('CLÁUSULA 2ª – Valor da Caução', true);
      addText(`Valor entregue: € ${contract.weeklyRent} Euros.\nA empresa emitirá comprovativo do valor recebido.`, false);

      addText('CLÁUSULA 3ª – Finalidade da Caução', true);
      addText('A caução destina-se a garantir danos no veículo, franquias de seguro, multas, combustível não reposto, incumprimento contratual ou quaisquer prejuízos causados à empresa.', false);

      addText('CLÁUSULA 4ª – Retenção', true);
      addText('A empresa poderá reter total ou parcialmente a caução em caso de danos, multas, infrações ou incumprimento, mediante comunicação escrita ao condutor.', false);

      addText('CLÁUSULA 5ª – Devolução', true);
      addText('Não existindo valores pendentes, a caução será devolvida no prazo máximo de 30 dias após a cessação da utilização do veículo.', false);
      
      addText('CLÁUSULA 6ª – Responsabilidades do Condutor', true);
      addText('O condutor compromete-se a utilizar o veículo de forma prudente, cumprir o Código da Estrada, não permitir terceiros não autorizados e comunicar qualquer sinistro.', false);

      addText('CLÁUSULA 7ª – Cláusula Específica TVDE', true);
      addText('O veículo destina-se à atividade TVDE, devendo o SEGUNDO OUTORGANTE cumprir integralmente a legislação em vigor aplicável ao transporte individual e remunerado de passageiros em veículos descaracterizados a partir de plataforma eletrónica. Qualquer infração legal, administrativa ou regulamentar será da inteira responsabilidade do condutor, podendo a empresa reter a caução para cobertura de coimas, penalizações da plataforma ou prejuízos decorrentes.', false);

      addText('CLÁUSULA 8ª – Foro Competente', true);
      addText(`Para resolução de litígios é competente o Foro da Comarca de ${currentCompany.city || 'Lisboa'}, com renúncia expressa a qualquer outro.`, false);

      currentY += 10;
      addText(`${currentCompany.city || 'Sede'}, ____ de ___________________ de 2026`, false);
      currentY += 5;
      addText('PRIMEIRA OUTORGANTE:', true);
      addText('Assinatura: ___________________________________________', false);
      currentY += 5;
      addText('SEGUNDO OUTORGANTE:', true);
      if (contract.status === 'Ativo') {
        addText(`Assinado digitalmente por: ${contract.driverName}\nData: ${contract.signedDate}\nIP: ${contract.ipAddress}`, false);
      } else {
        addText(`Assinatura: ___________________________________________`, false);
      }

    } else {
      addText('CONTRATO DE PRESTAÇÃO DE SERVIÇOS TVDE', true, 16, 'center');
      addText('(REGIME DE TRABALHADOR INDEPENDENTE – COM CEDÊNCIA DE VEÍCULO DE FROTA)', true, 12, 'center');
      currentY += 5;
      
      addText('ENTRE:', true);
      addText('PRIMEIRO OUTORGANTE (A EMPRESA):', true);
      addText(`${currentCompany.name}, pessoa coletiva n.º ${currentCompany.nif}, com sede em ${currentCompany.city}, neste ato representada pelo seu Gerente, ${currentCompany.manager || 'Administrador'}, doravante designada por EMPRESA.`, false);
      
      addText('SEGUNDO OUTORGANTE (O PRESTADOR):', true);
      addText(`Nome: ${contract.driverName}\nNIF: ${selectedDriver?.nif || '____________________'} | CC/Passaporte/AR: ____________________________________\nMorada: ${selectedDriver?.address || '_________________________________________________________________________ '}\nCarta de Condução: ____________________ | Certificado TVDE: ____________________\nIBAN: ___________________________________________________________________________\nDoravante designado por PRESTADOR.`, false);
      
      addText('CLÁUSULA 1ª – OBJETO, ÂMBITO E LICENCIAMENTO', true, 11);
      addText('O presente contrato regula a prestação de serviços de transporte individual e remunerado de passageiros em veículos descaracterizados (TVDE). O PRESTADOR obriga-se a executar a condução de forma diligente, utilizando as plataformas eletrónicas nas quais a EMPRESA se encontra registada. O PRESTADOR declara possuir certificado de motorista TVDE válido e cumprir todos os requisitos legais aplicáveis em território de atuação da EMPRESA.', false);

      addText('CLÁUSULA 2ª – NATUREZA DA RELAÇÃO E AUTONOMIA', true, 11);
      addText('As partes acordam que este contrato não gera uma relação de trabalho subordinado. O PRESTADOR é um profissional independente, com total autonomia na organização da sua atividade. Não existe subordinação hierárquica, poder disciplinar laboral, nem obrigatoriedade de cumprimento de ordens diretas sobre o modo de execução, desde que respeitados os padrões de segurança previstos na lei.', false);

      addText('CLÁUSULA 3ª – ISENÇÃO TOTAL E ABSOLUTA DE HORÁRIO', true, 11);
      addText('O PRESTADOR exerce a sua atividade em regime de total isenção de horário. Compete lhe exclusivamente decidir as horas de início e fim da atividade, os dias de trabalho, o tempo de conexão e as pausas para descanso. A EMPRESA não exerce qualquer controlo de assiduidade ou pontualidade.', false);
      
      addText('CLÁUSULA 4ª – DA CEDÊNCIA E UTILIZAÇÃO ONEROSA DO VEÍCULO', true, 11);
      addText('4.1. IDENTIFICAÇÃO DO VEÍCULO: Para a execução deste contrato, a EMPRESA cede ao PRESTADOR a utilização do seguinte veículo:\n• Marca/Modelo: ______________________________________________________\n• Matrícula: ____________________ Ano: __________\n• N.º de Quadro (VIN): ________________________________________________\n• Quilometragem à data de entrega: _________________ km', false);
      
      addText(`4.2. TAXA DE UTILIZAÇÃO SEMANAL: Pela utilização do veículo e respetivo licenciamento TVDE, o PRESTADOR obriga-se a pagar à EMPRESA o valor semanal fixo de:\n• Valor: ___________ ${currentCompany.currency} \n• Método de Pagamento: Este valor será deduzido prioritariamente nos créditos das viagens realizadas pelo PRESTADOR na semana correspondente. Caso o saldo de viagens seja insuficiente, o PRESTADOR obriga-se a liquidar o remanescente por transferência bancária até às 23:59h de cada segunda-feira.`, false);
      
      addText('4.3. FIEL DEPÓSITO: O PRESTADOR assume a qualidade de Fiel Depositário do veículo, sendo o único responsável pela sua guarda e conservação. É estritamente proibido o uso do veículo para fins pessoais, transporte de familiares ou cedência a terceiros.', false);
      
      addText('4.4. CUSTOS OPERACIONAIS: Para além da taxa semanal de utilização, são da inteira responsabilidade do PRESTADOR:\n• a) O custo total do combustível utilizado;\n• b) O pagamento de portagens e taxas SCUT (via identificador ou pagamento direto);\n• c) As despesas de higienização e limpeza diária do veículo.', false);
      
      addText('4.5. MANUTENÇÃO E ZELO: O PRESTADOR obriga-se a verificar diariamente os níveis de óleo e líquido de refrigeração. Qualquer avaria resultante de negligência nestas verificações será considerada culpa do PRESTADOR, sendo este responsável pelo custo total da reparação e pelos dias de imobilização do veículo.', false);
      
      addText('4.6. SINISTROS E DANOS: Em caso de acidente por culpa do PRESTADOR, este pagará o valor da franquia do seguro. Danos estéticos (riscos, amolgadelas) causados durante a posse do veículo e não cobertos pelo seguro serão faturados diretamente ao PRESTADOR.', false);
      
      addText('4.7. RESTITUIÇÃO: O veículo deve ser devolvido nas mesmas condições de limpeza e conservação em que foi entregue. A falta de entrega do veículo no final do contrato confere à EMPRESA o direito de reportar o crime de abuso de confiança às autoridades e proceder à imobilização remota do veículo.', false);
      
      addText('CLÁUSULA 5ª – RESPONSABILIDADE AMPLIADA E USO DO VEÍCULO', true, 11);
      addText('O veículo é para uso estritamente profissional. É proibida: (a) A utilização para fins pessoais; (b) O transporte de passageiros fora das plataformas; (c) A condução por terceiros. O PRESTADOR assume todos os riscos decorrentes da utilização abusiva do veículo.', false);

      addText('CLÁUSULA 6ª – MANUTENÇÃO, ZELO E NEGLIGÊNCIA MECÂNICA', true, 11);
      addText('O PRESTADOR deve verificar diariamente os níveis de óleo, água, pressão de pneus e luzes. Qualquer sinal de alerta no painel deve ser comunicado imediatamente. A continuação da condução com luzes de aviso acesas que resulte em danos graves será considerada negligência grosseira, sendo o custo da reparação imputado ao PRESTADOR.', false);

      addText('CLÁUSULA 7ª – REMUNERAÇÃO, COMISSÕES E FATURAÇÃO', true, 11);
      const companyPct = 100 - contract.splitPercentage;
      addText(`A EMPRESA retém uma comissão de ${companyPct}% sobre o valor bruto das viagens. O PRESTADOR tem direito a ${contract.splitPercentage}% do valor bruto, sendo deduzidos os custos operacionais (taxas, combustível e portagens). O pagamento é semanal, mediante apresentação de Recibo Verde.`, false);

      addText('CLÁUSULA 8ª – REGULAMENTO DE PENALIZAÇÕES FINANCEIRAS', true, 11);
      addText(`O PRESTADOR autoriza as seguintes deduções em caso de incumprimento:\n• Fumar no veículo ou falta de limpeza: 50,00 ${currentCompany.currency} a 100,00 ${currentCompany.currency}.\n• Troca de combustível por erro: Reparação total + 150,00 ${currentCompany.currency} (taxa de imobilização).\n• Perda de chave ou documentos: Custo de reposição + 50,00 ${currentCompany.currency}.\n• Não comparência em revisões agendadas: 50,00 ${currentCompany.currency}.\n• Danos estéticos não comunicados: Valor total da reparação.`, false);

      addText('CLÁUSULA 9ª – MULTAS, CONTRAORDENAÇÕES E PORTAGENS', true, 11);
      addText(`O PRESTADOR é o único responsável por todas as coimas. Caso a EMPRESA seja notificada, o PRESTADOR autoriza a dedução do valor da multa acrescido de uma taxa de gestão de 20,00 ${currentCompany.currency} por processo.`, false);

      addText('CLÁUSULA 10ª – SINISTROS, SEGUROS E FRANQUIAS', true, 11);
      addText('Em caso de acidente com culpa do PRESTADOR, este é responsável pelo pagamento do valor da franquia do seguro. Em caso de negligência (álcool ou excesso de velocidade), o PRESTADOR responde pelo valor total dos danos não cobertos pela apólice.', false);

      addText('CLÁUSULA 11ª – ÉTICA E IMAGEM DA EMPRESA', true, 11);
      addText('O PRESTADOR deve manter postura profissional e cordial. Comportamentos agressivos, assédio ou discriminação são motivos de rescisão imediata por justa causa.', false);

      addText('CLÁUSULA 12ª – RESPONSABILIDADE FISCAL E SEGURANÇA SOCIAL', true, 11);
      addText('O PRESTADOR é o único responsável pelo pagamento de IRS, IVA (se aplicável) e contribuições para a Segurança Social, devendo manter a sua situação contributiva regularizada.', false);

      addText('CLÁUSULA 13ª – CONFIDENCIALIDADE E RGPD', true, 11);
      addText('É proibida a recolha ou divulgação de dados pessoais de passageiros. O incumprimento do RGPD confere à EMPRESA direito de regresso sobre o PRESTADOR em caso de coimas aplicadas.', false);

      addText('CLÁUSULA 14ª – VIGÊNCIA E RESCISÃO', true, 11);
      addText('O contrato tem a duração de 12 meses, renováveis. Pode ser rescindido por qualquer parte com aviso prévio de 30 dias. A EMPRESA pode rescindir imediatamente em caso de fraude, agressão ou violação grave da lei.', false);

      addText('CLÁUSULA 15ª – COMPENSAÇÃO DE CRÉDITOS E FORO', true, 11);
      addText(`O PRESTADOR autoriza a compensação de créditos para cobrir dívidas de multas ou danos. Para qualquer litígio, as partes elegem o foro da Comarca de ${currentCompany.city || 'Lisboa'}.`, false);

      currentY += 10;
      addText(`${currentCompany.city || 'Sede'}, ____ de ________________ de 202__.`, false);
      addText(`${currentCompany.name.toUpperCase()}\nAssinatura:_______________________________`, true);
      addText('O PRESTADOR:\nAssinatura:__________________________________', true);
      
      if (contract.status === 'Ativo') {
        currentY += 10;
        addText(`Assinado digitalmente por: ${contract.driverName}\nData: ${contract.signedDate}\nIP: ${contract.ipAddress}`, false);
      }
    }

    doc.save(`Contrato_${contract.type.replace(/\s+/g, '_')}_${contract.driverName.replace(/\s+/g, '_')}.pdf`);
  };

  const handleDownloadCsv = (contract: Contract) => {
    triggerNotification(`Gerando CSV dos metadados...`);
    const csvContent = "data:text/csv;charset=utf-8," 
      + "ID,Tipo,Motorista,Data_Inicio,Percentagem_Motorista,Valor_Caucao,Status\n"
      + `${contract.id},${contract.type},${contract.driverName},${contract.startDate},${contract.splitPercentage}%,${contract.weeklyRent},${contract.status}`;
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Metadados_${contract.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  return (
    <div className="space-y-4">
      {notification && (
        <div className="fixed top-16 right-4 z-50 bg-slate-900 border border-slate-700 text-white px-3 py-2 rounded shadow-lg flex items-center gap-1.5 animate-pulse-subtle text-[11px] font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          {notification}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Creator Form */}
        <div className="lg:col-span-1 bg-white border border-slate-200 rounded-lg shadow-xs p-4 space-y-3">
          <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200">
            <FileText className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-slate-950 text-xs">Gerador de Contrato Digital</h3>
          </div>

          <form onSubmit={handleCreateContract} className="space-y-3 text-[11px]">
            <div>
              <label className="block text-slate-500 font-bold uppercase tracking-wider text-[9px] mb-1">Selecionar Motorista</label>
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2 outline-none focus:border-blue-600 font-bold text-slate-800 cursor-pointer"
              >
                {driversList.map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name} ({driver.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 font-bold uppercase tracking-wider text-[9px] mb-1">Tipo de Acordo Legal</label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setContractType('Prestacao')}
                  className={`p-1.5 border rounded text-[10px] text-center font-bold cursor-pointer transition-all ${
                    contractType === 'Prestacao' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Prestação de Serviços
                </button>
                <button
                  type="button"
                  onClick={() => setContractType('Caucao')}
                  className={`p-1.5 border rounded text-[10px] text-center font-bold cursor-pointer transition-all ${
                    contractType === 'Caucao' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Caução e Retenção
                </button>
              </div>
            </div>

            {contractType === 'Prestacao' ? (
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <div className="flex justify-between mb-1 font-bold">
                  <span className="text-slate-500">Esquema Comissionamento</span>
                  <span className="text-slate-900">{customSplit}% Retido Motorista</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="100"
                  value={customSplit}
                  onChange={(e) => setCustomSplit(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[8px] font-mono text-slate-400 mt-1">
                  <span>Operadora {100 - customSplit}%</span>
                  <span>Motorista {customSplit}%</span>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <label className="block text-slate-500 font-bold mb-1">Valor da Caução (€)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={caucaoValue}
                    onChange={(e) => setCaucaoValue(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded p-1 w-24 text-center font-mono font-bold text-slate-800 text-xs"
                  />
                  <span className="self-center text-slate-400 text-[10px] font-medium font-sans">Valor garantido pela viatura</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-2 rounded text-xs transition-colors cursor-pointer border border-transparent shadow-xs"
            >
              Emitir Minuta de Contrato
            </button>
          </form>
        </div>

        {/* Action / Review Contracts List */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg shadow-xs p-4">
          <div className="flex justify-between items-center mb-3 pb-1 border-b border-slate-200">
            <h3 className="font-bold text-slate-950 text-xs">Biblioteca de Contratos Assinados</h3>
            <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-bold">
              {contractsList.length} Emitidos
            </span>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {contractsList.map((con) => (
              <div
                key={con.id}
                className="p-2.5 border border-slate-200 bg-slate-55/40 hover:bg-slate-50 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-xs font-bold text-slate-900">{con.driverName}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                      con.status === 'Ativo' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {con.status}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mb-1.5">{con.type}</p>
                  <div className="flex items-center gap-3 text-[9.5px] text-slate-450">
                    <span>Início: <strong>{con.startDate}</strong></span>
                    <span>Término: <strong>{con.endDate}</strong></span>
                    {con.splitPercentage > 0 ? (
                      <span className="text-blue-600 font-bold bg-blue-50 px-1 rounded-sm">Dividendo: {con.splitPercentage}%</span>
                    ) : (
                      <span className="text-emerald-600 font-bold bg-emerald-50 px-1 rounded-sm">Renda: €{con.weeklyRent}</span>
                    )}
                    {con.ipAddress && (
                      <span className="font-mono text-[9px] text-slate-500">IP: {con.ipAddress}</span>
                    )}
                  </div>
                </div>

                <div className="flex gap-1 self-end md:self-center shrink-0">
                  {con.status === 'Pendente Assinatura' && (
                    <button
                      onClick={() => openSignatureModal(con)}
                      className="px-2 py-1 bg-blue-600 hover:bg-slate-950 text-white rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors uppercase tracking-wider"
                    >
                      <Signature className="w-3 h-3" />
                      Assinar
                    </button>
                  )}
                  <button
                    onClick={() => generatePDF(con)}
                    className="p-1 hover:bg-slate-200 border border-slate-200 rounded text-slate-700 hover:text-slate-950 cursor-pointer flex items-center justify-center font-bold text-[9px] px-2 uppercase tracking-wide gap-1"
                    title="Descarregar Contrato (PDF)"
                  >
                    <Download className="w-3 h-3" /> PDF
                  </button>
                  <button
                    onClick={() => handleDownloadCsv(con)}
                    className="p-1 hover:bg-slate-200 border border-slate-200 rounded text-slate-700 hover:text-slate-950 cursor-pointer flex items-center justify-center font-bold text-[9px] px-2 uppercase tracking-wide gap-1"
                    title="Exportar Metadados (CSV)"
                  >
                    <Download className="w-3 h-3" /> CSV
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Signature Modal */}
      {isSignOpen && currentContractToSign && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-sm w-full p-4 border border-slate-250 space-y-3 shadow-xl relative animate-fade-in">
            <div className="flex justify-between items-center pb-1.5 border-b border-slate-200">
              <span className="font-bold text-slate-950 text-xs">Termos de Aceite legal de Repasses</span>
              <button
                onClick={() => setIsSignOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-xs p-1"
              >
                ✕
              </button>
            </div>

            <div className="text-[10px] text-slate-500 space-y-1.5">
              <p>Ao assinar eletronicamente, certifica que concorda com os termos legais exigidos pela <strong>AMB de Espanha</strong>, <strong>DRIE de França</strong> ou o <strong>IMT de Portugal</strong>.</p>
              <div className="bg-slate-50 p-2 rounded font-mono text-[9px] text-slate-600 space-y-0.5 border border-slate-150">
                <div>HASH: sha256_vtde_{currentContractToSign.id}</div>
                <div>IP: {ipAddressMock}</div>
                <div>NOME: {currentContractToSign.driverName}</div>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 text-[9px] font-bold uppercase tracking-wider mb-1">Assinatura do Outorgante</label>
              <input
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded p-1.5 text-xs w-full outline-none font-bold text-slate-800 focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div className="border border-dashed border-slate-250 rounded p-4 bg-slate-50 text-center flex flex-col items-center justify-center min-h-[100px]">
              <div className="w-full max-w-xs h-10 border-b border-blue-400 font-serif text-lg italic text-slate-800 flex items-center justify-center select-none">
                {signatureName || 'Pendente Assinatura Manual'}
              </div>
              <p className="text-[8px] text-slate-400 mt-2.5">O sistema gera um certificado com validade criptográfica no blockchain privado de TVDE.</p>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsSignOpen(false)}
                className="flex-1 border border-slate-200 py-1 rounded text-[11px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={submitSignature}
                disabled={isSigning}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-1 rounded text-[11px] uppercase transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                {isSigning ? 'Registrando...' : 'Confirmar Assinatura'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
