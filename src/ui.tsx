import { useState, type FormEvent } from 'react';
import { Check, Copy, Download, ExternalLink, FileText, Mail, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  validateContactForm,
  WORLD_ACTS_META,
  type ContactFormInput,
  type CustomProfilePatch,
  type LightingPreset,
  type PortfolioData,
  type WorldActId,
} from './portfolio';

interface TopBarProps {
  brandName: string;
  activeAct: WorldActId;
  scrollProgress: number;
  onScrollTop: () => void;
  onOpenContact: () => void;
}

export function TopBar({
  brandName,
  activeAct,
  scrollProgress,
  onScrollTop,
  onOpenContact,
}: TopBarProps) {
  const actMeta =
    WORLD_ACTS_META.find((a) => a.id === activeAct) ?? WORLD_ACTS_META[0];

  return (
    <header className="fixed top-0 inset-x-0 z-40 min-h-12 pt-[env(safe-area-inset-top)] bg-[#07090e]/92 border-b border-[rgba(238,242,247,0.11)]">
      <div className="max-w-6xl mx-auto h-12 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onScrollTop}
          className="tactile-btn inline-flex items-center gap-2 min-h-[44px] pr-1.5 text-left cursor-pointer group shrink-0"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#5ab9fc]"
          >
            <circle
              cx="10"
              cy="10"
              r="7.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />
            <path
              d="M5.5 14.5L10 4.5L14.5 14.5"
              stroke="#eef2f7"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7 11.5H13"
              stroke="#d9a441"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="font-display text-[13.5px] sm:text-[15px] font-semibold tracking-tight text-[#eef2f7] group-hover:text-[#5ab9fc] transition-colors whitespace-nowrap">
            {brandName}
          </span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0 transition-colors duration-200"
            style={{ backgroundColor: actMeta.accentHex }}
          />
          <span className="sm:hidden font-mono text-[11px] font-medium tracking-wide text-[#98a3b3] truncate">
            {actMeta.shortLabel}
          </span>
          <span className="hidden sm:inline font-sans text-xs font-medium tracking-wide text-[#98a3b3] truncate">
            {actMeta.title}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenContact}
          className="tactile-btn inline-flex items-center justify-center min-h-[40px] sm:min-h-[38px] px-3 sm:px-3.5 text-xs font-semibold rounded-lg bg-[#5ab9fc] text-[#07090e] hover:bg-[#7cc8fd] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Contact &amp; CV
        </button>
      </div>

      {/* GPU-only 2px continuous scroll progress hairline */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.05] pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full w-full origin-left transition-transform duration-100 ease-out"
          style={{
            backgroundColor: actMeta.accentHex,
            transform: `scaleX(${Math.max(0.01, scrollProgress)})`,
          }}
        />
      </div>
    </header>
  );
}

interface ContactDrawerProps {
  data: PortfolioData;
  onOpenCustomize: () => void;
  onClose: () => void;
}

