import type { WorldActId } from '../portfolio/worldChoreography';

interface TopBarProps {
  brandName: string;
  activeAct: WorldActId;
  scrollProgress: number;
  onScrollTop: () => void;
  onOpenContact: () => void;
}

const CHAPTER_LABELS: Record<WorldActId, string> = {
  atelier: '01 · Engineering Monolith',
  drone: '02 · EMI Power Drone',
  dna: '03 · HelixTrace DNA & ML',
  empires: '04 · Indian Empires & Sanskrit',
  craft: '05 · Academics & Craft',
  contact: '06 · Contact & Resume',
};

export function TopBar({
  brandName,
  activeAct,
  scrollProgress,
  onScrollTop,
  onOpenContact,
}: TopBarProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-40 h-[48px] bg-[#090B10]/85 border-b border-white/10">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onScrollTop}
          className="font-display text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-blue-400 transition-colors cursor-pointer"
        >
          {brandName}
        </button>

        <span className="hidden sm:inline-block font-mono text-[11px] tracking-wide uppercase text-slate-400 whitespace-nowrap">
          {CHAPTER_LABELS[activeAct]}
        </span>

        <button
          type="button"
          onClick={onOpenContact}
          className="inline-flex items-center justify-center min-h-[34px] px-3.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Contact &amp; CV
        </button>
      </div>

      {/* Subtle 2px continuous scroll progress hairline */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/5 pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-blue-500 transition-[width] duration-100 ease-out"
          style={{ width: `${Math.round(scrollProgress * 100)}%` }}
        />
      </div>
    </header>
  );
}
