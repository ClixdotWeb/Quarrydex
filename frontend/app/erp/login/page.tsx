'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Btn, ErrorBox, Field, SelectInput, TextInput } from '@/components/erp/ui';
import { errMsg } from '@/lib/erp/api';
import { useErp } from '@/lib/erp/session';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  COMPANY_ADMIN: 'Company Admin',
  ACCOUNTANT: 'Accountant',
  OPERATOR: 'Operator',
};

export default function ErpLoginPage() {
  const { login, loginAs, devUsers, me } = useErp();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [picked, setPicked] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const devMode = !!devUsers?.length;

  useEffect(() => {
    if (me) router.replace('/erp');
  }, [me, router]);
  useEffect(() => {
    if (devUsers?.length && !picked) setPicked(devUsers[0].username);
  }, [devUsers, picked]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.replace('/erp');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  // Group the dropdown by company (super admin first).
  const companies = [...new Set((devUsers ?? []).map((u) => (u.role === 'SUPER_ADMIN' ? 'All companies' : u.company)))];

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-black/[0.05] bg-white p-6 shadow-sm dark:border-white/[0.06] dark:bg-[#121316]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B4A] to-[#FF4522] font-black text-white">Q</span>
          <div>
            <h1 className="text-base font-bold leading-tight">QuarryDex</h1>
            <p className="text-xs text-muted-foreground">Bita · Kohinoor</p>
          </div>
        </div>

        {devMode && !showPassword ? (
          <form
            data-entry-scope
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (picked) run(() => loginAs(picked));
            }}
          >
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <strong>Development mode:</strong> pick a user, no password. Turn off (ERP_DEV_LOGIN) before going live.
            </div>
            <Field label="Open as">
              <SelectInput autoFocus value={picked} onChange={(e) => setPicked(e.target.value)} aria-label="Open as">
                {companies.map((c) => (
                  <optgroup key={c} label={c}>
                    {(devUsers ?? [])
                      .filter((u) => (u.role === 'SUPER_ADMIN' ? 'All companies' : u.company) === c)
                      .map((u) => (
                        <option key={u.username} value={u.username}>
                          {u.fullName} — {ROLE_LABEL[u.role]}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </SelectInput>
            </Field>
            <ErrorBox error={error} />
            <Btn type="submit" busy={busy} disabled={!picked} className="w-full">
              Open
            </Btn>
            <button type="button" className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => setShowPassword(true)}>
              Log in with password instead
            </button>
          </form>
        ) : (
          <form
            data-entry-scope
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => login(username.trim(), password));
            }}
          >
            <Field label="Login ID">
              <TextInput autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </Field>
            <Field label="Password">
              <TextInput type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onLastEnter={() => run(() => login(username.trim(), password))} />
            </Field>
            <ErrorBox error={error} />
            <Btn type="submit" busy={busy} disabled={!username || !password} className="w-full">
              Log in
            </Btn>
            {devMode && (
              <button type="button" className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => setShowPassword(false)}>
                Pick a user instead
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
