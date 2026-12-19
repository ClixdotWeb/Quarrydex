'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Plus,
  Search,
  RotateCcw,
  Check,
  X,
  Edit2,
  Trash2,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Sliders,
  CheckSquare,
  Square,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

// ==========================================
// Types
// ==========================================
export interface UserGroup {
  id: string;
  name: string; // e.g. 'Accountant', 'General Staff'
}

export interface SettingsGroup {
  id: string;
  name: string; // e.g. 'System defaults'
  description?: string;
}

export interface SystemUserRecord {
  id: string;
  name: string;
  username: string;
  userGroupId: string;
  userGroupName: string;
  settingsGroupId: string;
  settingsGroupName: string;
  counterBadge?: string; // 'Billing Counter'
  allowMultipleSessions: boolean;
  email?: string;
  mobile?: string;
  createdAt: string;
  attempts: number;
}

// Initial User Groups (Screenshot 5)
const INITIAL_USER_GROUPS: UserGroup[] = [
  { id: 'ug-1', name: 'Accountant' },
  { id: 'ug-2', name: 'General Staff' },
  { id: 'ug-3', name: 'Weighbridge Operator' },
];

// Initial Settings Groups (Screenshot 4)
const INITIAL_SETTINGS_GROUPS: SettingsGroup[] = [
  { id: 'sg-1', name: 'System defaults', description: 'Standard quarry billing & access settings' },
];

// Initial Users matching Screenshot 1
const INITIAL_USERS: SystemUserRecord[] = [
  {
    id: 'usr-01',
    name: 'AUDITING',
    username: 'auditing',
    userGroupId: 'ug-1',
    userGroupName: 'Accountant',
    settingsGroupId: 'sg-1',
    settingsGroupName: 'System defaults',
    counterBadge: 'Billing Counter',
    allowMultipleSessions: true,
    email: 'audit@betagranites.com',
    mobile: '9847012345',
    createdAt: '2024-06-14',
    attempts: 0,
  },
  {
    id: 'usr-02',
    name: 'Rameesh',
    username: 'rameesh',
    userGroupId: 'ug-1',
    userGroupName: 'Accountant',
    settingsGroupId: 'sg-1',
    settingsGroupName: 'System defaults',
    counterBadge: 'Billing Counter',
    allowMultipleSessions: false,
    email: 'rameesh@betagranites.com',
    mobile: '9847054321',
    createdAt: '2022-09-30',
    attempts: 0,
  },
  {
    id: 'usr-03',
    name: 'raneesh',
    username: 'raneesh',
    userGroupId: 'ug-1',
    userGroupName: 'Accountant',
    settingsGroupId: 'sg-1',
    settingsGroupName: 'System defaults',
    counterBadge: 'Billing Counter',
    allowMultipleSessions: false,
    email: 'raneesh@betagranites.com',
    mobile: '9847098765',
    createdAt: '2022-11-14',
    attempts: 0,
  },
];

// System Module Permissions for User Tasks (Screenshot 3)
interface PermissionItem {
  id: string;
  module: string;
  actions: {
    view: boolean;
    create: boolean;
    edit: boolean;
    delete: boolean;
    export: boolean;
  };
}

