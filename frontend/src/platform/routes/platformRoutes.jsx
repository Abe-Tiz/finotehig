import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PermissionRoute } from './PermissionRoute';
import { ReportAccessRoute } from './ReportAccessRoute';
import { RoleRoute } from './RoleRoute';
import { PlatformLayout } from '../layouts/PlatformLayout';

import AdminLawyerVerificationPage from '../pages/admin/lawyers/AdminLawyerVerificationPage';
import AdminNotificationTemplatesPage from '../pages/admin/notifications/AdminNotificationTemplatesPage';
import NotificationSettings from '../pages/profile/NotificationSettings';
import IntakeDashboardPage from '../pages/admin/ai/IntakeDashboardPage';
import LoyaltyHistoryPage from '../pages/loyalty/LoyaltyHistoryPage';
import LoyaltyTiersPage from '../pages/loyalty/LoyaltyTiersPage';
import LoyaltyPage from '../pages/loyalty/LoyaltyPage';
import AdminLoyaltyTiersPage from '../pages/loyalty/AdminLoyaltyTiersPage';
import ManageMyEventsPage from '../pages/events/ManageMyEventsPage';
import PodcastDetailPage from '../pages/media/PodcastDetailPage';
import MediaCreatorStudio from '../pages/media/MediaCreatorStudio';
import MyBookmarksPage from '../pages/media/MyBookmarksPage';
import MyPlaylistsPage from '../pages/media/MyPlaylistsPage';
import PodcastEditorPage from '../pages/media/PodcastEditorPage';

/* ───────────────────────── Legal Library ─────────────────────── */
const LegalLibraryPage = lazy(() => import('../pages/admin/legal-library/LegalLibraryPage'));
const ManageCategoriesPage = lazy(() => import('../pages/admin/legal-library/ManageCategoriesPage')); 
const AdminStatsPage = lazy(() => import('../pages/admin/legal-library/AdminStatsPage'));
const AdminLegalLibraryPage = lazy(() => import('../pages/admin/legal-library/AdminLegalLibraryPage'));

/* ───────────────────────── Dashboards ───────────────────────── */
const AdminDashboard     = lazy(() => import('../pages/dashboard/AdminDashboard'));
const LawyerDashboard    = lazy(() => import('../pages/dashboard/LawyerDashboard'));
const CustomerDashboard  = lazy(() => import('../pages/dashboard/CustomerDashboard'));
const SupportDashboard   = lazy(() => import('../pages/dashboard/SupportDashboard'));
const FinanceDashboard   = lazy(() => import('../pages/dashboard/FinanceDashboard'));
const ModeratorDashboard = lazy(() => import('../pages/dashboard/ModeratorDashboard'));
const DashboardRedirect  = lazy(() => import('./DashboardRedirect'));
const SecurityMfaPage    = lazy(() => import('../pages/profile/SecurityMfaPage'));
const ChangePasswordPage = lazy(() => import('../pages/profile/ChangePasswordPage'));

/* ───────────────────────── Admin pages ──────────────────────── */
const AdminUsersPage           = lazy(() => import('../pages/admin/users/AdminUsersPage'));
const AdminUserDetailPage      = lazy(() => import('../pages/admin/users/AdminUserDetailPage'));
const AdminRolesPage           = lazy(() => import('../pages/admin/roles/AdminRolesPage'));
const RoleEditorPage           = lazy(() => import('../pages/admin/roles/RoleEditorPage'));
const AdminPermissionsPage     = lazy(() => import('../pages/admin/permissions/AdminPermissionsPage'));
const RbacBuilderPage          = lazy(() => import('../pages/admin/rbac-builder/RbacBuilderPage'));
const AdminSettingsPage        = lazy(() => import('../pages/admin/settings/AdminSettingsPage'));
const AdminPaymentToggle       = lazy(() => import('../pages/admin/payment-toggle/AdminPaymentTogglePage'));
const AdminKycQueuePage        = lazy(() => import('../pages/admin/kyc/AdminKycQueuePage'));
const AdminAuditLogsPage       = lazy(() => import('../pages/admin/audit-logs/AdminAuditLogsPage'));
const SystemReportsPage        = lazy(() => import('../pages/admin/reports/SystemReportsPage'));
const SystemMonitoringPage     = lazy(() => import('../pages/admin/SystemMonitoringPage'));
const AdminNotificationsPage   = lazy(() => import('../pages/admin/notifications/AdminNotificationsPage'));
const AdminAiStatusPage        = lazy(() => import('../pages/admin/ai/AdminAiStatusPage'));
const AdminAiQueryLogsPage     = lazy(() => import('../pages/admin/ai/AdminAiQueryLogsPage'));
const AdminCredentialQueuePage = lazy(() => import('../pages/admin/credentials/AdminCredentialQueuePage'));
const AIModulesAdminPage       = lazy(() => import('../pages/admin/ai/AIModulesAdminPage'));
const AdminWalletManagementPage = lazy(() => import('../pages/admin/wallets/AdminWalletManagementPage'));
const ContactMessagesPage = lazy(() => import('../pages/admin/ContactMessagesPage'));

