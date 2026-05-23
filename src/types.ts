export interface Company {
  id: string;
  name: string;
  nif: string;
  country: 'PT' | 'ES' | 'FR';
  city: string;
  manager: string;
  managerEmail?: string;
  currency: string;
  stripeCustomerId?: string;
  subscriptionStatus?: string;
  plan?: 'Starter' | 'Pro' | 'Enterprise';
}

export interface Vehicle {
  id: string;
  brand: string;
  model: string;
  plate: string;
  year: number;
  fuelType: 'Gasóleo' | 'Gasolina' | 'Híbrido' | 'Elétrico' | 'GPL';
  status: 'Ativo' | 'Manutenção' | 'Inativo' | 'Sinistro';
  rentPriceWeekly: number; // For rented cars
  assignedDriverId: string | null;
  tvdeLicenseExpiry: string;
  insuranceExpiry: string;
  ipoExpiry: string; // Inspeção Periódica Obrigatória
  nextServiceKm: number;
  currentKm: number;
}

export interface Driver {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'Ativo' | 'Pendente' | 'Bloqueado';
  nif: string;
  address: string;
  iban: string;
  companyId: string;
  commissionRate: number; // e.g., 50 means 50/50 split.
  payoutModel: 'Split' | 'FixedRental' | 'Hybrid';
  fixedWeeklyRent: number; // if FixedRental
  securityDeposit: number;
  securityDepositRetained: number; // Current accumulated damage fund
  tvdeCertificateNumber: string;
  tvdeCertificateExpiry: string;
  driverLicenseExpiry: string;
  variableCommission?: number; // custom variable percentage
  fixedCommission?: number; // custom fixed flat fee weekly deduction
  uberUuid?: string;
  boltUuid?: string;
  submittedRecibos?: ReciboVerde[];
}

export interface ReciboVerde {
  id: string;
  invoiceNumber: string;
  amount: number;
  issueDate: string;
  status: 'Pendente' | 'Aprovado' | 'Rejeitado';
  driverId: string;
  notes?: string;
  fileUrl?: string;
}

export interface Document {
  id: string;
  title: string;
  type: 'Vehicle' | 'Driver' | 'Company';
  relatedId: string; // VehicleId or DriverId
  relatedName: string;
  status: 'Válido' | 'Expirado' | 'Prestes a Expirar' | 'Pendente Revisão';
  expiryDate: string;
  fileSize: string;
  uploadDate: string;
  fileUrl?: string;
}

export interface BalanceItem {
  id: string;
  date: string;
  type: 'Receita' | 'Despesa';
  category: 'Kms Uber' | 'Kms Bolt' | 'Combustível' | 'Renda Carro' | 'Manutenção' | 'Seguro' | 'Impostos' | 'Lavagem' | 'Transfer' | 'Outros';
  amount: number;
  description: string;
  driverId?: string;
  vehicleId?: string;
  status: 'Pago' | 'Pendente';
}

export interface Contract {
  id: string;
  driverId: string;
  driverName: string;
  type: 'Contrato de Prestação de Serviços' | 'Contrato de Aluguer Operacional TVDE' | 'Acordo de Licença de Condução' | 'Contrato de Caução e Retenção';
  startDate: string;
  endDate: string;
  splitPercentage: number;
  weeklyRent: number;
  status: 'Ativo' | 'Expirado' | 'Pendente Assinatura';
  signedDate?: string;
  ipAddress?: string;
}

export interface InvoiceStatement {
  id: string;
  weekRange: string;
  driverId: string;
  driverName: string;
  platform?: string;
  grossEarnings: number; // Uber + Bolt gross
  platformFees: number; // Uber + Bolt commission
  netPlatformEarnings: number; // Amount sent to operator wallet
  tips: number;
  adjustments: number; // Tolls, bonuses
  transfers?: number; // Modalidade Transfers
  fuelCardUsage: number;
  damagesDeduction: number;
  rentAmount: number;
  netDriverPayout: number;
  netCompanyRevenue: number;
  vatAmount: number;
  tvdeTaxAmount: number; // Standard 5% Operator contribution or equivalent
  status: 'Rascunho' | 'Calculado' | 'Pago';
  paymentDate?: string;
}
