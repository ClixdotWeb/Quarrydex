'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { erp, errMsg } from './api';
import { useErp } from './session';

/** GET with loading / error state; refetches when the query or the active company changes. */
export function useData<T>(path: string | null, query?: Record<string, any>) {
  const { companyVersion } = useErp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const key = JSON.stringify([path, query, companyVersion]);
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const r = await erp.get<T>(path, query);
      if (mine === seq.current) setData(r);
    } catch (e) {
      if (mine === seq.current) setError(errMsg(e));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, loading, reload: load, setData };
}
