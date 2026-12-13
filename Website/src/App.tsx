import { useCallback, useEffect, useState } from 'react';
import { ContactDrawer } from './components/ContactDrawer';
import { CustomizeModal } from './components/CustomizeModal';
import { TopBar } from './components/TopBar';
import { DEFAULT_PORTFOLIO_DATA } from './portfolio/defaultData';
import { applyProfilePatch } from './portfolio/portfolioLogic';
import { getActiveActFromProgress } from './portfolio/worldChoreography';
import type { CustomProfilePatch, PortfolioData } from './portfolio/types';
import { WorldCanvas3D } from './scene/WorldCanvas3D';

const STORAGE_KEY = 'diegetic3d_ani_polymath_v5';

function loadInitialPortfolio(): PortfolioData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PORTFOLIO_DATA;
    const parsed = JSON.parse(raw) as PortfolioData;
    if (
      parsed &&
      parsed.profile &&
      parsed.degree &&
      Array.isArray(parsed.projects)
    ) {
      return parsed;
    }
    return DEFAULT_PORTFOLIO_DATA;
  } catch {
    return DEFAULT_PORTFOLIO_DATA;
  }
}

export default function App() {
  const [portfolioData, setPortfolioData] =
    useState<PortfolioData>(loadInitialPortfolio);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [contactOpen, setContactOpen] = useState<boolean>(false);
  const [customizeOpen, setCustomizeOpen] = useState<boolean>(false);

  const activeAct = getActiveActFromProgress(scrollProgress);

  const handleScrollTop = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'instant' : 'smooth',
    });
  }, []);

  const handleSaveProfile = useCallback((patch: CustomProfilePatch) => {
    setPortfolioData((prev) => {
      const next = applyProfilePatch(prev, patch);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const handleResetProfile = useCallback(() => {
    setPortfolioData(DEFAULT_PORTFOLIO_DATA);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage issues
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (customizeOpen) setCustomizeOpen(false);
        else if (contactOpen) setContactOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customizeOpen, contactOpen]);

  return (
    <div
      className="relative bg-[#07090e] text-[#eef2f7]"
      data-act={activeAct}
      data-scroll-pct={Math.round(scrollProgress * 100)}
    >
      {/* Full-Viewport Pure-Scroll Diegetic 3D World (zero bottom buttons, zero floating text cards) */}
      <WorldCanvas3D
        data={portfolioData}
        onProgressChange={setScrollProgress}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Minimal Architectural Header */}
      <TopBar
        brandName={portfolioData.profile.fullName}
        activeAct={activeAct}
        scrollProgress={scrollProgress}
        onScrollTop={handleScrollTop}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Generous Continuous Vertical Scroll Rail (1050svh) driving Close-Up -> Zoom-Out Reveals */}
      <main
        className="relative z-10 pointer-events-none"
        aria-label="3D Scroll Portfolio"
      >
        <section id="atelier" aria-label="Engineering Monolith" className="h-[190svh]">
          <h1 className="sr-only">
            {portfolioData.profile.fullName} — {portfolioData.profile.roleHeadline}
          </h1>
        </section>
        <section
          id="drone"
          aria-label="Autonomous EMI Power-Harvesting Drone"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            INNO-V8 Funded Autonomous EMI Power-Harvesting Drone Substation
          </h2>
        </section>
        <section
          id="dna"
          aria-label="Human DNA and Machine Learning Venture"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            HelixTrace — Independent Human DNA &amp; Machine Learning Startup
          </h2>
        </section>
        <section
          id="empires"
          aria-label="Indian Empires, Royal Lineage and Classical Sanskrit"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            Indian Imperial History, Royal Lineages &amp; Classical Sanskrit Chronicles
          </h2>
        </section>
        <section
          id="craft"
          aria-label="Dual-Degree Academics and Mechanical AI Craft"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            IIT Madras 8.2 CGPA, UCEK 7.2 CGPA &amp; Mechanical Engineering Craft
          </h2>
        </section>
        <section
          id="contact"
          aria-label="Contact Prism and Resume"
          className="h-[110svh]"
        >
          <h2 className="sr-only">Direct Contact Prism &amp; Resume PDF</h2>
        </section>
      </main>

      {/* On-Demand Contact & Resume PDF Drawer */}
      {contactOpen && (
        <ContactDrawer
          data={portfolioData}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onClose={() => setContactOpen(false)}
        />
      )}

      {/* Personalize 3D Portfolio Data Modal */}
      {customizeOpen && (
        <CustomizeModal
          data={portfolioData}
          lightingPreset="studio"
          onSave={handleSaveProfile}
          onReset={handleResetProfile}
          onClose={() => setCustomizeOpen(false)}
        />
      )}
    </div>
  );
}
