import {
  WORLD_ACTS_META,
  type WorldActId,
} from '../portfolio/worldChoreography';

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
    <header className="fixed top-0 inset-x-0 z-40 h-12 bg-[#07090e]/92 border-b border-[rgba(238,242,247,0.11)]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onScrollTop}
          className="tactile-btn inline-flex items-center gap-2.5 min-h-[44px] pr-2 text-left cursor-pointer group shrink-0"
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
          <span className="font-display text-sm sm:text-[15px] font-semibold tracking-tight text-[#eef2f7] group-hover:text-[#5ab9fc] transition-colors whitespace-nowrap">
            {brandName}
          </span>
        </button>

        <div className="hidden sm:flex items-center gap-2 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full transition-colors duration-200"
            style={{ backgroundColor: actMeta.accentHex }}
          />
          <span className="font-sans text-xs font-medium tracking-wide text-[#98a3b3]">
            {actMeta.title}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenContact}
          className="tactile-btn inline-flex items-center justify-center min-h-[36px] px-3.5 text-xs font-semibold rounded-lg bg-[#5ab9fc] text-[#07090e] hover:bg-[#7cc8fd] whitespace-nowrap shrink-0 cursor-pointer"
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
