import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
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
    window.setTimeout(() => setCopied(false), 2000);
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0F141F] border border-white/12 text-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-amber-400">
              Direct Correspondence &amp; CV
            </p>
            <h2
              id="contact-drawer-title"
              className="font-display text-lg font-semibold text-white"
            >
              {data.profile.fullName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact drawer"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-2 min-h-[42px] px-3.5 text-xs font-medium rounded-xl bg-[#090B10] border border-white/15 text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span>Copied Email</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>{data.profile.email}</span>
                </>
              )}
            </button>

            <a
              href="/assets/aistudio/Ani_Resume_5e0998a4.pdf"
              download="Ani_Kakarlapudi_Resume.pdf"
              className="inline-flex items-center gap-2 min-h-[42px] px-3.5 text-xs font-semibold rounded-xl bg-amber-600 text-white hover:bg-amber-500 cursor-pointer"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Resume PDF</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadCv}
              className="inline-flex items-center gap-2 min-h-[42px] px-3.5 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export CV JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomize();
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-3.5 text-xs font-medium rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Customize 3D Data</span>
            </button>
          </div>

          {submitted ? (
            <div className="py-4 space-y-3 border-t border-white/10">
              <h3 className="font-display text-base font-semibold text-white">
                Inquiry Recorded
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Thank you, <span className="font-semibold text-white">{submitted.name}</span>. Your note regarding{' '}
                <span className="font-semibold text-white">{submitted.subject}</span> is ready for{' '}
                <span className="font-mono text-slate-200">{data.profile.email}</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(null);
                  setForm(EMPTY_FORM);
                }}
                className="min-h-[42px] px-4 text-xs font-semibold rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 cursor-pointer"
              >
                Send Another Note
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-3.5 pt-4 border-t border-white/10"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="drawer-name"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="drawer-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Dr. Priya Nair"
                    className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl bg-[#090B10] border border-white/15 text-slate-100 placeholder:text-slate-500"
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
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="drawer-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@organization.com"
                    className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl bg-[#090B10] border border-white/15 text-slate-100 placeholder:text-slate-500"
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
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Subject
                </label>
                <input
                  id="drawer-subject"
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Systems Engineering Role or Research Collaboration"
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl bg-[#090B10] border border-white/15 text-slate-100 placeholder:text-slate-500"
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
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Message
                </label>
                <textarea
                  id="drawer-message"
                  rows={3}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Share details about the role, research topic, or systems problem..."
                  className="w-full px-3 py-2 text-sm rounded-xl bg-[#090B10] border border-white/15 text-slate-100 placeholder:text-slate-500"
                />
                {errors.message && (
                  <p role="alert" className="mt-1 text-xs text-red-400">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-5 py-2 text-sm font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                Send Inquiry
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
