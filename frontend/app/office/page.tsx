'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useErp } from '@/lib/erp/session';

/** Office: Users for those who manage users, otherwise Settings (QD-028). */
export default function OfficeRedirect() {
  const router = useRouter();
  const { can, me } = useErp();
  useEffect(() => {
    if (me) router.replace(can('users.manage') ? '/erp/users' : '/erp/settings');
  }, [router, can, me]);
  return null;
}
