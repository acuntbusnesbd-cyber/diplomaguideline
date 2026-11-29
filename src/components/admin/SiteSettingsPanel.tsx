import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Globe,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { SEED_SETTINGS } from '../../data/seedData';
import { dataService } from '../../services/dataService';
import { SiteSettings } from '../../types/edtech';
import { BrandLogo, getBrandInitials } from '../BrandLogo';

interface SiteSettingsPanelProps {
  settings: SiteSettings;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

async function fileToResizedDataUrl(file: File, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function SiteSettingsPanel({ settings, onNotify }: SiteSettingsPanelProps) {
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const fbStatus = dataService.getFirebaseStatus();

  const handleUploadAsset = async (
    field: 'logoUrl' | 'faviconUrl',
    maxDim: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file, maxDim);
      setDraft((prev) => ({ ...prev, [field]: dataUrl }));
      onNotify(
        'info',
        field === 'logoUrl' ? 'Logo loaded into preview' : 'Favicon loaded into preview',
        'Click Save & Publish Changes to apply live.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to process image');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await dataService.updateSettings(draft);
      onNotify(
        'success',
        'Full site branding & settings published',
        `${draft.siteName} updated across portal and cloud.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCloudSyncAll = async () => {
    setSyncingCloud(true);
    try {
      const count = await dataService.seedFirestoreIfEmpty(true);
      onNotify(
        'success',
        'All collections synced to Firestore',
        `${count} cloud records written to ${fbStatus.projectId}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Firestore sync requires Firebase Admin sign-in',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleResetDefaults = async () => {
    setConfirmReset(false);
    setDraft(SEED_SETTINGS);
    await dataService.resetSettingsToDefault();
    onNotify('info', 'Site branding reset to defaults');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Live Branding & Browser Tab Preview */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#475569]">Live Header & Browser Tab Preview</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="px-3.5 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg">
              <BrandLogo settings={draft} />
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-md text-xs text-[#0F172A] max-w-xs">
              {draft.faviconUrl ? (
                <img src={draft.faviconUrl} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
              ) : (
                <span
                  className="w-4 h-4 rounded-sm text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: draft.primaryColor || '#1E3A8A' }}
                >
                  {getBrandInitials(draft.siteName)}
                </span>
              )}
              <span className="truncate font-medium">
                {draft.pageTitle || draft.siteName}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-3 py-2 text-xs font-semibold text-white bg-[#DC2626] rounded-lg"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-2 text-xs text-[#475569] border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-slate-200 hover:border-slate-300 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Publishing...' : 'Save & Publish All'}</span>
          </button>
        </div>
      </div>

      {/* Firebase Cloud Synchronization Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <Cloud className="w-4 h-4 text-[#1E3A8A]" />
            <span>Firebase Firestore & Auth Sync</span>
          </div>
          <p className="text-xs text-[#475569]">
            Project: <span className="font-mono text-[#0F172A]">{fbStatus.projectId}</span>
            {' · '}
            {fbStatus.signedInEmail ? (
              <span className="text-[#059669] font-medium">
                Cloud Admin: {fbStatus.signedInEmail}
              </span>
            ) : (
              <span>Sign in with Google Admin to sync changes directly to Firestore</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCloudSyncAll}
          disabled={syncingCloud || !fbStatus.isCloudAdmin}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#F8FAFC] border border-slate-200 hover:border-[#1E3A8A] rounded-lg disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
          <span>{syncingCloud ? 'Syncing...' : 'Push All Data to Firestore'}</span>
        </button>
      </div>

      {/* Section 1: Brand Identity, Logo & Favicon */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <ImageIcon className="w-4 h-4 text-[#1E3A8A]" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Brand Name, Logo, Favicon & SEO Meta
            </h2>
            <p className="text-xs text-[#475569]">
              Customize your platform name, uploaded logo/favicon, browser title, and accent color.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Site / Platform Name
            </label>
            <input
              type="text"
              value={draft.siteName}
              onChange={(e) => setDraft((p) => ({ ...p, siteName: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Certificate ID Prefix
            </label>
            <input
              type="text"
              value={draft.certificatePrefix}
              onChange={(e) =>
                setDraft((p) => ({ ...p, certificatePrefix: e.target.value.toUpperCase() }))
              }
              placeholder="PP-2026"
              className="w-full px-3.5 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Browser Tab Title (&lt;title&gt;)
            </label>
            <input
              type="text"
              value={draft.pageTitle}
              onChange={(e) => setDraft((p) => ({ ...p, pageTitle: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Primary Brand Color (Hex)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.primaryColor || '#1E3A8A'}
                onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                className="w-10 h-9 p-0.5 border border-slate-200 rounded-lg bg-white cursor-pointer"
              />
              <input
                type="text"
                value={draft.primaryColor}
                onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                placeholder="#1E3A8A"
                className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            SEO Meta Description
          </label>
          <input
            type="text"
            value={draft.metaDescription}
            onChange={(e) => setDraft((p) => ({ ...p, metaDescription: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
          />
        </div>

        {/* Logo & Favicon URL or Upload */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0F172A]">
              Custom Logo (URL or Upload PNG/SVG)
            </label>
            <input
              type="text"
              value={draft.logoUrl}
              onChange={(e) => setDraft((p) => ({ ...p, logoUrl: e.target.value }))}
              placeholder="https://... or upload below"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#F8FAFC] border border-slate-200 hover:border-[#1E3A8A] rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadAsset('logoUrl', 240, e)}
                  className="hidden"
                />
              </label>
              {draft.logoUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, logoUrl: '' }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#DC2626] border border-slate-200 rounded-md"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0F172A]">
              Custom Favicon (URL or Upload 64x64 Icon)
            </label>
            <input
              type="text"
              value={draft.faviconUrl}
              onChange={(e) => setDraft((p) => ({ ...p, faviconUrl: e.target.value }))}
              placeholder="https://.../favicon.png or upload"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#F8FAFC] border border-slate-200 hover:border-[#1E3A8A] rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Favicon</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadAsset('faviconUrl', 64, e)}
                  className="hidden"
                />
              </label>
              {draft.faviconUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, faviconUrl: '' }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#DC2626] border border-slate-200 rounded-md"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Announcement Bar & Hero Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#1E3A8A]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Announcement Bar & Hero Section</h2>
              <p className="text-xs text-[#475569]">
                Edit top banner, hero headlines, CTA labels, preview card, and trust metrics.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.announcementVisible}
              onChange={(e) =>
                setDraft((p) => ({ ...p, announcementVisible: e.target.checked }))
              }
              className="w-4 h-4 accent-[#1E3A8A]"
            />
            <span className="text-xs font-semibold text-[#0F172A]">
              {draft.announcementVisible ? 'Notice ON' : 'Notice OFF'}
            </span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Top Announcement Bar Message
          </label>
          <input
            type="text"
            value={draft.announcementText}
            onChange={(e) => setDraft((p) => ({ ...p, announcementText: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Hero Location / Track Eyebrow
            </label>
            <input
              type="text"
              value={draft.heroBadge}
              onChange={(e) => setDraft((p) => ({ ...p, heroBadge: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Primary CTA Label
              </label>
              <input
                type="text"
                value={draft.heroPrimaryCta}
                onChange={(e) => setDraft((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Secondary CTA Label
              </label>
              <input
                type="text"
                value={draft.heroSecondaryCta}
                onChange={(e) => setDraft((p) => ({ ...p, heroSecondaryCta: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">Hero Headline</label>
          <input
            type="text"
            value={draft.heroHeadline}
            onChange={(e) => setDraft((p) => ({ ...p, heroHeadline: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Hero Subheadline
          </label>
          <textarea
            rows={2}
            value={draft.heroSubheadline}
            onChange={(e) => setDraft((p) => ({ ...p, heroSubheadline: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Hero Preview Card Title
            </label>
            <input
              type="text"
              value={draft.heroPreviewCourseTitle}
              onChange={(e) =>
                setDraft((p) => ({ ...p, heroPreviewCourseTitle: e.target.value }))
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Hero Preview Instructor
            </label>
            <input
              type="text"
              value={draft.heroPreviewInstructor}
              onChange={(e) =>
                setDraft((p) => ({ ...p, heroPreviewInstructor: e.target.value }))
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-[#475569]">Metric 1</span>
            <input
              type="text"
              value={draft.heroMetric1Value}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric1Value: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={draft.heroMetric1Label}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric1Label: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-[#475569]">Metric 2</span>
            <input
              type="text"
              value={draft.heroMetric2Value}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric2Value: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={draft.heroMetric2Label}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric2Label: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-[#475569]">Metric 3</span>
            <input
              type="text"
              value={draft.heroMetric3Value}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric3Value: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={draft.heroMetric3Label}
              onChange={(e) => setDraft((p) => ({ ...p, heroMetric3Label: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Catalog, Footer & Support Contact */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#0F172A] border-b border-slate-200 pb-3">
          Catalog Section, Footer & Contact Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Catalog Section Heading
            </label>
            <input
              type="text"
              value={draft.catalogTitle}
              onChange={(e) => setDraft((p) => ({ ...p, catalogTitle: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Footer Brand Description
            </label>
            <input
              type="text"
              value={draft.footerText}
              onChange={(e) => setDraft((p) => ({ ...p, footerText: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Catalog Section Subtitle
          </label>
          <input
            type="text"
            value={draft.catalogSubtitle}
            onChange={(e) => setDraft((p) => ({ ...p, catalogSubtitle: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Support Email
            </label>
            <input
              type="email"
              value={draft.supportEmail}
              onChange={(e) => setDraft((p) => ({ ...p, supportEmail: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Support Helpline
            </label>
            <input
              type="text"
              value={draft.supportPhone}
              onChange={(e) => setDraft((p) => ({ ...p, supportPhone: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Coaching / Office Address
            </label>
            <input
              type="text"
              value={draft.officeAddress}
              onChange={(e) => setDraft((p) => ({ ...p, officeAddress: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
        </div>
      </div>

      {/* Section 4: Payment Receiving Numbers */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#0F172A] border-b border-slate-200 pb-3">
          Official bKash, Nagad & Rocket Numbers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              bKash Number
            </label>
            <input
              type="text"
              value={draft.bkashNumber}
              onChange={(e) => setDraft((p) => ({ ...p, bkashNumber: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Nagad Number
            </label>
            <input
              type="text"
              value={draft.nagadNumber}
              onChange={(e) => setDraft((p) => ({ ...p, nagadNumber: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Rocket Number
            </label>
            <input
              type="text"
              value={draft.rocketNumber}
              onChange={(e) => setDraft((p) => ({ ...p, rocketNumber: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Publishing...' : 'Save & Publish All Site Changes'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
