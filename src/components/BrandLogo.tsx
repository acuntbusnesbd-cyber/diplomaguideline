import { SiteSettings } from '../types/edtech';

interface BrandLogoProps {
  settings: SiteSettings;
  suffix?: string;
  compact?: boolean;
}

export function getBrandInitials(siteName: string): string {
  const words = siteName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'PP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function BrandLogo({ settings, suffix, compact = false }: BrandLogoProps) {
  const brandColor = settings.primaryColor || '#1E3A8A';
  const initials = getBrandInitials(settings.siteName || 'Pathshala Pro');

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      {settings.logoUrl ? (
        <img
          src={settings.logoUrl}
          alt={settings.siteName}
          className={`${compact ? 'h-7' : 'h-8'} w-auto max-w-[130px] object-contain rounded`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${
            compact ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-xs'
          } rounded-lg text-white font-extrabold tracking-tight flex items-center justify-center shrink-0`}
          style={{ backgroundColor: brandColor }}
        >
          {initials}
        </span>
      )}
      <span
        className={`${
          compact ? 'text-sm' : 'text-base sm:text-lg'
        } font-extrabold tracking-tight text-[#0F172A] truncate`}
      >
        {settings.siteName}
        {suffix ? <span className="font-semibold text-[#475569] ml-1.5">{suffix}</span> : null}
      </span>
    </span>
  );
}
