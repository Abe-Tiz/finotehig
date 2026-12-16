import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { PublicSiteLayout } from '../layouts/PublicSiteLayout';

import HomePage from '../pages/HomePage';
import AboutPage from '../pages/AboutPage';
import PublicMediaDetailPage from '../pages/PublicMediaDetailPage';
import PublicPodcastsListPage from '../pages/PublicPodcastsListPage';

const FeaturesPage            = lazy(() => import('../pages/FeaturesPage'));
const PricingPage             = lazy(() => import('../pages/PricingPage'));
const ServicesPage            = lazy(() => import('../pages/ServicesPage'));
const HowItWorksPage          = lazy(() => import('../pages/HowItWorksPage'));
const ForLawyersPage          = lazy(() => import('../pages/ForLawyersPage'));
const ForCustomersPage        = lazy(() => import('../pages/ForCustomersPage'));
const TrustPage               = lazy(() => import('../pages/TrustPage'));
const FaqPage                 = lazy(() => import('../pages/FaqPage'));
const ContactPage             = lazy(() => import('../pages/ContactPage'));
const TermsPage               = lazy(() => import('../pages/TermsPage'));
const PrivacyPage             = lazy(() => import('../pages/PrivacyPage'));
const NotFoundPublicPage      = lazy(() => import('../pages/NotFoundPublicPage'));

const LearnHubPage            = lazy(() => import('../pages/learn/LearnHubPage'));
// const GuidesPage              = lazy(() => import('../pages/learn/guides/GuidesPage'));
// const GuideDetailPage         = lazy(() => import('../pages/learn/guides/GuideDetailPage'));

const FindLawyerPage          = lazy(() => import('../pages/discovery/FindLawyerPage'));
const LawyerPublicProfilePage = lazy(() => import('../pages/discovery/LawyerPublicProfilePage'));

const PublicEventsPage        = lazy(() => import('../pages/events/PublicEventsPage'));
const PublicEventDetailPage   = lazy(() => import('../pages/events/PublicEventDetailPage'));
const PublicMediaPage         = lazy(() => import('../pages/media/PublicMediaPage'));
const PublicPodcastPage       = lazy(() => import('../pages/media/PublicPodcastPage'));

const PublicCoursesPage       = lazy(() => import('../pages/courses/PublicCoursesPage'));
const PublicCourseDetailPage  = lazy(() => import('../pages/courses/PublicCourseDetailPage'));
const PublicVerifyCertificatePage = lazy(() => import('../pages/courses/PublicVerifyCertificatePage'));

const LoginPage               = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage            = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage      = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage       = lazy(() => import('../pages/auth/ResetPasswordPage'));

function Fallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <span className="inline-block h-6 w-6 rounded-full border-2 border-ink-200 border-t-brand-500 animate-spin" />
    </div>
  );
}

const withSuspense = (Comp) => <Suspense fallback={<Fallback />}><Comp /></Suspense>;

export function PublicSiteRoutes() {
  return (
    <Routes>
      <Route element={<PublicSiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />

        <Route path="/features"       element={withSuspense(FeaturesPage)} />
        <Route path="/pricing"        element={withSuspense(PricingPage)} />
        <Route path="/services"       element={withSuspense(ServicesPage)} />
        <Route path="/how-it-works"   element={withSuspense(HowItWorksPage)} />
        <Route path="/for-lawyers"    element={withSuspense(ForLawyersPage)} />
        <Route path="/for-customers"  element={withSuspense(ForCustomersPage)} />
        <Route path="/trust"          element={withSuspense(TrustPage)} />
        <Route path="/faq"            element={withSuspense(FaqPage)} />
        <Route path="/contact"        element={withSuspense(ContactPage)} />
        <Route path="/terms"          element={withSuspense(TermsPage)} />
        <Route path="/privacy"        element={withSuspense(PrivacyPage)} />

        <Route path="/learn"                 element={withSuspense(LearnHubPage)} />
        {/* <Route path="/learn/guides"          element={withSuspense(GuidesPage)} />
        <Route path="/learn/guides/:slug"    element={withSuspense(GuideDetailPage)} /> */}

        <Route path="/find-lawyer"           element={withSuspense(FindLawyerPage)} />
        <Route path="/lawyers/:id"           element={withSuspense(LawyerPublicProfilePage)} />

        <Route path="/events"                element={withSuspense(PublicEventsPage)} />
        <Route path="/events/:id"            element={withSuspense(PublicEventDetailPage)} />
        <Route path="/media"                 element={withSuspense(PublicMediaPage)} />
        <Route path="/podcasts/:id"          element={withSuspense(PublicPodcastPage)} />

        <Route path="/courses"               element={withSuspense(PublicCoursesPage)} />
        <Route path="/courses/:id"           element={withSuspense(PublicCourseDetailPage)} />
        <Route path="/verify/certificate/:code" element={withSuspense(PublicVerifyCertificatePage)} />

        <Route path="/login"    element={withSuspense(LoginPage)} />
        <Route path="/register" element={withSuspense(RegisterPage)} />
        <Route path="/forgot"   element={withSuspense(ForgotPasswordPage)} />
        <Route path="/reset"    element={withSuspense(ResetPasswordPage)} />

        {/* <Route path="/media" element={<PublicMediaPage />} /> */}
        <Route path="/media/:id" element={<PublicMediaDetailPage />} />

        //  Podcasts (Grid of all podcast series)
        <Route path="/podcasts" element={<PublicPodcastsListPage />} />
        {/* <Route path="/podcasts/:id" element={<PublicPodcastPage />} /> */}

        <Route path="*" element={withSuspense(NotFoundPublicPage)} />
      </Route>
    </Routes>
  );
}