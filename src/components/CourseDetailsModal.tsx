import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  MessageSquare,
  Play,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  computeCourseRatingStats,
  countCourseLessons,
  dataService,
  downloadLectureSheet,
  formatBdt,
  getYouTubeEmbedUrl,
} from '../services/dataService';
import {
  Course,
  CourseReview,
  Enrollment,
  Lesson,
  ToastType,
  UserAccount,
} from '../types/edtech';
import { CourseThumbnail } from './CourseThumbnail';
import { StatusLabel } from './StatusLabel';

interface CourseDetailsModalProps {
  course: Course | null;
  enrollment?: Enrollment;
  user: UserAccount | null;
  isAdmin?: boolean;
  reviews: CourseReview[];
  onClose: () => void;
  onEnroll: (course: Course) => void;
  onOpenPlayer: (course: Course) => void;
  onOpenAuth: (contextMessage?: string) => void;
  onNotify: (type: ToastType, title: string, description?: string) => void;
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

export function CourseDetailsModal({
  course,
  enrollment,
  user,
  isAdmin = false,
  reviews,
  onClose,
  onEnroll,
  onOpenPlayer,
  onOpenAuth,
  onNotify,
}: CourseDetailsModalProps) {
  const [expandedModuleIds, setExpandedModuleIds] = useState<string[]>(() =>
    course ? course.modules.map((m) => m.id) : []
  );
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [commentInput, setCommentInput] = useState<string>('');
  const [reviewError, setReviewError] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const courseReviews = useMemo(() => {
    if (!course) return [];
    return reviews
      .filter((r) => r.courseId === course.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [reviews, course]);

  const ratingStats = useMemo(() => {
    if (!course) return { average: 0, count: 0 };
    return computeCourseRatingStats(reviews, course.id);
  }, [reviews, course]);

  const userExistingReview = useMemo(() => {
    if (!user) return undefined;
    return courseReviews.find((r) => r.userId === user.id);
  }, [courseReviews, user]);

  useEffect(() => {
    if (!course) return;
    setExpandedModuleIds(course.modules.map((m) => m.id));
    setPreviewLesson(null);
    setReviewError('');
    setConfirmDeleteId(null);
  }, [course?.id]);

  useEffect(() => {
    if (userExistingReview) {
      setRatingInput(userExistingReview.rating);
      setCommentInput(userExistingReview.comment);
    } else {
      setRatingInput(5);
      setCommentInput('');
    }
  }, [userExistingReview?.id, course?.id]);

  if (!course) return null;

  const totalLessons = countCourseLessons(course);
  const isApproved = enrollment?.status === 'Approved';
  const isPending = enrollment?.status === 'Pending';
  const activeStarValue = hoverRating ?? ratingInput;

  const toggleModule = (modId: string) => {
    setExpandedModuleIds((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth(`Sign in to rate and review "${course.title}".`);
      return;
    }

    setReviewError('');
    setSubmittingReview(true);
    try {
      await dataService.submitCourseReview({
        courseId: course.id,
        user,
        rating: ratingInput,
        comment: commentInput,
      });
      onNotify(
        'success',
        userExistingReview ? 'Review updated' : 'Review published',
        `Rated ${course.title} ${ratingInput} out of 5 stars.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to publish your review right now.';
      setReviewError(msg);
      onNotify('error', 'Could not save review', msg);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await dataService.deleteCourseReview(reviewId);
      setConfirmDeleteId(null);
      if (userExistingReview?.id === reviewId) {
        setRatingInput(5);
        setCommentInput('');
      }
      onNotify('info', 'Review removed');
    } catch (err) {
      onNotify(
        'error',
        'Could not remove review',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-details-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden my-auto shadow-sm"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] min-w-0">
            <span className="font-medium text-[#1E3A8A]">{course.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalLessons} Lessons</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{course.durationLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star
                className={`w-3.5 h-3.5 ${
                  ratingStats.count > 0
                    ? 'text-[#D97706] fill-[#D97706]'
                    : 'text-slate-300'
                }`}
              />
              {ratingStats.count > 0 ? (
                <>
                  <strong className="font-mono font-semibold text-[#0F172A]">
                    {ratingStats.average.toFixed(1)}
                  </strong>
                  <span>
                    ({ratingStats.count}{' '}
                    {ratingStats.count === 1 ? 'review' : 'reviews'})
                  </span>
                </>
              ) : (
                <span>No reviews yet</span>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course syllabus"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 border border-slate-200 rounded-lg overflow-hidden">
              <CourseThumbnail
                src={course.thumbnailUrl}
                alt={course.title}
                category={course.category}
              />
            </div>

            <div className="md:col-span-7 space-y-4">
              <h2
                id="course-details-title"
                className="text-2xl font-bold text-[#0F172A] tracking-tight leading-snug"
              >
                {course.title}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">{course.description}</p>

              <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="block text-xs text-[#475569]">Course Fee</span>
                  <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatBdt(course.priceBdt)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {enrollment && <StatusLabel status={enrollment.status} />}
                  {isApproved ? (
                    <button
                      type="button"
                      onClick={() => onOpenPlayer(course)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
                    >
                      Continue Learning
                    </button>
                  ) : isPending ? (
                    <button
                      type="button"
                      disabled
                      className="px-5 py-2.5 text-sm font-semibold text-[#D97706] bg-amber-50 border border-amber-200 rounded-lg whitespace-nowrap cursor-not-allowed"
                    >
                      Verification Pending
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEnroll(course)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
                    >
                      {course.priceBdt === 0 ? 'Enroll Free Now' : 'Enroll Now'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {previewLesson && (
            <div className="border border-slate-200 rounded-lg bg-[#F8FAFC] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white">
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[#1E3A8A]">Free Preview</span>
                  <h3 className="text-sm font-semibold text-[#0F172A] truncate">
                    {previewLesson.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewLesson(null)}
                  className="text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1 border border-slate-200 rounded-md"
                >
                  Close Preview
                </button>
              </div>
              <div className="aspect-video bg-slate-900 w-full">
                <iframe
                  src={getYouTubeEmbedUrl(previewLesson.videoUrl)}
                  title={previewLesson.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-3">
              <h3 className="text-base font-bold text-[#0F172A]">Course Syllabus</h3>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-white">
                {course.modules.map((mod) => {
                  const isExpanded = expandedModuleIds.includes(mod.id);
                  return (
                    <div key={mod.id}>
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.id)}
                        className="w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#475569] shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
                          )}
                          <span className="text-sm font-semibold text-[#0F172A] truncate">
                            {mod.title}
                          </span>
                        </div>
                        <span className="text-xs text-[#475569] tabular-nums whitespace-nowrap shrink-0">
                          {mod.lessons.length} lessons
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="divide-y divide-slate-100 border-t border-slate-100 bg-[#F8FAFC]/60">
                          {mod.lessons.map((lesson) => {
                            const unlocked =
                              isApproved || course.priceBdt === 0 || lesson.isFreePreview;
                            return (
                              <div
                                key={lesson.id}
                                className="px-4 py-3 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="mt-0.5 shrink-0">
                                    {unlocked ? (
                                      <Play className="w-4 h-4 text-[#1E3A8A]" />
                                    ) : (
                                      <Lock className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-[#0F172A]">
                                      {lesson.title}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-[#475569] mt-0.5">
                                      <span className="inline-flex items-center gap-1 tabular-nums">
                                        <Clock className="w-3 h-3" />
                                        {lesson.duration}
                                      </span>
                                      {lesson.isFreePreview && !isApproved && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-medium text-[#059669]">
                                            Free Preview Available
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {unlocked && lesson.pdfUrl && (
                                    <button
                                      type="button"
                                      onClick={() => downloadLectureSheet(lesson, course.title)}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 border border-slate-200 bg-white rounded-md transition-colors whitespace-nowrap"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      <span>Notes</span>
                                    </button>
                                  )}
                                  {lesson.isFreePreview && !isApproved && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewLesson(lesson)}
                                      className="text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A]/5 px-2.5 py-1.5 border border-[#1E3A8A]/25 bg-white rounded-md transition-colors whitespace-nowrap"
                                    >
                                      Watch Preview
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 border border-slate-200 rounded-lg p-5 bg-white space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
                <UserCheck className="w-4 h-4" />
                <span>Course Instructor</span>
              </div>
              <div>
                <h4 className="text-base font-bold text-[#0F172A]">{course.instructorName}</h4>
                <p className="text-xs text-[#475569] mt-0.5">{course.instructorRole}</p>
              </div>
              <p className="text-sm text-[#475569] leading-relaxed">{course.instructorBio}</p>
            </div>
          </div>

          {/* Student Ratings & Comments Section */}
          <div className="border-t border-slate-200 pt-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#1E3A8A]" />
                <h3 className="text-base font-bold text-[#0F172A]">
                  Student Reviews & Ratings
                </h3>
              </div>
              <span className="text-xs font-mono text-[#475569] tabular-nums">
                {ratingStats.count}{' '}
                {ratingStats.count === 1 ? 'verified student review' : 'student reviews'}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 5 Cols: Rating Breakdown & Submission Form */}
              <div className="lg:col-span-5 space-y-4">
                <div className="border border-slate-200 rounded-lg p-5 bg-[#F8FAFC] space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span className="block text-xs font-medium text-[#475569]">
                        Average Rating
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="text-3xl font-bold font-mono text-[#0F172A] tabular-nums">
                          {ratingStats.count > 0 ? ratingStats.average.toFixed(1) : '0.0'}
                        </span>
                        <span className="text-xs font-mono text-[#475569] tabular-nums">
                          / 5.0
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {STAR_VALUES.map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              ratingStats.average >= star - 0.25
                                ? 'text-[#D97706] fill-[#D97706]'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-[#475569] tabular-nums">
                        {ratingStats.count > 0
                          ? `${ratingStats.count} ${ratingStats.count === 1 ? 'rating' : 'ratings'}`
                          : 'Be the first to rate'}
                      </span>
                    </div>
                  </div>

                  {/* 5-to-1 Star Breakdown */}
                  <div className="space-y-1.5 pt-3 border-t border-slate-200">
                    {[5, 4, 3, 2, 1].map((starLevel) => {
                      const countForStar = courseReviews.filter(
                        (r) => Math.round(r.rating) === starLevel
                      ).length;
                      const pct =
                        ratingStats.count > 0
                          ? Math.round((countForStar / ratingStats.count) * 100)
                          : 0;

                      return (
                        <div
                          key={starLevel}
                          className="flex items-center gap-2.5 text-xs text-[#475569] tabular-nums"
                        >
                          <span className="w-8 font-mono font-medium text-[#0F172A] shrink-0">
                            {starLevel} ★
                          </span>
                          <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#D97706] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-7 text-right font-mono text-[11px] shrink-0">
                            {countForStar}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Review Form / Sign-In Prompt */}
                {user ? (
                  <form
                    onSubmit={handleSubmitReview}
                    className="border border-slate-200 rounded-lg p-5 bg-white space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#0F172A]">
                        {userExistingReview ? 'Update Your Review' : 'Write a Review'}
                      </h4>
                      <span className="text-xs font-mono font-semibold text-[#D97706] tabular-nums">
                        {ratingInput} / 5
                      </span>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#475569] mb-2">
                        Your Star Rating
                      </span>
                      <div
                        className="flex items-center gap-1.5"
                        role="radiogroup"
                        aria-label="Select course rating"
                      >
                        {STAR_VALUES.map((star) => {
                          const isFilled = star <= activeStarValue;
                          return (
                            <button
                              key={star}
                              type="button"
                              role="radio"
                              aria-checked={ratingInput === star}
                              aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                              onClick={() => setRatingInput(star)}
                              onMouseEnter={() => setHoverRating(star)}
                              onMouseLeave={() => setHoverRating(null)}
                              className={`p-2 rounded-md border transition-colors ${
                                isFilled
                                  ? 'border-amber-200 bg-amber-50/70 text-[#D97706]'
                                  : 'border-slate-200 bg-white text-slate-300 hover:text-slate-400'
                              }`}
                            >
                              <Star
                                className="w-4 h-4"
                                fill={isFilled ? 'currentColor' : 'none'}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="course-review-comment"
                          className="text-xs font-medium text-[#475569]"
                        >
                          Comment
                        </label>
                        <span className="text-[11px] font-mono text-[#475569] tabular-nums">
                          {commentInput.length}/1000
                        </span>
                      </div>
                      <textarea
                        id="course-review-comment"
                        rows={3}
                        maxLength={1000}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Share what helped you most in the lectures, notes, or problem sets..."
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A] resize-y"
                        required
                      />
                    </div>

                    {reviewError && (
                      <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                        {reviewError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
                    >
                      {submittingReview
                        ? 'Saving Review...'
                        : userExistingReview
                          ? 'Update Review'
                          : 'Publish Review'}
                    </button>
                  </form>
                ) : (
                  <div className="border border-slate-200 rounded-lg p-5 bg-white space-y-3">
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      Share Your Course Experience
                    </h4>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      Sign in with your student account to rate this course out of 5 stars and
                      leave a comment for upcoming learners.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenAuth(`Sign in to rate and review "${course.title}".`)
                      }
                      className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
                    >
                      Sign In to Write a Review
                    </button>
                  </div>
                )}
              </div>

              {/* Right 7 Cols: Student Comments List */}
              <div className="lg:col-span-7">
                {courseReviews.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-8 text-center bg-white">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      No student reviews yet
                    </p>
                    <p className="text-xs text-[#475569] mt-1">
                      Once students publish ratings and comments for this course, they will appear
                      here.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-white">
                    {courseReviews.map((review) => {
                      const isOwn = user?.id === review.userId;
                      const canDelete = isOwn || isAdmin;
                      const dateLabel = new Date(
                        review.updatedAt || review.createdAt
                      ).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      });

                      return (
                        <article key={review.id} className="p-4 sm:p-5 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[#0F172A]">
                                  {review.studentName}
                                </span>
                                {isOwn && (
                                  <span className="text-[11px] font-semibold text-[#1E3A8A]">
                                    (Your review)
                                  </span>
                                )}
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="text-xs text-[#475569] tabular-nums">
                                  {dateLabel}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                <div className="flex items-center gap-0.5" aria-hidden="true">
                                  {STAR_VALUES.map((star) => (
                                    <Star
                                      key={star}
                                      className={`w-3.5 h-3.5 ${
                                        star <= review.rating
                                          ? 'text-[#D97706] fill-[#D97706]'
                                          : 'text-slate-200'
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="text-xs font-mono font-semibold text-[#0F172A] tabular-nums">
                                  {review.rating}.0 / 5
                                </span>
                              </div>
                            </div>

                            {canDelete && (
                              <div className="shrink-0">
                                {confirmDeleteId === review.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteReview(review.id)}
                                      className="px-2 py-1 text-[11px] font-semibold text-white bg-[#DC2626] hover:bg-red-700 rounded transition-colors"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-1 text-[11px] font-medium text-[#475569] border border-slate-200 rounded hover:text-[#0F172A]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(review.id)}
                                    aria-label={`Remove review by ${review.studentName}`}
                                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#DC2626] p-1 rounded transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                            {review.comment}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
