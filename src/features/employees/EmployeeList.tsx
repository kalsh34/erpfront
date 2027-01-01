import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';import api, { getApiBaseUrl } from '../../lib/api';
import { downloadReport } from '../payroll-shared/export';
import { fullName } from '../../lib/personName';
import { useAuthStore, useCan } from '../../stores/authStore';
import { mayOpen } from '../../config/access';
import ContractList from '../contracts/ContractList';
import EmployeeFormModal from './EmployeeFormModal';
import GuardImportModal from '../guards/GuardImportModal';
import { FileSpreadsheet } from 'lucide-react';
import { InfoTooltip, Modal } from '../../components/ui';
import { useT, useLang } from '../../i18n';
import { useUIStore } from '../../stores/uiStore';
import { calendarDateText } from '../../components/ui';
import type { DictKey } from '../../i18n';

interface Employee {
  _id: string;
  employeeCode: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  category: string;
  status: string;
  guarantorCount?: number;
  verifiedGuarantorCount?: number;
  hasVerifiedGuarantor?: boolean;
  hasActiveContract?: boolean;
  phone?: string;
  email?: string;
  gender?: string;
  hireDate?: string;
  joinDate?: string;
  position?: string;
  department?: string;
  address?: string;
  salary?: number;
  transportAllowance?: number;
  bankName?: string;
  accountNumber?: string;
  guardInfo?: {
    employmentType?: string;
    idCardNumber?: string;
  };
  dateOfBirth?: string;
  terminationDate?: string | null;
  terminationReason?: string | null;
  statusHistory?: {
    from: string;
    to: string;
    reason: string;
    changedBy?: string;
    changedAt: string;
  }[];
}

interface TrendMonth {
  year: number; month: number; monthName: string;
  active: number; inactive: number; onLeave: number;
  newHires: number; deactivated: number;
}

interface EmployeeAnalytics {
  total: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, { total: number; active: number; inactive: number }>;
  activeTotal: number;
  inactiveTotal: number;
  trend: TrendMonth[];
}

/** Status chip: themed subtle background + status text color (light & dark). */
const statusChip: Record<string, string> = {
  ACTIVE: 'bg-success-subtle text-success-text border-success-line',
  INACTIVE: 'bg-subtle text-muted border-line',
  ON_LEAVE: 'bg-warning-subtle text-warning-text border-warning-line',
  TERMINATED: 'bg-danger-subtle text-danger-text border-danger-line',
  CONTRACTED: 'bg-info-subtle text-info-text border-info-line',
  EXPIRED: 'bg-subtle text-muted border-line',
};

const categoryLabels: Record<string, DictKey> = {
  GUARD: 'guard',
  OFFICE_STAFF: 'officeStaff',
};

/** Category chip: semantic info/violet accents that read well on both themes. */
const categoryChip: Record<string, string> = {
  GUARD: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900',
  OFFICE_STAFF: 'bg-slate-100 text-slate-800 border border-slate-200 dark:bg-navy-800 dark:text-slate-200 dark:border-navy-700',
};

// Attendance tab is removed from HR for now.
const tabs: DictKey[] = ['tabDirectory', 'tabGuarantor', 'tabContract', 'tabPerformance'];

interface PerfRecord {
  _id: string;
  employeeId: { firstName: string; lastName: string; employeeCode: string; department?: string } | string;
  period: string; attendanceRate: number; punctualityRate: number;
  score: number; trend: number; flags: string[]; reviewDueDate?: string;
}

interface PerfStats {
  avgScore: number; topDepartment: string; openFlags: number; reviewsDue: number;
}

const TAB_MAP: Record<string, number> = {
  directory: 0, guarantor: 1, contract: 2, performance: 3,
};

/* Shared themed class strings for this module. */
const inputCls =
  'w-full h-10 pl-10 pr-4 rounded-lg border border-line bg-surface text-sm text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400';
const selectCls =
  'h-10 px-4 pr-8 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 appearance-none cursor-pointer';
const thCls = 'text-left px-6 py-3 text-xs font-semibold text-muted uppercase tracking-wider';
const thR = 'text-right px-6 py-3 text-xs font-semibold text-muted uppercase tracking-wider';
const thC = 'text-center px-6 py-3 text-xs font-semibold text-muted uppercase tracking-wider';
const tdMuted = 'px-6 py-4 text-sm text-muted';
const cardCls = 'bg-surface rounded-xl border border-line';
const statCardCls = `${cardCls} p-5`;
const spinner = (
  <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
);

const STATUS_KEYS: Record<string, DictKey> = {
  ACTIVE: 'active',
  CONTRACTED: 'statusContracted',
  INACTIVE: 'inactive',
  ON_LEAVE: 'statusOnLeave',
  TERMINATED: 'statusTerminated',
  EXPIRED: 'statusExpired',
};

/** The right that opens each tab: employees, guarantors, contracts, performance. */
const TAB_NEEDS = ['employee.read', 'guarantor.read', 'contract.read', 'performance.read'];

