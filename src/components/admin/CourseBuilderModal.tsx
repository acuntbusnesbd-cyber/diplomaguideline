import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Course, CourseCategory, CourseModule, Lesson } from '../../types/edtech';

interface CourseBuilderModalProps {
  initialCourse: Course | null;
  onClose: () => void;
  onSave: (course: Course) => Promise<void>;
}

const CATEGORIES: CourseCategory[] = ['Academic', 'Web & Tech', 'Admission', 'Language'];

function createEmptyLesson(): Lesson {
  return {
    id: `les-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    duration: '15:00',
    videoUrl: 'https://www.youtube.com/watch?v=BwuLxPH8IDs',
    pdfUrl: 'sheet://lesson-notes',
    description: '',
    isFreePreview: false,
  };
}

function createEmptyModule(index: number): CourseModule {
  return {
    id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `Module ${String(index).padStart(2, '0')}: New Module`,
    lessons: [createEmptyLesson()],
  };
}

export function CourseBuilderModal({ initialCourse, onClose, onSave }: CourseBuilderModalProps) {
  const isEditing = Boolean(initialCourse);

  const [title, setTitle] = useState(initialCourse?.title || '');
  const [category, setCategory] = useState<CourseCategory>(initialCourse?.category || 'Academic');
  const [priceBdt, setPriceBdt] = useState(String(initialCourse?.priceBdt ?? 2500));
  const [durationLabel, setDurationLabel] = useState(initialCourse?.durationLabel || '12h 00m');
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialCourse?.thumbnailUrl || '/src/assets/images/course_hsc_science_1795975138451.jpg'
  );
  const [instructorName, setInstructorName] = useState(initialCourse?.instructorName || '');
  const [instructorRole, setInstructorRole] = useState(initialCourse?.instructorRole || '');
  const [instructorBio, setInstructorBio] = useState(initialCourse?.instructorBio || '');
  const [description, setDescription] = useState(initialCourse?.description || '');
  const [published, setPublished] = useState(initialCourse?.published ?? true);
  const [modules, setModules] = useState<CourseModule[]>(
    initialCourse?.modules.length ? initialCourse.modules : [createEmptyModule(1)]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const addModule = () => {
    setModules((prev) => [...prev, createEmptyModule(prev.length + 1)]);
  };

  const removeModule = (modId: string) => {
    setModules((prev) => prev.filter((m) => m.id !== modId));
  };

  const updateModuleTitle = (modId: string, nextTitle: string) => {
    setModules((prev) => prev.map((m) => (m.id === modId ? { ...m, title: nextTitle } : m)));
  };

  const addLesson = (modId: string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId ? { ...m, lessons: [...m.lessons, createEmptyLesson()] } : m
      )
    );
  };

  const removeLesson = (modId: string, lessonId: string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) } : m
      )
    );
  };

  const updateLesson = (modId: string, lessonId: string, patch: Partial<Lesson>) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId
          ? {
              ...m,
              lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, ...patch } : l)),
            }
          : m
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !instructorName.trim() || !description.trim()) {
      setError('Course title, instructor name, and description are required.');
      return;
    }

    const sanitizedModules = modules
      .map((m) => ({
        ...m,
        title: m.title.trim() || 'Untitled Module',
        lessons: m.lessons.filter((l) => l.title.trim().length > 0),
      }))
      .filter((m) => m.lessons.length > 0);

    if (sanitizedModules.length === 0) {
      setError('Add at least one module with one titled lesson.');
      return;
    }

    setSaving(true);
    try {
      const course: Course = {
        id: initialCourse?.id || `course-${Date.now()}`,
        title: title.trim(),
        category,
        priceBdt: Math.max(0, Number(priceBdt) || 0),
        thumbnailUrl: thumbnailUrl.trim(),
        instructorName: instructorName.trim(),
        instructorRole: instructorRole.trim() || 'Course Instructor',
        instructorBio: instructorBio.trim() || 'Experienced subject-matter educator.',
        description: description.trim(),
        durationLabel: durationLabel.trim() || '10h 00m',
        published,
        updatedAt: new Date().toISOString(),
        modules: sanitizedModules,
      };
      await onSave(course);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-builder-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <span className="text-xs font-semibold text-[#1E3A8A]">Course & Content Builder</span>
            <h2 id="course-builder-title" className="text-lg font-bold text-[#0F172A]">
              {isEditing ? 'Edit Course & Curriculum' : 'Create New Course'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course builder"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Course Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Dhaka University Ka Unit Physics Intensive"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CourseCategory)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Price (BDT ৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={priceBdt}
                  onChange={(e) => setPriceBdt(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Total Duration
                </label>
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="18h 30m"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Thumbnail URL
              </label>
              <input
                type="text"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A] rounded"
                />
                <span className="text-sm font-medium text-[#0F172A]">
                  Published in Student Catalog
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Instructor Name
              </label>
              <input
                type="text"
                value={instructorName}
                onChange={(e) => setInstructorName(e.target.value)}
                placeholder="e.g. Dr. Kamrul Hasan"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Instructor Role / Credentials
              </label>
              <input
                type="text"
                value={instructorRole}
                onChange={(e) => setInstructorRole(e.target.value)}
                placeholder="e.g. Assistant Professor, BUET"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Instructor Bio
              </label>
              <input
                type="text"
                value={instructorBio}
                onChange={(e) => setInstructorBio(e.target.value)}
                placeholder="Short credentials summary..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Course Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Concise syllabus overview for prospective students..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">Curriculum Modules & Lessons</h3>
                <p className="text-xs text-[#475569]">
                  Add modules, YouTube video links, lecture sheet URLs, and free previews.
                </p>
              </div>
              <button
                type="button"
                onClick={addModule}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 bg-white hover:bg-[#1E3A8A]/5 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Module</span>
              </button>
            </div>

            <div className="space-y-4">
              {modules.map((mod, modIndex) => (
                <div
                  key={mod.id}
                  className="border border-slate-200 rounded-lg bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={mod.title}
                      onChange={(e) => updateModuleTitle(mod.id, e.target.value)}
                      placeholder={`Module ${modIndex + 1} title`}
                      className="flex-1 px-3 py-1.5 text-sm font-semibold bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                    />
                    <button
                      type="button"
                      onClick={() => addLesson(mod.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-md whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Lesson</span>
                    </button>
                    {modules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeModule(mod.id)}
                        aria-label="Remove module"
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {mod.lessons.map((lesson, lesIndex) => (
                      <div
                        key={lesson.id}
                        className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#475569]">
                            Lesson {modIndex + 1}.{lesIndex + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#0F172A] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={lesson.isFreePreview}
                                onChange={(e) =>
                                  updateLesson(mod.id, lesson.id, {
                                    isFreePreview: e.target.checked,
                                  })
                                }
                                className="accent-[#059669]"
                              />
                              <span>Free Preview</span>
                            </label>
                            {mod.lessons.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeLesson(mod.id, lesson.id)}
                                aria-label="Remove lesson"
                                className="text-slate-400 hover:text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            value={lesson.title}
                            onChange={(e) =>
                              updateLesson(mod.id, lesson.id, { title: e.target.value })
                            }
                            placeholder="Lesson title"
                            className="sm:col-span-3 px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                            required
                          />
                          <input
                            type="text"
                            value={lesson.duration}
                            onChange={(e) =>
                              updateLesson(mod.id, lesson.id, { duration: e.target.value })
                            }
                            placeholder="24:00"
                            className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={lesson.videoUrl}
                            onChange={(e) =>
                              updateLesson(mod.id, lesson.id, { videoUrl: e.target.value })
                            }
                            placeholder="YouTube Video URL"
                            className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                          />
                          <input
                            type="text"
                            value={lesson.pdfUrl}
                            onChange={(e) =>
                              updateLesson(mod.id, lesson.id, { pdfUrl: e.target.value })
                            }
                            placeholder="PDF Note URL (or sheet://slug)"
                            className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                          />
                        </div>

                        <input
                          type="text"
                          value={lesson.description}
                          onChange={(e) =>
                            updateLesson(mod.id, lesson.id, { description: e.target.value })
                          }
                          placeholder="Short lesson summary..."
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#475569] bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Course Changes' : 'Publish Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
