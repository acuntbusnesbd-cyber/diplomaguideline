import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  PlayCircle,
  Square,
} from 'lucide-react';
import {
  countCourseLessons,
  dataService,
  downloadLectureSheet,
  getYouTubeEmbedUrl,
} from '../services/dataService';
import { Course, Enrollment, Lesson, UserAccount } from '../types/edtech';
import { CourseThumbnail } from './CourseThumbnail';
import { StatusLabel } from './StatusLabel';

interface MyLearningViewProps {
  user: UserAccount | null;
  courses: Course[];
  enrollments: Enrollment[];
  activeCourseId: string | null;
  onSelectCourse: (courseId: string | null) => void;
  onOpenAuth: () => void;
  onBrowseCatalog: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onOpenVerifyCert: (code: string) => void;
}

export function MyLearningView({
  user,
  courses,
  enrollments,
  activeCourseId,
  onSelectCourse,
  onOpenAuth,
  onBrowseCatalog,
  onNotify,
  onOpenVerifyCert,
}: MyLearningViewProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [collapsedModuleIds, setCollapsedModuleIds] = useState<string[]>([]);

  const userEnrollments = useMemo(() => {
    if (!user) return [];
    return enrollments.filter((e) => e.userId === user.id);
  }, [enrollments, user]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === activeCourseId) || null,
    [courses, activeCourseId]
  );

  const activeEnrollment = useMemo(() => {
    if (!activeCourse || !user) return undefined;
    return userEnrollments.find(
      (e) => e.courseId === activeCourse.id && e.status === 'Approved'
    );
  }, [activeCourse, user, userEnrollments]);

  if (!user) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
          <h1 className="text-2xl font-bold text-[#0F172A]">My Learning Workspace</h1>
          <p className="text-sm text-[#475569] mt-2 leading-relaxed">
            Sign in with your student account to access approved courses, watch lectures, download
            PDF notes, and track module completion.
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

  // Distraction-Free 70/30 Split Course Player
  if (activeCourse && activeEnrollment) {
    const allLessons: Lesson[] = activeCourse.modules.flatMap((m) => m.lessons);
    const currentLesson =
      allLessons.find((l) => l.id === selectedLessonId) || allLessons[0] || null;
    const completedIds = dataService.getUserCourseProgress(user.id, activeCourse.id);
    const totalCount = allLessons.length;
    const completedCount = completedIds.filter((id) =>
      allLessons.some((l) => l.id === id)
    ).length;
    const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    const currentIndex = currentLesson
      ? allLessons.findIndex((l) => l.id === currentLesson.id)
      : -1;
    const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
    const nextLesson =
      currentIndex >= 0 && currentIndex < allLessons.length - 1
        ? allLessons[currentIndex + 1]
        : null;

    const handleToggleComplete = async (lessonId: string) => {
      const next = await dataService.toggleLessonCompleted(user.id, activeCourse.id, lessonId);
      const isNowDone = next.includes(lessonId);
      onNotify(
        isNowDone ? 'success' : 'info',
        isNowDone ? 'Lesson marked completed' : 'Lesson marked incomplete'
      );
    };

    const toggleModuleCollapse = (modId: string) => {
      setCollapsedModuleIds((prev) =>
        prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
      );
    };

    return (
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedLessonId(null);
                onSelectCourse(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] px-3 py-1.5 border border-slate-200 rounded-lg bg-[#F8FAFC] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All My Courses</span>
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#475569]">{activeCourse.category}</p>
              <h1 className="text-base sm:text-lg font-bold text-[#0F172A] truncate">
                {activeCourse.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="w-44 sm:w-56">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#475569]">Course Progress</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {progressPct}% ({completedCount}/{totalCount})
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1E3A8A] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {progressPct === 100 && activeEnrollment.certificateCode && (
              <button
                type="button"
                onClick={() => onOpenVerifyCert(activeEnrollment.certificateCode!)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#059669] bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100/70 transition-colors whitespace-nowrap"
              >
                <Award className="w-4 h-4" />
                <span>Certificate Ready</span>
              </button>
            )}
          </div>
        </div>

        {/* 70/30 Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 70% (8 cols of 12 ≈ 67-70%) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {currentLesson ? (
                <>
                  <div className="aspect-video w-full bg-slate-950">
                    <iframe
                      key={currentLesson.id}
                      src={getYouTubeEmbedUrl(currentLesson.videoUrl)}
                      title={currentLesson.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#475569]">
                          <span>Lesson {currentIndex + 1}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {currentLesson.duration}
                          </span>
                        </div>
                        <h2 className="text-xl font-bold text-[#0F172A]">
                          {currentLesson.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            downloadLectureSheet(currentLesson, activeCourse.title);
                            onNotify('info', 'Lecture sheet downloaded');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 text-[#1E3A8A]" />
                          <span>Lecture Sheet (PDF)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleComplete(currentLesson.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            completedIds.includes(currentLesson.id)
                              ? 'bg-[#059669] text-white border-[#059669]'
                              : 'bg-white text-[#1E3A8A] border-[#1E3A8A] hover:bg-[#1E3A8A]/5'
                          }`}
                        >
                          {completedIds.includes(currentLesson.id) ? (
                            <>
                              <CheckSquare className="w-3.5 h-3.5" />
                              <span>Completed</span>
                            </>
                          ) : (
                            <>
                              <Square className="w-3.5 h-3.5" />
                              <span>Mark Completed</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-[#475569] leading-relaxed border-t border-slate-100 pt-4">
                      {currentLesson.description}
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={!prevLesson}
                        onClick={() => prevLesson && setSelectedLessonId(prevLesson.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-[#0F172A] border border-slate-200 rounded-lg hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        Previous Lesson
                      </button>
                      <button
                        type="button"
                        disabled={!nextLesson}
                        onClick={() => nextLesson && setSelectedLessonId(nextLesson.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        Next Lesson
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-10 text-center text-sm text-[#475569]">
                  No lessons have been published in this course yet.
                </div>
              )}
            </div>
          </div>

          {/* Right 30% (4 cols of 12 ≈ 30-33%) */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Course Curriculum</h3>
              <span className="text-xs font-mono text-[#475569] tabular-nums">
                {completedCount}/{totalCount} Done
              </span>
            </div>

            <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
              {activeCourse.modules.map((mod) => {
                const isCollapsed = collapsedModuleIds.includes(mod.id);
                return (
                  <div key={mod.id}>
                    <button
                      type="button"
                      onClick={() => toggleModuleCollapse(mod.id)}
                      className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left bg-[#F8FAFC] hover:bg-slate-100/80 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#475569] shrink-0" />
                        )}
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          {mod.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#475569] tabular-nums shrink-0">
                        {mod.lessons.filter((l) => completedIds.includes(l.id)).length}/
                        {mod.lessons.length}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="divide-y divide-slate-100">
                        {mod.lessons.map((lesson) => {
                          const isActive = currentLesson?.id === lesson.id;
                          const isDone = completedIds.includes(lesson.id);

                          return (
                            <div
                              key={lesson.id}
                              className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                                isActive ? 'bg-[#1E3A8A]/5' : 'hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleComplete(lesson.id)}
                                aria-label={
                                  isDone
                                    ? `Mark ${lesson.title} incomplete`
                                    : `Mark ${lesson.title} completed`
                                }
                                className="mt-0.5 text-[#1E3A8A] shrink-0"
                              >
                                {isDone ? (
                                  <CheckSquare className="w-4 h-4 text-[#059669]" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-400 hover:text-[#1E3A8A]" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => setSelectedLessonId(lesson.id)}
                                className="flex-1 text-left min-w-0"
                              >
                                <p
                                  className={`text-xs leading-snug ${
                                    isActive
                                      ? 'font-bold text-[#1E3A8A]'
                                      : 'font-medium text-[#0F172A]'
                                  }`}
                                >
                                  {lesson.title}
                                </p>
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#475569] mt-1 tabular-nums">
                                  <PlayCircle className="w-3 h-3" />
                                  {lesson.duration}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </section>
    );
  }

  // Enrolled Courses Dashboard
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#1E3A8A]">Student Learning Portal</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            Resume approved courses or check the verification status of recent TrxID submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          Explore More Courses
        </button>
      </div>

      {userEnrollments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="text-lg font-bold text-[#0F172A]">No enrollments yet</h2>
          <p className="text-sm text-[#475569] mt-1.5 max-w-md mx-auto">
            Browse our structured Academic, Engineering Admission, Language, and Web Engineering
            tracks to get started.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
          >
            Browse Courses
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {userEnrollments.map((enrollment) => {
            const course = courses.find((c) => c.id === enrollment.courseId);
            if (!course) return null;

            const totalLessons = countCourseLessons(course);
            const completed = dataService.getUserCourseProgress(user.id, course.id).length;
            const pct = totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0;
            const isApproved = enrollment.status === 'Approved';

            return (
              <article
                key={enrollment.id}
                className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl overflow-hidden flex flex-col transition-colors"
              >
                <CourseThumbnail
                  src={course.thumbnailUrl}
                  alt={course.title}
                  category={course.category}
                />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#475569]">{course.category}</span>
                      <StatusLabel status={enrollment.status} />
                    </div>

                    <h2 className="text-base font-bold text-[#0F172A] leading-snug">
                      {course.title}
                    </h2>

                    <p className="text-xs text-[#475569]">
                      Instructor: {course.instructorName}
                    </p>
                  </div>

                  {isApproved ? (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[#475569]">Completion</span>
                          <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                            {pct}% ({completed}/{totalLessons})
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1E3A8A] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLessonId(null);
                          onSelectCourse(course.id);
                        }}
                        className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
                      >
                        Open Course Player
                      </button>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="text-xs text-[#475569] flex items-center justify-between">
                        <span>TrxID</span>
                        <span className="font-mono font-medium text-[#0F172A]">
                          {enrollment.trxId}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] leading-relaxed">
                        {enrollment.status === 'Pending'
                          ? 'Awaiting admin TrxID verification. Access unlocks immediately after approval.'
                          : 'Payment verification was rejected. Contact support or re-submit a valid TrxID.'}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
