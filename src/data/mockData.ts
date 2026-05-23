import { Company, Vehicle, Driver, Document, BalanceItem, InvoiceStatement, Contract } from '../types';

export const mockCompanies: Company[] = [
  {
    id: 'comp_prod_01',
    name: 'A Minha Frota TVDE',
    nif: '000000000',
    country: 'PT',
    city: 'Lisboa',
    manager: 'Administrador',
    currency: '€'
  }
];
export const mockVehicles: Vehicle[] = [];
export const mockDrivers: Driver[] = [
  {
    id: 'dr_heleo',
    name: 'Condutor Principal',
    email: 'condutor@exemplo.pt',
    phone: '+351 900000000',
    status: 'Ativo',
    nif: '000000000',
    address: 'Lisboa, PT',
    iban: 'PT50 0000 0000 0000 0000 0000 0',
    companyId: 'comp_prod_01',
    commissionRate: 50,
    payoutModel: 'Split',
    fixedWeeklyRent: 0,
    securityDeposit: 0,
    securityDepositRetained: 0,
    tvdeCertificateNumber: 'TVDE00000',
    tvdeCertificateExpiry: '2026-12-31',
    driverLicenseExpiry: '2030-12-31',
    variableCommission: 45,
    fixedCommission: 15,
    submittedRecibos: []
  }
];
export const mockDocuments: Document[] = [];
export const mockBalances: BalanceItem[] = [];
export const mockContracts: Contract[] = [];
export const mockStatements: InvoiceStatement[] = [];

export const demoUberCsvPT = ``;
export const demoBoltCsvPT = ``;

