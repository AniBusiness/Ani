import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Mail,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { validateContactForm } from '../portfolio/portfolioLogic';
import type { ContactFormInput, PortfolioData } from '../portfolio/types';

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