const INITIAL_TASK_PERMISSIONS: PermissionItem[] = [
  { id: 'p-1', module: 'Dashboard & KPI Analytics', actions: { view: true, create: false, edit: false, delete: false, export: true } },
  { id: 'p-2', module: 'Members (Employees, Parties, Vehicles, Machineries, Bank)', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-3', module: 'Sale Bills & Fast Billing Counter', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-4', module: 'Purchase Bills & Material Inward', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-5', module: 'Weighbridge Gross & Tare Slips', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-6', module: 'Finance, Day Book & Receipts', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-7', module: 'Inventory & Stockpile Management', actions: { view: true, create: true, edit: true, delete: false, export: true } },
  { id: 'p-8', module: 'Office Users & System Configs', actions: { view: true, create: false, edit: false, delete: false, export: false } },
  { id: 'p-9', module: 'Financial & GST Audit Reports', actions: { view: true, create: false, edit: false, delete: false, export: true } },
];

export default function UsersPage() {
  const { toast } = useToast();

  // Top Tabs: 'List' | 'UserTasks' | 'SettingsGroups' | 'Configs'
  const [activeTab, setActiveTab] = useState<'List' | 'UserTasks' | 'SettingsGroups' | 'Configs'>('List');

  // Master Data State
  const [users, setUsers] = useState<SystemUserRecord[]>(INITIAL_USERS);
  const [userGroups, setUserGroups] = useState<UserGroup[]>(INITIAL_USER_GROUPS);
  const [settingsGroups, setSettingsGroups] = useState<SettingsGroup[]>(INITIAL_SETTINGS_GROUPS);

  // Search & Filter State (Screenshot 1)
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterUserGroup, setFilterUserGroup] = useState<string>('ALL');

  // Pagination for List
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // SHOW DETAILS MODAL STATE
  const [showDetailsUser, setShowDetailsUser] = useState<SystemUserRecord | null>(null);

  // ADD / EDIT USER MODAL STATE (Screenshot 2)
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formUserGroup, setFormUserGroup] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [formSettingsGroup, setFormSettingsGroup] = useState('');
  const [formAllowMultipleSessions, setFormAllowMultipleSessions] = useState(false);
  const [formEmail, setFormEmail] = useState('');
  const [formMobile, setFormMobile] = useState('');
  const [formAutoClose, setFormAutoClose] = useState(true);

  // USER TASKS PERMISSIONS STATE (Screenshot 3)
  const [selectedTaskGroup, setSelectedTaskGroup] = useState<string>('');
  const [permissionsMap, setPermissionsMap] = useState<Record<string, PermissionItem[]>>({
    'ug-1': INITIAL_TASK_PERMISSIONS,
    'ug-2': INITIAL_TASK_PERMISSIONS.map((p) => ({
      ...p,
      actions: { ...p.actions, create: false, edit: false, delete: false },
    })),
  });
  const [taskSearchQuery, setTaskSearchQuery] = useState('');

  // SETTINGS GROUPS STATE (Screenshot 4)
  const [showSettingsGroupModal, setShowSettingsGroupModal] = useState(false);
  const [editingSettingsGroup, setEditingSettingsGroup] = useState<SettingsGroup | null>(null);
  const [settingsGroupNameInput, setSettingsGroupNameInput] = useState('');

  // CONFIGS (USER GROUPS) MODAL STATE (Screenshot 5)
  const [showUserGroupModal, setShowUserGroupModal] = useState(false);
  const [editingUserGroup, setEditingUserGroup] = useState<UserGroup | null>(null);
  const [userGroupNameInput, setUserGroupNameInput] = useState('');

  // Set default dropdowns
  useEffect(() => {
    if (!formUserGroup && userGroups.length > 0) {
      setFormUserGroup(userGroups[0].id);
    }
    if (!formSettingsGroup && settingsGroups.length > 0) {
      setFormSettingsGroup(settingsGroups[0].id);
    }
  }, [userGroups, settingsGroups, formUserGroup, formSettingsGroup]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = u.name.toLowerCase().includes(q);
        const matchUsername = u.username.toLowerCase().includes(q);
        const matchGroup = u.userGroupName.toLowerCase().includes(q);
        const matchSettings = u.settingsGroupName.toLowerCase().includes(q);
        const matchEmail = (u.email || '').toLowerCase().includes(q);
        const matchMobile = (u.mobile || '').toLowerCase().includes(q);
        if (!matchName && !matchUsername && !matchGroup && !matchSettings && !matchEmail && !matchMobile) {
          return false;
        }
      }

      if (filterUserGroup !== 'ALL' && u.userGroupId !== filterUserGroup) {
        return false;
      }

      return true;
    });
  }, [users, searchQuery, filterUserGroup]);

  // Pagination for Users
  const totalRecords = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedUsers = useMemo(() => {
    return filteredUsers.slice(startIndex, startIndex + pageSize);
  }, [filteredUsers, startIndex, pageSize]);

  // Reset Filters in List
  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterUserGroup('ALL');
    setCurrentPage(1);
    toast('Filters reset to default', 'info');
  };

  // Open Add User Modal (Screenshot 2)
  const handleOpenAddUser = () => {
    setEditingUserId(null);
    setFormName('');
    setFormUsername('');
    setFormUserGroup(userGroups[0]?.id || '');
    setFormPassword('');
    setFormSettingsGroup(settingsGroups[0]?.id || '');
    setFormAllowMultipleSessions(false);
    setFormEmail('');
    setFormMobile('');
    setShowUserModal(true);
  };

  // Open Edit User Modal
  const handleOpenEditUser = (usr: SystemUserRecord) => {
    setEditingUserId(usr.id);
    setFormName(usr.name);
    setFormUsername(usr.username);
    setFormUserGroup(usr.userGroupId);
    setFormPassword('••••••••');
    setFormSettingsGroup(usr.settingsGroupId);
    setFormAllowMultipleSessions(usr.allowMultipleSessions);
    setFormEmail(usr.email || '');
    setFormMobile(usr.mobile || '');
    setShowUserModal(true);
  };

  // Reset Add Form
  const handleResetForm = () => {
    setFormName('');
    setFormUsername('');
    setFormUserGroup(userGroups[0]?.id || '');
    setFormPassword('');
    setFormSettingsGroup(settingsGroups[0]?.id || '');
    setFormAllowMultipleSessions(false);
    setFormEmail('');
    setFormMobile('');
    toast('Form fields reset', 'info');
  };

  // Save User
  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim() || !formUsername.trim()) {
      toast('Name and Username are required', 'error');
      return;
    }

    const grpObj = userGroups.find((g) => g.id === formUserGroup);
    const grpName = grpObj ? grpObj.name : 'General Staff';

    const setObj = settingsGroups.find((s) => s.id === formSettingsGroup);
    const setName = setObj ? setObj.name : 'System defaults';

    const newRecord: SystemUserRecord = {
      id: editingUserId || `usr-${Date.now()}`,
      name: formName.trim(),
      username: formUsername.trim().toLowerCase(),
      userGroupId: formUserGroup || userGroups[0]?.id || 'ug-1',
      userGroupName: grpName,
      settingsGroupId: formSettingsGroup || settingsGroups[0]?.id || 'sg-1',
      settingsGroupName: setName,
      counterBadge: 'Billing Counter',
      allowMultipleSessions: formAllowMultipleSessions,
      email: formEmail.trim() || undefined,
      mobile: formMobile.trim() || undefined,
      createdAt: new Date().toISOString().split('T')[0],
      attempts: 0,
    };

    if (editingUserId) {
      setUsers((prev) => prev.map((u) => (u.id === editingUserId ? newRecord : u)));
      toast(`User "${newRecord.name}" updated successfully`, 'success');
    } else {
      setUsers((prev) => [newRecord, ...prev]);
      toast(`User "${newRecord.name}" added successfully`, 'success');
    }

    if (formAutoClose) {
      setShowUserModal(false);
    } else {
      handleResetForm();
    }
  };

  // Delete User
  const handleDeleteUser = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete user "${name}"?`)) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast(`User "${name}" deleted`, 'info');
    }
  };

  // Save Settings Group (Screenshot 4)
  const handleSaveSettingsGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsGroupNameInput.trim()) {
      toast('Settings group name cannot be empty', 'error');
      return;
    }

    if (editingSettingsGroup) {
      setSettingsGroups((prev) =>
        prev.map((s) =>
          s.id === editingSettingsGroup.id
            ? { ...s, name: settingsGroupNameInput.trim() }
            : s
        )
      );
      toast(`Settings group updated to "${settingsGroupNameInput.trim()}"`, 'success');
    } else {
      const newGroup: SettingsGroup = {
        id: `sg-${Date.now()}`,
        name: settingsGroupNameInput.trim(),
      };
      setSettingsGroups((prev) => [...prev, newGroup]);
      toast(`Settings group "${settingsGroupNameInput.trim()}" created`, 'success');
    }

    setShowSettingsGroupModal(false);
    setSettingsGroupNameInput('');
    setEditingSettingsGroup(null);
  };

  // Save User Group (Configs - Screenshot 5)
  const handleSaveUserGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userGroupNameInput.trim()) {
      toast('Group name cannot be empty', 'error');
      return;
    }

    if (editingUserGroup) {
      setUserGroups((prev) =>
        prev.map((g) =>
          g.id === editingUserGroup.id ? { ...g, name: userGroupNameInput.trim() } : g
        )
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.userGroupId === editingUserGroup.id
            ? { ...u, userGroupName: userGroupNameInput.trim() }
            : u
        )
      );
      toast(`User group updated to "${userGroupNameInput.trim()}"`, 'success');
    } else {
      const newGrp: UserGroup = {
        id: `ug-${Date.now()}`,
        name: userGroupNameInput.trim(),
      };
      setUserGroups((prev) => [...prev, newGrp]);
      // Initialize default permissions for this group
      setPermissionsMap((prev) => ({
        ...prev,
        [newGrp.id]: INITIAL_TASK_PERMISSIONS,
      }));
      toast(`User group "${userGroupNameInput.trim()}" created`, 'success');
    }

    setShowUserGroupModal(false);
    setUserGroupNameInput('');
    setEditingUserGroup(null);
  };

  // Delete User Group
  const handleDeleteUserGroup = (id: string, name: string) => {
    if (userGroups.length <= 1) {
      toast('At least one user group is required', 'error');
      return;
    }
    if (confirm(`Delete user group "${name}"?`)) {
      setUserGroups((prev) => prev.filter((g) => g.id !== id));
      toast(`User group "${name}" deleted`, 'info');
    }
  };

  // Toggle Single Permission in User Tasks (Screenshot 3)
  const handleTogglePermission = (
    permId: string,
    action: 'view' | 'create' | 'edit' | 'delete' | 'export'
  ) => {
    if (!selectedTaskGroup) return;

    setPermissionsMap((prev) => {
      const currentList = prev[selectedTaskGroup] || INITIAL_TASK_PERMISSIONS;
      const updated = currentList.map((p) => {
        if (p.id === permId) {
          return {
            ...p,
            actions: {
              ...p.actions,
              [action]: !p.actions[action],
            },
          };
        }
        return p;
      });
      return { ...prev, [selectedTaskGroup]: updated };
    });
  };

  // Expand / Collapse all actions in User Tasks
  const handleSetAllPermissions = (enable: boolean) => {
    if (!selectedTaskGroup) return;
    setPermissionsMap((prev) => {
      const currentList = prev[selectedTaskGroup] || INITIAL_TASK_PERMISSIONS;
      const updated = currentList.map((p) => ({
        ...p,
        actions: {
          view: enable,
          create: enable,
          edit: enable,
          delete: enable,
          export: enable,
        },
      }));
      return { ...prev, [selectedTaskGroup]: updated };
    });
    toast(enable ? 'All task permissions granted' : 'All task permissions revoked', 'info');
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['#', 'Name', 'Username', 'Group & Role', 'Settings Group', 'Date', 'Email', 'Mobile'];
    const rows = filteredUsers.map((u, idx) => [
      idx + 1,
      `"${u.name}"`,
      `"${u.username}"`,
      `"${u.userGroupName}"`,
      `"${u.settingsGroupName}"`,
      `"${u.createdAt}"`,
      `"${u.email || '—'}"`,
      `"${u.mobile || '—'}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Users_List_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Users list exported successfully', 'success');
  };

  // Active permissions list for selected user group
  const activePermissions = useMemo(() => {
    if (!selectedTaskGroup) return [];
    const list = permissionsMap[selectedTaskGroup] || INITIAL_TASK_PERMISSIONS;
    if (!taskSearchQuery.trim()) return list;
    const q = taskSearchQuery.toLowerCase().trim();
    return list.filter((p) => p.module.toLowerCase().includes(q));
  }, [selectedTaskGroup, permissionsMap, taskSearchQuery]);

  return (
    <div className="space-y-4 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TABS & + ADD USER (Screenshot 1-5 Match)       */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
        {/* Left: Tab Switcher (List | User Tasks | Settings Groups | Configs) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('List')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'List'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('UserTasks')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'UserTasks'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            User Tasks
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SettingsGroups')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'SettingsGroups'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Settings Groups
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Configs')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'Configs'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Configs
          </button>
        </div>

        {/* Right: + ADD USER Button and Top Header Badge */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenAddUser}
            className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ADD USER</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-black/[0.04] dark:border-white/[0.06] text-xs font-bold text-zinc-700 dark:text-zinc-300">
            <Users className="h-3.5 w-3.5 text-zinc-500" />
            <span className="uppercase text-[10px] tracking-wider">USERS</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST (USERS TABLE & SEARCH - Screenshot 1)      */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* SEARCH USERS COLLAPSIBLE CARD (Screenshot 1) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
            <div
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Search className="h-3.5 w-3.5 text-zinc-400" />
                <span>SEARCH USERS</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetFilters();
                  }}
                  title="Reset Filters"
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-900 transition-colors ml-1"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>

              <div className="text-zinc-400">
                {isFilterExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </div>

            {/* Expanded Search Inputs */}
            {isFilterExpanded && (
              <div className="p-4 pt-1 border-t border-black/[0.04] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Search Name / Username / Email
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. Rameesh, Auditing..."
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Filter by User Group
                  </label>
                  <select
                    value={filterUserGroup}
                    onChange={(e) => {
                      setFilterUserGroup(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All User Groups</option>
                    {userGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </Card>

          {/* TABLE METADATA TOOLBAR (Screenshot 1) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs">
            {/* Left: Records Counter & Page Size */}
            <div className="flex items-center gap-3">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                {totalRecords === 0
                  ? 'NO RECORDS'
                  : `${startIndex + 1}-${Math.min(
                      startIndex + pageSize,
                      totalRecords
                    )} OF ${totalRecords} RECORDS`}
              </span>
              <div className="flex items-center gap-1.5 text-zinc-500 font-medium">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-7 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[11px] font-bold"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
            </div>

            {/* Right: Quick Search & Export */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Quicksearch..."
                  className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  title="Export Excel / CSV"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:white font-bold text-xs flex items-center gap-1"
                >
                  <FileSpreadsheet className="h-3 w-3" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Users"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:white font-bold text-xs flex items-center gap-1"
                >
                  <Printer className="h-3 w-3" />
                  <span>Print</span>
                </button>
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="First Page"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(pg)}
                    className={`h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentPage === pg
                        ? 'bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white shadow-sm shadow-[#FF5A36]/20 border-0'
                        : 'border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {pg}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Next Page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Last Page"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* MAIN USERS DATA TABLE (Screenshot 1 Exact Columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-4">NAME</th>
                    <th className="py-3 px-4 text-center">GROUP & ROLE</th>
                    <th className="py-3 px-4">SETTINGS GROUP</th>
                    <th className="py-3 px-4 font-mono">DATE</th>
                    <th className="py-3 px-4 text-center">ATTEMPT</th>
                    <th className="py-3 px-4 text-center w-24">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold text-sm tracking-wide shadow-sm">
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            <span>NO RESULTS FOUND</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((usr, index) => (
                      <tr
                        key={usr.id}
                        onClick={() => setShowDetailsUser(usr)}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Name + Badge (Screenshot 1: Name @ Billing Counter) */}
                        <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                          <div className="flex items-center gap-2">
                            <span>{usr.name}</span>
                            {usr.counterBadge && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] dark:text-[#FFA38C] border border-[#FF5A36]/20">
                                {usr.counterBadge}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400 font-mono font-normal mt-0.5">
                            @{usr.username} • {usr.email || 'No email'}
                          </div>
                        </td>

                        {/* Group & Role (soft orange badge) */}
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] dark:text-[#FFA38C] border border-[#FF5A36]/20">
                            {usr.userGroupName}
                          </span>
                        </td>

                        {/* Settings Group (Screenshot 1: System defaults) */}
                        <td className="py-3 px-4 font-medium text-zinc-700 dark:text-zinc-300">
                          {usr.settingsGroupName}
                        </td>

                        {/* Date (Screenshot 1: 14-06-2024) */}
                        <td className="py-3 px-4 font-mono text-zinc-500 text-[11px] whitespace-nowrap">
                          {new Date(usr.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          }).replace(/\//g, '-')}
                        </td>

                        {/* Attempt */}
                        <td className="py-3 px-4 text-center font-mono text-zinc-500 text-xs">
                          {usr.attempts === 0 ? '—' : usr.attempts}
                        </td>

                        {/* Action Buttons (Screenshot 1: Cyan Edit, Red Delete) */}
                        <td
                          className="py-3 px-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowDetailsUser(usr)}
                              className="p-1 rounded-full text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Show Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(usr)}
                              className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 transition-colors"
                              title="Edit User"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(usr.id, usr.name)}
                              className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                              title="Delete User"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. TAB 2: USER TASKS (Screenshot 3 Exact Match)           */}
      {/* ========================================================= */}
      {activeTab === 'UserTasks' && (
        <div className="space-y-4">
          {/* Top Control Bar (Screenshot 3) */}
          <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: User Group Selector */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#FF5A36]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    USER TASK PERMISSIONS
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-500">USER GROUP:</span>
                  <select
                    value={selectedTaskGroup}
                    onChange={(e) => setSelectedTaskGroup(e.target.value)}
                    className="h-8 px-3 rounded-lg border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="">Select</option>
                    {userGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => toast('Refreshed permissions', 'info')}
                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                    title="Reload"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Right: Quick Search, Expand/Collapse All */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="text"
                    value={taskSearchQuery}
                    onChange={(e) => setTaskSearchQuery(e.target.value)}
                    placeholder="Quicksearch tasks..."
                    className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleSetAllPermissions(true)}
                  disabled={!selectedTaskGroup}
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950"
                >
                  ✓ Expand All
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllPermissions(false)}
                  disabled={!selectedTaskGroup}
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950"
                >
                  ✕ Collapse All
                </button>
              </div>
            </div>
          </Card>

          {/* Module & Permission Structure Card (Screenshot 3) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="p-3.5 px-4 border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                <Sliders className="h-3.5 w-3.5 text-zinc-500" />
                <span>MODULE & PERMISSION STRUCTURE</span>
              </div>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C]">
                ALLOW
              </span>
            </div>

            {/* Empty State when no User Group is selected (Screenshot 3 Exact Match) */}
            {!selectedTaskGroup ? (
              <div className="py-20 flex flex-col items-center justify-center text-center px-4">
                <div className="w-14 h-14 rounded-full bg-[#FFF0EB] dark:bg-[#FF5A36]/10 border border-[#FF5A36]/20 flex items-center justify-center mb-3">
                  <ShieldCheck className="h-7 w-7 text-[#FF5A36]" />
                </div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Select a User Group
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-1">
                  Choose a user group from the dropdown above to view, assign, and customize task permissions.
                </p>
              </div>
            ) : (
              /* Populated Task Matrix when a Group is Selected */
              <div className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {activePermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="p-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <div className="font-semibold text-xs text-zinc-900 dark:text-white">
                      {perm.module}
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      {(['view', 'create', 'edit', 'delete', 'export'] as const).map(
                        (action) => (
                          <label
                            key={action}
                            className="flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300 select-none text-[11px] font-medium"
                          >
                            <input
                              type="checkbox"
                              checked={perm.actions[action]}
                              onChange={() => handleTogglePermission(perm.id, action)}
                              className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36] border-zinc-300 cursor-pointer"
                            />
                            <span className="capitalize">{action}</span>
                          </label>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. TAB 3: SETTINGS GROUPS (Screenshot 4 Exact Match)      */}
      {/* ========================================================= */}
      {activeTab === 'SettingsGroups' && (
        <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                SETTINGS GROUPS
              </span>
              <button
                type="button"
                onClick={() => toast('Refreshed settings groups', 'info')}
                className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                title="Refresh"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingSettingsGroup(null);
                setSettingsGroupNameInput('');
                setShowSettingsGroupModal(true);
              }}
              className="h-7 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
            >
              <Plus className="h-3 w-3" />
              <span>ADD</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 font-medium px-1">
            <span>
              1-{settingsGroups.length} OF {settingsGroups.length} RECORDS
            </span>
            <span>10 / page</span>
          </div>

          {/* Table (Screenshot 4) */}
          <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4 w-12 text-center">#</th>
                  <th className="py-2.5 px-4">NAME</th>
                  <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {settingsGroups.map((sg, index) => (
                  <tr
                    key={sg.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                  >
                    <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                      {index + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                      {sg.name}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSettingsGroup(sg);
                          setSettingsGroupNameInput(sg.name);
                          setShowSettingsGroupModal(true);
                        }}
                        className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors"
                        title="Edit Settings Group"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================= */}
      {/* 5. TAB 4: CONFIGS (USER GROUPS - Screenshot 5)            */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                USER GROUPS
              </span>
              <button
                type="button"
                onClick={() => toast('Refreshed user groups', 'info')}
                className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                title="Refresh"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingUserGroup(null);
                setUserGroupNameInput('');
                setShowUserGroupModal(true);
              }}
              className="h-7 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
            >
              <Plus className="h-3 w-3" />
              <span>ADD</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 font-medium px-1">
            <span>10 / page</span>
          </div>

          {/* Table (Screenshot 5) */}
          <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4 w-12 text-center">#</th>
                  <th className="py-2.5 px-4">NAME</th>
                  <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {userGroups.map((grp, index) => (
                  <tr
                    key={grp.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                  >
                    <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                      {index + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                      {grp.name}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserGroup(grp);
                            setUserGroupNameInput(grp.name);
                            setShowUserGroupModal(true);
                          }}
                          className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors"
                          title="Edit Group"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUserGroup(grp.id, grp.name)}
                          className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Group"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL: SHOW USER DETAILS                               */}
      {/* ========================================================= */}
      {showDetailsUser && (
        <Modal
          isOpen={!!showDetailsUser}
          onClose={() => setShowDetailsUser(null)}
          title={`User: ${showDetailsUser.name}`}
        >
          <div className="space-y-4 pt-1">
            <div className="flex flex-col items-center justify-center">
              <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white font-bold text-xs shadow-sm tracking-wide">
                {showDetailsUser.userGroupName}
              </span>
              <div className="text-[10px] text-zinc-400 font-mono mt-1">
                Username: <strong className="text-zinc-700 dark:text-zinc-300">@{showDetailsUser.username}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Full Name</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">{showDetailsUser.name}</span>
                </div>
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Counter Desk</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">{showDetailsUser.counterBadge || '—'}</span>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Multiple Sessions</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${showDetailsUser.allowMultipleSessions ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'}`}>
                    {showDetailsUser.allowMultipleSessions ? 'Allowed' : 'Disabled'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Settings Group</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">{showDetailsUser.settingsGroupName}</span>
                </div>
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Email</span>
                  <span className="font-mono text-zinc-900 dark:text-white text-[11px]">{showDetailsUser.email || '—'}</span>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Mobile</span>
                  <span className="font-mono text-zinc-900 dark:text-white text-[11px]">{showDetailsUser.mobile || '—'}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Created:{' '}
                <strong className="text-zinc-950 dark:text-white font-mono">
                  {new Date(showDetailsUser.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setShowDetailsUser(null)}
                className="h-8 px-5 rounded-md text-xs font-semibold bg-slate-700 hover:bg-slate-800 text-white transition-colors shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 7. MODAL: ADD / EDIT USER (Screenshot 2 Exact Match)       */}
      {/* ========================================================= */}
      <Modal
        isOpen={showUserModal}
        onClose={() => setShowUserModal(false)}
        title={editingUserId ? `Edit User: ${formName}` : 'ADD USER'}
      >
        <form onSubmit={handleSaveUser} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Row 1: Name * & Username * (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                required
                autoFocus
                className="h-9 text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Username <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value.toLowerCase())}
                placeholder="e.g. ramesh"
                required
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
          </div>

          {/* Row 2: User Group * & Password * (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                User Group <span className="text-rose-600 font-bold">*</span>
              </label>
              <select
                value={formUserGroup}
                onChange={(e) => setFormUserGroup(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                <option value="">Select</option>
                {userGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Password <span className="text-rose-600 font-bold">*</span>
              </label>
              <div className="relative">
                <Input
                  type={showPasswordText ? 'text' : 'password'}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Password..."
                  required={!editingUserId}
                  className="h-9 text-xs pr-8"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  {showPasswordText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: Settings Group * & Allow multiple sessions (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Settings Group <span className="text-rose-600 font-bold">*</span>
              </label>
              <select
                value={formSettingsGroup}
                onChange={(e) => setFormSettingsGroup(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                {settingsGroups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-center">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Allow multiple sessions
              </label>
              <label className="flex items-center gap-1.5 h-9 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={formAllowMultipleSessions}
                  onChange={(e) => setFormAllowMultipleSessions(e.target.checked)}
                  className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                />
                <span>Yes</span>
              </label>
            </div>
          </div>

          {/* Row 4: Email & Mobile No (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Email
              </label>
              <Input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="user@example.com"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Mobile No:
              </label>
              <Input
                type="tel"
                value={formMobile}
                onChange={(e) => setFormMobile(e.target.value)}
                placeholder="98470..."
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Modal Footer (Screenshot 2 Match: RESET, CLOSE, Auto Close, SAVE) */}
          <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetForm}
                className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>RESET</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="h-9 px-3.5 rounded-lg bg-zinc-700 hover:bg-zinc-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>CLOSE</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300 select-none">
                <input
                  type="checkbox"
                  checked={formAutoClose}
                  onChange={(e) => setFormAutoClose(e.target.checked)}
                  className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                />
                <span>Auto Close</span>
              </label>

              <button
                type="submit"
                className="h-9 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
              >
                <Check className="h-4 w-4" />
                <span>SAVE</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 8. MODAL: ADD / EDIT SETTINGS GROUP (Screenshot 4)        */}
      {/* ========================================================= */}
      <Modal
        isOpen={showSettingsGroupModal}
        onClose={() => setShowSettingsGroupModal(false)}
        title={editingSettingsGroup ? 'Edit Settings Group' : 'ADD SETTINGS GROUP'}
      >
        <form onSubmit={handleSaveSettingsGroup} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Group Name <span className="text-rose-600 font-bold">*</span>
            </label>
            <Input
              value={settingsGroupNameInput}
              onChange={(e) => setSettingsGroupNameInput(e.target.value)}
              placeholder="e.g. System defaults, Counter defaults"
              required
              autoFocus
              className="h-9 text-xs font-bold"
            />
          </div>

          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowSettingsGroupModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 9. MODAL: ADD / EDIT USER GROUP (Screenshot 5)            */}
      {/* ========================================================= */}
      <Modal
        isOpen={showUserGroupModal}
        onClose={() => setShowUserGroupModal(false)}
        title={editingUserGroup ? 'Edit User Group' : 'ADD USER GROUP'}
      >
        <form onSubmit={handleSaveUserGroup} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Group Name <span className="text-rose-600 font-bold">*</span>
            </label>
            <Input
              value={userGroupNameInput}
              onChange={(e) => setUserGroupNameInput(e.target.value)}
              placeholder="e.g. Accountant, Weighbridge Clerk"
              required
              autoFocus
              className="h-9 text-xs font-bold"
            />
          </div>

          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowUserGroupModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
