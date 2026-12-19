'use client';

import { useState } from 'react';
import { Dialog } from '@/components/erp/masters';
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Panel, SelectInput, Table, Tag, Td, TextInput, Th } from '@/components/erp/ui';
import { erp, errMsg } from '@/lib/erp/api';
import { dateFmt } from '@/lib/erp/format';
import { useHotkeys } from '@/lib/erp/hotkeys';
import { useErp } from '@/lib/erp/session';
import { useData } from '@/lib/erp/useData';

interface U {
  id: string;
  username: string;
  fullName: string;
  email: string;
  roleType: string;
  isActive: boolean;
  lastLoginAt: string | null;
}

const ROLE: Record<string, string> = { SUPER_ADMIN: 'Super admin', COMPANY_ADMIN: 'Company admin', ACCOUNTANT: 'Accountant', OPERATOR: 'Operator' };
const ROLE_HELP = 'Operator: production & blasting entry, yield report, stock quantities. Accountant: + vouchers, ledgers, all financial reports. Company admin: + users.';

export default function UsersPage() {
  const { can, me } = useErp();
  const { data, error, loading, reload } = useData<U[]>('/users');
  const [editing, setEditing] = useState<U | 'new' | null>(null);
  if (!can('users.manage')) return <ErrorBox error="Your role cannot manage users." />;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Users — ${me?.activeCompany?.name}`} subtitle={ROLE_HELP} actions={<Btn onClick={() => setEditing('new')}>Add user</Btn>} />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !data?.length ? (
          <Empty>No users.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Login ID</Th>
                <Th>Name</Th>
                <Th>Role</Th>
                <Th>Last login</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.id} className={u.isActive ? '' : 'opacity-50'}>
                  <Td className="font-mono text-xs">{u.username}</Td>
                  <Td>{u.fullName}</Td>
                  <Td>
                    {ROLE[u.roleType]} {!u.isActive && <Tag tone="red">inactive</Tag>}
                  </Td>
                  <Td>{u.lastLoginAt ? dateFmt(u.lastLoginAt) : '—'}</Td>
                  <Td right>
                    {(u.roleType !== 'SUPER_ADMIN' || me?.user.role === 'SUPER_ADMIN') && (
                      <button className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setEditing(u)}>
                        Edit
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
      {editing && (
        <UserDialog
          user={editing === 'new' ? null : editing}
          self={editing !== 'new' && editing.id === me?.user.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function UserDialog({ user, self, onClose, onSaved }: { user: U | null; self: boolean; onClose: () => void; onSaved: () => void }) {
  const [username, setUsername] = useState(user?.username ?? '');
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState(user?.roleType === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : user?.roleType ?? 'OPERATOR');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(user?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isSuperTarget = user?.roleType === 'SUPER_ADMIN';

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (user) {
        await erp.patch(`/users/${user.id}`, {
          fullName: fullName !== user.fullName ? fullName : undefined,
          role: !isSuperTarget && role !== user.roleType ? role : undefined,
          isActive: active !== user.isActive ? active : undefined,
          password: password || undefined,
        });
      } else {
        await erp.post('/users', { username, fullName, email, password, role });
      }
      onSaved();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  useHotkeys({ 'Ctrl+Enter': save });

  return (
    <Dialog title={user ? `Edit ${user.username}` : 'Add user'} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Login ID">
            <TextInput autoFocus={!user} disabled={!!user} value={username} onChange={(e) => setUsername(e.target.value.trim().toLowerCase())} />
          </Field>
          <Field label="Full name">
            <TextInput autoFocus={!!user} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        </div>
        {!user && (
          <Field label="Email">
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <SelectInput value={role} disabled={isSuperTarget || self} onChange={(e) => setRole(e.target.value)}>
              {isSuperTarget && <option value="SUPER_ADMIN">Super admin</option>}
              <option value="OPERATOR">Operator</option>
              <option value="ACCOUNTANT">Accountant</option>
              <option value="COMPANY_ADMIN">Company admin</option>
            </SelectInput>
          </Field>
          <Field label={user ? 'New password (optional)' : 'Password'} hint="At least 8 characters">
            <TextInput type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} onLastEnter={save} />
          </Field>
        </div>
        {user && !self && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active (inactive users are logged out immediately)
          </label>
        )}
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancel (Esc)
          </Btn>
          <Btn onClick={save} busy={busy} disabled={user ? false : !username || !fullName || !email || password.length < 8}>
            Save (Ctrl+Enter)
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
