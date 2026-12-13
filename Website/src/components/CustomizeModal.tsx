import { useState, type FormEvent } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type {
  CustomProfilePatch,
  LightingPreset,
  PortfolioData,
} from '../portfolio/types';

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
