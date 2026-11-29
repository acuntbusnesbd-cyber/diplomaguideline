import React, { useMemo, useState } from 'react';
import { Award, BookPlus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { countCourseLessons, dataService, formatBdt } from '../../services/dataService';
import { Course, Enrollment, UserAccount } from '../../types/edtech';
import { StatusLabel } from '../StatusLabel';

interface StudentInspectorModalProps {
  student: UserAccount | null;
  courses: Course[];
  enrollments: Enrollment[];
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function StudentInspectorModal({
  student,
  courses,
  enrollments,
  onClose,
  onNotify,
}: StudentInspectorModalProps) {
  const [grantCourseId, setGrantCourseId] = useState(courses[0]?.id || '');
  const [grantNote, setGrantNote] = useState('');
  const [granting, setGranting] = useState(false);

  const studentEnrollments = useMemo(() => {
    if (!student) return [];
    return enrollments.filter((e) => e.userId === student.id);
  }, [enrollments, student]);

  if (!student) return null;

  const ungrantedCourses = courses.filter(
    (c) =>
      !studentEnrollments.some(
        (e) => e.courseId === c.id && e.status === 'Approved'
      )
  );

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCourse = courses.find((c) => c.id === grantCourseId);
    if (!targetCourse) return;

    setGranting(true);
    try {
      await dataService.manualGrantEnrollment({
        user: student,
        course: targetCourse,
        note: grantNote.trim() || undefined,
      });
      setGrantNote('');
      onNotify(
        'success',
        'Manual course access granted',
        `${student.name} now has access to ${targetCourse.title}.`
      );
    } finally {
      setGranting(false);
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
      aria-labelledby="student-inspector-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden my-auto shadow-sm"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <span className="text-xs font-semibold text-[#1E3A8A]">Student Inspector</span>
            <h2 id="student-inspector-title" className="text-lg font-bold text-[#0F172A]">
              {student.name}
            </h2>
            <p className="text-xs font-mono text-[#475569] mt-0.5">{student.contact}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student inspector"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Enrolled Courses & Progress */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Enrollments & Lesson Progress ({studentEnrollments.length})
            </h3>
            {studentEnrollments.length === 0 ? (
              <div className="border border-slate-200 rounded-lg p-5 text-center text-xs text-[#475569]">
                This student has not enrolled in any courses yet.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {studentEnrollments.map((enr) => {
                  const course = courses.find((c) => c.id === enr.courseId);
                  const total = course ? countCourseLessons(course) : 0;
                  const done = course
                    ? dataService.getUserCourseProgress(student.id, course.id).length
                    : 0;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                  return (
                    <div key={enr.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A]">{enr.courseTitle}</p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] mt-0.5">
                            <span className="font-mono">{enr.paymentMethod}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{enr.trxId}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatBdt(enr.amountBdt)}
                            </span>
                            {enr.certificateCode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono text-[#059669]">
                                  <Award className="w-3 h-3" />
                                  {enr.certificateCode}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <StatusLabel status={enr.status} />
                      </div>

                      {enr.status === 'Approved' && total > 0 && (
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-[#475569] mb-1">
                            <span>Curriculum Completion</span>
                            <span className="font-mono tabular-nums">
                              {done}/{total} Lessons ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1E3A8A]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Manual Grant Course Access */}
          {ungrantedCourses.length > 0 && (
            <form
              onSubmit={handleGrant}
              className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                <BookPlus className="w-4 h-4 text-[#1E3A8A]" />
                <span>Grant Direct Course Access (Scholarship / Offline Cash)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={grantCourseId}
                  onChange={(e) => setGrantCourseId(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                >
                  {ungrantedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({formatBdt(c.priceBdt)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={grantNote}
                  onChange={(e) => setGrantNote(e.target.value)}
                  placeholder="Optional note (e.g. Merit 100%)"
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={granting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
                >
                  {granting ? 'Granting...' : 'Grant Instant Access'}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
