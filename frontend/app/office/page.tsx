'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function OfficeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/office/users');
  }, [router]);

  return null;
}
