import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { useCan } from '../../stores/authStore';
import { downloadReport } from '../payroll-shared/export';
import { useT, useLang, formatDate } from '../../i18n';
import type { DictKey } from '../../i18n';
import { EmployeeCategory } from '../../types';

interface Employee {
  _id: string;
  employeeCode: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  category: string;
  status: string;
  department?: string;
}

interface Contract {
  _id: string;
  employeeId: { _id: string; firstName: string; middleName?: string; lastName: string; employeeCode: string } | string;
  contractStartDate: string;
  contractEndDate?: string;
  contractType: string;
  wage: number;
  responsibilityAllowance?: number;
  teleAllowance?: number;
  taxableTransport?: number;
  nonTaxableAllowance?: number;
  transportAllowance?: number;
  status: string;
}

/** Gross pay = basic salary (wage) + all allowances for this employee. */
const grossSalary = (emp: Employee, c: Contract) => {
  const basic = Number(c.wage) || 0;
  const allowances = emp.category === 'GUARD'
    ? Number(c.transportAllowance) || 0
    : (Number(c.responsibilityAllowance) || 0) + (Number(c.teleAllowance) || 0)
      + (Number(c.taxableTransport) || 0) + (Number(c.nonTaxableAllowance) || 0);
  return basic + allowances;
};

const CONTRACT_STATUS_KEYS: Record<string, DictKey> = {
  ACTIVE: 'active',
  EXPIRED: 'statusExpired',
  TERMINATED: 'statusTerminated',
};

const statusChip: Record<string, string> = {
  ACTIVE: 'bg-success-subtle text-success-text border-success-line',
  EXPIRED: 'bg-subtle text-muted border-line',
  TERMINATED: 'bg-danger-subtle text-danger-text border-danger-line',
};

