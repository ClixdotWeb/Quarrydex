'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Users are managed in one place: Office → Users (/erp/users). */
export default function OfficeUsersRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/erp/users');
  }, [router]);
  return null;
}
