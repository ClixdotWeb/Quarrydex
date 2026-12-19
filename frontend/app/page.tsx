import { redirect } from 'next/navigation';

// The app starts at Home (login first if needed).
export default function RootPage() {
  redirect('/erp');
}