const CONTRACT_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Temporary', 'Internship'];
const EMPLOYEE_STATUSES = ['ACTIVE', 'CONTRACTED', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'];

const filterSelect =
  'h-10 px-3 pr-8 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 appearance-none cursor-pointer';
const FILTER_STORAGE_KEY = 'hr.contracts.filters.v1';

interface SavedContractFilters {
  searchInput?: string; deptFilter?: string; statusFilter?: string; typeFilter?: string; roleFilter?: string;
  contractStatusFilter?: string; positionFilter?: string; startFrom?: string; startTo?: string;
  endFrom?: string; endTo?: string; expiryWindow?: string; pensionFilter?: string;
  salaryMin?: string; salaryMax?: string; incompleteOnly?: boolean; sortBy?: string; sortOrder?: string; page?: number;
}

const readSavedFilters = (): SavedContractFilters => {
  try { return JSON.parse(sessionStorage.getItem(FILTER_STORAGE_KEY) || '{}'); } catch { return {}; }
};

export default function ContractList() {
  const may = useCan();
  const navigate = useNavigate();
  const t = useT();
  const lang = useLang();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [contractMap, setContractMap] = useState<Record<string, Contract>>({});
  const [saved] = useState(readSavedFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState(saved.searchInput || '');
  const [search, setSearch] = useState(saved.searchInput || '');
  const [page, setPage] = useState(saved.page || 1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ total: 0, active: 0, expired: 0, terminated: 0, noContract: 0 });
  const requestSeq = useRef(0);

  // Filters are applied by the contract API, not only to the current page.
  const [departments, setDepartments] = useState<string[]>([]);
  const [deptFilter, setDeptFilter] = useState(saved.deptFilter || '');
  const [statusFilter, setStatusFilter] = useState(saved.statusFilter || '');
  const [typeFilter, setTypeFilter] = useState(saved.typeFilter || '');
  const [roleFilter, setRoleFilter] = useState(saved.roleFilter || '');
  const [contractStatusFilter, setContractStatusFilter] = useState(saved.contractStatusFilter || '');
  const [positionFilter, setPositionFilter] = useState(saved.positionFilter || '');
  const [startFrom, setStartFrom] = useState(saved.startFrom || '');
  const [startTo, setStartTo] = useState(saved.startTo || '');
  const [endFrom, setEndFrom] = useState(saved.endFrom || '');
  const [endTo, setEndTo] = useState(saved.endTo || '');
  const [expiryWindow, setExpiryWindow] = useState(saved.expiryWindow || '');
  const [pensionFilter, setPensionFilter] = useState(saved.pensionFilter || '');
  const [salaryMin, setSalaryMin] = useState(saved.salaryMin || '');
  const [salaryMax, setSalaryMax] = useState(saved.salaryMax || '');
  const [incompleteOnly, setIncompleteOnly] = useState(!!saved.incompleteOnly);
  const [sortBy, setSortBy] = useState(saved.sortBy || 'employeeCode');
  const [sortOrder, setSortOrder] = useState(saved.sortOrder || 'asc');

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const state: SavedContractFilters = {
      searchInput, deptFilter, statusFilter, typeFilter, roleFilter, contractStatusFilter, positionFilter,
      startFrom, startTo, endFrom, endTo, expiryWindow, pensionFilter, salaryMin, salaryMax, incompleteOnly, sortBy, sortOrder, page,
    };
    try { sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(state)); } catch { /* storage is optional */ }
  }, [searchInput, deptFilter, statusFilter, typeFilter, roleFilter, contractStatusFilter, positionFilter, startFrom, startTo, endFrom, endTo, expiryWindow, pensionFilter, salaryMin, salaryMax, incompleteOnly, sortBy, sortOrder, page]);

  const buildParams = useCallback(() => {
    const params: Record<string, string | number | boolean> = { page, limit: 20, sortBy, sortOrder };
    if (search) params.search = search;
    if (deptFilter) params.department = deptFilter;
    if (statusFilter) params.employeeStatus = statusFilter;
    if (roleFilter) params.category = roleFilter;
    if (typeFilter === '__none__') params.noContract = true;
    else if (typeFilter) params.contractType = typeFilter;
    if (contractStatusFilter) params.status = contractStatusFilter;
    if (positionFilter.trim()) params.position = positionFilter.trim();
    if (startFrom) params.startFrom = startFrom;
    if (startTo) params.startTo = startTo;
    if (endFrom) params.endFrom = endFrom;
    if (endTo) params.endTo = endTo;
    if (expiryWindow) params.expiryWindow = Number(expiryWindow);
    if (pensionFilter) params.pensionEnrolled = pensionFilter;
    if (salaryMin) params.minSalary = salaryMin;
    if (salaryMax) params.maxSalary = salaryMax;
    if (incompleteOnly) params.incomplete = true;
    return params;
  }, [page, search, deptFilter, statusFilter, roleFilter, typeFilter, contractStatusFilter, positionFilter, startFrom, startTo, endFrom, endTo, expiryWindow, pensionFilter, salaryMin, salaryMax, incompleteOnly, sortBy, sortOrder]);

  const fetchData = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/contracts/overview', { params: buildParams() });
      if (seq !== requestSeq.current) return;
      const rows: { employee: Employee; contract: Contract | null }[] = res.data.data || [];
      setEmployees(rows.map((row) => row.employee));
      const map: Record<string, Contract> = {};
      rows.forEach((row) => { if (row.contract) map[row.employee._id] = row.contract; });
      setContractMap(map);
      const matchedPages = res.data.pagination?.totalPages || 1;
      setTotalPages(matchedPages);
      setTotal(res.data.pagination?.total || 0);
      setSummary(res.data.summary || { total: 0, active: 0, expired: 0, terminated: 0, noContract: 0 });
      if (page > matchedPages) setPage(matchedPages);
    } catch (err: any) {
      if (seq !== requestSeq.current) return;
      setEmployees([]);
      setContractMap({});
      setTotal(0);
      setTotalPages(1);
      setSummary({ total: 0, active: 0, expired: 0, terminated: 0, noContract: 0 });
      setError(err.response?.data?.message || 'Could not load contracts. Check the filters and try again.');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    try {
      api.get('/departments').then((r) => setDepartments((r.data.data || []).map((d: any) => d.name))).catch(() => {});
    } catch { /* optional lookup */ }
  }, []);

  const filteredEmployees = useMemo(() => employees.filter((emp) => {
    if (typeFilter === '__none__' && contractMap[emp._id]) return false;
    return true;
  }), [employees, contractMap, typeFilter]);

  const activeChips = [
    search && `Search: ${search}`, roleFilter && `Role: ${roleFilter}`, deptFilter && `Department: ${deptFilter}`,
    statusFilter && `Employee status: ${statusFilter}`, contractStatusFilter && `Contract status: ${contractStatusFilter}`,
    typeFilter && `Contract type: ${typeFilter === '__none__' ? 'No contract' : typeFilter}`,
    positionFilter.trim() && `Position: ${positionFilter.trim()}`, startFrom && `Start from: ${startFrom}`, startTo && `Start to: ${startTo}`,
    endFrom && `End from: ${endFrom}`, endTo && `End to: ${endTo}`, expiryWindow && `Expiry: ${expiryWindow} days`,
    pensionFilter && `Pension: ${pensionFilter === 'true' ? 'Enrolled' : 'Not enrolled'}`, salaryMin && `Min pay: ${salaryMin}`,
    salaryMax && `Max pay: ${salaryMax}`, incompleteOnly && 'Incomplete contracts only',
  ].filter((value): value is string => !!value);

  const resetFilters = () => {
    setSearchInput(''); setSearch(''); setRoleFilter(''); setDeptFilter(''); setStatusFilter(''); setContractStatusFilter('');
    setTypeFilter(''); setPositionFilter(''); setStartFrom(''); setStartTo(''); setEndFrom(''); setEndTo(''); setExpiryWindow('');
    setPensionFilter(''); setSalaryMin(''); setSalaryMax(''); setIncompleteOnly(false); setSortBy('employeeCode'); setSortOrder('asc'); setPage(1);
  };

  const exportCsv = async () => {
    try {
      const p = new URLSearchParams();
      for (const [key, value] of Object.entries(buildParams())) {
        if (!['page', 'limit'].includes(key) && value !== '' && value !== undefined) p.set(key, String(value));
      }
      await downloadReport(`/contracts/export?${p.toString()}`, `contracts-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not export the contract report.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Contract register</h2>
          <p className="text-xs text-muted">Filters apply to the full register. Showing {total.toLocaleString()} matching employee{total === 1 ? '' : 's'}.</p>
        </div>
        {may('contract.export') && <button onClick={exportCsv} disabled={loading || !total} className="h-10 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-subtle disabled:opacity-50">Export CSV (all matches)</button>}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Employees in result', value: summary.total, dot: 'bg-primary-500' },
          { label: t('activeContracts'), value: summary.active, dot: 'bg-success' },
          { label: t('expiredContracts'), value: summary.expired, dot: 'bg-warning' },
          { label: t('noContract'), value: summary.noContract, dot: 'bg-danger' },
        ].map((s) => (
          <div key={s.label} className="bg-surface rounded-xl border border-line px-4 py-3">
            <p className="text-[10px] font-semibold text-subtext uppercase tracking-wider mb-1.5">{s.label}</p>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${s.dot}`} />
              <span className="text-xl font-bold text-ink">{s.value.toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Search and filters are applied by the contract API. */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <svg className="absolute left-3 top-2.5 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search employee name, code, phone or contract type"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-lg border border-line bg-surface text-sm text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400"
            />
          </div>
          <select aria-label="Sort contracts" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="employeeCode">Sort: employee code</option><option value="employeeName">Sort: employee name</option>
            <option value="contractStartDate">Sort: contract start</option><option value="contractEndDate">Sort: contract end</option><option value="status">Sort: contract status</option>
          </select>
          <button type="button" onClick={() => { setSortOrder((o) => o === 'asc' ? 'desc' : 'asc'); setPage(1); }} className={filterSelect}>{sortOrder === 'asc' ? 'Ascending' : 'Descending'}</button>
          <button type="button" onClick={() => { setPage(1); fetchData(); }} className="h-10 px-4 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700">Apply filters</button>
          <button type="button" onClick={resetFilters} className="h-10 px-4 rounded-lg border border-line text-sm font-medium text-ink hover:bg-subtle">Reset filters</button>
        </div>
        {activeChips.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Active filters">{activeChips.map((chip) => <span key={chip} className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs text-primary-700 dark:border-primary-900 dark:bg-primary-950/40 dark:text-primary-300">{chip}</span>)}</div>}
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Department" value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">{t('allDepartments')}</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select aria-label="Employee status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">{t('activeStatusFilter')}</option>
            {EMPLOYEE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Contract status" value={contractStatusFilter} onChange={(e) => { setContractStatusFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">Any contract status</option>{['ACTIVE','EXPIRED','TERMINATED'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Contract type" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">{t('contractType')}</option>
            <option value="__none__">{t('noContract')}</option>
            {CONTRACT_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
          </select>
          <input aria-label="Position" placeholder="Position" value={positionFilter} onChange={(e) => { setPositionFilter(e.target.value); setPage(1); }} className={filterSelect} />
          <select aria-label="Pension status" value={pensionFilter} onChange={(e) => { setPensionFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">Any pension status</option><option value="true">Pension enrolled</option><option value="false">Not enrolled</option>
          </select>
          <select aria-label="Contract expiry window" value={expiryWindow} onChange={(e) => { setExpiryWindow(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">Any expiry</option><option value="7">Expires in 7 days</option><option value="15">Expires in 15 days</option><option value="30">Expires in 30 days</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={incompleteOnly} onChange={(e) => { setIncompleteOnly(e.target.checked); setPage(1); }} />Incomplete</label>
          <label className="text-xs text-muted">Start from<input type="date" aria-label="Contract start from" className={`${filterSelect} ml-1`} value={startFrom} onChange={(e) => { setStartFrom(e.target.value); setPage(1); }} /></label>
          <label className="text-xs text-muted">Start to<input type="date" aria-label="Contract start to" className={`${filterSelect} ml-1`} value={startTo} onChange={(e) => { setStartTo(e.target.value); setPage(1); }} /></label>
          <label className="text-xs text-muted">End from<input type="date" aria-label="Contract end from" className={`${filterSelect} ml-1`} value={endFrom} onChange={(e) => { setEndFrom(e.target.value); setPage(1); }} /></label>
          <label className="text-xs text-muted">End to<input type="date" aria-label="Contract end to" className={`${filterSelect} ml-1`} value={endTo} onChange={(e) => { setEndTo(e.target.value); setPage(1); }} /></label>
          <input type="number" min="0" aria-label="Minimum salary" placeholder="Min pay" className={filterSelect} value={salaryMin} onChange={(e) => { setSalaryMin(e.target.value); setPage(1); }} />
          <input type="number" min="0" aria-label="Maximum salary" placeholder="Max pay" className={filterSelect} value={salaryMax} onChange={(e) => { setSalaryMax(e.target.value); setPage(1); }} />
          <select aria-label="Role type" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">{t('allRoles')}</option>
            <option value={EmployeeCategory.GUARD}>{t('guard')}</option>
            <option value={EmployeeCategory.OFFICE_STAFF}>{t('officeStaff')}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface rounded-xl border border-line overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-7 h-7 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div role="alert" className="py-12 px-5 text-center">
            <p className="text-sm font-medium text-danger-text">{error}</p>
            <button onClick={fetchData} className="mt-3 h-9 px-4 rounded-lg border border-line text-sm font-medium text-ink hover:bg-subtle">Retry</button>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-muted">No employees match these contract filters.</p>
            {activeChips.length > 0 && <button onClick={resetFilters} className="mt-2 text-sm font-medium text-primary-600 hover:underline">Reset filters</button>}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('employee')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('department')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('contractType')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('status')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('wage')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('grossSalary')}</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('startDate')}</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{t('action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((emp) => {
                    const contract = contractMap[emp._id];
                    return (
                      <tr key={emp._id} className="border-b border-line hover:bg-surface-hover transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0">
                              {emp.firstName?.[0]}{emp.lastName?.[0]}
                            </div>
                            <div>
                              <p className="font-medium text-ink text-sm">{[emp.firstName, emp.middleName, emp.lastName].filter(Boolean).join(' ')}</p>
                              <p className="text-[10px] text-subtext font-mono">{emp.employeeCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted">{emp.department || '—'}</td>
                        <td className="px-5 py-3.5">
                          {contract ? (
                            <span className="text-sm text-ink">{contract.contractType}</span>
                          ) : (
                            <span className="text-xs text-subtext">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {contract ? (
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusChip[contract.status] || 'bg-subtle text-muted border-line'}`}>
                              {t(CONTRACT_STATUS_KEYS[contract.status] ?? 'status')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-warning-subtle text-warning-text border border-warning-line">
                              {t('noContract')}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-ink">
                          {contract ? `ETB ${Number(contract.wage || 0).toLocaleString()}` : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-sm font-medium text-ink tabular-nums">
                          {contract ? `ETB ${Number(grossSalary(emp, contract).toFixed(2)).toLocaleString()}` : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted">
                          {contract?.contractStartDate ? formatDate(lang, contract.contractStartDate) : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {(contract || may('contract.create')) && <button
                            onClick={() => navigate(`/contracts/${emp._id}`, { state: { fromContracts: true } })}
                            className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 hover:underline"
                          >
                            {!contract ? t('create') : may('contract.update') ? t('update') : t('view')}
                          </button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex justify-between items-center px-5 py-3 border-t border-line">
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
