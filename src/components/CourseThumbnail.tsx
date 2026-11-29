import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { CourseCategory } from '../types/edtech';

interface CourseThumbnailProps {
  src: string;
  alt: string;
  category: CourseCategory;
  className?: string;
}

export function CourseThumbnail({ src, alt, category, className = '' }: CourseThumbnailProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full aspect-[4/3] bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-2.5 text-[#1E3A8A]">
          <BookOpen className="w-5 h-5" />
        </div>
        <span className="text-xs font-medium text-[#475569]">{category} Curriculum</span>
      </div>
    );
  }

  return (
    <div className={`w-full aspect-[4/3] bg-slate-100 overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}
