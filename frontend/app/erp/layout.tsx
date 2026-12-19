import type { Metadata } from 'next';
import { ErpShell } from '@/components/erp/ErpShell';

export const metadata: Metadata = {
  title: 'QuarryDex — Accounts & Production (Bita · Kohinoor)',
};

// The ERP pages live inside the main QuarryDex shell (sidebar + header); ErpShell only adds
// the company / user bar, the login gate and the Tally-style shortcuts.
export default function ErpLayout({ children }: { children: React.ReactNode }) {
  return <ErpShell>{children}</ErpShell>;
}
