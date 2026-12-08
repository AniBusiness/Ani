import { useState, type FormEvent } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type {
  CustomProfilePatch,
  LightingPreset,
  PortfolioData,
} from '../portfolio/types';

interface CustomizeModalProps {
  data: PortfolioData;
  lightingPreset: LightingPreset;
  onSave: (patch: CustomProfilePatch) => void;
  onReset: () => void;
  onClose: () => void;
}

export function CustomizeModal({
  data,
  lightingPreset,
  onSave,
  onReset,
  onClose,
}: CustomizeModalProps) {
  const isDark = lightingPreset === 'studio';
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
        architecture: 'Modular architecture tailored for performance and reliability.',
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

  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';
  const dividerClass = isDark ? 'border-slate-800' : 'border-stone-200';
  const inputClass = isDark
    ? 'bg-slate-900 border-slate-700 text-slate-100'
    : 'bg-white border-stone-300 text-slate-900';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div
        className={`w-full max-w-xl max-h-[90vh] overflow-y-auto dossier-scroll rounded-2xl border p-6 sm:p-7 ${
          isDark
            ? 'bg-[#121620] border-slate-800 text-slate-100'
            : 'bg-[#FAF9F6] border-stone-300 text-slate-900'
        }`}
      >
        <div className={`flex items-start justify-between gap-4 pb-4 border-b ${dividerClass}`}>
          <div>
            <h2
              id="customize-modal-title"
              className="font-display text-xl font-semibold tracking-tight"
            >
              Customize Portfolio Details
            </h2>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Personalize your profile, academic standing, or add a featured project. Changes persist locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize dialog"
            className={`p-2 rounded-lg border shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-stone-300 text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-full-name" className="block text-xs font-medium mb-1">
                Full Name
              </label>
              <input
                id="edit-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="edit-cgpa" className="block text-xs font-medium mb-1">
                CGPA
              </label>
              <input
                id="edit-cgpa"
                type="text"
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono rounded-lg border ${inputClass}`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-role" className="block text-xs font-medium mb-1">
              Academic &amp; Technical Discipline Line
            </label>
            <input
              id="edit-role"
              type="text"
              value={roleHeadline}
              onChange={(e) => setRoleHeadline(e.target.value)}
              className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-institution" className="block text-xs font-medium mb-1">
                Institution
              </label>
              <input
                id="edit-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="edit-email" className="block text-xs font-medium mb-1">
                Email
              </label>
              <input
                id="edit-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
              />
            </div>
          </div>

          <div className={`pt-4 border-t space-y-3 ${dividerClass}`}>
            <div className="text-xs font-semibold">Add a Featured Project (Optional)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="add-proj-title" className="block text-xs font-medium mb-1">
                  Project Title
                </label>
                <input
                  id="add-proj-title"
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="e.g. ZeroCopy Mesh Router"
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
                />
              </div>
              <div>
                <label htmlFor="add-proj-metric" className="block text-xs font-medium mb-1">
                  Key Metric
                </label>
                <input
                  id="add-proj-metric"
                  type="text"
                  value={newProjectMetric}
                  onChange={(e) => setNewProjectMetric(e.target.value)}
                  placeholder="e.g. 420k req/s · 0.9 ms P99"
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
                />
              </div>
            </div>
            <div>
              <label htmlFor="add-proj-summary" className="block text-xs font-medium mb-1">
                Short Summary
              </label>
              <input
                id="add-proj-summary"
                type="text"
                value={newProjectSummary}
                onChange={(e) => setNewProjectSummary(e.target.value)}
                placeholder="Brief engineering description..."
                className={`w-full px-3 py-2 text-sm rounded-lg border ${inputClass}`}
              />
            </div>
          </div>

          {validationError && (
            <p role="alert" className="text-xs text-red-600">
              {validationError}
            </p>
          )}

          <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-3 ${dividerClass}`}>
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-stone-300 text-slate-700 hover:bg-stone-200/70'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Default</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-stone-300 text-slate-700 hover:bg-stone-200/70'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  isDark
                    ? 'bg-blue-600 text-white hover:bg-blue-500'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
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
