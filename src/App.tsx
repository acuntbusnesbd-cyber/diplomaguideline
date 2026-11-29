import { useEffect, useMemo, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Circle,
  Menu,
  PlayCircle,
  Search,
  Star,
  User,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BrandLogo, getBrandInitials } from './components/BrandLogo';
import { CertificateVerifyModal } from './components/CertificateVerifyModal';
import { CheckoutModal } from './components/CheckoutModal';
import { CourseDetailsModal } from './components/CourseDetailsModal';
import { CourseThumbnail } from './components/CourseThumbnail';
import { MyLearningView } from './components/MyLearningView';
import { MyProfileView } from './components/MyProfileView';
import { OfflineFeeModal } from './components/OfflineFeeModal';
import { ToastContainer } from './components/ToastContainer';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  computeCourseRatingStats,
  countCourseLessons,
  dataService,
  formatBdt,
} from './services/dataService';
import {
  Course,
  CourseCategory,
  CourseReview,
  Enrollment,
  SiteSettings,
  ToastMessage,
  ToastType,
  UserAccount,
} from './types/edtech';

type PortalView = 'catalog' | 'learning' | 'profile' | 'admin';

const FILTER_CATEGORIES: Array<'All' | CourseCategory> = [
  'All',
  'Academic',
  'Web & Tech',
  'Admission',
  'Language',
];

function getInitialView(): PortalView {
  if (typeof window === 'undefined') return 'catalog';
  if (window.location.pathname === '/admin' || window.location.hash === '#/admin') {
    return 'admin';
  }
  return 'catalog';
}