/* ───────────────────────── Shared pages ─────────────────────── */
const CasesListPage            = lazy(() => import('../pages/cases/CasesListPage'));
const CaseNewPage              = lazy(() => import('../pages/cases/CaseNewPage'));
const CaseDetailPage           = lazy(() => import('../pages/cases/CaseDetailPage'));

const AppointmentsListPage     = lazy(() => import('../pages/appointments/AppointmentsListPage'));
const AppointmentDetailPage    = lazy(() => import('../pages/appointments/AppointmentDetailPage'));
const AppointmentBookPage      = lazy(() => import('../pages/appointments/AppointmentBookPage'));

const DocumentsPage            = lazy(() => import('../pages/documents/DocumentsPage'));
const DocumentDetail           = lazy(() => import('../pages/documents/DocumentDetail'));

const ConsultationsList        = lazy(() => import('../pages/consultations/ConsultationsList'));
const ConsultationRoom         = lazy(() => import('../pages/consultations/ConsultationRoom'));

const InvoicesPage             = lazy(() => import('../pages/invoices/InvoicesPage'));
const InvoiceDetail            = lazy(() => import('../pages/invoices/InvoiceDetail'));

const WalletPage               = lazy(() => import('../pages/wallets/WalletPage'));
const WalletTransferPage       = lazy(() => import('../pages/wallets/WalletTransferPage'));
const LoyaltyDashboardPage     = lazy(() => import('../pages/loyalty/LoyaltyDashboardPage'));

const EventsPage               = lazy(() => import('../pages/events/EventsPage'));
const EventDetailPage          = lazy(() => import('../pages/events/EventDetailPage'));

const MediaBrowsePage          = lazy(() => import('../pages/media/MediaBrowsePage'));
const MediaDetailPage          = lazy(() => import('../pages/media/MediaDetailPage'));
const PodcastsPage             = lazy(() => import('../pages/media/PodcastsPage'));

const CoursesPage              = lazy(() => import('../pages/courses/CoursesPage'));
const CourseDetailPage         = lazy(() => import('../pages/courses/CourseDetailPage'));
const QuizTakePage             = lazy(() => import('../pages/courses/QuizTakePage'));
const MyCourseCertificates     = lazy(() => import('../pages/courses/MyCertificatesPage'));
const CourseAnalyticsPage      = lazy(() => import('../pages/courses/CourseAnalyticsPage'));
const QuizEditorPage           = lazy(() => import('../pages/courses/QuizEditorPage'));

const NotificationsPage        = lazy(() => import('../pages/notifications/NotificationsPage'));
const KycSubmitPage            = lazy(() => import('../pages/kyc/KycSubmitPage'));

/* ───────────────────────── AI Base Pages ────────────────────── */
const AIHomePage               = lazy(() => import('../../platform/pages/admin/ai/AIHomePage'));
const DocumentAnalyzePage      = lazy(() => import('../../platform/pages/ai/DocumentAnalyzePage'));
const AskPage                  = lazy(() => import('../../platform/pages/ai/AskPage'));
const DraftsListPage           = lazy(() => import('../../platform/pages/ai/DraftsListPage'));
const DraftEditorPage          = lazy(() => import('../../platform/pages/ai/DraftEditorPage'));
const CaseSummaryPage          = lazy(() => import('../../platform/pages/ai/CaseSummaryPage'));
const AnalysesListPage         = lazy(() => import('../../platform/pages/ai/AnalysesListPage'));
const CaseSummariesListPage    = lazy(() => import('../../platform/pages/ai/CaseSummariesListPage'));