export default function EmployeeList() {
  const t = useT();
  const may = useCan();
  const user = useAuthStore((state) => state.user);
  const lang = useLang();
  const calendar = useUIStore((s) => s.calendar);
  const [searchParams] = useSearchParams();
  const initialTab = TAB_MAP[searchParams.get('tab') || ''] ?? 0;
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const requestSeq = useRef(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [departmentFilter, setDepartmentFilter] = useState(searchParams.get('department') || '');
  const [positionFilter, setPositionFilter] = useState('');
  const [joinedFrom, setJoinedFrom] = useState('');
  const [joinedTo, setJoinedTo] = useState('');
  const [contractStatus, setContractStatus] = useState('');
  const [guarantorStatus, setGuarantorStatus] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [lookups, setLookups] = useState<{ departments: any[]; sites: any[]; companies: any[] }>({ departments: [], sites: [], companies: [] });
  const [querySearch, setQuerySearch] = useState(searchParams.get('search') || '');
  const [activeTab, setActiveTab] = useState(initialTab);

  const [stats, setStats] = useState({ total: 0, guards: 0, staff: 0, onLeave: 0, newThisMonth: 0 });
  const [analytics, setAnalytics] = useState<EmployeeAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState(false);

  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<{
    contract?: any;
    contractHistory?: any[];
    guarantors?: any[];
    documents?: any[];
    files?: any[];
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create/Edit employee form rendered as an in-page modal (no navigation).
  const [showFormModal, setShowFormModal] = useState(false);
  const [formEmployee, setFormEmployee] = useState<Employee | null>(null);

  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupError, setDupError] = useState('');
  const [dupGroups, setDupGroups] = useState<any[]>([]);
  const [dupSummary, setDupSummary] = useState({ totalGroups: 0, flaggedEmployees: 0, scannedEmployees: 0 });
  const [dupReason, setDupReason] = useState('');
  const [dupCategory, setDupCategory] = useState('');
  const [dupSearch, setDupSearch] = useState('');
  const [statusTarget, setStatusTarget] = useState<Employee | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(querySearch), 300);
    return () => clearTimeout(timer);
  }, [querySearch]);

  useEffect(() => {
    api.get('/departments').then((r) => setLookups((p) => ({ ...p, departments: r.data.data || [] }))).catch(() => {});
    api.get('/sites', { params: { limit: 1000 } }).then((r) => setLookups((p) => ({ ...p, sites: r.data.data || [] }))).catch(() => {});
    api.get('/companies', { params: { limit: 1000 } }).then((r) => setLookups((p) => ({ ...p, companies: r.data.data || [] }))).catch(() => {});
  }, []);

  useEffect(() => { fetchEmployees(); }, [page, search, roleFilter, statusFilter, departmentFilter, positionFilter, joinedFrom, joinedTo, contractStatus, guarantorStatus, siteFilter, companyFilter, sortBy, sortOrder]);

  const fetchEmployees = async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const params: any = { page, limit: 20, sortBy, sortOrder };
      if (search) params.search = search;
      if (roleFilter) params.category = roleFilter;
      if (statusFilter) params.status = statusFilter;
      if (departmentFilter) params.department = departmentFilter;
      if (positionFilter.trim()) params.position = positionFilter.trim();
      if (joinedFrom) params.joinedFrom = joinedFrom;
      if (joinedTo) params.joinedTo = joinedTo;
      if (contractStatus) params.contractStatus = contractStatus;
      if (guarantorStatus) params.guarantorStatus = guarantorStatus;
      if (siteFilter) params.siteId = siteFilter;
      if (companyFilter) params.companyId = companyFilter;
      const [res, analyticsRes] = await Promise.all([
        api.get('/employees', { params }),
        api.get('/employees/analytics/summary', { params: { months: 6 } }).catch(() => null),
      ]);
      if (seq !== requestSeq.current) return;
      setEmployees(res.data.data || []);
      setTotalPages(res.data.pagination?.totalPages || 1);
      setTotal(res.data.pagination?.total || 0);
      if (page > (res.data.pagination?.totalPages || 1)) setPage(res.data.pagination?.totalPages || 1);

      const a: EmployeeAnalytics | null = analyticsRes?.data?.data || null;
      setAnalytics(a);
      setAnalyticsError(!a);
      if (a) {
        setStats({
          total: a.total,
          guards: a.byCategory?.GUARD?.total || 0,
          staff: a.byCategory?.OFFICE_STAFF?.total || 0,
          onLeave: a.byStatus?.ON_LEAVE || 0,
          newThisMonth: a.trend?.length > 0 ? a.trend[a.trend.length - 1].newHires : 0,
        });
      }
    } catch (err: any) {
      if (seq !== requestSeq.current) return;
      setEmployees([]);
      setAnalytics(null);
      setAnalyticsError(true);
      setTotal(0);
      setTotalPages(1);
      setError(err.response?.data?.message || 'Could not load employees. Check the filters and try again.');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  };

  const fetchDuplicates = async () => {
    setDupLoading(true);
    setDupError('');
    try {
      // Server-side filtering: send the active filters to the scan endpoint.
      const params: any = {};
      if (dupReason) params.reason = dupReason;
      if (dupCategory) params.category = dupCategory;
      if (dupSearch.trim()) params.search = dupSearch.trim();
      const res = await api.get('/employees/duplicates/scan', { params });
      const data = res.data?.data || {};
      setDupGroups(data.groups || []);
      setDupSummary({
        totalGroups: data.totalGroups || 0,
        flaggedEmployees: data.flaggedEmployees || 0,
        scannedEmployees: data.scannedEmployees || 0,
      });
    } catch (e: any) {
      setDupError(e.response?.data?.message || t('duplicateLoadError'));
      setDupGroups([]);
    } finally {
      setDupLoading(false);
    }
  };

  const openDuplicates = () => {
    setShowDuplicates(true);
  };

  // Re-run the server-side scan when a filter changes (short debounce for typing).
  useEffect(() => {
    if (!showDuplicates) return;
    const timer = setTimeout(() => { fetchDuplicates(); }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDuplicates, dupReason, dupCategory, dupSearch]);

  const duplicateReasonLabel = (reason: string): string => {
    const keys: Record<string, DictKey> = {
      name: 'duplicateReasonName',
      phone: 'duplicateReasonPhone',
      accountNumber: 'duplicateReasonAccountNumber',
      email: 'duplicateReasonEmail',
      guarantorPhone: 'duplicateReasonGuarantorPhone',
      guarantorName: 'duplicateReasonGuarantorName',
    };
    return keys[reason] ? t(keys[reason]) : reason;
  };

  const openFormModal = (emp?: Employee | null) => {
    setFormEmployee(emp ?? null);
    setShowFormModal(true);
  };

  const handleFormSaved = (emp: any) => {
    fetchEmployees();
    if (selectedEmployee && emp?._id === selectedEmployee._id) handleView(emp);
  };

  const openStatusModal = (emp: Employee) => {
    setStatusTarget(emp);
    setNewStatus('');
    setStatusReason('');
    setStatusError('');
    setShowStatusModal(true);
  };

  const handleStatusChange = async () => {
    if (!statusTarget) return;
    if (!newStatus) { setStatusError(t('selectNewStatusError')); return; }
    if (statusReason.trim().length < 3) { setStatusError(t('reasonMinError')); return; }
    setChangingStatus(true);
    setStatusError('');
    try {
      const res = await api.put(`/employees/${statusTarget._id}/status`, { status: newStatus, reason: statusReason.trim() });
      const updated = res.data.data as Employee;
      setShowStatusModal(false);
      setStatusTarget(null);
      if (selectedEmployee && selectedEmployee._id === updated._id) setSelectedEmployee(updated);
      fetchEmployees();
    } catch (e: any) {
      setStatusError(e.response?.data?.message || t('failedStatusChange'));
    } finally {
      setChangingStatus(false);
    }
  };

  const statusOptions = ['ACTIVE', 'CONTRACTED', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'];

  const activeFilterChips = [
    search.trim() && `Search: ${search.trim()}`, roleFilter && `Role: ${roleFilter}`,
    statusFilter && `Status: ${statusFilter}`, departmentFilter && `Department: ${departmentFilter}`,
    positionFilter.trim() && `Position: ${positionFilter.trim()}`, joinedFrom && `Hired from: ${joinedFrom}`, joinedTo && `Hired to: ${joinedTo}`,
    contractStatus && `Contract: ${contractStatus === 'NONE' ? 'No contract' : contractStatus}`,
    guarantorStatus && `Guarantor: ${guarantorStatus.replace('_', ' ')}`,
    companyFilter && `Company: ${lookups.companies.find((c: any) => c._id === companyFilter)?.name || 'selected'}`,
    siteFilter && `Home site: ${lookups.sites.find((s: any) => s._id === siteFilter)?.siteName || 'selected'}`,
  ].filter((value): value is string => !!value);

  const resetEmployeeFilters = () => {
    setQuerySearch(''); setSearch(''); setRoleFilter(''); setStatusFilter(''); setDepartmentFilter(''); setPositionFilter('');
    setJoinedFrom(''); setJoinedTo(''); setContractStatus(''); setGuarantorStatus(''); setSiteFilter(''); setCompanyFilter(''); setSortBy('createdAt'); setSortOrder('desc'); setPage(1);
  };

  const fileUrl = (path: string) => `${getApiBaseUrl()}${path.startsWith('/') ? '' : '/'}${path}`;

  const handleView = async (emp: Employee) => {
    setSelectedEmployee(emp);
    setDetail(null);
    setDetailLoading(true);
    try {
      // Full profile: employee + active contract + contract salary history +
      // guarantors + documents, so everything is visible in one view.
      const res = await api.get(`/employees/${emp._id}/detail`);
      setSelectedEmployee(res.data.data?.employee ?? res.data.data);
      setDetail(res.data.data ?? null);
    } catch (e) {
      try {
        const res = await api.get(`/employees/${emp._id}`);
        setSelectedEmployee(res.data.data);
      } catch {
        console.error('Failed to load employee details');
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEmployee) return;
    if (!confirm(t('deleteConfirm', { name: fullName(selectedEmployee) }))) return;
    setDeleting(true);
    try {
      await api.delete(`/employees/${selectedEmployee._id}`);
      setSelectedEmployee(null);
      fetchEmployees();
    } catch (e: any) {
      alert(e.response?.data?.message || t('failedDelete'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6 space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 border-b border-line items-center justify-between" data-tour="emp-tabs">
        <div className="flex gap-1 overflow-x-auto" data-tour="emp-toolbar">
          {tabs.map((tab, i) => may(TAB_NEEDS[i]) && (
            <button
              key={tab}
              onClick={() => setActiveTab(i)}
              className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors -mb-px whitespace-nowrap ${
                activeTab === i
                  ? 'border-primary-600 text-primary-600 bg-primary-500/5'
                  : 'border-transparent text-muted hover:text-ink hover:border-line'
              }`}
            >
              {t(tab)}
            </button>
          ))}
        </div>
        {activeTab === 0 && may('employee.create') && (
          <button
            onClick={() => openFormModal()}
            className="h-9 px-4 flex items-center gap-2 rounded-lg bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700 transition-colors shadow-xs shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            {t('createEmployee')}
          </button>
        )}
      </div>

      {activeTab === 2 && may('contract.read') ? (
        <ContractList />
      ) : activeTab === 1 && may('guarantor.read') ? (
        <GuarantorTab />
      ) : activeTab === 3 && may('performance.read') ? (
        <PerformanceTab />
      ) : (
      <>
      {/* Summary Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-subtle text-xs font-medium text-ink">
          {t('totalBadge', { count: analyticsError ? '—' : (analytics?.total ?? stats.total).toLocaleString() })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-subtle text-xs font-medium text-success-text">
          {t('activeBadge', { count: analyticsError ? '—' : (analytics?.activeTotal ?? 0) })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-subtle border border-line text-xs font-medium text-muted">
          {t('inactiveBadge', { count: analyticsError ? '—' : (analytics?.inactiveTotal ?? 0) })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-subtle text-xs font-medium text-warning-text">
          {t('onLeaveBadge', { count: analyticsError ? '—' : stats.onLeave })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-info-subtle text-xs font-medium text-info-text">
          {t('newThisMonthBadge', { count: analyticsError ? '—' : stats.newThisMonth })}
        </span>
        <InfoTooltip content={t('directoryNote')} />
      </div>
      {analyticsError && <p role="status" className="text-xs text-warning-text">Workforce summary is unavailable right now. The directory uses the filtered employee list only.</p>}

      {/* Filters + Add Button */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <svg className="absolute left-3 top-2.5 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search name, code, phone or email"
            value={querySearch}
            onChange={(e) => { setQuerySearch(e.target.value); setPage(1); }}
            className={inputCls}
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className={selectCls}
        >
          <option value="">{t('allRoles')}</option>
          <option value="GUARD">{t('guard')}</option>
          <option value="OFFICE_STAFF">{t('officeStaff')}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={selectCls}
        >
          <option value="">All statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>{t(STATUS_KEYS[s] ?? 'status')}</option>
          ))}
        </select>

        <select value={departmentFilter} onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }} className={selectCls}>
          <option value="">All departments</option>
          {lookups.departments.map((d: any) => <option key={d._id} value={d.name}>{d.name}</option>)}
        </select>
        <input type="text" aria-label="Position" placeholder="Position" value={positionFilter} onChange={(e) => { setPositionFilter(e.target.value); setPage(1); }} className={selectCls} />
        <input type="date" aria-label="Hire date from" value={joinedFrom} onChange={(e) => { setJoinedFrom(e.target.value); setPage(1); }} className={selectCls} />
        <input type="date" aria-label="Hire date to" value={joinedTo} onChange={(e) => { setJoinedTo(e.target.value); setPage(1); }} className={selectCls} />
        <select value={contractStatus} onChange={(e) => { setContractStatus(e.target.value); setPage(1); }} className={selectCls}>
          <option value="">Any contract</option><option value="ACTIVE">Active contract</option><option value="EXPIRED">Expired contract</option><option value="TERMINATED">Terminated contract</option><option value="NONE">No contract</option>
        </select>
        <select value={guarantorStatus} onChange={(e) => { setGuarantorStatus(e.target.value); setPage(1); }} className={selectCls}>
          <option value="">Any guarantor</option><option value="VERIFIED">Verified</option><option value="PENDING">Pending</option><option value="REJECTED">Rejected</option><option value="MISSING">Missing</option><option value="MISSING_DOCUMENTS">Missing documents</option>
        </select>
        <select value={companyFilter} onChange={(e) => { setCompanyFilter(e.target.value); setPage(1); }} className={selectCls}>
          <option value="">All companies</option>{lookups.companies.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select value={siteFilter} onChange={(e) => { setSiteFilter(e.target.value); setPage(1); }} className={selectCls}>
          <option value="">All home sites</option>{lookups.sites.map((s: any) => <option key={s._id} value={s._id}>{s.siteName}</option>)}
        </select>
        <select aria-label="Sort employees" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(1); }} className={selectCls}>
          <option value="createdAt">Sort: newest</option><option value="name">Sort: name</option><option value="employeeCode">Sort: employee code</option>
          <option value="joinDate">Sort: join date</option><option value="status">Sort: status</option>
        </select>
        <button type="button" aria-label="Toggle sort direction" onClick={() => { setSortOrder((o) => o === 'asc' ? 'desc' : 'asc'); setPage(1); }} className="h-10 px-3 rounded-lg border border-line text-sm text-ink hover:bg-subtle">{sortOrder === 'asc' ? 'Ascending' : 'Descending'}</button>
        <button type="button" className="h-10 px-3 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700" onClick={() => { setPage(1); fetchEmployees(); }}>Apply filters</button>
        {activeFilterChips.length > 0 && <button type="button" className="h-10 px-3 rounded-lg border border-line text-sm" onClick={resetEmployeeFilters}>Reset filters</button>}
        <div className="flex-1" />

        <button
          onClick={openDuplicates}
          className="h-10 px-4 flex items-center gap-2 rounded-lg border border-warning-line bg-warning-subtle text-warning-text text-sm font-semibold hover:brightness-95 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
          <span>{t('duplicateFindButton')}</span>
        </button>

        {mayOpen(user, '/employees/import', ['SUPER_ADMIN', 'SYSTEM_ADMIN', 'HR_ADMIN']) && <Link
          to="/employees/import"
          className="h-10 px-4 flex items-center gap-2 rounded-lg border border-info-line bg-info-subtle text-info-text text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{lang === 'am' ? 'የቢሮ ሰራተኞች አስገባ' : 'Import staff'}</span>
        </Link>}

        {may('employee.import', 'guard.register') && <button
          onClick={() => setShowImportModal(true)}
          className="h-10 px-4 flex items-center gap-2 rounded-lg border border-info-line bg-info-subtle text-info-text text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{lang === 'am' ? 'ጠባቂዎች አስገባ' : 'Import guards'}</span>
        </button>}

        {may('employee.export') && <button
          onClick={async () => {
            // Export must go through the authenticated axios client: window.open
            // cannot send the JWT Authorization header, so the API returned 401.
            try {
              const p = new URLSearchParams();
              for (const [key, value] of Object.entries({ category: roleFilter, status: statusFilter, search, department: departmentFilter, position: positionFilter, joinedFrom, joinedTo, contractStatus, guarantorStatus, companyId: companyFilter, siteId: siteFilter })) if (value) p.set(key, value);
              await downloadReport(`/employees/export?${p.toString()}`, `employees-${new Date().toISOString().split('T')[0]}.csv`);
            } catch (err: any) {
              alert(err?.response?.data?.message || err?.message || 'Export failed');
            }
          }}
          className="h-10 px-5 flex items-center gap-2 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          {t('exportCsv')}
        </button>}
      </div>

      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active employee filters">
          {activeFilterChips.map((chip) => (
            <span key={chip} className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs text-primary-700 dark:border-primary-900 dark:bg-primary-950/40 dark:text-primary-300">{chip}</span>
          ))}
        </div>
      )}

      {/* Employee Table */}
      <div className="bg-surface rounded-xl border border-line overflow-hidden">
          <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-ink">{t('workforceDirectory')}</h3>
            {!loading && !error && <span className="text-xs text-muted">{total.toLocaleString()} matching employee{total === 1 ? '' : 's'}</span>}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">{spinner}</div>
          ) : error ? (
            <div role="alert" className="py-16 px-6 text-center">
              <p className="text-sm font-medium text-danger-text">{error}</p>
              <button type="button" onClick={fetchEmployees} className="mt-3 h-9 px-4 rounded-lg border border-line text-sm font-medium text-ink hover:bg-subtle">Retry</button>
            </div>
          ) : employees.length === 0 ? (
            <div className="py-20 text-center">
              <svg className="w-12 h-12 mx-auto text-line-strong mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              <p className="text-sm text-muted">{activeFilterChips.length > 0 ? 'No employees match these filters.' : t('noEmployees')}</p>
              {activeFilterChips.length > 0 && <button type="button" onClick={resetEmployeeFilters} className="mt-2 text-sm font-medium text-primary-600 hover:underline">Reset filters</button>}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className={thCls}>{t('employeeId')}</th>
                      <th className={thCls}>{t('fullName')}</th>
                      <th className={thCls}>{t('roleType')}</th>
                      <th className={thCls}>{t('status')}</th>
                      <th className={thCls}>{t('requirementsCol')}</th>
                      <th className={thCls}>{t('joinDate')}</th>
                      <th className={thR}>{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => {
                      const noGuarantor = emp.guarantorCount === 0;
                      const notVerified = (emp.guarantorCount ?? 0) > 0 && emp.hasVerifiedGuarantor === false;
                      const noActiveContract = emp.hasActiveContract === false;
                      return (
                      <tr key={emp._id} className="border-b border-line hover:bg-surface-hover transition-colors">
                        <td className="px-6 py-4">
                          <span className="font-mono text-sm font-medium text-primary-600 dark:text-primary-400">{emp.employeeCode}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {emp.firstName?.[0]}{emp.lastName?.[0]}
                            </div>
                            <div>
                              {/* Imported Amharic names carry a middle name —
                                  show the full stored name, not just first+last */}
                              <p className="font-medium text-ink">{[emp.firstName, emp.middleName, emp.lastName].filter(Boolean).join(' ')}</p>
                              <p className="text-xs text-subtext">{emp.phone || '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${categoryChip[emp.category] || 'bg-subtle text-muted'}`}>
                            {t(categoryLabels[emp.category] ?? 'employee')}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusChip[emp.status] || 'bg-subtle text-muted border-line'}`}>
                            {t(STATUS_KEYS[emp.status] ?? 'status')}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {noGuarantor || notVerified || noActiveContract ? (
                            <div className="flex flex-wrap gap-1.5">
                              {noGuarantor && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-warning-subtle text-warning-text border border-warning-line">
                                  {t('badgeNoGuarantor')}
                                </span>
                              )}
                              {notVerified && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-info-subtle text-info-text border border-info-line">
                                  {t('badgeGuarantorNotVerified')}
                                </span>
                              )}
                              {noActiveContract && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-danger-subtle text-danger-text border border-danger-line">
                                  {t('badgeNoActiveContract')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-subtext">—</span>
                          )}
                        </td>
                        <td className={tdMuted}>
                          {emp.joinDate ? calendarDateText(emp.joinDate, calendar, lang) : emp.hireDate ? calendarDateText(emp.hireDate, calendar, lang) : '—'}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <button onClick={() => handleView(emp)} className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 hover:underline">
                            {t('view')}
                          </button>
                          {may('employee.status') && <>
                            <span className="text-line-strong mx-2">|</span>
                            <button onClick={() => openStatusModal(emp)} className="text-sm font-medium text-warning-text hover:underline">
                              {t('status')}
                            </button>
                          </>}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex justify-between items-center px-6 py-4 border-t border-line">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-4 py-2 text-sm font-medium text-muted border border-line rounded-lg hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {t('previous')}
                </button>
                <span className="text-sm text-muted">{t('page')} {page} {t('of')} {totalPages} · {total.toLocaleString()} employees</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-4 py-2 text-sm font-medium text-muted border border-line rounded-lg hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {t('next')}
                </button>
              </div>
            </>
          )}
      </div>
      </>
      )}

      {/* Employee Detail Sidebar */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSelectedEmployee(null)} />
          <div className="relative w-full max-w-lg bg-surface shadow-xl overflow-y-auto">
            {detailLoading ? (
              <div className="flex items-center justify-center h-full">{spinner}</div>
            ) : (
              <div className="p-6 space-y-6" data-tour="emp-detail">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-lg font-bold">
                      {selectedEmployee.firstName?.[0]}{selectedEmployee.lastName?.[0]}
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-ink">{fullName(selectedEmployee)}</h2>
                      <p className="text-sm text-muted">{selectedEmployee.employeeCode}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedEmployee(null)} className="p-2 rounded-lg hover:bg-subtle text-muted hover:text-ink">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusChip[selectedEmployee.status] || 'bg-subtle text-muted border-line'}`}>
                    {t(STATUS_KEYS[selectedEmployee.status] ?? 'status')}
                  </span>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${categoryChip[selectedEmployee.category] || 'bg-subtle text-muted'}`}>
                    {t(categoryLabels[selectedEmployee.category] ?? 'employee')}
                  </span>
                  {selectedEmployee.status === 'TERMINATED' && selectedEmployee.terminationDate && (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-danger-subtle text-danger-text border border-danger-line">
                      {t('terminatedOn', { date: calendarDateText(selectedEmployee.terminationDate, calendar, lang) })}
                    </span>
                  )}
                </div>

                <div className="flex gap-3">
                  {may('employee.update') && <button onClick={() => openFormModal(selectedEmployee)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    {t('edit')}
                  </button>}
                  {may('employee.status') && <button onClick={() => openStatusModal(selectedEmployee)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-warning-line text-warning-text text-sm font-medium hover:bg-warning-subtle transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                    {t('status')}
                  </button>}
                  {may('employee.delete') && <button onClick={handleDelete} disabled={deleting}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-danger-line text-danger-text text-sm font-medium hover:bg-danger-subtle transition-colors disabled:opacity-50">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    {deleting ? t('deleting') : t('delete')}
                  </button>}
                </div>

                {/* Status History */}
                <div className="bg-canvas  rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-ink mb-3">{t('statusHistory')}</h3>
                  {(selectedEmployee.statusHistory || []).length === 0 ? (
                    <p className="text-xs text-subtext">{t('noStatusChanges')}</p>
                  ) : (
                    <div className="space-y-3">
                      {[...(selectedEmployee.statusHistory || [])].reverse().map((h, i) => (
                        <div key={i} className="flex gap-3 text-xs">
                          <div className="flex flex-col items-center">
                            <span className="w-2 h-2 rounded-full bg-warning mt-1" />
                            {i < (selectedEmployee.statusHistory || []).length - 1 && <span className="w-px flex-1 bg-line" />}
                          </div>
                          <div className="pb-1">
                            <p className="font-semibold text-ink">{t(STATUS_KEYS[h.from] ?? 'status')} → {t(STATUS_KEYS[h.to] ?? 'status')}</p>
                            <p className="text-muted mt-0.5">{h.reason}</p>
                            <p className="text-subtext mt-0.5">{h.changedAt ? calendarDateText(h.changedAt, calendar, lang) : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-canvas  rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-ink">{t('personalInfo')}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: t('firstName'), value: selectedEmployee.firstName },
                      { label: t('lastName'), value: selectedEmployee.lastName },
                      { label: t('phone'), value: selectedEmployee.phone || '—' },
                      { label: t('email'), value: selectedEmployee.email || '—' },
                      { label: t('gender'), value: selectedEmployee.gender || '—' },
                      { label: t('dateOfBirth'), value: selectedEmployee.dateOfBirth ? calendarDateText(selectedEmployee.dateOfBirth, calendar, lang) : '—' },
                    ].map((f) => (
                      <div key={f.label}>
                        <p className="text-[11px] text-subtext uppercase tracking-wider">{f.label}</p>
                        <p className="text-sm font-medium text-ink mt-0.5">{f.value}</p>
                      </div>
                    ))}
                  </div>
                  {selectedEmployee.address && (
                    <div>
                      <p className="text-[11px] text-subtext uppercase tracking-wider">{t('address')}</p>
                      <p className="text-sm font-medium text-ink mt-0.5">{selectedEmployee.address}</p>
                    </div>
                  )}
                </div>

                <div className="bg-canvas  rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-ink">{t('employmentDetails')}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: t('employeeId'), value: selectedEmployee.employeeCode },
                      { label: t('department'), value: selectedEmployee.department || '—' },
                      { label: t('position'), value: selectedEmployee.position || '—' },
                      { label: t('joinDate'), value: (selectedEmployee as any).joinDate ? calendarDateText((selectedEmployee as any).joinDate, calendar, lang) : selectedEmployee.hireDate ? calendarDateText(selectedEmployee.hireDate, calendar, lang) : '—' },
                      { label: t('category'), value: t(categoryLabels[selectedEmployee.category] ?? 'employee') },
                      { label: t('status'), value: t(STATUS_KEYS[selectedEmployee.status] ?? 'status') },
                    ].map((f) => (
                      <div key={f.label}>
                        <p className="text-[11px] text-subtext uppercase tracking-wider">{f.label}</p>
                        <p className="text-sm font-medium text-ink mt-0.5">{f.value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Compensation — taken from the ACTIVE CONTRACT (the source of truth for pay) */}
                {may('contract.read') && (() => {
                  const c = detail?.contract;
                  const isGuard = selectedEmployee.category === 'GUARD';
                  const money = (n?: number) => (n != null && n !== 0 ? `ETB ${Number(n).toLocaleString()}` : '—');
                  const basic = Number(c ? c.wage : selectedEmployee.salary) || 0;
                  const allowances = c
                    ? isGuard
                      ? [{ label: t('transportAllowanceEtb'), value: Number(c.transportAllowance) || 0 }]
                      : [
                          { label: t('responsibilityAllowanceEtb'), value: Number(c.responsibilityAllowance) || 0 },
                          { label: t('teleAllowanceEtb'), value: Number(c.teleAllowance) || 0 },
                          { label: t('taxableTransportEtb'), value: Number(c.taxableTransport) || 0 },
                          { label: t('nonTaxableAllowanceEtb'), value: Number(c.nonTaxableAllowance) || 0 },
                        ]
                    : [{ label: t('transportAllowanceEtb'), value: Number(selectedEmployee.transportAllowance) || 0 }];
                  const gross = basic + allowances.reduce((sum, a) => sum + a.value, 0);
                  return (
                    <div className="bg-canvas  rounded-xl p-5 space-y-4">
                      <h3 className="text-sm font-semibold text-ink">{t('compensation')}</h3>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: t('salary'), value: money(basic) },
                          ...allowances.map((a) => ({ label: a.label, value: money(a.value) })),
                          { label: t('bankName'), value: selectedEmployee.bankName || '—' },
                          { label: t('accountNumber'), value: selectedEmployee.accountNumber || '—' },
                        ].map((f) => (
                          <div key={f.label}>
                            <p className="text-[11px] text-subtext uppercase tracking-wider">{f.label}</p>
                            <p className="text-sm font-medium text-ink mt-0.5">{f.value}</p>
                          </div>
                        ))}
                      </div>
                      {/* Gross pay = basic salary + allowances for this individual */}
                      <div className="flex items-center justify-between gap-3 rounded-lg border border-primary-200 bg-primary-50/60 dark:border-primary-900 dark:bg-primary-950/30 px-4 py-3">
                        <div>
                          <p className="text-[11px] text-subtext uppercase tracking-wider">{t('grossSalary')}</p>
                          <p className="text-[11px] text-muted">{t('grossSalaryFormula')}</p>
                        </div>
                        <p className="text-base font-bold text-ink tabular-nums">ETB {Number(gross.toFixed(2)).toLocaleString()}</p>
                      </div>
                      {/* Old salary kept from contract updates — full history visible */}
                      {(detail?.contractHistory || []).length > 1 && (
                        <div className="pt-3 border-t border-line">
                          <p className="text-[11px] text-subtext uppercase tracking-wider mb-2">Salary history</p>
                          <div className="space-y-1.5">
                            {detail!.contractHistory!.slice(0, 5).map((h: any, i: number) => (
                              <div key={h._id || i} className="flex items-center justify-between text-xs">
                                <span className="text-muted">
                                  {h.previous ? `${t('salary')}: ETB ${Number(h.previous.wage).toLocaleString()}` : t('newContract') || 'Contract created'}
                                </span>
                                <span className="font-medium text-ink">
                                  → ETB {Number(h.current?.wage ?? 0).toLocaleString()}
                                  <span className="text-subtext ml-1.5">{h.effectiveFrom ? calendarDateText(h.effectiveFrom, calendar, lang) : ''}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {selectedEmployee.category === 'GUARD' && selectedEmployee.guardInfo && (
                  <div className="bg-canvas  rounded-xl p-5 space-y-4">
                    <h3 className="text-sm font-semibold text-ink">{t('guardInformation')}</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { label: t('employmentType'), value: selectedEmployee.guardInfo.employmentType || '—' },
                        { label: t('idCardNumber'), value: selectedEmployee.guardInfo.idCardNumber || '—' },
                      ].map((f) => (
                        <div key={f.label}>
                          <p className="text-[11px] text-subtext uppercase tracking-wider">{f.label}</p>
                          <p className="text-sm font-medium text-ink mt-0.5">{f.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Documents uploaded for this employee — visible & downloadable */}
                {(() => {
                  const docs = [
                    ...((detail?.documents as any[]) || []),
                    ...((detail?.files as any[]) || []).map((f) => ({
                      title: f.title || f.description || f.originalName,
                      url: f.path,
                      fileName: f.fileName || f.originalName,
                      uploadedAt: f.createdAt,
                    })),
                  ];
                  const seen = new Set<string>();
                  const unique = docs.filter((d) => d.url && !seen.has(d.url) && seen.add(d.url));
                  return unique.length > 0 ? (
                    <div className="bg-canvas  rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-ink mb-3">{t('documents')}</h3>
                      <div className="space-y-2">
                        {unique.map((d: any, i: number) => (
                          <a
                            key={i}
                            href={fileUrl(d.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 p-2.5 rounded-lg border border-line hover:bg-subtle transition-colors"
                          >
                            <svg className="w-4 h-4 text-primary-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-ink truncate">{d.title || d.fileName}</p>
                              {d.uploadedAt && <p className="text-[10px] text-subtext">{calendarDateText(d.uploadedAt, calendar, lang)}</p>}
                            </div>
                            <svg className="w-4 h-4 text-muted flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : null;
                })()}

                {/* Guarantors on file for this employee */}
                {(detail?.guarantors || []).length > 0 && (
                  <div className="bg-canvas  rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-ink">{t('tabGuarantor')}</h3>
                    {detail!.guarantors!.map((g: any) => (
                      <div key={g._id} className="p-3 rounded-lg border border-line">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-medium text-ink">{g.fullName}</p>
                            <p className="text-xs text-muted">{g.phone}{g.relationship ? ` • ${g.relationship}` : ''}</p>
                          </div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            g.verificationStatus === 'VERIFIED' ? 'bg-success-subtle text-success-text'
                            : g.verificationStatus === 'REJECTED' ? 'bg-danger-subtle text-danger-text'
                            : 'bg-warning-subtle text-warning-text'}`}>
                            {g.verificationStatus}
                          </span>
                        </div>
                        {(g.documents || []).length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {g.documents.map((d: any, i: number) => (
                              <a key={i} href={fileUrl(d.url)} target="_blank" rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-surface rounded text-[10px] text-primary-600 dark:text-primary-400 hover:underline">
                                {d.description || d.fileName} ↓
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    <Link to={`/employees/${selectedEmployee._id}/guarantor`} className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:underline">
                      {t('guarantorManagement')} →
                    </Link>
                  </div>
                )}

                {/* Termination record — when & why this employee was terminated */}
                {selectedEmployee.status === 'TERMINATED' && (
                  <div className="bg-danger-subtle border border-danger-line rounded-xl p-5 space-y-2">
                    <h3 className="text-sm font-semibold text-danger-text">{t('terminationRecord')}</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[11px] text-danger-text opacity-70 uppercase tracking-wider">{t('terminationDateCol')}</p>
                        <p className="text-sm font-medium text-ink mt-0.5">
                          {selectedEmployee.terminationDate ? calendarDateText(selectedEmployee.terminationDate, calendar, lang) : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-danger-text opacity-70 uppercase tracking-wider">{t('reason')}</p>
                        <p className="text-sm font-medium text-ink mt-0.5">{selectedEmployee.terminationReason || '—'}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Guarantor Quick Link */}
                {may('guarantor.read') && <Link to={`/employees/${selectedEmployee._id}/guarantor`}
                  className="flex items-center gap-3 p-4 bg-primary-500/10 rounded-xl border border-primary-500/20 hover:bg-primary-500/15 transition-colors">
                  <div className="w-10 h-10 rounded-lg bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center">
                    <svg className="w-5 h-5 text-primary-600 dark:text-primary-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-primary-700 dark:text-primary-300">{t('guarantorManagement')}</p>
                    <p className="text-xs text-primary-600 dark:text-primary-400">{t('guarantorManagementSub')}</p>
                  </div>
                  <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </Link>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Duplicate check modal */}
      <Modal
        open={showDuplicates}
        onClose={() => setShowDuplicates(false)}
        title={t('duplicateCheckTitle')}
        subtitle={t('duplicateCheckSubtitle')}
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <svg className="absolute left-3 top-2.5 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input
                type="text"
                value={dupSearch}
                onChange={(e) => setDupSearch(e.target.value)}
                placeholder={t('duplicateSearchPlaceholder')}
                className={inputCls}
              />
            </div>
            <select value={dupReason} onChange={(e) => setDupReason(e.target.value)} className={selectCls} aria-label={t('duplicateReasonAll')}>
              <option value="">{t('duplicateReasonAll')}</option>
              <option value="name">{t('duplicateReasonName')}</option>
              <option value="phone">{t('duplicateReasonPhone')}</option>
              <option value="accountNumber">{t('duplicateReasonAccountNumber')}</option>
              <option value="email">{t('duplicateReasonEmail')}</option>
              <option value="guarantorPhone">{t('duplicateReasonGuarantorPhone')}</option>
              <option value="guarantorName">{t('duplicateReasonGuarantorName')}</option>
            </select>
            <select value={dupCategory} onChange={(e) => setDupCategory(e.target.value)} className={selectCls} aria-label={t('duplicateFilterAllCategories')}>
              <option value="">{t('duplicateFilterAllCategories')}</option>
              <option value="GUARD">{t('guard')}</option>
              <option value="OFFICE_STAFF">{t('officeStaff')}</option>
            </select>
            <button
              type="button"
              onClick={fetchDuplicates}
              disabled={dupLoading}
              className="h-10 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-subtle disabled:opacity-50"
            >
              {t('duplicateRefresh')}
            </button>
          </div>

          {dupError && (
            <div className="bg-danger-subtle border border-danger-line text-danger-text px-4 py-3 rounded-xl text-sm">{dupError}</div>
          )}

          {!dupLoading && !dupError && (() => {
            // The server already applied reason / category / search filters.
            const groups = dupGroups || [];
            return (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-3 py-1 rounded-full bg-warning-subtle text-warning-text font-medium">{t('duplicateGroupsCount', { count: groups.length })}</span>
                  <span className="px-3 py-1 rounded-full bg-subtle text-muted">{t('duplicateEmployeesFlagged', { count: dupSummary.flaggedEmployees })}</span>
                </div>
                {groups.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm font-semibold text-ink">{t('duplicateNoneTitle')}</p>
                    <p className="text-xs text-muted mt-1">{t('duplicateNoneHint')}</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                    {groups.map((g: any) => (
                      <div key={g.key} className="rounded-xl border border-line bg-surface overflow-hidden">
                        <div className="px-4 py-2.5 bg-warning-subtle/60 border-b border-line flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-warning-subtle text-warning-text border border-warning-line">{duplicateReasonLabel(g.reason)}</span>
                            <span className="text-xs font-medium text-ink">{g.value}</span>
                          </div>
                          <span className="text-[11px] text-muted">{g.employees.length}</span>
                        </div>
                        <div className="divide-y divide-line">
                          {g.employees.map((e: any) => (
                            <div key={e._id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div>
                                <span className="font-mono text-primary-600 font-medium">{e.employeeCode}</span>
                                <span className="ml-2 font-medium text-ink">{e.fullName}</span>
                                <span className="ml-2 text-muted">{t(categoryLabels[e.category] ?? 'employee')}</span>
                              </div>
                              <div className="text-muted flex flex-wrap gap-3">
                                {e.phone && <span>{e.phone}</span>}
                                {e.accountNumber && <span className="font-mono">{e.accountNumber}</span>}
                                {e.email && <span>{e.email}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
          {dupLoading && (
            <div className="py-12 flex flex-col items-center gap-3 text-sm text-muted">
              {spinner}
              <span>{t('duplicateLoading')}</span>
            </div>
          )}
        </div>
      </Modal>

      {/* Create / Edit Employee Modal */}
      <EmployeeFormModal
        open={showFormModal}
        onClose={() => setShowFormModal(false)}
        employee={formEmployee}
        onSaved={handleFormSaved}
      />

      {/* Change Status Modal */}
      {showStatusModal && statusTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { if (!changingStatus) { setShowStatusModal(false); setStatusTarget(null); } }} />
          <div className="relative w-full max-w-md bg-surface rounded-2xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-ink">{t('changeStatus')}</h3>
            <p className="text-sm text-muted mt-1">
              {fullName(statusTarget)} ({statusTarget.employeeCode}) — {t('currently')}{' '}
              <span className="font-semibold text-ink">{t(STATUS_KEYS[statusTarget.status] ?? 'status')}</span>
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">{t('newStatus')} *</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-warning/30 focus:border-warning"
                >
                  <option value="">{t('selectStatus')}</option>
                  {statusOptions.filter((s) => s !== statusTarget.status).map((s) => (
                    <option key={s} value={s}>{t(STATUS_KEYS[s] ?? 'status')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">{t('reason')} *</label>
                <textarea
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  rows={3}
                  placeholder={t('reasonPlaceholder')}
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-sm text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-warning/30 focus:border-warning resize-none"
                />
              </div>
              {statusError && (
                <div className="text-xs text-danger-text bg-danger-subtle border border-danger-line rounded-xl px-4 py-2.5">{statusError}</div>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => { if (!changingStatus) { setShowStatusModal(false); setStatusTarget(null); } }}
                  className="flex-1 h-10 rounded-xl border border-line text-sm font-medium text-muted hover:bg-subtle transition-colors"
                >
                  {t('cancel')}
                </button>
                <button
                  onClick={handleStatusChange}
                  disabled={changingStatus}
                  className="flex-1 h-10 rounded-xl bg-warning text-white text-sm font-medium hover:brightness-95 transition-[filter] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {changingStatus && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                  {changingStatus ? t('saving') : t('changeStatus')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <GuardImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={fetchEmployees}
      />
    </div>
  );
}/* ============================================================
   GUARANTOR TAB
   ============================================================ */
function GuarantorTab() {
  const may = useCan();
  const t = useT();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [guarantorSummary, setGuarantorSummary] = useState<Record<string, { guarantorCount: number; verifiedCount: number; hasVerifiedGuarantor: boolean }>>({});

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { limit: 200 };
      if (search) params.search = search;
      // Employees and aggregated guarantor counts load in one request each (no per-employee loop).
      const [empRes, summaryRes] = await Promise.all([
        api.get('/employees', { params }),
        api.get('/guarantors/summary'),
      ]);
      setEmployees(empRes.data.data || []);
      const map: Record<string, { guarantorCount: number; verifiedCount: number; hasVerifiedGuarantor: boolean }> = {};
      (summaryRes.data.data || []).forEach((s: any) => { map[s.employeeId] = s; });
      setGuarantorSummary(map);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [search]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);

  const countFor = (emp: Employee) => guarantorSummary[emp._id]?.guarantorCount ?? emp.guarantorCount ?? 0;
  const hasVerifiedFor = (emp: Employee) => guarantorSummary[emp._id]?.hasVerifiedGuarantor ?? emp.hasVerifiedGuarantor ?? false;

  const filtered = employees.filter(emp => {
    const count = countFor(emp);
    if (statusFilter === 'has_guarantor') return count > 0;
    if (statusFilter === 'no_guarantor') return count === 0;
    if (statusFilter === 'not_verified') return count > 0 && !hasVerifiedFor(emp);
    return true;
  });

  const withGuarantor = employees.filter((emp) => countFor(emp) > 0).length;
  const withoutGuarantor = employees.length - withGuarantor;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('totalEmployees')}</p>
          <p className="text-2xl font-bold text-ink">{employees.length}</p>
        </div>
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('withGuarantor')}</p>
          <p className="text-2xl font-bold text-success-text">{withGuarantor}</p>
        </div>
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('withoutGuarantor')}</p>
          <p className="text-2xl font-bold text-warning-text">{withoutGuarantor}</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <svg className="absolute left-3 top-2.5 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input type="text" placeholder={t('searchEmployeeName')} value={search} onChange={e => setSearch(e.target.value)}
            className={inputCls} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={selectCls}>
          <option value="">{t('allEmployees')}</option>
          <option value="has_guarantor">{t('withGuarantor')}</option>
          <option value="no_guarantor">{t('withoutGuarantor')}</option>
          <option value="not_verified">{t('badgeGuarantorNotVerified')}</option>
        </select>
      </div>

      <div className={cardCls}>
        <div className="px-6 py-4 border-b border-line">
          <h3 className="text-base font-semibold text-ink">{t('guarantorStatus')}</h3>
          <p className="text-xs text-muted mt-0.5">{t('guarantorHint')}</p>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">{spinner}</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-subtext text-sm">{t('noEmployees')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={thCls}>{t('employee')}</th>
                  <th className={thCls}>{t('category')}</th>
                  <th className={thCls}>{t('status')}</th>
                  <th className={thC}>{t('guarantorsCol')}</th>
                  <th className={thR}>{t('action')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(emp => {
                  const count = countFor(emp);
                  const verified = hasVerifiedFor(emp);
                  return (
                    <tr key={emp._id} className="border-b border-line hover:bg-surface-hover transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                            {emp.firstName?.[0]}{emp.lastName?.[0]}
                          </div>
                          <div>
                            <p className="font-medium text-ink">{fullName(emp)}</p>
                            <p className="text-xs text-subtext">{emp.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${categoryChip[emp.category] || 'bg-subtle text-muted'}`}>
                          {t(categoryLabels[emp.category] ?? 'employee')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusChip[emp.status] || 'bg-subtle text-muted border-line'}`}>
                          {t(STATUS_KEYS[emp.status] ?? 'status')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        {count > 0 ? (
                          <>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                              verified
                                ? 'bg-success-subtle text-success-text border-success-line'
                                : 'bg-warning-subtle text-warning-text border-warning-line'
                            }`}>
                              {t('onFileCount', { count })}
                            </span>
                            {!verified && (
                              <span className="block text-[10px] text-warning-text mt-1">{t('badgeGuarantorNotVerified')}</span>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-warning-subtle text-warning-text border border-warning-line">
                            {t('none')}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link to={`/employees/${emp._id}/guarantor`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-primary-600 dark:text-primary-400 hover:bg-primary-500/10 transition-colors">
                          {count > 0 || !may('guarantor.manage') ? t('view') : t('addGuarantor')}
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   PERFORMANCE TAB
   ============================================================ */
function PerformanceTab() {
  const may = useCan();
  const t = useT();
  const [records, setRecords] = useState<PerfRecord[]>([]);
  const [stats, setStats] = useState<PerfStats>({ avgScore: 0, topDepartment: '—', openFlags: 0, reviewsDue: 0 });
  const [topPerformers, setTopPerformers] = useState<PerfRecord[]>([]);
  const [reviewsDue, setReviewsDue] = useState<PerfRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [perfForm, setPerfForm] = useState({ employeeId: '', period: '2026-Q3', attendanceRate: 95, punctualityRate: 90, score: 85, notes: '' });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, statsRes, topRes, dueRes] = await Promise.all([
        api.get('/performance'),
        api.get('/performance/stats'),
        api.get('/performance/top-performers'),
        api.get('/performance/reviews-due'),
      ]);
      setRecords(recRes.data.data || []);
      setStats(statsRes.data.data || { avgScore: 0, topDepartment: '—', openFlags: 0, reviewsDue: 0 });
      setTopPerformers(topRes.data.data || []);
      setReviewsDue(dueRes.data.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const loadEmployees = async () => {
    try {
      const res = await api.get('/employees', { params: { limit: 200 } });
      setEmployees(res.data.data || []);
    } catch (e) { console.error(e); }
  };

  const handleAddPerformance = async () => {
    try {
      await api.post('/performance', perfForm);
      setShowAddModal(false);
      fetchData();
    } catch (e: any) { alert(e.response?.data?.message || t('genericFailed')); }
  };

  const filtered = records.filter(r => {
    if (!search) return true;
    const emp = typeof r.employeeId === 'object' ? r.employeeId : null;
    const q = search.toLowerCase();
    return emp ? fullName(emp).toLowerCase().includes(q) : false;
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('avgPerformanceScore')}</p>
          <p className="text-2xl font-bold text-ink">{stats.avgScore}</p>
          <p className="text-xs text-muted mt-0.5">{t('acrossAllStaff')}</p>
        </div>
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('topRatedDepartment')}</p>
          <p className="text-2xl font-bold text-ink">{stats.topDepartment}</p>
          <p className="text-xs text-muted mt-0.5">{t('highestAvgScore')}</p>
        </div>
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('openFlags')}</p>
          <p className="text-2xl font-bold text-ink">{stats.openFlags}</p>
          <p className="text-xs text-muted mt-0.5">{t('underHrReview')}</p>
        </div>
        <div className={statCardCls}>
          <p className="text-xs text-subtext uppercase tracking-wide mb-1">{t('reviewsDue')}</p>
          <p className="text-2xl font-bold text-ink">{stats.reviewsDue}</p>
          <p className="text-xs text-muted mt-0.5">{t('next30Days')}</p>
        </div>
      </div>

      <div className="flex gap-6">
        <div className="flex-1 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <svg className="absolute left-3 top-2.5 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input type="text" placeholder={t('searchEmployeeShort')} value={search} onChange={e => setSearch(e.target.value)}
                className={inputCls} />
            </div>
            {may('performance.manage') && <button onClick={() => { setShowAddModal(true); loadEmployees(); }}
              className="h-10 px-4 flex items-center gap-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              {t('addReview')}
            </button>}
          </div>

          <div className="bg-surface rounded-xl border border-line overflow-hidden">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-ink">{t('staffPerformance')}</h3>
                <InfoTooltip content={t('staffPerformanceHint')} />
              </div>
            </div>
            {loading ? (
              <div className="flex justify-center py-12">{spinner}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-subtle border-b border-line">
                      <th className={thCls}>{t('employee')}</th>
                      <th className={thCls}>{t('department')}</th>
                      <th className={thC}>{t('colAttendance')}</th>
                      <th className={thC}>{t('colPunctuality')}</th>
                      <th className={thC}>{t('colScore')}</th>
                      <th className={thC}>{t('colTrend')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.length === 0 ? (
                      <tr><td colSpan={6} className="px-6 py-12 text-center text-subtext text-sm">{t('noPerformanceData')}</td></tr>
                    ) : filtered.map(r => {
                      const emp = typeof r.employeeId === 'object' ? r.employeeId : null;
                      if (!emp) return null;
                      return (
                        <tr key={r._id} className="hover:bg-surface-hover transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white text-sm font-semibold">
                                {emp.firstName[0]}{emp.lastName[0]}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-ink">{fullName(emp)}</p>
                                <p className="text-xs text-subtext">{emp.employeeCode}</p>
                              </div>
                            </div>
                          </td>
                          <td className={tdMuted}>{emp.department || '—'}</td>
                          <td className="px-6 py-4 text-center text-sm font-medium text-ink">{r.attendanceRate}%</td>
                          <td className="px-6 py-4 text-center text-sm font-medium text-ink">{r.punctualityRate}%</td>
                          <td className="px-6 py-4 text-center">
                            <span className={`text-sm font-bold ${r.score >= 80 ? 'text-success-text' : r.score >= 60 ? 'text-warning-text' : 'text-danger-text'}`}>{r.score}</span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            {r.trend > 0 && <span className="text-xs font-medium text-success-text">▲ {r.trend}</span>}
                            {r.trend < 0 && <span className="text-xs font-medium text-danger-text">▼ {Math.abs(r.trend)}</span>}
                            {r.trend === 0 && <span className="text-xs text-subtext">— 0</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="w-72 flex-shrink-0 space-y-4 hidden lg:block">
          <div className={statCardCls}>
            <h4 className="text-sm font-semibold text-ink mb-4">{t('topPerformers')}</h4>
            {topPerformers.length === 0 ? (
              <p className="text-xs text-subtext">{t('noDataYet')}</p>
            ) : (
              <div className="space-y-3">
                {topPerformers.map((r, i) => {
                  const emp = typeof r.employeeId === 'object' ? r.employeeId : null;
                  if (!emp) return null;
                  return (
                    <div key={r._id} className="flex items-center gap-3">
                      <span className="text-xs font-bold text-subtext w-4">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{fullName(emp)}</p>
                      </div>
                      <span className="text-sm font-bold text-success-text">{r.score}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={statCardCls}>
            <h4 className="text-sm font-semibold text-ink mb-4">{t('reviewsDueSoon')}</h4>
            {reviewsDue.length === 0 ? (
              <p className="text-xs text-subtext">{t('noReviewsDue')}</p>
            ) : (
              <div className="space-y-3">
                {reviewsDue.map(r => {
                  const emp = typeof r.employeeId === 'object' ? r.employeeId : null;
                  if (!emp) return null;
                  const dueDate = r.reviewDueDate ? new Date(r.reviewDueDate) : null;
                  const isOverdue = dueDate && dueDate < new Date();
                  const daysLeft = dueDate ? Math.ceil((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
                  return (
                    <div key={r._id} className="flex items-center justify-between">
                      <p className="text-sm text-muted">{fullName(emp)}</p>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        isOverdue ? 'bg-danger-subtle text-danger-text' : daysLeft <= 7 ? 'bg-warning-subtle text-warning-text' : 'bg-info-subtle text-info-text'
                      }`}>
                        {isOverdue ? t('overdue') : t('dueInDays', { count: daysLeft })}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-semibold text-ink">{t('addPerformanceReview')}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">{t('employee')} *</label>
                <select value={perfForm.employeeId} onChange={e => setPerfForm({ ...perfForm, employeeId: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-sm text-ink">
                  <option value="">{t('selectEmployee')}</option>
                  {employees.map((e: any) => <option key={e._id} value={e._id}>{fullName(e)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">{t('period')}</label>
                <input value={perfForm.period} onChange={e => setPerfForm({ ...perfForm, period: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-sm text-ink" placeholder="2026-Q3" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">{t('attendancePct')}</label>
                  <input type="number" value={perfForm.attendanceRate} onChange={e => setPerfForm({ ...perfForm, attendanceRate: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-sm text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">{t('punctualityPct')}</label>
                  <input type="number" value={perfForm.punctualityRate} onChange={e => setPerfForm({ ...perfForm, punctualityRate: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-sm text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">{t('score')}</label>
                  <input type="number" value={perfForm.score} onChange={e => setPerfForm({ ...perfForm, score: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-sm text-ink" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">{t('notes')}</label>
                <textarea value={perfForm.notes} onChange={e => setPerfForm({ ...perfForm, notes: e.target.value })} rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink resize-none" />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowAddModal(false)} className="px-4 py-2 text-sm text-muted border border-line rounded-lg hover:bg-subtle">{t('cancel')}</button>
              <button onClick={handleAddPerformance} disabled={!perfForm.employeeId}
                className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
                {t('addReview')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
