'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MembersRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/members/employees');
  }, [router]);

  return null;
}