/* ───────────────────────── AI Phase 2-5 Pages ───────────────── */
const ResearchPage             = lazy(() => import('../../platform/pages/admin/ai/ResearchPage'));
const ConsultationSummaryPage  = lazy(() => import('../../platform/pages/admin/ai/ConsultationSummaryPage'));
const TranslationPage          = lazy(() => import('../../platform/pages/admin/ai/TranslationPage'));
const ContractReviewPage       = lazy(() => import('../../platform/pages/admin/ai/ContractReviewPage'));
const DocComparePage           = lazy(() => import('../../platform/pages/admin/ai/DocComparePage'));
const IntakeScreeningPage      = lazy(() => import('../../platform/pages/admin/ai/IntakeScreeningPage'));
const DeadlinePage             = lazy(() => import('../../platform/pages/admin/ai/DeadlinePage'));
const CaseStrengthPage         = lazy(() => import('../../platform/pages/admin/ai/CaseStrengthPage'));

/* ───────────────────────── Service Offerings ────────────────── */
const OfferingsBrowsePage = lazy(() => import('../pages/service-offerings/OfferingsBrowsePage'));
const OfferingEditorPage = lazy(() => import('../pages/service-offerings/OfferingEditorPage'));
const MyServiceRequestsPage = lazy(() => import('../pages/service-offerings/MyServiceRequestsPage'));
const ManageServiceRequestsPage = lazy(() => import('../pages/service-offerings/ManageServiceRequestsPage'));

/* ───────────────────────── Lawyer-only pages ────────────────── */
const LawyerProfileEditor      = lazy(() => import('../pages/profile/LawyerProfileEditor'));
const LawyerAvailabilityEditor = lazy(() => import('../pages/appointments/LawyerAvailabilityEditor'));
const InvoiceNew               = lazy(() => import('../pages/invoices/InvoiceNew'));
const WithdrawalsPage          = lazy(() => import('../pages/withdrawals/WithdrawalsPage'));
const WithdrawalNew            = lazy(() => import('../pages/withdrawals/WithdrawalNew'));
const LawyerRatingsPage        = lazy(() => import('../pages/ratings/LawyerRatingsPage'));
const EventEditorPage          = lazy(() => import('../pages/events/EventEditorPage'));
const EventAttendeesPage       = lazy(() => import('../pages/events/EventAttendeesPage'));
const MediaEditorPage          = lazy(() => import('../pages/media/MediaEditorPage'));
const CourseEditorPage         = lazy(() => import('../pages/courses/CourseEditorPage'));
const CredentialsPage          = lazy(() => import('../pages/credentials/CredentialsPage'));

/* ───────────────────────── Customer-only pages ──────────────── */
const CustomerProfilePage      = lazy(() => import('../pages/profile/CustomerProfilePage'));
const SearchLawyersPage        = lazy(() => import('../pages/search/SearchLawyersPage'));
const SearchLawyersMapPage     = lazy(() => import('../pages/search/SearchLawyersMapPage'));
const FavoritesPage            = lazy(() => import('../pages/search/FavoritesPage'));
const ConsultationRequestPage  = lazy(() => import('../pages/consultations/ConsultationRequestPage'));
const WalletTopupPage          = lazy(() => import('../pages/wallets/WalletTopupPage'));
const PaymentsPage             = lazy(() => import('../pages/payments/PaymentsPage'));
const PaymentDetailPage        = lazy(() => import('../pages/payments/PaymentDetailPage'));
const RatingSubmitPage         = lazy(() => import('../pages/ratings/RatingSubmitPage'));
const MyEventsRegistrations    = lazy(() => import('../pages/events/MyEventsRegistrations'));
const MyCertificates           = lazy(() => import('../pages/events/MyCertificates'));
const MyEnrollments            = lazy(() => import('../pages/courses/MyEnrollments'));

/* ───────────────────────── Support ──────────────────────────── */
const SupportKycPage           = lazy(() => import('../pages/support/SupportKycPage'));
const SupportNotificationsPage = lazy(() => import('../pages/support/SupportNotificationsPage'));

function Fallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <span className="inline-block h-6 w-6 rounded-full border-2 border-ink-200 border-t-brand-500 animate-spin" />
    </div>
  );
}

export function PlatformRoutes() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route element={<PlatformLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardRedirect />} />

            {/* ══════════════════════════════════════════════════
             *  ADMIN
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role="admin" />}>
              <Route path="admin/dashboard" element={<AdminDashboard />} />
              <Route path="admin/contact-messages" element={<ContactMessagesPage />} />

              <Route element={<PermissionRoute code="kyc.read" />}>
                <Route path="admin/kyc" element={<AdminKycQueuePage />} />
              </Route>
              <Route element={<PermissionRoute code="credential.verify" />}>
                <Route path="credentials/queue" element={<AdminCredentialQueuePage />} />
              </Route>
              <Route element={<PermissionRoute code="user.read" />}>
                <Route path="admin/users" element={<AdminUsersPage />} />
                <Route path="admin/users/:id" element={<AdminUserDetailPage />} />
                <Route path="admin/lawyer-verification" element={<AdminLawyerVerificationPage />} />
              </Route>
              <Route element={<PermissionRoute code="role.read" />}>
                <Route path="admin/roles" element={<AdminRolesPage />} />
                <Route path="admin/roles/:id" element={<RoleEditorPage />} />
              </Route>
              <Route element={<PermissionRoute code="permission.read" />}>
                <Route path="admin/permissions" element={<AdminPermissionsPage />} />
              </Route>
              <Route element={<PermissionRoute code="role.create" />}>
                <Route path="admin/rbac-builder" element={<RbacBuilderPage />} />
              </Route>
              <Route element={<PermissionRoute code="setting.read" />}>
                <Route path="admin/settings" element={<AdminSettingsPage />} />
              </Route>
              <Route element={<PermissionRoute code="payment_toggle.read" />}>
                <Route path="admin/payment-toggle" element={<AdminPaymentToggle />} />
              </Route>
              <Route element={<PermissionRoute code="audit.read" />}>
                <Route path="admin/system-monitoring" element={<SystemMonitoringPage />} />
                <Route path="admin/audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="admin/notifications" element={<AdminNotificationsPage />} />
                <Route path="admin/notifications/templates" element={<AdminNotificationTemplatesPage />} />
                <Route path="admin/ai" element={<AdminAiStatusPage />} />
                <Route path="admin/ai/query-logs" element={<AdminAiQueryLogsPage />} />
                <Route path="admin/legal-library/stats" element={<AdminStatsPage />} />
                <Route path="admin/legal-library" element={<AdminLegalLibraryPage />} />

                {/* ★ AI Modules Admin Panel */}
                <Route path="admin/ai-modules" element={<AIModulesAdminPage />} />

                <Route path="admin/loyalty-tiers" element={<AdminLoyaltyTiersPage />} />
              </Route>

              {/* ★ Wallet Management */}
              <Route element={<PermissionRoute code="wallet.read" />}>
                <Route path="admin/wallets" element={<AdminWalletManagementPage />} />
                <Route path="admin/wallets/:userId" element={<AdminWalletManagementPage />} />
              </Route>
            </Route>

            <Route element={<ReportAccessRoute />}>
              <Route path="reports" element={<SystemReportsPage />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  SHARED (Lawyer & Customer)
             * ══════════════════════════════════════════════════ */}

            {/* Cases */}
            <Route path="cases" element={<CasesListPage />} />
            <Route path="cases/new" element={<CaseNewPage />} />
            <Route path="cases/:id" element={<CaseDetailPage />} />

            <Route path="settings/notifications" element={<NotificationSettings />} />
            <Route path="settings/security" element={<SecurityMfaPage />} />
            <Route path="settings/password" element={<ChangePasswordPage />} />
             
            {/* Appointments */}
            <Route path="appointments" element={<AppointmentsListPage />} />
            <Route path="appointments/:id" element={<AppointmentDetailPage />} />

            {/* Documents */}
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="documents/:id" element={<DocumentDetail />} />

            {/* Consultations */}
            <Route path="consultations" element={<ConsultationsList />} />
            <Route path="consultations/:id" element={<ConsultationRoom />} />

            {/* Invoices */}
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="invoices/:id" element={<InvoiceDetail />} />

            {/* Wallet / Loyalty */}
            <Route path="wallet" element={<WalletPage />} />
            <Route path="wallet/transactions" element={<WalletPage />} />
            <Route path="wallet/transfer" element={<WalletTransferPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="payments/:id" element={<PaymentDetailPage />} />
            <Route path="loyalty" element={<LoyaltyPage />}>
              <Route index element={<LoyaltyDashboardPage />} />
              <Route path="history" element={<LoyaltyHistoryPage />} />
              <Route path="tiers" element={<LoyaltyTiersPage />} />
          </Route>

            {/* Events */}
            <Route path="events" element={<EventsPage />} />
            <Route path="events/:id" element={<EventDetailPage />} />
            

            {/* Media */}
           <Route path="media" element={<MediaBrowsePage />} />
            <Route path="media/podcasts" element={<PodcastsPage />} />
            <Route path="media/podcasts/:id" element={<PodcastDetailPage />} />
            <Route path="media/:id" element={<MediaDetailPage />} />


            {/* Courses */}
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/enrollments/me" element={<MyEnrollments />} />
            <Route path="courses/certificates/me" element={<MyCourseCertificates />} />
            <Route path="courses/:id" element={<CourseDetailPage />} />
            <Route path="courses/:courseId/modules/:moduleId/quiz" element={<QuizTakePage />} />

            {/* Course Studio (Authoring for Lawyers & Administrators) */}
            <Route element={<RoleRoute role={['lawyer', 'admin']} />}>
              <Route path="courses/new" element={<CourseEditorPage />} />
              <Route path="courses/:id/edit" element={<CourseEditorPage />} />
              <Route path="courses/:id/analytics" element={<CourseAnalyticsPage />} />
              <Route path="courses/:courseId/modules/:moduleId/quiz/edit" element={<QuizEditorPage />} />
            </Route>

            {/* Service Offerings */}
            <Route path="service-offerings" element={<OfferingsBrowsePage />} />
            <Route path="service-offerings/:id" element={<OfferingEditorPage />} />

            {/* Misc */}
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="kyc" element={<KycSubmitPage />} />

            {/* Legal Library */}
            <Route path="legal-library" element={<LegalLibraryPage />} />

            {/* ★ AI Phase 0-3 Routes (Shared between Lawyer & Customer) */}
            <Route path="ai" element={<AIHomePage />} />
            <Route path="ai/ask" element={<AskPage />} />
            <Route path="ai/analyses" element={<AnalysesListPage />} />
            <Route path="ai/analyze" element={<DocumentAnalyzePage />} />
            <Route path="ai/analyze/new" element={<DocumentAnalyzePage />} />
            <Route path="ai/analyze/:documentId" element={<DocumentAnalyzePage />} />
            <Route path="ai/research" element={<ResearchPage />} />
            <Route path="ai/translate" element={<TranslationPage />} />
            <Route path="ai/translate/:id" element={<TranslationPage />} />
            <Route path="ai/intake" element={<IntakeScreeningPage />} />
            <Route path="ai/intake/dashboard" element={<IntakeDashboardPage />} />


            {/* ══════════════════════════════════════════════════
             *  SHARED BY SPECIFIC ROLES
             *  Each path is declared once, with every role allowed to open it.
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role={['lawyer', 'admin']} />}>
              <Route path="invoices/new" element={<InvoiceNew />} />
              <Route path="withdrawals" element={<WithdrawalsPage />} />
            </Route>

            <Route element={<RoleRoute role={['lawyer', 'customer']} />}>
              <Route path="ai/consultation/:id" element={<ConsultationSummaryPage />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  LAWYER-ONLY
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role="lawyer" />}>
              <Route path="lawyer/dashboard" element={<LawyerDashboard />} />
              <Route path="profile/lawyer" element={<LawyerProfileEditor />} />
              <Route path="lawyer/availability" element={<LawyerAvailabilityEditor />} />

              {/* Legacy alias redirect */}
              <Route path="appointments/availability" element={<Navigate to="/app/lawyer/availability" replace />} />

              <Route path="withdrawals/new" element={<WithdrawalNew />} />
              <Route path="ratings" element={<LawyerRatingsPage />} />
              <Route path="events/new" element={<EventEditorPage />} />
              <Route path="events/:id/edit" element={<EventEditorPage />} />
              <Route path="events/:id/attendees" element={<EventAttendeesPage />} />
              <Route path="lawyer/events" element={<ManageMyEventsPage />} />
            


              <Route path="media/studio" element={<MediaCreatorStudio />} />
              <Route path="media/new" element={<MediaEditorPage />} />
              <Route path="media/podcasts/new" element={<PodcastEditorPage />} />
              <Route path="media/podcasts/:id/manage" element={<PodcastEditorPage />} /> 

        
              <Route path="media/:id/edit" element={<MediaEditorPage />} />
            
              <Route path="media/podcasts/:id/edit" element={<PodcastEditorPage />} />
            

              <Route path="credentials" element={<CredentialsPage />} />
              
              {/* Lawyer Service Management */}
              <Route path="service-offerings/new" element={<OfferingEditorPage />} />
              <Route path="service-offerings/requests" element={<ManageServiceRequestsPage />} />

              {/* Lawyer Category Management Route */}
              <Route path="legal-library/categories" element={<ManageCategoriesPage />} />

              {/* ★ AI Lawyer Extras */}
              <Route path="ai/drafts" element={<DraftsListPage />} />
              <Route path="ai/drafts/new" element={<DraftEditorPage />} />
              <Route path="ai/drafts/:id" element={<DraftEditorPage />} />
              <Route path="ai/cases" element={<CaseSummariesListPage />} />
              <Route path="ai/cases/summaries" element={<CaseSummariesListPage />} />
              <Route path="ai/cases/:caseId/summary" element={<CaseSummaryPage />} />
              
              <Route path="ai/contract-review/:id" element={<ContractReviewPage />} />
              <Route path="ai/doc-compare" element={<DocComparePage />} />
              <Route path="ai/intake/:id" element={<IntakeScreeningPage />} />
              <Route path="ai/cases/:id/predict" element={<DeadlinePage />} />
              <Route path="ai/cases/:id/strength" element={<CaseStrengthPage />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  CUSTOMER-ONLY
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role="customer" />}>
              <Route path="customer/dashboard" element={<CustomerDashboard />} />

              <Route path="appointments/book" element={<AppointmentBookPage />} />
              <Route path="appointments/book/:lawyerId" element={<AppointmentBookPage />} />

              {/* Find Help */}
              <Route path="search/lawyers" element={<SearchLawyersPage />} />
              <Route path="search/lawyers/near-me" element={<SearchLawyersPage nearMe />} />
              <Route path="search/lawyers/map" element={<SearchLawyersMapPage />} />
              <Route path="search/favorites" element={<FavoritesPage />} />

              {/* Consultations */}
              <Route path="consultations/new" element={<ConsultationRequestPage />} />

              {/* Money */}
              <Route path="wallet/topup" element={<WalletTopupPage />} />

              {/* Customer Service Management */}
              <Route path="service-offerings/requests/me" element={<MyServiceRequestsPage />} />

              {/* Ratings */}
              <Route path="ratings/submit" element={<RatingSubmitPage />} />

              {/* Events */}
              <Route path="events/registrations/me" element={<MyEventsRegistrations />} />
              <Route path="events/certificates/me" element={<MyCertificates />} />

              {/* Media / Courses */}
              <Route path="media/bookmarks" element={<MyBookmarksPage />} />
              <Route path="media/playlists" element={<MyPlaylistsPage />} />

              {/* Account */}
              <Route path="profile/customer" element={<CustomerProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  SUPPORT
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role="support" />}>
              <Route path="support/dashboard" element={<SupportDashboard />} />
              <Route path="support/kyc" element={<SupportKycPage />} />
              <Route path="support/notifications" element={<SupportNotificationsPage />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  ADMIN TREASURY & ESCROW
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role="admin" />}>
              <Route path="admin/treasury" element={<FinanceDashboard />} />
            </Route>

            {/* ══════════════════════════════════════════════════
             *  MODERATOR
             * ══════════════════════════════════════════════════ */}
            <Route element={<RoleRoute role={['moderator', 'admin']} />}>
              <Route path="moderator/dashboard" element={<ModeratorDashboard />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
