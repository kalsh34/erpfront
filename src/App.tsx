import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';
import { UserRole } from './types';
import ProtectedRoute from './components/ProtectedRoute';
import ModuleNavbar from './components/ModuleNavbar';
import { getModuleGroupForRoute } from './config/modules';
import LoginPage from './features/auth/LoginPage';
import DashboardPage from './features/dashboard/DashboardPage';
import EmployeeList from './features/employees/EmployeeList';
import CandidatesPage from './features/candidates/CandidatesPage';
import EmployeeForm from './features/employees/EmployeeForm';
import StaffImportPage from './features/employees/StaffImportPage';
import { SiteList } from './features/sites/SiteList';
import SiteDetail from './features/sites/SiteDetail';
import CompanyList from './features/companies/CompanyList';
import RotationListPage from './features/rotations/RotationListPage';
import RotationWizardPage from './features/rotations/RotationWizardPage';
import RotationDetailPage from './features/rotations/RotationDetailPage';
// Staff Attendance page is removed from HR for now.
import GuardAttendancePage from './features/attendance/GuardAttendancePage';
import { SettingsPage } from './features/settings/SettingsPage';
import OrganizationStructurePage from './features/organization/OrganizationStructurePage';
import GuardsPage from './features/guards/GuardsPage';
import GuardBankAccountsPage from './features/guards/GuardBankAccountsPage';
// SOS is commented out for now.
// import SosAlertsPage from './features/sos/SosAlertsPage';
// Guard Patrols page is not ready yet — kept in the repo but not routed/shown.
// import GuardPatrolsPage from './features/guards/GuardPatrolsPage';
import MySitesPage from './features/guard/MySitesPage';import MyProfilePage from './features/guard/MyProfilePage';
import GuardDashboardPage from './features/guard/GuardDashboardPage';
import GuardScanPage from './features/guard/GuardScanPage';
import GuardShiftsPage from './features/guard/GuardShiftsPage';
import ProfilePage from './features/profile/ProfilePage';
import SiteQRCodesPage from './features/organization/SiteQRCodesPage';
import ContractForm from './features/contracts/ContractForm';
import GuarantorPage from './features/guarantor/GuarantorPage';
import StaffPayrollPage from './features/staff-payroll/StaffPayrollPage';
import GuardPayrollPage from './features/guard-payroll/GuardPayrollPage';
import ModuleReportsPage from './features/reports/ModuleReportsPage';
import AssistantPage from './features/assistant/AssistantPage';
import SopLibraryPage from './features/sop/SopLibraryPage';
import SopPreviewPage from './features/sop/SopPreviewPage';
import { HelpProvider, HelpWidget, HelpPanel, TourOverlay, HelpCenter } from './help';
import FleetPage from './features/fleet/FleetPage';
import CompaniesPage from './features/marketing/CompaniesPage';
import ServiceRolesPage from './features/marketing/ServiceRolesPage';
import ProformaListPage from './features/marketing/ProformaListPage';
import ProformaWizardPage from './features/marketing/ProformaWizardPage';
import ProformaDetailPage from './features/marketing/ProformaDetailPage';
import CrmTodayPage from './features/crm/TodayPage';
import CrmPipelinePage from './features/crm/PipelinePage';
import CrmDealPage from './features/crm/DealPage';
import CrmClientsPage, { ClientPage as CrmClientPage } from './features/crm/ClientsPage';
import CrmActivitiesPage, { HistoryPage as CrmHistoryPage } from './features/crm/ActivitiesPage';
import CrmSurveysPage, { SurveyPage as CrmSurveyPage } from './features/crm/SurveysPage';
import CrmTendersPage, { TenderPage as CrmTenderPage } from './features/crm/TendersPage';
import CrmContractsPage, { ContractPage as CrmContractPage } from './features/crm/ContractsPage';
import CrmEmailPage, { CampaignPage as CrmCampaignPage } from './features/crm/EmailPage';
import CrmHandoversPage, { HandoverPage as CrmHandoverPage } from './features/crm/HandoverPage';
import CrmReportsPage, { ReportPage as CrmReportPage } from './features/crm/ReportsPage';
import CrmSettingsPage from './features/crm/SettingsPage';