export default function App() {
  const [view, setView] = useState<PortalView>(getInitialView);
  const [courses, setCourses] = useState<Course[]>(() => dataService.getCoursesSync());
  const [enrollments, setEnrollments] = useState<Enrollment[]>(() =>
    dataService.getEnrollmentsSync()
  );
  const [reviews, setReviews] = useState<CourseReview[]>(() => dataService.getReviewsSync());
  const [settings, setSettings] = useState<SiteSettings>(() => dataService.getSettingsSync());
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    dataService.getCurrentUserSync()
  );
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(() =>
    dataService.isAdminAuthenticatedSync()
  );
  const [favoriteCourseIds, setFavoriteCourseIds] = useState<string[]>(() => {
    const u = dataService.getCurrentUserSync();
    return u ? dataService.getUserFavorites(u.id) : [];
  });

  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Catalog filter & search
  const [selectedCategory, setSelectedCategory] = useState<'All' | CourseCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Active modals & player state
  const [detailsCourse, setDetailsCourse] = useState<Course | null>(null);
  const [checkoutCourse, setCheckoutCourse] = useState<Course | null>(null);
  const [pendingEnrollCourse, setPendingEnrollCourse] = useState<Course | null>(null);
  const [pendingReviewCourse, setPendingReviewCourse] = useState<Course | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMsg, setAuthContextMsg] = useState<string | undefined>(undefined);
  const [verifyCertOpen, setVerifyCertOpen] = useState(false);
  const [verifyCertCode, setVerifyCertCode] = useState('');
  const [offlineFeeModalOpen, setOfflineFeeModalOpen] = useState(false);
  const [activePlayerCourseId, setActivePlayerCourseId] = useState<string | null>(null);
  const [heroPreviewDone, setHeroPreviewDone] = useState<string[]>(['p-1', 'p-2']);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = (type: ToastType, title: string, description?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  useEffect(() => {
    const syncState = () => {
      setCourses(dataService.getCoursesSync());
      setEnrollments(dataService.getEnrollmentsSync());
      setReviews(dataService.getReviewsSync());
      setSettings(dataService.getSettingsSync());
      const user = dataService.getCurrentUserSync();
      setCurrentUser(user);
      setFavoriteCourseIds(user ? dataService.getUserFavorites(user.id) : []);
      setIsAdminAuthed(dataService.isAdminAuthenticatedSync());
    };

    const unsubscribe = dataService.subscribe(syncState);
    // Attempt initial async fetch if Firebase is configured
    dataService.getCourses().then(setCourses).catch(() => undefined);
    dataService.getEnrollments().then(setEnrollments).catch(() => undefined);
    dataService.getReviews().then(setReviews).catch(() => undefined);

    const onHashOrPop = () => {
      if (window.location.pathname === '/admin' || window.location.hash === '#/admin') {
        setView('admin');
      }
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);

    return () => {
      unsubscribe();
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  // Dynamically sync document <title>, meta tags, favicon, and brand CSS variable
  useEffect(() => {
    const brandColor = settings.primaryColor || '#1E3A8A';
    const nextTitle =
      settings.pageTitle?.trim() || `${settings.siteName} — ${settings.siteTagline}`;
    document.title = nextTitle;
    document.documentElement.style.setProperty('--brand-primary', brandColor);

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el && content) el.content = content;
    };
    setMeta('meta[name="description"]', settings.metaDescription);
    setMeta('meta[property="og:title"]', nextTitle);
    setMeta('meta[property="og:description"]', settings.metaDescription);

    const initials = getBrandInitials(settings.siteName);
    const svgFallback = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${brandColor}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="800" font-size="26">${initials}</text></svg>`
    )}`;
    const faviconHref = settings.faviconUrl?.trim() || svgFallback;

    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = faviconHref;
  }, [settings]);

  const navigateTo = (nextView: PortalView, scrollTargetId?: string) => {
    setView(nextView);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    if (nextView === 'admin') {
      window.history.replaceState(null, '', '#/admin');
    } else if (window.location.hash === '#/admin') {
      window.history.replaceState(null, '', '/');
    }
    if (scrollTargetId) {
      setTimeout(() => {
        const el = document.getElementById(scrollTargetId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.published),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedCourses.filter((course) => {
      const catMatch = selectedCategory === 'All' || course.category === selectedCategory;
      const searchMatch =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.instructorName.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [publishedCourses, selectedCategory, searchQuery]);

  const getUserEnrollmentForCourse = (courseId: string): Enrollment | undefined => {
    if (!currentUser) return undefined;
    return enrollments.find(
      (e) => e.userId === currentUser.id && e.courseId === courseId
    );
  };

  const handleStartEnroll = (course: Course) => {
    setDetailsCourse(null);
    if (!currentUser) {
      setPendingEnrollCourse(course);
      setAuthContextMsg(`Sign in or create a student account to enroll in "${course.title}".`);
      setAuthModalOpen(true);
      return;
    }
    setCheckoutCourse(course);
  };

  const handleOpenPlayer = (course: Course) => {
    setDetailsCourse(null);
    setActivePlayerCourseId(course.id);
    navigateTo('learning');
  };

  const handleAuthSuccess = (user: UserAccount) => {
    setCurrentUser(user);
    setAuthModalOpen(false);
    setAuthContextMsg(undefined);
    notify('success', `Signed in as ${user.name}`);

    if (pendingEnrollCourse) {
      const target = pendingEnrollCourse;
      setPendingEnrollCourse(null);
      const existing = enrollments.find(
        (e) => e.userId === user.id && e.courseId === target.id
      );
      if (existing?.status === 'Approved') {
        handleOpenPlayer(target);
      } else {
        setCheckoutCourse(target);
      }
      return;
    }

    if (pendingReviewCourse) {
      const target = pendingReviewCourse;
      setPendingReviewCourse(null);
      setDetailsCourse(target);
    }
  };

  const handleToggleFavorite = async (courseId: string) => {
    if (!currentUser) {
      setPendingEnrollCourse(null);
      setAuthContextMsg('Sign in to save courses to your favorites list.');
      setAuthModalOpen(true);
      return;
    }
    const next = await dataService.toggleFavoriteCourse(currentUser.id, courseId);
    setFavoriteCourseIds(next);
    const isNowSaved = next.includes(courseId);
    notify(
      isNowSaved ? 'success' : 'info',
      isNowSaved ? 'Saved to Favorites' : 'Removed from Favorites'
    );
  };

  const handleEnrollmentSubmitted = (enrollment: Enrollment) => {
    setCheckoutCourse(null);
    if (enrollment.status === 'Approved') {
      notify('success', 'Enrollment activated', `${enrollment.courseTitle} is ready to watch.`);
      setActivePlayerCourseId(enrollment.courseId);
      navigateTo('learning');
    } else {
      notify(
        'success',
        'TrxID submitted for verification',
        `Reference ${enrollment.trxId} is pending admin approval.`
      );
      navigateTo('learning');
    }
  };

  if (view === 'admin') {
    return (
      <>
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
        <AdminDashboard
          isAdminAuthed={isAdminAuthed}
          courses={courses}
          enrollments={enrollments}
          settings={settings}
          onExitAdmin={() => navigateTo('catalog')}
          onNotify={notify}
        />
      </>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Top Announcement Bar (Live-controlled from Admin Panel) */}
      {settings.announcementVisible && !noticeDismissed && (
        <div className="bg-[#1E3A8A] text-white text-xs py-2 px-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <p className="font-medium leading-snug">{settings.announcementText}</p>
            <button
              type="button"
              onClick={() => setNoticeDismissed(true)}
              aria-label="Dismiss announcement"
              className="text-white/80 hover:text-white p-0.5 shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Sticky 3-Zone Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark & Logo */}
          <button
            type="button"
            onClick={() => {
              setActivePlayerCourseId(null);
              navigateTo('catalog');
            }}
            className="text-left whitespace-nowrap shrink-0"
          >
            <BrandLogo settings={settings} />
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <button
              type="button"
              onClick={() => navigateTo('catalog', 'course-catalog')}
              className={`hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                view === 'catalog'
                  ? 'text-[#0F172A] border-[#1E3A8A]'
                  : 'border-transparent'
              }`}
            >
              Courses
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePlayerCourseId(null);
                navigateTo('learning');
              }}
              className={`hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                view === 'learning'
                  ? 'text-[#0F172A] border-[#1E3A8A]'
                  : 'border-transparent'
              }`}
            >
              My Learning
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePlayerCourseId(null);
                navigateTo('profile');
              }}
              className={`hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                view === 'profile'
                  ? 'text-[#0F172A] border-[#1E3A8A]'
                  : 'border-transparent'
              }`}
            >
              My Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setVerifyCertCode('');
                setVerifyCertOpen(true);
              }}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent"
            >
              Verify Certificate
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent"
            >
              Admin Panel
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  <span className="max-w-[130px] truncate">{currentUser.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#475569]" />
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-lg py-1.5 shadow-sm z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePlayerCourseId(null);
                        navigateTo('profile');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      My Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePlayerCourseId(null);
                        navigateTo('learning');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      My Learning
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await dataService.logoutStudent();
                        setProfileMenuOpen(false);
                        setActivePlayerCourseId(null);
                        notify('info', 'Signed out');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingEnrollCourse(null);
                  setAuthContextMsg(undefined);
                  setAuthModalOpen(true);
                }}
                className="hidden md:inline-flex px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 text-[#0F172A] border border-slate-200 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => navigateTo('catalog', 'course-catalog')}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-[#F8FAFC]"
            >
              Courses
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePlayerCourseId(null);
                navigateTo('learning');
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-[#F8FAFC]"
            >
              My Learning
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePlayerCourseId(null);
                navigateTo('profile');
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-[#F8FAFC]"
            >
              My Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setVerifyCertCode('');
                setVerifyCertOpen(true);
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-[#F8FAFC]"
            >
              Verify Certificate
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#475569] rounded-lg hover:bg-[#F8FAFC]"
            >
              Admin Panel
            </button>
            <div className="pt-2 border-t border-slate-200">
              {currentUser ? (
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {currentUser.name}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await dataService.logoutStudent();
                      setMobileMenuOpen(false);
                      notify('info', 'Signed out');
                    }}
                    className="text-xs font-semibold text-[#DC2626]"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg"
                >
                  Sign In / Create Account
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {view === 'learning' ? (
          <MyLearningView
            user={currentUser}
            courses={courses}
            enrollments={enrollments}
            activeCourseId={activePlayerCourseId}
            onSelectCourse={setActivePlayerCourseId}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBrowseCatalog={() => navigateTo('catalog', 'course-catalog')}
            onNotify={notify}
            onOpenVerifyCert={(code) => {
              setVerifyCertCode(code);
              setVerifyCertOpen(true);
            }}
          />
        ) : view === 'profile' ? (
          <MyProfileView
            user={currentUser}
            courses={courses}
            enrollments={enrollments}
            reviews={reviews}
            favoriteCourseIds={favoriteCourseIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenCourseDetails={(course) => setDetailsCourse(course)}
            onOpenPlayer={handleOpenPlayer}
            onOpenVerifyCert={(code) => {
              setVerifyCertCode(code);
              setVerifyCertOpen(true);
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBrowseCatalog={() => navigateTo('catalog', 'course-catalog')}
            onUserUpdated={(updated) => setCurrentUser(updated)}
            onNotify={notify}
          />
        ) : (
          <>
            {/* Asymmetric 2-Column Hero Section with Architectural SaaS Grid */}
            <section className="relative overflow-hidden border-b border-slate-200 bg-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 saas-grid-bg [mask-image:radial-gradient(ellipse_at_top,black_40%,transparent_85%)]"
              />
              <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-7 flex flex-col justify-center space-y-6"
                >
                  <div className="space-y-4">
                    <p
                      className="text-xs font-semibold"
                      style={{ color: settings.primaryColor || '#1E3A8A' }}
                    >
                      {settings.heroBadge}
                    </p>
                    <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#0F172A] tracking-tight leading-[1.15] text-balance max-w-2xl">
                      {settings.heroHeadline}
                    </h1>
                    <p className="text-base text-[#475569] leading-relaxed max-w-xl">
                      {settings.heroSubheadline}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href="#course-catalog"
                      style={{ backgroundColor: settings.primaryColor || '#1E3A8A' }}
                      className="px-5 py-3 text-sm font-semibold text-white hover:opacity-95 rounded-lg transition-opacity whitespace-nowrap"
                    >
                      {settings.heroPrimaryCta}
                    </a>
                    <button
                      type="button"
                      onClick={() => navigateTo('learning')}
                      className="px-5 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                    >
                      {settings.heroSecondaryCta}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfflineFeeModalOpen(true)}
                      className="px-4 py-3 text-sm font-semibold text-[#1E3A8A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Offline Batch Fee
                    </button>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#475569] tabular-nums">
                    <span>
                      <strong className="text-[#0F172A] font-semibold">
                        {settings.heroMetric1Value}
                      </strong>{' '}
                      {settings.heroMetric1Label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#0F172A] font-semibold">
                        {settings.heroMetric2Value}
                      </strong>{' '}
                      {settings.heroMetric2Label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#0F172A] font-semibold">
                        {settings.heroMetric3Value}
                      </strong>{' '}
                      {settings.heroMetric3Label}
                    </span>
                  </div>
                </motion.div>

                {/* Right: Interactive Course Curriculum & Progress Preview Card */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-5 flex flex-col justify-center"
                >
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                      <div>
                        <span className="text-xs font-medium text-[#1E3A8A]">
                          Interactive Curriculum Preview
                        </span>
                        <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
                          {settings.heroPreviewCourseTitle}
                        </h2>
                        <p className="text-xs text-[#475569] mt-0.5">
                          {settings.heroPreviewInstructor}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#0F172A] tabular-nums shrink-0">
                        {Math.round((heroPreviewDone.length / 3) * 100)}%
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-[#475569] mb-1.5">
                        <span>Module 01 Progress</span>
                        <span className="font-mono tabular-nums">
                          {heroPreviewDone.length} / 3 Lessons
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-[#1E3A8A]"
                          initial={false}
                          animate={{ width: `${Math.round((heroPreviewDone.length / 3) * 100)}%` }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white overflow-hidden">
                      {[
                        {
                          id: 'p-1',
                          title: '1.1 Limits & Geometric Derivatives',
                          duration: '38:20',
                        },
                        {
                          id: 'p-2',
                          title: '1.2 Definite Integrals & Board CQ Set',
                          duration: '44:05',
                        },
                        {
                          id: 'p-3',
                          title: '2.1 Rotational Dynamics & Torque',
                          duration: '39:45',
                        },
                      ].map((item) => {
                        const isDone = heroPreviewDone.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setHeroPreviewDone((prev) =>
                                prev.includes(item.id)
                                  ? prev.filter((x) => x !== item.id)
                                  : [...prev, item.id]
                              )
                            }
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isDone ? (
                                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                              ) : item.id === 'p-2' ? (
                                <PlayCircle className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                              )}
                              <span
                                className={`text-xs truncate ${
                                  isDone
                                    ? 'font-medium text-[#0F172A]'
                                    : 'font-medium text-[#475569]'
                                }`}
                              >
                                {item.title}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-[#475569] tabular-nums shrink-0">
                              {item.duration}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </div>
            </section>

            {/* Course Catalog Section */}
            <section id="course-catalog" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
                <div>
                  <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
                    {settings.catalogTitle}
                  </h2>
                  <p className="text-sm text-[#475569] mt-1">{settings.catalogSubtitle}</p>
                </div>

                {/* Live Search Input */}
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search courses or instructors..."
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              {/* Interactive Segmented Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  {FILTER_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === category
                          ? 'text-[#0F172A]'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {selectedCategory === category && (
                        <motion.span
                          layoutId="catalog-category-tab"
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                        />
                      )}
                      <span className="relative z-10">{category}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Course Grid */}
              {filteredCourses.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <p className="text-sm font-semibold text-[#0F172A]">No matching courses found</p>
                  <p className="text-xs text-[#475569] mt-1">
                    Try clearing your search term or switching back to All categories.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="mt-4 px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-slate-200 rounded-lg hover:border-slate-300"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCourses.map((course) => {
                    const totalLessons = countCourseLessons(course);
                    const enrollment = getUserEnrollmentForCourse(course.id);
                    const ratingStats = computeCourseRatingStats(reviews, course.id);
                    const isApproved = enrollment?.status === 'Approved';
                    const isPending = enrollment?.status === 'Pending';

                    return (
                      <motion.article
                        key={course.id}
                        layout
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="group bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm rounded-xl overflow-hidden flex flex-col transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailsCourse(course)}
                          className="text-left focus:outline-none"
                        >
                          <CourseThumbnail
                            src={course.thumbnailUrl}
                            alt={course.title}
                            category={course.category}
                          />
                        </button>

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-2.5">
                            {/* Clean Unboxed Metadata + Favorite Toggle */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs text-[#475569] tabular-nums min-w-0">
                                <span className="font-semibold text-[#1E3A8A]">
                                  {course.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{totalLessons} Lessons</span>
                                <span aria-hidden="true">·</span>
                                <span>{course.durationLabel}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleFavorite(course.id)}
                                aria-label={
                                  favoriteCourseIds.includes(course.id)
                                    ? `Remove ${course.title} from favorites`
                                    : `Save ${course.title} to favorites`
                                }
                                className={`p-1 rounded-md transition-colors shrink-0 ${
                                  favoriteCourseIds.includes(course.id)
                                    ? 'text-[#1E3A8A]'
                                    : 'text-slate-400 hover:text-[#0F172A]'
                                }`}
                              >
                                <Bookmark
                                  className="w-4 h-4"
                                  fill={
                                    favoriteCourseIds.includes(course.id) ? 'currentColor' : 'none'
                                  }
                                />
                              </button>
                            </div>

                            <h3 className="text-base font-bold text-[#0F172A] leading-snug">
                              <button
                                type="button"
                                onClick={() => setDetailsCourse(course)}
                                className="text-left hover:text-[#1E3A8A] transition-colors"
                              >
                                {course.title}
                              </button>
                            </h3>

                            <p className="text-xs text-[#475569]">
                              {course.instructorName} · {course.instructorRole}
                            </p>

                            <button
                              type="button"
                              onClick={() => setDetailsCourse(course)}
                              className="inline-flex items-center gap-1.5 text-xs tabular-nums text-left hover:opacity-80 transition-opacity"
                            >
                              <Star
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  ratingStats.count > 0
                                    ? 'text-[#D97706] fill-[#D97706]'
                                    : 'text-slate-300'
                                }`}
                              />
                              {ratingStats.count > 0 ? (
                                <>
                                  <span className="font-mono font-semibold text-[#0F172A]">
                                    {ratingStats.average.toFixed(1)}
                                  </span>
                                  <span className="text-[#475569]">
                                    ({ratingStats.count}{' '}
                                    {ratingStats.count === 1 ? 'review' : 'reviews'})
                                  </span>
                                </>
                              ) : (
                                <span className="text-[#475569]">No reviews yet</span>
                              )}
                            </button>
                          </div>

                          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                            <div>
                              <span className="text-lg font-bold text-[#0F172A] font-mono tabular-nums">
                                {formatBdt(course.priceBdt)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailsCourse(course)}
                                className="px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                              >
                                Syllabus
                              </button>

                              {isApproved ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPlayer(course)}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  Continue Learning
                                </button>
                              ) : isPending ? (
                                <button
                                  type="button"
                                  onClick={() => navigateTo('learning')}
                                  className="px-3.5 py-2 text-xs font-semibold text-[#D97706] bg-amber-50 border border-amber-200 rounded-lg whitespace-nowrap"
                                >
                                  Pending Approval
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleStartEnroll(course)}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
                                >
                                  {course.priceBdt === 0 ? 'Enroll Free' : 'Enroll Now'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[#475569]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <BrandLogo settings={settings} compact />
              <span aria-hidden="true">·</span>
              <span>{settings.footerText}</span>
            </div>
            <p className="text-[11px] text-[#475569] font-mono">
              {settings.supportEmail} · {settings.supportPhone} · {settings.officeAddress}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTo('catalog', 'course-catalog')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Courses
            </button>
            <button
              type="button"
              onClick={() => navigateTo('learning')}
              className="hover:text-[#0F172A] transition-colors"
            >
              My Learning
            </button>
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="hover:text-[#0F172A] transition-colors"
            >
              My Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setVerifyCertCode('');
                setVerifyCertOpen(true);
              }}
              className="hover:text-[#0F172A] transition-colors"
            >
              Verify Certificate
            </button>
            <button
              type="button"
              onClick={() => setOfflineFeeModalOpen(true)}
              className="hover:text-[#0F172A] transition-colors"
            >
              Offline Batch Fee
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CourseDetailsModal
        course={detailsCourse}
        enrollment={detailsCourse ? getUserEnrollmentForCourse(detailsCourse.id) : undefined}
        user={currentUser}
        isAdmin={isAdminAuthed}
        reviews={reviews}
        onClose={() => setDetailsCourse(null)}
        onEnroll={handleStartEnroll}
        onOpenPlayer={handleOpenPlayer}
        onOpenAuth={(msg) => {
          setPendingReviewCourse(detailsCourse);
          setDetailsCourse(null);
          setPendingEnrollCourse(null);
          setAuthContextMsg(msg);
          setAuthModalOpen(true);
        }}
        onNotify={notify}
      />

      <AuthModal
        isOpen={authModalOpen}
        siteName={settings.siteName}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingEnrollCourse(null);
          setPendingReviewCourse(null);
          setAuthContextMsg(undefined);
        }}
        onSuccess={handleAuthSuccess}
        contextMessage={authContextMsg}
      />

      <CheckoutModal
        course={checkoutCourse}
        user={currentUser}
        settings={settings}
        onClose={() => setCheckoutCourse(null)}
        onSubmitted={handleEnrollmentSubmitted}
        onNotify={notify}
      />

      <CertificateVerifyModal
        isOpen={verifyCertOpen}
        settings={settings}
        onClose={() => setVerifyCertOpen(false)}
        initialCode={verifyCertCode}
      />

      <OfflineFeeModal
        isOpen={offlineFeeModalOpen}
        settings={settings}
        onClose={() => setOfflineFeeModalOpen(false)}
        onNotify={notify}
      />
      </div>
    </MotionConfig>
  );
}
