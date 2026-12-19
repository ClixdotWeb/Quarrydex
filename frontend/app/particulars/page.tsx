'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ParticularsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/particulars/products');
  }, [router]);

  return null;
}
