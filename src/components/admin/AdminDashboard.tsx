import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Check,
  CheckSquare,
  Copy,
  CreditCard,
  Download,
  Edit3,
  HelpCircle,
  Lock,
  LogOut,
  Plus,
  Search,
  Settings,
  Square,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  countCourseLessons,
  dataService,
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASS,
  exportCsv,
  formatBdt,
} from '../../services/dataService';
import {
  Course,
  CourseCategory,
  DiscountType,
  Enrollment,
  EnrollmentStatus,
  PaymentMethod,
  SiteSettings,
  UserAccount,
} from '../../types/edtech';
import { BrandLogo } from '../BrandLogo';
import { StatusLabel } from '../StatusLabel';
import { CourseBuilderModal } from './CourseBuilderModal';
import { OfflineTuitionPanel } from './OfflineTuitionPanel';
import { SiteSettingsPanel } from './SiteSettingsPanel';
import { StudentInspectorModal } from './StudentInspectorModal';

type AdminTab =
  | 'analytics'
  | 'courses'
  | 'payments'
  | 'offline'
  | 'students'
  | 'coupons'
  | 'settings';

interface AdminDashboardProps {
  isAdminAuthed: boolean;
  courses: Course[];
  enrollments: Enrollment[];
  settings: SiteSettings;
  onExitAdmin: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AdminDashboard({
  isAdminAuthed,
  courses,
  enrollments,
  settings,
  onExitAdmin,
  onNotify,
}: AdminDashboardProps) {
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [, setSyncTick] = useState(0);
  useEffect(() => {
    return dataService.subscribe(() => setSyncTick((t) => t + 1));
  }, []);

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');

  // Payments tab filters & bulk selection
  const [paymentFilter, setPaymentFilter] = useState<'All' | EnrollmentStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [selectedEnrollmentIds, setSelectedEnrollmentIds] = useState<string[]>([]);

  // Course builder & delete state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Student directory & inspector
  const [studentSearch, setStudentSearch] = useState('');
  const [inspectingStudent, setInspectingStudent] = useState<UserAccount | null>(null);

  // Coupon builder state
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<DiscountType>('percent');
  const [couponValue, setCouponValue] = useState('15');
  const [couponMaxUses, setCouponMaxUses] = useState('50');
  const [couponNote, setCouponNote] = useState('');

  const users = dataService.getUsersSync();
  const coupons = dataService.getCouponsSync();
  const auditLogs = dataService.getAuditLogsSync();
  const pendingOfflineCount = dataService
    .getOfflinePaymentsSync()
    .filter((p) => p.status === 'Pending').length;

  const handleTabSwitch = (tab: AdminTab) => {
    setActiveTab(tab);
    setSelectedEnrollmentIds([]);
  };

  // Analytics KPIs & breakdowns
  const metrics = useMemo(() => {
    const approvedEnrollments = enrollments.filter((e) => e.status === 'Approved');
    const totalRevenue = approvedEnrollments.reduce((sum, e) => sum + e.amountBdt, 0);
    const activeStudents = new Set(approvedEnrollments.map((e) => e.userId)).size;
    const publishedCourses = courses.filter((c) => c.published).length;
    const pendingApprovals = enrollments.filter((e) => e.status === 'Pending').length;

    const categories: CourseCategory[] = ['Web & Tech', 'Academic', 'Admission', 'Language'];
    const revenueByCategory = categories.map((cat) => {
      const catCourseIds = new Set(courses.filter((c) => c.category === cat).map((c) => c.id));
      const revenue = approvedEnrollments
        .filter((e) => catCourseIds.has(e.courseId))
        .reduce((sum, e) => sum + e.amountBdt, 0);
      const count = approvedEnrollments.filter((e) => catCourseIds.has(e.courseId)).length;
      return { category: cat, revenue, count };
    });

    const methods: PaymentMethod[] = ['bKash', 'Nagad', 'Rocket', 'Free'];
    const channelBreakdown = methods.map((method) => {
      const matching = approvedEnrollments.filter((e) => e.paymentMethod === method);
      return {
        method,
        count: matching.length,
        revenue: matching.reduce((sum, e) => sum + e.amountBdt, 0),
      };
    });

    return {
      totalRevenue,
      activeStudents,
      publishedCourses,
      pendingApprovals,
      revenueByCategory,
      channelBreakdown,
    };
  }, [courses, enrollments]);

  const pendingEnrollments = useMemo(
    () => enrollments.filter((e) => e.status === 'Pending'),
    [enrollments]
  );

  const filteredEnrollments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return enrollments.filter((e) => {
      const matchesStatus = paymentFilter === 'All' || e.status === paymentFilter;
      const matchesMethod = methodFilter === 'All' || e.paymentMethod === methodFilter;
      const matchesQuery =
        !q ||
        e.studentName.toLowerCase().includes(q) ||
        e.studentContact.toLowerCase().includes(q) ||
        e.trxId.toLowerCase().includes(q) ||
        e.courseTitle.toLowerCase().includes(q) ||
        (e.couponCode && e.couponCode.toLowerCase().includes(q));
      return matchesStatus && matchesMethod && matchesQuery;
    });
  }, [enrollments, paymentFilter, methodFilter, paymentSearch]);

  const studentRows = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return users
      .map((u) => {
        const userEnrs = enrollments.filter((e) => e.userId === u.id);
        const approved = userEnrs.filter((e) => e.status === 'Approved');
        const totalSpend = approved.reduce((sum, e) => sum + e.amountBdt, 0);

        let sumPct = 0;
        let certsEarned = 0;
        approved.forEach((enr) => {
          const course = courses.find((c) => c.id === enr.courseId);
          if (!course) return;
          const total = countCourseLessons(course);
          const done = dataService.getUserCourseProgress(u.id, course.id).length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          sumPct += pct;
          if (total > 0 && done >= total && enr.certificateCode) {
            certsEarned += 1;
          }
        });

        const avgCompletion = approved.length > 0 ? Math.round(sumPct / approved.length) : 0;

        return {
          user: u,
          approvedCount: approved.length,
          pendingCount: userEnrs.filter((e) => e.status === 'Pending').length,
          avgCompletion,
          certsEarned,
          totalSpend,
        };
      })
      .filter(
        (row) =>
          !q ||
          row.user.name.toLowerCase().includes(q) ||
          row.user.contact.toLowerCase().includes(q)
      );
  }, [courses, enrollments, studentSearch, users]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      await dataService.loginAdmin(adminEmail, adminPass);
      onNotify('success', 'Admin session unlocked');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setAuthError('');
    setLoggingIn(true);
    try {
      await dataService.loginAdminWithGoogle();
      onNotify('success', 'Cloud Admin unlocked via Firebase Google Auth');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Admin sign-in failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleEnrollmentDecision = async (id: string, status: EnrollmentStatus) => {
    const updated = await dataService.updateEnrollmentStatus(id, status);
    if (updated) {
      setSelectedEnrollmentIds((prev) => prev.filter((item) => item !== id));
      onNotify(
        status === 'Approved' ? 'success' : 'info',
        status === 'Approved' ? 'Enrollment approved' : 'Enrollment rejected',
        `${updated.studentName} (${updated.trxId})`
      );
    }
  };

  const handleBulkDecision = async (status: EnrollmentStatus) => {
    const count = await dataService.bulkUpdateEnrollmentStatus(selectedEnrollmentIds, status);
    setSelectedEnrollmentIds([]);
    if (count > 0) {
      onNotify(
        status === 'Approved' ? 'success' : 'info',
        `Batch ${status.toLowerCase()}`,
        `${count} enrollment records updated.`
      );
    }
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredEnrollments.map((e) => e.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedEnrollmentIds.includes(id));
    setSelectedEnrollmentIds(allSelected ? [] : visibleIds);
  };

  const toggleRowSelect = (id: string) => {
    setSelectedEnrollmentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveCourse = async (course: Course) => {
    await dataService.saveCourse(course);
    setBuilderOpen(false);
    setEditingCourse(null);
    onNotify('success', 'Course saved', course.title);
  };

  const handleDuplicateCourse = async (course: Course) => {
    const cloned = await dataService.duplicateCourse(course.id);
    if (cloned) {
      onNotify('success', 'Course duplicated as Draft', cloned.title);
    }
  };

  const handleTogglePublish = async (course: Course) => {
    const updated = await dataService.toggleCoursePublished(course.id);
    if (updated) {
      onNotify(
        'info',
        updated.published ? 'Course published' : 'Course moved to draft',
        updated.title
      );
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    await dataService.deleteCourse(courseId);
    setConfirmDeleteId(null);
    onNotify('info', 'Course deleted');
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase();
    const numericValue = Number(couponValue);
    if (cleanCode.length < 3) {
      onNotify('error', 'Coupon code must be at least 3 characters');
      return;
    }
    if (!numericValue || numericValue <= 0) {
      onNotify('error', 'Enter a valid positive discount value');
      return;
    }
    if (couponType === 'percent' && numericValue > 100) {
      onNotify('error', 'Percentage discount cannot exceed 100%');
      return;
    }

    await dataService.saveCoupon({
      id: `cpn-${Date.now()}`,
      code: cleanCode,
      discountType: couponType,
      value: numericValue,
      active: true,
      usageCount: 0,
      maxUses: Number(couponMaxUses) > 0 ? Number(couponMaxUses) : undefined,
      note: couponNote.trim() || 'Promotional course discount',
      createdAt: new Date().toISOString(),
    });

    setCouponCode('');
    setCouponNote('');
    onNotify('success', 'Promo coupon created', `${cleanCode} is now active at checkout.`);
  };

  const handleExportEnrollmentsCsv = (list: Enrollment[]) => {
    exportCsv(
      'pathshala-pro-enrollments.csv',
      [
        'Enrollment ID',
        'Student Name',
        'Contact',
        'Course',
        'Method',
        'Sender',
        'TrxID',
        'Coupon',
        'Amount (BDT)',
        'Status',
        'Created At',
      ],
      list.map((e) => [
        e.id,
        e.studentName,
        e.studentContact,
        e.courseTitle,
        e.paymentMethod,
        e.senderNumber,
        e.trxId,
        e.couponCode || '—',
        e.amountBdt,
        e.status,
        e.createdAt,
      ])
    );
    onNotify('info', 'CSV exported', `${list.length} enrollment records downloaded.`);
  };

  const handleExportStudentsCsv = () => {
    exportCsv(
      'pathshala-pro-students.csv',
      [
        'Student ID',
        'Full Name',
        'Contact',
        'Approved Courses',
        'Avg Completion (%)',
        'Certificates',
        'Total Spend (BDT)',
        'Joined At',
      ],
      studentRows.map((r) => [
        r.user.id,
        r.user.name,
        r.user.contact,
        r.approvedCount,
        r.avgCompletion,
        r.certsEarned,
        r.totalSpend,
        r.user.createdAt,
      ])
    );
    onNotify('info', 'Student directory CSV downloaded');
  };

  // Admin Login Gate
  if (!isAdminAuthed) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Student Portal</span>
            </button>
            <div className="relative group">
              <button
                type="button"
                aria-label="View demo admin credentials"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A]"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Demo Credentials</span>
              </button>
              <div className="hidden group-hover:block group-focus-within:block absolute right-0 top-6 z-10 w-60 bg-slate-900 text-white text-xs rounded-lg p-3 shadow-sm">
                <p className="font-semibold mb-1">Testing Access</p>
                <p className="font-mono text-slate-200">Email: {DEMO_ADMIN_EMAIL}</p>
                <p className="font-mono text-slate-200">Pass: {DEMO_ADMIN_PASS}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-[#0F172A]">{settings.siteName} Admin</h1>
          </div>
          <p className="text-sm text-[#475569] mb-5">
            Sign in with your verified Google Admin account for live Firestore sync, or use demo
            credentials below.
          </p>

          <button
            type="button"
            onClick={handleGoogleAdminLogin}
            disabled={loggingIn}
            className="w-full mb-4 py-2.5 px-4 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 hover:bg-[#F8FAFC] rounded-lg transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Sign in with Google (Firebase Cloud Admin)</span>
          </button>

          <div className="relative flex items-center justify-center mb-4">
            <span className="w-full border-t border-slate-200" />
            <span className="bg-white px-2.5 text-[11px] text-[#475569] uppercase tracking-wider shrink-0">
              or demo credentials
            </span>
            <span className="w-full border-t border-slate-200" />
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Administrator Email
              </label>
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@platform.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>

            {authError && (
              <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
            >
              {loggingIn ? 'Verifying...' : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-[#475569]">
            <span>
              Demo: <span className="font-mono text-[#0F172A]">{DEMO_ADMIN_EMAIL}</span> /{' '}
              <span className="font-mono text-[#0F172A]">{DEMO_ADMIN_PASS}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setAdminEmail(DEMO_ADMIN_EMAIL);
                setAdminPass(DEMO_ADMIN_PASS);
              }}
              className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'analytics',
      label: 'Analytics Overview',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'courses',
      label: 'Course Manager',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'payments',
      label: 'Payment Verification',
      icon: <CreditCard className="w-4 h-4" />,
      badge: metrics.pendingApprovals,
    },
    {
      id: 'offline',
      label: 'Offline Tuition',
      icon: <CalendarCheck className="w-4 h-4" />,
      badge: pendingOfflineCount,
    },
    {
      id: 'students',
      label: 'Student Directory',
      icon: <Users className="w-4 h-4" />,
      badge: users.length,
    },
    {
      id: 'coupons',
      label: 'Coupons & Discounts',
      icon: <Tag className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'Site, Logo & Branding',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const maxCategoryRevenue = Math.max(
    1,
    ...metrics.revenueByCategory.map((item) => item.revenue)
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex flex-col justify-between">
        <div>
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <BrandLogo settings={settings} suffix="Admin" compact />
            <button
              type="button"
              onClick={onExitAdmin}
              className="lg:hidden text-xs font-medium text-[#1E3A8A] whitespace-nowrap"
            >
              Student View
            </button>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSwitch(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : item.id === 'payments' || item.id === 'offline'
                          ? 'bg-amber-100 text-[#D97706]'
                          : 'bg-slate-100 text-[#475569]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Student Portal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              dataService.logoutAdmin();
              onNotify('info', 'Signed out of Admin Console');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#DC2626] rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#475569]">
            <span>Admin</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#0F172A]">
              {navItems.find((i) => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleExportEnrollmentsCsv(enrollments)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#475569]" />
              <span>Export Ledger CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCourse(null);
                setBuilderOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Course</span>
            </button>
          </div>
        </header>

        <div className="p-6 max-w-6xl space-y-6">
          {/* MODULE 1: ANALYTICS OVERVIEW */}
          {activeTab === 'analytics' && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#475569]">Total Approved Revenue</p>
                    <svg viewBox="0 0 48 16" className="w-12 h-4 text-[#059669]" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="2,13 12,10 22,11 32,6 46,2"
                      />
                    </svg>
                  </div>
                  <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums font-mono">
                    {formatBdt(metrics.totalRevenue)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#475569]">Active Enrolled Students</p>
                    <svg viewBox="0 0 48 16" className="w-12 h-4 text-[#1E3A8A]" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="2,12 14,9 24,7 36,5 46,3"
                      />
                    </svg>
                  </div>
                  <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums font-mono">
                    {metrics.activeStudents}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#475569]">Published Courses</p>
                    <svg viewBox="0 0 48 16" className="w-12 h-4 text-slate-400" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="2,10 16,10 28,6 38,6 46,4"
                      />
                    </svg>
                  </div>
                  <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums font-mono">
                    {metrics.publishedCourses} / {courses.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#475569]">Pending Payment Approvals</p>
                    <svg viewBox="0 0 48 16" className="w-12 h-4 text-[#D97706]" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="2,6 14,9 24,5 36,11 46,8"
                      />
                    </svg>
                  </div>
                  <p className="text-2xl font-bold text-[#D97706] mt-2 tabular-nums font-mono">
                    {metrics.pendingApprovals}
                  </p>
                </div>
              </motion.div>

              {/* Revenue Breakdown + Payment Channel Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Revenue by Academic Track
                      </h2>
                      <p className="text-xs text-[#475569]">
                        Approved course fees grouped by curriculum category
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[#475569] tabular-nums">
                      Total {formatBdt(metrics.totalRevenue)}
                    </span>
                  </div>

                  <div className="space-y-3.5 pt-1">
                    {metrics.revenueByCategory.map((item) => {
                      const pct = Math.round((item.revenue / maxCategoryRevenue) * 100);
                      return (
                        <div key={item.category} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#0F172A]">
                              {item.category}{' '}
                              <span className="text-[#475569] font-normal">
                                ({item.count} enrolled)
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                              {formatBdt(item.revenue)}
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1E3A8A] transition-all duration-300"
                              style={{ width: `${item.revenue > 0 ? Math.max(4, pct) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Payment Channel Breakdown
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Approved enrollments across local payment wallets
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {metrics.channelBreakdown.map((ch) => (
                      <div
                        key={ch.method}
                        className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#0F172A]">{ch.method}</span>
                          <span className="text-[#475569] ml-2 tabular-nums">
                            {ch.count} orders
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                          {formatBdt(ch.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pending Approvals Quick Queue + Audit Log */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">
                        Pending Payment Approvals
                      </h2>
                      <p className="text-xs text-[#475569]">
                        Verify student bKash / Nagad TrxID submissions to unlock course access.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('payments')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
                    >
                      Open Payment Queue
                    </button>
                  </div>

                  {pendingEnrollments.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#475569]">
                      All enrollment payments have been reviewed.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                            <th className="py-3 px-4">Student</th>
                            <th className="py-3 px-4">Course</th>
                            <th className="py-3 px-4">TrxID</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-xs">
                          {pendingEnrollments.map((enr) => (
                            <tr key={enr.id} className="hover:bg-[#F8FAFC]">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-[#0F172A]">{enr.studentName}</p>
                                <p className="text-[#475569]">{enr.paymentMethod}</p>
                              </td>
                              <td className="py-3 px-4 font-medium text-[#0F172A] max-w-[180px] truncate">
                                {enr.courseTitle}
                              </td>
                              <td className="py-3 px-4 font-mono font-semibold text-[#1E3A8A]">
                                {enr.trxId}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                                {formatBdt(enr.amountBdt)}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleEnrollmentDecision(enr.id, 'Approved')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-md transition-colors"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleEnrollmentDecision(enr.id, 'Rejected')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] bg-white border border-slate-200 hover:border-red-300 rounded-md transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Recent Audit Activity Log */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#1E3A8A]" />
                    <h2 className="text-sm font-bold text-[#0F172A]">Admin Audit Log</h2>
                  </div>
                  <div className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
                    {auditLogs.slice(0, 8).map((log) => (
                      <div key={log.id} className="px-4 py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0F172A]">{log.action}</span>
                          <span className="font-mono text-[11px] text-[#475569] tabular-nums">
                            {new Date(log.timestamp).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#1E3A8A] truncate">{log.target}</p>
                        <p className="text-[11px] text-[#475569] leading-snug">{log.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* MODULE 2: COURSE & CONTENT MANAGER */}
          {activeTab === 'courses' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Course & Curriculum Manager
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Create courses, clone batches, edit modules/lessons, or toggle catalog
                    visibility.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourse(null);
                    setBuilderOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Course</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                      <th className="py-3 px-4">Course Title</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Curriculum</th>
                      <th className="py-3 px-4 text-right">Enrolled</th>
                      <th className="py-3 px-4 text-right">Revenue</th>
                      <th className="py-3 px-4 text-right">Fee</th>
                      <th className="py-3 px-4">Visibility</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {courses.map((course) => {
                      const approvedForCourse = enrollments.filter(
                        (e) => e.courseId === course.id && e.status === 'Approved'
                      );
                      const courseRev = approvedForCourse.reduce(
                        (sum, e) => sum + e.amountBdt,
                        0
                      );

                      return (
                        <tr key={course.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#0F172A]">{course.title}</p>
                            <p className="text-[#475569] mt-0.5">{course.instructorName}</p>
                          </td>
                          <td className="py-3.5 px-4 text-[#475569] whitespace-nowrap">
                            {course.category}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#475569] tabular-nums whitespace-nowrap">
                            {course.modules.length} mod · {countCourseLessons(course)} lessons
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-[#0F172A] tabular-nums">
                            {approvedForCourse.length}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                            {formatBdt(courseRev)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                            {formatBdt(course.priceBdt)}
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(course)}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                                course.published
                                  ? 'text-[#059669] bg-emerald-50 border-emerald-200 hover:bg-emerald-100/70'
                                  : 'text-[#475569] bg-slate-100 border-slate-200 hover:bg-slate-200/70'
                              }`}
                            >
                              {course.published ? 'Published' : 'Draft'}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteId === course.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCourse(course.id)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#DC2626] rounded-md"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 text-xs text-[#475569] border border-slate-200 rounded-md"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateCourse(course)}
                                  title="Clone course as draft"
                                  aria-label={`Duplicate ${course.title}`}
                                  className="p-1.5 text-slate-500 hover:text-[#1E3A8A] border border-slate-200 rounded-md transition-colors"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCourse(course);
                                    setBuilderOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-md"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(course.id)}
                                  aria-label={`Delete ${course.title}`}
                                  className="p-1.5 text-slate-400 hover:text-[#DC2626] border border-slate-200 rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MODULE 3: ENROLLMENT & PAYMENT VERIFICATION */}
          {activeTab === 'payments' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                    {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setPaymentFilter(status)}
                        className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          paymentFilter === status
                            ? 'text-[#0F172A]'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {paymentFilter === status && (
                          <motion.span
                            layoutId="admin-payment-tab"
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                          />
                        )}
                        <span className="relative z-10">{status}</span>
                      </button>
                    ))}
                  </div>

                  <select
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value as 'All' | PaymentMethod)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="All">All Methods</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                    <option value="Free">Free / Grant</option>
                  </select>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      placeholder="Search student, TrxID, coupon..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportEnrollmentsCsv(filteredEnrollments)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Bulk Selection Toolbar */}
              {selectedEnrollmentIds.length > 0 && (
                <div className="px-5 py-2.5 bg-[#1E3A8A]/5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-[#1E3A8A] tabular-nums">
                    {selectedEnrollmentIds.length} enrollment(s) selected
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBulkDecision('Approved')}
                      className="px-3 py-1.5 font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-md transition-colors"
                    >
                      Approve Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkDecision('Rejected')}
                      className="px-3 py-1.5 font-semibold text-[#DC2626] bg-white border border-slate-200 hover:border-red-300 rounded-md transition-colors"
                    >
                      Reject Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedEnrollmentIds([])}
                      className="px-2.5 py-1.5 text-[#475569] hover:text-[#0F172A]"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {filteredEnrollments.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#475569]">
                  No enrollment records match the active filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                        <th className="py-3 px-4 w-10">
                          <button
                            type="button"
                            onClick={toggleSelectAllVisible}
                            aria-label="Select all visible enrollments"
                            className="text-slate-500 hover:text-[#0F172A]"
                          >
                            {filteredEnrollments.length > 0 &&
                            filteredEnrollments.every((e) =>
                              selectedEnrollmentIds.includes(e.id)
                            ) ? (
                              <CheckSquare className="w-4 h-4 text-[#1E3A8A]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </th>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4">Course</th>
                        <th className="py-3 px-4">Method & Sender</th>
                        <th className="py-3 px-4">TrxID</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredEnrollments.map((enr) => {
                        const checked = selectedEnrollmentIds.includes(enr.id);
                        return (
                          <tr
                            key={enr.id}
                            className={checked ? 'bg-[#1E3A8A]/[0.03]' : 'hover:bg-[#F8FAFC]'}
                          >
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => toggleRowSelect(enr.id)}
                                aria-label={`Select ${enr.studentName}`}
                                className="text-slate-400 hover:text-[#1E3A8A]"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-[#1E3A8A]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#0F172A] whitespace-nowrap">
                                {enr.studentName}
                              </p>
                              <p className="text-[#475569]">{enr.studentContact}</p>
                            </td>
                            <td className="py-3 px-4 text-[#0F172A] max-w-[200px] truncate">
                              {enr.courseTitle}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-medium text-[#0F172A]">
                                {enr.paymentMethod}
                              </span>
                              <span className="block font-mono text-[#475569]">
                                {enr.senderNumber}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-mono font-semibold text-[#1E3A8A]">
                                {enr.trxId}
                              </span>
                              {enr.couponCode && (
                                <span className="block font-mono text-[11px] text-[#059669]">
                                  Coupon: {enr.couponCode}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                              {formatBdt(enr.amountBdt)}
                            </td>
                            <td className="py-3 px-4">
                              <StatusLabel status={enr.status} />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {enr.status !== 'Approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleEnrollmentDecision(enr.id, 'Approved')}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-md transition-colors"
                                  >
                                    Approve
                                  </button>
                                )}
                                {enr.status !== 'Rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleEnrollmentDecision(enr.id, 'Rejected')}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#DC2626] bg-white border border-slate-200 hover:border-red-300 rounded-md transition-colors"
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MODULE 4: STUDENT DIRECTORY & CRM */}
          {activeTab === 'students' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Student Directory & Progress CRM
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Inspect individual student progress, certificates, and grant manual course
                    access.
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search student name or contact..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportStudentsCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {studentRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#475569]">
                  No registered students match your search.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4 text-right">Approved Courses</th>
                        <th className="py-3 px-4 text-right">Avg Completion</th>
                        <th className="py-3 px-4 text-right">Certificates</th>
                        <th className="py-3 px-4 text-right">Total Spend</th>
                        <th className="py-3 px-4 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {studentRows.map((row) => (
                        <tr key={row.user.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#0F172A]">{row.user.name}</p>
                            <p className="font-mono text-[#475569]">{row.user.contact}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#475569] tabular-nums whitespace-nowrap">
                            {new Date(row.user.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-[#0F172A] tabular-nums">
                            {row.approvedCount}
                            {row.pendingCount > 0 && (
                              <span className="text-[#D97706] ml-1">
                                (+{row.pendingCount} pending)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-[#0F172A] tabular-nums">
                            {row.avgCompletion}%
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#059669] tabular-nums">
                            {row.certsEarned}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                            {formatBdt(row.totalSpend)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectingStudent(row.user)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-slate-200 hover:border-[#1E3A8A] rounded-md transition-colors"
                            >
                              Inspect & Grant
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MODULE 5: COUPONS & DISCOUNTS MANAGER */}
          {activeTab === 'coupons' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCoupon}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Create Promo Coupon</h2>
                  <p className="text-xs text-[#475569]">
                    Active coupons can be applied by students directly inside the Checkout Modal.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Coupon Code
                    </label>
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="e.g. BUET20"
                      className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Discount Type
                    </label>
                    <select
                      value={couponType}
                      onChange={(e) => setCouponType(e.target.value as DiscountType)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    >
                      <option value="percent">Percentage (%)</option>
                      <option value="fixed">Flat Amount (৳)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {couponType === 'percent' ? 'Percent (%)' : 'Amount (৳)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={couponValue}
                      onChange={(e) => setCouponValue(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Max Uses
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={couponMaxUses}
                      onChange={(e) => setCouponMaxUses(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2 px-4 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
                    >
                      Create Coupon
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    value={couponNote}
                    onChange={(e) => setCouponNote(e.target.value)}
                    placeholder="Campaign note (e.g. Dhaka College science batch scholarship)"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-[#0F172A]">Active & Archived Coupons</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                        <th className="py-3 px-4">Code</th>
                        <th className="py-3 px-4">Discount</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4 text-right">Usage</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {coupons.map((cpn) => (
                        <tr key={cpn.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4 font-mono font-bold text-[#1E3A8A]">
                            {cpn.code}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] tabular-nums">
                            {cpn.discountType === 'percent'
                              ? `${cpn.value}% OFF`
                              : `${formatBdt(cpn.value)} OFF`}
                          </td>
                          <td className="py-3 px-4 text-[#475569]">{cpn.note}</td>
                          <td className="py-3 px-4 text-right font-mono text-[#0F172A] tabular-nums">
                            {cpn.usageCount}
                            {cpn.maxUses ? ` / ${cpn.maxUses}` : ''}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={async () => {
                                const updated = await dataService.toggleCouponActive(cpn.id);
                                if (updated) {
                                  onNotify(
                                    'info',
                                    updated.active ? 'Coupon activated' : 'Coupon paused',
                                    updated.code
                                  );
                                }
                              }}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                                cpn.active
                                  ? 'text-[#059669] bg-emerald-50 border-emerald-200'
                                  : 'text-[#475569] bg-slate-100 border-slate-200'
                              }`}
                            >
                              {cpn.active ? 'Active' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await dataService.deleteCoupon(cpn.id);
                                onNotify('info', 'Coupon removed', cpn.code);
                              }}
                              aria-label={`Delete coupon ${cpn.code}`}
                              className="p-1.5 text-slate-400 hover:text-[#DC2626] border border-slate-200 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* OFFLINE BATCH MONTHLY TUITION */}
          {activeTab === 'offline' && <OfflineTuitionPanel onNotify={onNotify} />}

          {/* SITE BRANDING, LOGO, FAVICON & CONTROLS */}
          {activeTab === 'settings' && (
            <SiteSettingsPanel settings={settings} onNotify={onNotify} />
          )}
        </div>
      </main>

      {builderOpen && (
        <CourseBuilderModal
          initialCourse={editingCourse}
          onClose={() => {
            setBuilderOpen(false);
            setEditingCourse(null);
          }}
          onSave={handleSaveCourse}
        />
      )}

      <StudentInspectorModal
        student={inspectingStudent}
        courses={courses}
        enrollments={enrollments}
        onClose={() => setInspectingStudent(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
