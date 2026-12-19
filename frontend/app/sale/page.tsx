'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SaleRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/sale/bill');
  }, [router]);

  return null;
}
