/**
 * ERP seed: Bita (quarry + plant) and Kohinoor (washing plant), with divisions, chart of accounts,
 * items, production defaults and users. Safe to run again (upserts; never overwrites balances or stock).
 *
 *   npm run seed:erp
 *
 * Users get the password in ERP_SEED_PASSWORD (required). Change them after first login.
 */
import { CompanyBusinessType, DivisionCode, ItemCategory, LedgerGroup, LedgerNature, PrismaClient, UserRoleType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

type L = { name: string; group: LedgerGroup; nature?: LedgerNature; key?: string };

// Ledgers whose entries belong to a fixed division (so an expense and the batch absorbing it match).
const DEFAULT_DIVISION: Record<string, DivisionCode> = {
  DRILLING_COST: 'QUARRY',
  BLASTING_LABOUR: 'QUARRY',
  WASHING_LABOUR: 'PLANT',
  DIRECT_POWER_WATER: 'PLANT',
  PLANT_LABOUR: 'PLANT',
  PLANT_POWER: 'PLANT',
  DRIVER_BATTA: 'VEHICLE',
  VEHICLE_MAINTENANCE: 'VEHICLE',
  TRANSPORT_INCOME: 'VEHICLE',
  SALES: 'SALES',
  COGS: 'SALES',
};
// Default machines per company (editable / more can be added under Members → Machineries).
const MACHINES: Record<string, { name: string; type: string; division: DivisionCode }[]> = {
  BITA: [
    { name: 'Primary Crusher', type: 'Jaw crusher', division: 'PLANT' },
    { name: 'Secondary Crusher', type: 'Cone crusher', division: 'PLANT' },
    { name: 'Tertiary Crusher (VSI)', type: 'VSI crusher', division: 'PLANT' },
  ],
  KOHINOOR: [{ name: 'Sand Washing Machine', type: 'Washer', division: 'PLANT' }],
};
type I = { code: string; name: string; category: ItemCategory; unit: string; ledgerKey: string };

const COMMON_LEDGERS: L[] = [
  { name: 'Cash', group: 'ASSET', nature: 'CASH', key: 'CASH' },
  { name: 'Bank - Current A/c', group: 'ASSET', nature: 'BANK', key: 'BANK' },
  { name: 'Capital Account', group: 'EQUITY', key: 'CAPITAL' },
  { name: 'Sales', group: 'INCOME', key: 'SALES' },
  { name: 'Transport Income', group: 'INCOME', key: 'TRANSPORT_INCOME' },
  { name: 'Cost of Goods Sold', group: 'DIRECT_EXPENSE', key: 'COGS' },
  { name: 'Finished Goods Stock', group: 'ASSET', nature: 'STOCK', key: 'FG_STOCK' },
  // Indirect (operating overheads)
  { name: 'Excavator / Machinery Rent', group: 'INDIRECT_EXPENSE', key: 'MACHINERY_RENT' },
  { name: 'Fuel / Diesel', group: 'INDIRECT_EXPENSE', key: 'FUEL' },
  { name: 'Driver Batta', group: 'INDIRECT_EXPENSE', key: 'DRIVER_BATTA' },
  { name: 'Vehicle Maintenance', group: 'INDIRECT_EXPENSE', key: 'VEHICLE_MAINTENANCE' },
  { name: 'Office Rent', group: 'INDIRECT_EXPENSE', key: 'OFFICE_RENT' },
  { name: 'General Electricity', group: 'INDIRECT_EXPENSE', key: 'GENERAL_ELECTRICITY' },
  { name: 'Salaries', group: 'INDIRECT_EXPENSE', key: 'SALARIES' },
  { name: 'Commission Expense', group: 'INDIRECT_EXPENSE', key: 'COMMISSION' },
];

const COMPANIES: {
  code: string;
  name: string;
  type: CompanyBusinessType;
  divisions: DivisionCode[];
  ledgers: L[];
  items: I[];
  defaults: any;
}[] = [
  {
    code: 'BITA',
    name: 'Bita',
    type: 'QUARRY_PLANT',
    divisions: ['QUARRY', 'PLANT', 'VEHICLE', 'SALES', 'ADMIN'],
    ledgers: [
      { name: 'Blasting Consumables Inventory', group: 'ASSET', nature: 'STOCK', key: 'CONSUMABLES_STOCK' },
      { name: 'Raw Stone Stock', group: 'ASSET', nature: 'STOCK', key: 'RAW_STONE_STOCK' },
      { name: 'Drilling Charges', group: 'DIRECT_EXPENSE', key: 'DRILLING_COST' },
      { name: 'Blasting Labour', group: 'DIRECT_EXPENSE', key: 'BLASTING_LABOUR' },
      { name: 'Crusher Direct Labour', group: 'DIRECT_EXPENSE', key: 'PLANT_LABOUR' },
      { name: 'Crusher Power', group: 'DIRECT_EXPENSE', key: 'PLANT_POWER' },
    ],
    items: [
      { code: 'GEL', name: 'Gel', category: 'CONSUMABLE', unit: 'Nos', ledgerKey: 'CONSUMABLES_STOCK' },
      { code: 'DETONATOR', name: 'Detonator', category: 'CONSUMABLE', unit: 'Nos', ledgerKey: 'CONSUMABLES_STOCK' },
      { code: 'WIRE', name: 'Wire', category: 'CONSUMABLE', unit: 'Meter', ledgerKey: 'CONSUMABLES_STOCK' },
      { code: 'RAW_STONE', name: 'Raw Stone / Boulders', category: 'RAW_MATERIAL', unit: 'Load', ledgerKey: 'RAW_STONE_STOCK' },
      { code: 'AGG_20MM', name: '20mm Metal', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
      { code: 'AGG_12MM', name: '12mm Metal', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
      { code: 'AGG_6MM', name: '6mm Metal', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
      { code: 'MSAND', name: 'M-Sand', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
      { code: 'PSAND', name: 'P-Sand', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
      { code: 'DUST', name: 'Crusher Dust', category: 'FINISHED_GOOD', unit: 'Load', ledgerKey: 'FG_STOCK' },
    ],
    defaults: {
      blasting: {
        yieldRatioPct: 90.9, // ~55 holes ≈ 50 loads; fluctuates 90–120 per 100 holes
        outputItemCode: 'RAW_STONE',
        perHole: [
          { itemCode: 'GEL', qty: 2 },
          { itemCode: 'DETONATOR', qty: 1 },
          { itemCode: 'WIRE', qty: 5.5 },
        ],
      },
      plantProcessing: { inputItemCode: 'RAW_STONE' }, // wastage % and split entered per batch until the plant gives standard figures
    },
  },
  {
    code: 'KOHINOOR',
    name: 'Kohinoor',
    type: 'WASHING_PLANT',
    divisions: ['PLANT', 'VEHICLE', 'SALES', 'ADMIN'],
    ledgers: [
      { name: 'Raw Material Inventory', group: 'ASSET', nature: 'STOCK', key: 'RM_STOCK' },
      { name: 'Washing Labour', group: 'DIRECT_EXPENSE', key: 'WASHING_LABOUR' },
      { name: 'Direct Power / Water', group: 'DIRECT_EXPENSE', key: 'DIRECT_POWER_WATER' },
    ],
    items: [
      { code: 'QUARRY_DUST', name: 'Quarry Dust', category: 'RAW_MATERIAL', unit: 'CFT', ledgerKey: 'RM_STOCK' },
      { code: 'MSAND', name: 'M-Sand', category: 'FINISHED_GOOD', unit: 'CFT', ledgerKey: 'FG_STOCK' },
      { code: 'CLAY_SAND', name: 'Clay Sand', category: 'FINISHED_GOOD', unit: 'CFT', ledgerKey: 'FG_STOCK' },
    ],
    defaults: {
      washing: {
        inputItemCode: 'QUARRY_DUST',
        wastagePct: 25,
        outputs: [
          { itemCode: 'MSAND', splitPct: 70 },
          { itemCode: 'CLAY_SAND', splitPct: 30 },
        ],
      },
    },
  },
];

const DIVISION_NAMES: Record<DivisionCode, string> = {
  QUARRY: 'Quarry',
  PLANT: 'Plant',
  VEHICLE: 'Vehicle',
  SALES: 'Sales',
  ADMIN: 'Admin',
};

async function main() {
  const password = process.env.ERP_SEED_PASSWORD;
  if (!password || password.length < 8) throw new Error('Set ERP_SEED_PASSWORD (8+ characters) before seeding.');
  const hash = await bcrypt.hash(password, 10);
  const ids: Record<string, string> = {};

  for (const c of COMPANIES) {
    const company = await prisma.company.upsert({
      where: { code: c.code },
      create: { code: c.code, name: c.name, businessType: c.type, productionDefaults: c.defaults },
      update: { businessType: c.type }, // keep edited defaults
    });
    ids[c.code] = company.id;
    const existing = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
    if (!existing.productionDefaults) await prisma.company.update({ where: { id: company.id }, data: { productionDefaults: c.defaults } });

    for (const code of c.divisions) {
      await prisma.division.upsert({
        where: { companyId_code: { companyId: company.id, code } },
        create: { companyId: company.id, code, name: DIVISION_NAMES[code] },
        update: {},
      });
    }
    const ledgerIds: Record<string, string> = {};
    for (const l of [...COMMON_LEDGERS, ...c.ledgers]) {
      const row = await prisma.ledger.upsert({
        where: { companyId_systemKey: { companyId: company.id, systemKey: l.key! } },
        create: {
          companyId: company.id,
          name: l.name,
          group: l.group,
          nature: l.nature ?? 'GENERAL',
          systemKey: l.key,
          defaultDivision: DEFAULT_DIVISION[l.key!] && c.divisions.includes(DEFAULT_DIVISION[l.key!]) ? DEFAULT_DIVISION[l.key!] : null,
        },
        update: {},
      });
      ledgerIds[l.key!] = row.id;
    }
    for (const it of c.items) {
      await prisma.item.upsert({
        where: { companyId_code: { companyId: company.id, code: it.code } },
        create: {
          companyId: company.id, code: it.code, name: it.name, category: it.category, unit: it.unit, stockLedgerId: ledgerIds[it.ledgerKey],
          // Quarry Dust is stocked in CFT but usually bought by the load (1 Load = 100 CFT by default; editable per item).
          ...(it.code === 'QUARRY_DUST' ? { altUnit: 'Load', altFactor: 100 } : {}),
        },
        update: {},
      });
    }
    // The plant's machines, each with its own maintenance ledger (spares, repairs, service go there).
    for (const m of MACHINES[c.code] ?? []) {
      if (await prisma.erpMember.findFirst({ where: { companyId: company.id, kind: 'MACHINERY', name: m.name } })) continue;
      const ledgerName = `Machinery Maintenance – ${m.name}`;
      const ledger =
        (await prisma.ledger.findFirst({ where: { companyId: company.id, name: ledgerName } })) ??
        (await prisma.ledger.create({ data: { companyId: company.id, name: ledgerName, group: 'INDIRECT_EXPENSE', defaultDivision: m.division } }));
      await prisma.erpMember.create({
        data: { companyId: company.id, kind: 'MACHINERY', name: m.name, type: m.type, division: m.division, ledgerId: ledger.id },
      });
    }
    for (const [type, prefix] of Object.entries({
      V_PURCHASE: 'PUR-', V_SALES: 'SAL-', V_PAYMENT: 'PAY-', V_RECEIPT: 'RCT-', V_JOURNAL: 'JV-', V_CONTRA: 'CON-', V_PRODUCTION: 'PRD-',
      SALES_INVOICE: 'INV-', BATCH_WASHING: 'WSH-', BATCH_BLASTING: 'BLS-', BATCH_PLANT_PROCESSING: 'PLT-',
    })) {
      await prisma.numberSequence.upsert({
        where: { companyId_type: { companyId: company.id, type } },
        create: { companyId: company.id, type, prefix, nextNumber: 1, padLength: 6 },
        update: {},
      });
    }
  }

  const allUsers: { username: string; fullName: string; role: UserRoleType; company: string }[] = [
    { username: 'superadmin', fullName: 'Super Admin', role: 'SUPER_ADMIN', company: 'BITA' },
    { username: 'bita.manager', fullName: 'Vishnu', role: 'COMPANY_ADMIN', company: 'BITA' },
    { username: 'bita.accounts', fullName: 'Anil', role: 'ACCOUNTANT', company: 'BITA' },
    { username: 'bita.operator', fullName: 'Shibu', role: 'OPERATOR', company: 'BITA' },
    { username: 'kohinoor.manager', fullName: 'Arun', role: 'COMPANY_ADMIN', company: 'KOHINOOR' },
    { username: 'kohinoor.accounts', fullName: 'Deepa', role: 'ACCOUNTANT', company: 'KOHINOOR' },
    { username: 'kohinoor.operator', fullName: 'Rajesh', role: 'OPERATOR', company: 'KOHINOOR' },
  ];
  // ERP_SEED_ONLY_SUPERADMIN=1: a clean start where the super admin creates every other user (real go-live).
  const users = process.env.ERP_SEED_ONLY_SUPERADMIN === '1' ? allUsers.filter((u) => u.role === 'SUPER_ADMIN') : allUsers;
  for (const u of users) {
    await prisma.user.upsert({
      where: { username: u.username },
      create: { username: u.username, email: `${u.username}@erp.local`, fullName: u.fullName, roleType: u.role, companyId: ids[u.company], passwordHash: hash },
      update: {}, // never reset an existing user's password
    });
  }
  console.log('ERP seed done:', Object.keys(ids).join(', '), '|', users.map((u) => u.username).join(', '));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