const EMPTY_FORM: ContactFormInput = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export function ContactDrawer({
  data,
  onOpenCustomize,
  onClose,
}: ContactDrawerProps) {
  const [form, setForm] = useState<ContactFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<keyof ContactFormInput, string>>
  >({});
  const [submitted, setSubmitted] = useState<ContactFormInput | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(data.profile.email);
    } catch {
      // Fallback gracefully in restricted frames
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCv = () => {
    const payload = {
      name: data.profile.fullName,
      headline: data.profile.roleHeadline,
      email: data.profile.email,
      location: data.profile.location,
      education: data.degree,
      skills: data.skills,
      projects: data.projects,
      publications: data.publications,
      certifications: data.certifications,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.profile.fullName.toLowerCase().replace(/\s+/g, '-')}-cv.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildMailtoHref = (entry: ContactFormInput) => {
    const body = `From: ${entry.name} (${entry.email})\n\n${entry.message}`;
    return `mailto:${encodeURIComponent(data.profile.email)}?subject=${encodeURIComponent(entry.subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = validateContactForm(form);
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    setSubmitted({ ...form });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-drawer-title"
      className="anim-backdrop-in fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="anim-modal-in w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0b0f18] border border-[rgba(238,242,247,0.14)] text-[#eef2f7] overflow-hidden">
        <div className="px-5 py-4 border-b border-[rgba(238,242,247,0.11)] flex items-center justify-between gap-3">
          <div>
            <h2
              id="contact-drawer-title"
              className="font-display text-lg font-bold text-[#eef2f7]"
            >
              {data.profile.fullName} — Direct Correspondence &amp; CV
            </h2>
            <p className="mt-0.5 font-mono text-xs text-[#98a3b3]">
              {data.profile.availability}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact drawer"
            className="tactile-btn min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[rgba(238,242,247,0.12)] text-[#98a3b3] hover:text-[#eef2f7] hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] overflow-y-auto dossier-scroll space-y-5">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="col-span-2 sm:col-span-1 tactile-btn inline-flex items-center justify-center sm:justify-start gap-2 min-h-[44px] px-3.5 text-xs font-medium rounded-xl bg-[#111724] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] hover:border-[#5ab9fc] cursor-pointer"
            >
              <span className="blur-bridge inline-flex items-center gap-2">
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#2dd4bf]" aria-hidden="true" />
                    <span className="text-[#2dd4bf]">Copied Email</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#5ab9fc]" aria-hidden="true" />
                    <span>{data.profile.email}</span>
                  </>
                )}
              </span>
            </button>

            <a
              href="/assets/aistudio/Ani_Resume_5e0998a4.pdf"
              download="Ani_Kakarlapudi_Resume.pdf"
              className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs font-semibold rounded-xl bg-[#e5a93c] text-[#07090e] hover:bg-[#eab95d] cursor-pointer"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Resume PDF</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadCv}
              className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs font-semibold rounded-xl bg-[#141b29] border border-[rgba(238,242,247,0.18)] text-[#eef2f7] hover:border-[#5ab9fc] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#5ab9fc]" aria-hidden="true" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomize();
              }}
              className="col-span-2 sm:col-span-1 tactile-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 text-xs font-medium rounded-xl border border-[rgba(238,242,247,0.16)] text-[#98a3b3] hover:text-[#eef2f7] hover:bg-white/[0.04] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Customize 3D</span>
            </button>
          </div>

          {submitted ? (
            <div className="py-4 space-y-3 border-t border-[rgba(238,242,247,0.11)]">
              <h3 className="font-display text-base font-semibold text-[#eef2f7]">
                Draft Ready to Send
              </h3>
              <p className="text-sm text-[#c4cdd9] leading-relaxed">
                Thank you,{' '}
                <span className="font-semibold text-[#eef2f7]">
                  {submitted.name}
                </span>
                . Open your mail client below to send{' '}
                <span className="font-semibold text-[#eef2f7]">
                  {submitted.subject}
                </span>{' '}
                to{' '}
                <span className="font-mono text-[#5ab9fc]">
                  {data.profile.email}
                </span>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildMailtoHref(submitted)}
                  className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-4 text-xs font-semibold rounded-xl bg-[#5ab9fc] text-[#07090e] hover:bg-[#7cc8fd] cursor-pointer"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Open in Email App</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="tactile-btn min-h-[44px] px-4 text-xs font-semibold rounded-xl border border-[rgba(238,242,247,0.16)] text-[#eef2f7] hover:bg-white/[0.04] cursor-pointer"
                >
                  Compose Another
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-3.5 pt-4 border-t border-[rgba(238,242,247,0.11)]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="drawer-name"
                    className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                  >
                    Your Name
                  </label>
                  <input
                    id="drawer-name"
                    type="text"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Dr. Priya Nair"
                    className="w-full min-h-[46px] px-3 py-2 text-base sm:text-sm rounded-xl bg-[#07090e] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] placeholder:text-[#6e7b8f]"
                  />
                  {errors.name && (
                    <p role="alert" className="mt-1 text-xs text-red-400">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="drawer-email"
                    className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="drawer-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="name@organization.com"
                    className="w-full min-h-[46px] px-3 py-2 text-base sm:text-sm rounded-xl bg-[#07090e] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] placeholder:text-[#6e7b8f]"
                  />
                  {errors.email && (
                    <p role="alert" className="mt-1 text-xs text-red-400">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="drawer-subject"
                  className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                >
                  Subject
                </label>
                <input
                  id="drawer-subject"
                  type="text"
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="Systems Engineering Role or Research Collaboration"
                  className="w-full min-h-[46px] px-3 py-2 text-base sm:text-sm rounded-xl bg-[#07090e] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] placeholder:text-[#6e7b8f]"
                />
                {errors.subject && (
                  <p role="alert" className="mt-1 text-xs text-red-400">
                    {errors.subject}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="drawer-message"
                  className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="drawer-message"
                  rows={3}
                  value={form.message}
                  onChange={(e) =>
                    setForm({ ...form, message: e.target.value })
                  }
                  placeholder="Share details about the role, research topic, or engineering problem..."
                  className="w-full px-3 py-2.5 text-base sm:text-sm rounded-xl bg-[#07090e] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] placeholder:text-[#6e7b8f]"
                />
                {errors.message && (
                  <p role="alert" className="mt-1 text-xs text-red-400">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="tactile-btn tactile-lift w-full min-h-[46px] px-5 py-2 text-sm font-semibold rounded-xl bg-[#5ab9fc] text-[#07090e] hover:bg-[#7cc8fd] cursor-pointer"
              >
                Prepare Inquiry
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

interface CustomizeModalProps {
  data: PortfolioData;
  lightingPreset?: LightingPreset;
  onSave: (patch: CustomProfilePatch) => void;
  onReset: () => void;
  onClose: () => void;
}

export function CustomizeModal({
  data,
  onSave,
  onReset,
  onClose,
}: CustomizeModalProps) {
  const [fullName, setFullName] = useState(data.profile.fullName);
  const [roleHeadline, setRoleHeadline] = useState(data.profile.roleHeadline);
  const [institution, setInstitution] = useState(data.degree.institution);
  const [cgpa, setCgpa] = useState(data.degree.cgpa);
  const [email, setEmail] = useState(data.profile.email);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectMetric, setNewProjectMetric] = useState('');
  const [newProjectSummary, setNewProjectSummary] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setValidationError('Display name must be at least 2 characters.');
      return;
    }
    setValidationError(null);

    const patch: CustomProfilePatch = {
      fullName,
      roleHeadline,
      institution,
      cgpa,
      email,
    };

    if (newProjectTitle.trim().length > 0) {
      patch.newProject = {
        title: newProjectTitle.trim(),
        year: '2026',
        domain: 'Systems',
        role: 'Lead Engineer',
        headlineMetric:
          newProjectMetric.trim() || 'Production engineering milestone',
        summary:
          newProjectSummary.trim() ||
          'Custom engineering project added via portfolio editor.',
        architecture:
          'Modular architecture tailored for performance and reliability.',
        technologies: 'TypeScript · Systems Architecture',
        outcomes: ['Added to interactive 3D Projects dossier.'],
        repositoryLabel: newProjectTitle
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
      };
    }

    onSave(patch);
    onClose();
  };

  const inputClass =
    'w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-xl bg-[#07090e] border border-[rgba(238,242,247,0.16)] text-[#eef2f7] placeholder:text-[#6e7b8f]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="anim-modal-in w-full max-w-xl max-h-[92dvh] overflow-y-auto dossier-scroll rounded-2xl border border-[rgba(238,242,247,0.14)] bg-[#0b0f18] p-5 sm:p-7 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#eef2f7]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[rgba(238,242,247,0.11)]">
          <div>
            <h2
              id="customize-modal-title"
              className="font-display text-xl font-bold tracking-tight"
            >
              Customize Portfolio Details
            </h2>
            <p className="mt-1 text-xs text-[#98a3b3]">
              Personalize your profile, academic standing, or add a project. Changes save locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize dialog"
            className="tactile-btn min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[rgba(238,242,247,0.14)] text-[#98a3b3] hover:text-[#eef2f7] hover:bg-white/[0.06] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-full-name"
                className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
              >
                Full Name
              </label>
              <input
                id="edit-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="edit-cgpa"
                className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
              >
                CGPA
              </label>
              <input
                id="edit-cgpa"
                type="text"
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-role"
              className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
            >
              Academic &amp; Technical Discipline Line
            </label>
            <input
              id="edit-role"
              type="text"
              value={roleHeadline}
              onChange={(e) => setRoleHeadline(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-institution"
                className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
              >
                Institution
              </label>
              <input
                id="edit-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="edit-email"
                className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
              >
                Email
              </label>
              <input
                id="edit-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[rgba(238,242,247,0.11)] space-y-3">
            <div className="text-xs font-semibold text-[#eef2f7]">
              Add a Featured Project (Optional)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="add-proj-title"
                  className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                >
                  Project Title
                </label>
                <input
                  id="add-proj-title"
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="ZeroCopy Mesh Router"
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="add-proj-metric"
                  className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
                >
                  Key Metric
                </label>
                <input
                  id="add-proj-metric"
                  type="text"
                  value={newProjectMetric}
                  onChange={(e) => setNewProjectMetric(e.target.value)}
                  placeholder="420k req/s · 0.9 ms P99"
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="add-proj-summary"
                className="block text-xs font-medium text-[#c4cdd9] mb-1.5"
              >
                Short Summary
              </label>
              <input
                id="add-proj-summary"
                type="text"
                value={newProjectSummary}
                onChange={(e) => setNewProjectSummary(e.target.value)}
                placeholder="Brief engineering description..."
                className={inputClass}
              />
            </div>
          </div>

          {validationError && (
            <p role="alert" className="text-xs text-red-400">
              {validationError}
            </p>
          )}

          <div className="pt-4 border-t border-[rgba(238,242,247,0.11)] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className="tactile-btn inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-xs font-medium rounded-xl border border-[rgba(238,242,247,0.16)] text-[#98a3b3] hover:text-[#eef2f7] hover:bg-white/[0.04] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Default</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="tactile-btn min-h-[44px] px-4 text-xs font-medium rounded-xl border border-[rgba(238,242,247,0.16)] text-[#eef2f7] hover:bg-white/[0.04] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tactile-btn tactile-lift min-h-[44px] px-5 text-xs font-semibold rounded-xl bg-[#5ab9fc] text-[#07090e] hover:bg-[#7cc8fd] cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
