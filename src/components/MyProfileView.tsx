import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeCourseRatingStats,
  countCourseLessons,
  dataService,
  formatBdt,
} from '../services/dataService';
import { Course, CourseReview, Enrollment, UserAccount } from '../types/edtech';
import { CourseThumbnail } from './CourseThumbnail';

interface MyProfileViewProps {
  user: UserAccount | null;
  courses: Course[];
  enrollments: Enrollment[];
  reviews: CourseReview[];
  favoriteCourseIds: string[];
  onToggleFavorite: (courseId: string) => void;
  onOpenCourseDetails: (course: Course) => void;
  onOpenPlayer: (course: Course) => void;
  onOpenVerifyCert: (code: string) => void;
  onOpenAuth: () => void;
  onBrowseCatalog: () => void;
  onUserUpdated: (user: UserAccount) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function MyProfileView({
  user,
  courses,
  enrollments,
  reviews,
  favoriteCourseIds,
  onToggleFavorite,
  onOpenCourseDetails,
  onOpenPlayer,
  onOpenVerifyCert,
  onOpenAuth,
  onBrowseCatalog,
  onUserUpdated,
  onNotify,
}: MyProfileViewProps) {
  const [name, setName] = useState(user?.name || '');
  const [contact, setContact] = useState(user?.contact || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setContact(user.contact);
    }
  }, [user]);

  const userEnrollments = useMemo(() => {
    if (!user) return [];
    return enrollments.filter((e) => e.userId === user.id);
  }, [enrollments, user]);

  const approvedEnrollments = useMemo(
    () => userEnrollments.filter((e) => e.status === 'Approved'),
    [userEnrollments]
  );

  const certificateRecords = useMemo(() => {
    if (!user) return { earned: [], inProgress: [] };

    const earned: Array<{
      enrollment: Enrollment;
      course: Course;
      totalLessons: number;
    }> = [];
    const inProgress: Array<{
      enrollment: Enrollment;
      course: Course;
      completedCount: number;
      totalLessons: number;
      pct: number;
    }> = [];

    approvedEnrollments.forEach((enrollment) => {
      const course = courses.find((c) => c.id === enrollment.courseId);
      if (!course) return;
      const totalLessons = countCourseLessons(course);
      const completedIds = dataService.getUserCourseProgress(user.id, course.id);
      const validCompleted = course.modules
        .flatMap((m) => m.lessons)
        .filter((l) => completedIds.includes(l.id)).length;
      const pct = totalLessons > 0 ? Math.round((validCompleted / totalLessons) * 100) : 0;

      if (totalLessons > 0 && validCompleted >= totalLessons && enrollment.certificateCode) {
        earned.push({ enrollment, course, totalLessons });
      } else {
        inProgress.push({
          enrollment,
          course,
          completedCount: validCompleted,
          totalLessons,
          pct,
        });
      }
    });

    return { earned, inProgress };
  }, [approvedEnrollments, courses, user]);

  const favoriteCourses = useMemo(
    () => courses.filter((c) => favoriteCourseIds.includes(c.id)),
    [courses, favoriteCourseIds]
  );

  if (!user) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <div className="w-10 h-10 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center mx-auto mb-3">
            <User className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Student Profile</h1>
          <p className="text-sm text-[#475569] mt-2 leading-relaxed">
            Sign in to view your earned certificates, manage favorite courses, and update your
            account credentials.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
            >
              Sign In to Continue
            </button>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors"
            >
              Browse Course Catalog
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (newPassword && newPassword !== confirmPassword) {
      setFormError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const updated = await dataService.updateStudentProfile({
        userId: user.id,
        name,
        contact,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      onUserUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify(
        'success',
        'Profile credentials updated',
        newPassword
          ? 'Your profile details and password have been saved.'
          : 'Your account details have been updated.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update account credentials.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8"
    >
      {/* Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#1E3A8A]">Student Account</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">{user.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] mt-1.5">
            <span className="font-mono text-[#0F172A]">{user.contact}</span>
            <span aria-hidden="true">·</span>
            <span>
              Member since{' '}
              {new Date(user.createdAt).toLocaleDateString('en-GB', {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          Browse Courses
        </button>
      </div>

      {/* 3-Card Metric Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#475569]">Total Certificates Earned</p>
            <p className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
              {certificateRecords.earned.length}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/70 text-[#059669] flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#475569]">Favorite Courses</p>
            <p className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
              {favoriteCourses.length}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center shrink-0">
            <Bookmark className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#475569]">Active Enrolled Courses</p>
            <p className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
              {approvedEnrollments.length}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0F172A] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Certificates + Favorite Courses */}
        <div className="lg:col-span-7 space-y-8">
          {/* Certificates Earned */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Certificates Earned</h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Issued automatically once all lessons in an approved course are marked completed.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-[#059669] tabular-nums shrink-0">
                {certificateRecords.earned.length} Verified
              </span>
            </div>

            {certificateRecords.earned.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-[#0F172A]">
                  No completed certificates yet
                </p>
                <p className="text-xs text-[#475569] max-w-md mx-auto">
                  Complete 100% of lessons in any approved course to unlock your verifiable{' '}
                  {dataService.getSettingsSync().siteName} certificate ID.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {certificateRecords.earned.map(({ enrollment, course, totalLessons }) => (
                  <div
                    key={enrollment.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#059669] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Completed ({totalLessons}/{totalLessons} Lessons)</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A] truncate">
                        {course.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                        <span>
                          Certificate ID:{' '}
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {enrollment.certificateCode}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{course.instructorName}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenVerifyCert(enrollment.certificateCode!)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#F8FAFC] border border-slate-200 hover:border-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                    >
                      Verify Record
                    </button>
                  </div>
                ))}
              </div>
            )}

            {certificateRecords.inProgress.length > 0 && (
              <div className="border-t border-slate-200 bg-[#F8FAFC] px-5 py-4 space-y-3">
                <p className="text-xs font-semibold text-[#475569]">In Progress Towards Certificate</p>
                <div className="space-y-2.5">
                  {certificateRecords.inProgress.map(
                    ({ enrollment, course, completedCount, totalLessons, pct }) => (
                      <div
                        key={enrollment.id}
                        className="flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-medium text-[#0F172A] truncate">
                              {course.title}
                            </span>
                            <span className="font-mono text-[#475569] tabular-nums shrink-0">
                              {completedCount}/{totalLessons} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1E3A8A] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(course)}
                          className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                        >
                          Resume
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Favorite Courses */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Favorite Courses</h2>
                <p className="text-xs text-[#475569]">
                  Saved tracks for quick comparison and enrollment.
                </p>
              </div>
              <span className="text-xs font-mono text-[#475569] tabular-nums">
                {favoriteCourses.length} Saved
              </span>
            </div>

            {favoriteCourses.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm font-semibold text-[#0F172A]">No favorite courses saved</p>
                <p className="text-xs text-[#475569] mt-1">
                  Click the bookmark icon on any course card in the catalog to save it here.
                </p>
                <button
                  type="button"
                  onClick={onBrowseCatalog}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-slate-200 hover:border-slate-300 rounded-lg transition-colors"
                >
                  Explore Course Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {favoriteCourses.map((course) => {
                  const totalLessons = countCourseLessons(course);
                  const isApproved = approvedEnrollments.some((e) => e.courseId === course.id);
                  const ratingStats = computeCourseRatingStats(reviews, course.id);

                  return (
                    <article
                      key={course.id}
                      className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl overflow-hidden flex flex-col transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenCourseDetails(course)}
                        className="text-left focus:outline-none"
                      >
                        <CourseThumbnail
                          src={course.thumbnailUrl}
                          alt={course.title}
                          category={course.category}
                        />
                      </button>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs text-[#475569] tabular-nums">
                            <span className="font-semibold text-[#1E3A8A]">{course.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{totalLessons} Lessons</span>
                            {ratingStats.count > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Star className="w-3 h-3 text-[#D97706] fill-[#D97706]" />
                                  <span className="font-mono font-semibold text-[#0F172A]">
                                    {ratingStats.average.toFixed(1)}
                                  </span>
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-[#0F172A] leading-snug">
                            <button
                              type="button"
                              onClick={() => onOpenCourseDetails(course)}
                              className="text-left hover:text-[#1E3A8A] transition-colors"
                            >
                              {course.title}
                            </button>
                          </h3>
                          <p className="text-xs text-[#475569]">{course.instructorName}</p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-sm font-bold font-mono text-[#0F172A] tabular-nums">
                            {formatBdt(course.priceBdt)}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(course.id)}
                              aria-label={`Remove ${course.title} from favorites`}
                              className="p-2 text-slate-400 hover:text-[#DC2626] border border-slate-200 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                isApproved ? onOpenPlayer(course) : onOpenCourseDetails(course)
                              }
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
                            >
                              {isApproved ? 'Open Player' : 'View Syllabus'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Account & Credentials Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A]">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Account Settings</span>
                </div>
                <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
                  Update Credentials
                </h2>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Email or Mobile Number
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
                  required
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-[#0F172A]">Change Password (Optional)</h3>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  Leave blank to keep your existing password unchanged.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Confirm New
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex items-start gap-2 text-xs text-[#475569] bg-[#F8FAFC] border border-slate-200 rounded-lg p-3">
              <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              <span>
                Your name and contact details sync automatically with your enrolled courses and
                certificate verification records.
              </span>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving Credentials...' : 'Save Account Changes'}
            </button>
          </form>
        </div>
      </div>
    </motion.section>
  );
}