// Procurement / Purchase Module Pages
import { PurchaseDashboardPage } from './features/procurement/pages/PurchaseDashboardPage';
import { SupplierListPage } from './features/procurement/pages/SupplierListPage';
import { ProductCatalogPage } from './features/procurement/pages/ProductCatalogPage';
import { RFQListPage } from './features/procurement/pages/RFQListPage';
import { RFQDetailPage } from './features/procurement/pages/RFQDetailPage';
import { QuotationComparePage } from './features/procurement/pages/QuotationComparePage';
import { POListPage } from './features/procurement/pages/POListPage';
import { PODetailPage } from './features/procurement/pages/PODetailPage';
import { GoodsReceiptListPage } from './features/procurement/pages/GoodsReceiptListPage';
import { SupplierBillListPage } from './features/procurement/pages/SupplierBillListPage';
import { PurchaseReportsPage } from './features/procurement/pages/PurchaseReportsPage';
import { PurchaseSettingsPage } from './features/procurement/pages/PurchaseSettingsPage';

function AppLayout() {
  const { user } = useAuthStore();
  const location = useLocation();
  const isGuard = user?.role === UserRole.GUARD;

  if (isGuard) {
    return (
      <Routes>
        <Route path="/guard" element={<GuardDashboardPage />} />
        <Route path="/guard/scan" element={<GuardScanPage />} />
        <Route path="/guard/shifts" element={<GuardShiftsPage />} />
        <Route path="/my-sites" element={<MySitesPage />} />
        <Route path="/my-profile" element={<MyProfilePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/guard" />} />
      </Routes>
    );
  }

  const moduleGroup = getModuleGroupForRoute(location.pathname);

  return (
    <HelpProvider>
      <div className="min-h-screen bg-canvas overflow-x-hidden">
        {moduleGroup && <ModuleNavbar moduleGroup={moduleGroup} />}
        <main className={moduleGroup ? 'overflow-x-hidden' : 'min-h-screen overflow-x-hidden'}>
          <Routes>
          <Route path="/" element={<DashboardPage />} />

          <Route path="/employees" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO]}><EmployeeList /></ProtectedRoute>} />
          <Route path="/candidates" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO]}><CandidatesPage /></ProtectedRoute>} />
          <Route path="/employees/new" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN]}><EmployeeForm /></ProtectedRoute>} />
          <Route path="/employees/import" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN]}><StaffImportPage /></ProtectedRoute>} />
          <Route path="/employees/:id/edit" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN]}><EmployeeForm /></ProtectedRoute>} />
          <Route path="/employees/:id/guarantor" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO]}><GuarantorPage /></ProtectedRoute>} />

          <Route path="/companies" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.CEO]}><CompanyList /></ProtectedRoute>} />
          <Route path="/sites" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.CEO]}><SiteList /></ProtectedRoute>} />
          <Route path="/sites/qr-codes" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO]}><SiteQRCodesPage /></ProtectedRoute>} />
          <Route path="/sites/new" element={<Navigate to="/sites" replace />} />
          <Route path="/sites/:id" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.CEO]}><SiteDetail /></ProtectedRoute>} />

          <Route path="/guards" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO]}><GuardsPage /></ProtectedRoute>} />
          <Route path="/guards/bank-accounts" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN]} permission="employee.update"><GuardBankAccountsPage /></ProtectedRoute>} />
          {/* SOS is commented out for now. */}
          {/* <Route path="/sos" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><SosAlertsPage /></ProtectedRoute>} /> */}
          {/* Guard Patrols: page is not ready yet — route commented out on purpose.
          <Route path="/guard-patrols" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO]}><GuardPatrolsPage /></ProtectedRoute>} />
          */}
          <Route path="/rotations" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><RotationListPage /></ProtectedRoute>} />
          <Route path="/rotations/new" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS]}><RotationWizardPage /></ProtectedRoute>} />
          <Route path="/rotations/:id" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><RotationDetailPage /></ProtectedRoute>} />

          {/* Staff Attendance is removed from HR for now — old links go to Employees. */}
          {/* Intentional redirect: Staff Attendance is disabled; old links go to Employees. */}
          <Route path="/staff-attendance" element={<Navigate to="/employees" replace />} />
          <Route path="/attendance" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.FINANCE_OFFICER, UserRole.CEO]}><GuardAttendancePage /></ProtectedRoute>} />

          <Route path="/departments" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO]}><OrganizationStructurePage /></ProtectedRoute>} />

          {/* Fleet Management Phase 1 — vehicles, drivers, assignments, maintenance */}
          <Route path="/fleet" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><FleetPage /></ProtectedRoute>} />

          {/* Payroll v2 — staff (contract-driven) and guard (attendance-driven), separate systems */}
          <Route path="/staff-payroll" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><StaffPayrollPage /></ProtectedRoute>} />
          <Route path="/guard-payroll" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><GuardPayrollPage /></ProtectedRoute>} />

          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO]}><SettingsPage /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><ModuleReportsPage /></ProtectedRoute>} />

          {/* Ask Vital — read-only AI assistant over the ERP data. */}
          <Route path="/assistant" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><AssistantPage /></ProtectedRoute>} />

          {/* SOP Library — controlled, downloadable procedures per module */}
          <Route path="/sop" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><SopLibraryPage /></ProtectedRoute>} />
          <Route path="/sop/:id" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO]}><SopPreviewPage /></ProtectedRoute>} />
          <Route path="/contracts/:employeeId" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO]}><ContractForm /></ProtectedRoute>} />

          {/* Purchasing & Procurement Module Routes */}
          <Route path="/purchase" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><PurchaseDashboardPage /></ProtectedRoute>} />
          <Route path="/purchase/suppliers" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><SupplierListPage /></ProtectedRoute>} />
          <Route path="/purchase/products" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><ProductCatalogPage /></ProtectedRoute>} />
          <Route path="/purchase/rfqs" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><RFQListPage /></ProtectedRoute>} />
          <Route path="/purchase/rfqs/:id" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><RFQDetailPage /></ProtectedRoute>} />
          <Route path="/purchase/compare" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><QuotationComparePage /></ProtectedRoute>} />
          <Route path="/purchase/orders" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><POListPage /></ProtectedRoute>} />
          <Route path="/purchase/orders/:id" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><PODetailPage /></ProtectedRoute>} />
          <Route path="/purchase/receipts" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><GoodsReceiptListPage /></ProtectedRoute>} />
          <Route path="/purchase/bills" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><SupplierBillListPage /></ProtectedRoute>} />
          <Route path="/purchase/reports" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO]}><PurchaseReportsPage /></ProtectedRoute>} />
          <Route path="/purchase/settings" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO]}><PurchaseSettingsPage /></ProtectedRoute>} />

          {/* Marketing — Proforma module: registered companies, role catalog, issuing */}
          <Route path="/marketing/companies" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.CEO]}><CompaniesPage /></ProtectedRoute>} />
          <Route path="/marketing/roles" element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN, UserRole.CEO]}><ServiceRolesPage /></ProtectedRoute>} />
          <Route path="/marketing/proformas" element={<ProtectedRoute permission="service.read"><ProformaListPage /></ProtectedRoute>} />
          <Route path="/marketing/proformas/new" element={<ProtectedRoute permission="service.read"><ProformaWizardPage /></ProtectedRoute>} />
          <Route path="/marketing/proformas/:id/edit" element={<ProtectedRoute permission="service.read"><ProformaWizardPage /></ProtectedRoute>} />
          <Route path="/marketing/proformas/:id" element={<ProtectedRoute permission="service.read"><ProformaDetailPage /></ProtectedRoute>} />

          {/* Sales & CRM: open to anyone holding crm.read (role default or module grant) */}
          <Route path="/crm" element={<Navigate to="/crm/today" replace />} />
          <Route path="/crm/today" element={<ProtectedRoute permission="crm.read"><CrmTodayPage /></ProtectedRoute>} />
          <Route path="/crm/pipeline" element={<ProtectedRoute permission="crm.read"><CrmPipelinePage /></ProtectedRoute>} />
          <Route path="/crm/deals/:id" element={<ProtectedRoute permission="crm.read"><CrmDealPage /></ProtectedRoute>} />
          <Route path="/crm/clients" element={<ProtectedRoute permission="crm.read"><CrmClientsPage /></ProtectedRoute>} />
          <Route path="/crm/clients/:id" element={<ProtectedRoute permission="crm.read"><CrmClientPage /></ProtectedRoute>} />
          <Route path="/crm/care" element={<ProtectedRoute permission="crm.read"><CrmClientsPage /></ProtectedRoute>} />
          <Route path="/crm/activities" element={<ProtectedRoute permission="crm.read"><CrmActivitiesPage /></ProtectedRoute>} />
          <Route path="/crm/history" element={<ProtectedRoute permission="crm.read"><CrmHistoryPage /></ProtectedRoute>} />
          <Route path="/crm/surveys" element={<ProtectedRoute permission="crm.read"><CrmSurveysPage /></ProtectedRoute>} />
          <Route path="/crm/surveys/:id" element={<ProtectedRoute permission="crm.read"><CrmSurveyPage /></ProtectedRoute>} />
          <Route path="/crm/tenders" element={<ProtectedRoute permission="crm.read"><CrmTendersPage /></ProtectedRoute>} />
          <Route path="/crm/tenders/:id" element={<ProtectedRoute permission="crm.read"><CrmTenderPage /></ProtectedRoute>} />
          {/* These pages take any one of several rights: see config/access.ts */}
          <Route path="/crm/contracts" element={<ProtectedRoute roles={Object.values(UserRole)}><CrmContractsPage /></ProtectedRoute>} />
          <Route path="/crm/contracts/:id" element={<ProtectedRoute roles={Object.values(UserRole)}><CrmContractPage /></ProtectedRoute>} />
          <Route path="/crm/email" element={<ProtectedRoute roles={Object.values(UserRole)}><CrmEmailPage /></ProtectedRoute>} />
          <Route path="/crm/email/campaigns/:id" element={<ProtectedRoute roles={Object.values(UserRole)}><CrmCampaignPage /></ProtectedRoute>} />
          <Route path="/crm/handovers" element={<ProtectedRoute permission="crm.handover"><CrmHandoversPage /></ProtectedRoute>} />
          <Route path="/crm/handovers/:id" element={<ProtectedRoute permission="crm.handover"><CrmHandoverPage /></ProtectedRoute>} />
          <Route path="/crm/reports" element={<ProtectedRoute permission="crm.report"><CrmReportsPage /></ProtectedRoute>} />
          <Route path="/crm/reports/:key" element={<ProtectedRoute permission="crm.report"><CrmReportPage /></ProtectedRoute>} />
          <Route path="/crm/insights" element={<Navigate to="/crm/reports?tab=charts" replace />} />
          <Route path="/crm/settings" element={<ProtectedRoute permission="crm.settings"><CrmSettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        </main>
        <HelpWidget />
        <HelpPanel />
        <TourOverlay />
        <HelpCenter />
      </div>
    </HelpProvider>
  );
}

export default function App() {
  const { isAuthenticated, fetchMe } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      fetchMe();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Access changed by an administrator reaches an open screen without signing in again.
  useEffect(() => {
    let last = Date.now();
    const again = () => {
      if (document.hidden || !useAuthStore.getState().isAuthenticated || Date.now() - last < 30_000) return;
      last = Date.now();
      void fetchMe();
    };
    window.addEventListener('focus', again);
    const timer = window.setInterval(again, 120_000);
    return () => { window.removeEventListener('focus', again); window.clearInterval(timer); };
  }, [fetchMe]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/*" element={<ProtectedRoute><AppLayout /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
