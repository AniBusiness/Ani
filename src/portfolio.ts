// Consolidated portfolio data, types, validation & 3D camera choreography

export type StationId =
  | 'overview'
  | 'academics'
  | 'expertise'
  | 'projects'
  | 'knowledge'
  | 'contact';

export type LightingPreset = 'daylight' | 'dusk' | 'studio';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraPreset {
  position: Vec3;
  target: Vec3;
  mobilePosition: Vec3;
  mobileTarget: Vec3;
}

export interface StationMeta {
  id: StationId;
  label: string;
  shortTitle: string;
  exhibitNumber: string;
  subtitle: string;
  worldPosition: Vec3;
  accentHex: string;
  camera: CameraPreset;
}

export interface AcademicDegree {
  institution: string;
  degree: string;
  specialization: string;
  period: string;
  cgpa: string;
  scale: string;
  standing: string;
  thesisTitle: string;
  thesisSummary: string;
  advisor: string;
}

export interface SemesterMetric {
  semester: string;
  sgpa: number;
  credits: number;
  highlight: string;
}

export interface CourseItem {
  code: string;
  title: string;
  track: 'Core CS' | 'Systems' | 'AI & Math';
  grade: string;
  credits: number;
  summary: string;
}

export interface AcademicHonor {
  year: string;
  title: string;
  organization: string;
  detail: string;
}

export type CraftDisciplineKey =
  | 'Robotics & CAD'
  | 'AI & DNA ML'
  | 'History & Lineages'
  | 'Web & Leadership';

export interface SkillItem {
  id: string;
  name: string;
  domain: CraftDisciplineKey;
  level: 'Expert' | 'Advanced' | 'Proficient' | 'Researcher';
  years: number;
  depthScore: number;
  stack: string;
  proof: string;
}

export interface ProjectCaseStudy {
  id: string;
  title: string;
  year: string;
  domain: 'Systems' | 'AI & ML' | 'Graphics & Web';
  role: string;
  headlineMetric: string;
  summary: string;
  architecture: string;
  technologies: string;
  outcomes: string[];
  repositoryLabel: string;
}

export interface PublicationItem {
  id: string;
  title: string;
  year: string;
  category: 'Research Paper' | 'Technical Essay' | 'Architecture Note';
  venue: string;
  readTime: string;
  abstract: string;
  keyTakeaways: string[];
}

export interface CertificationItem {
  year: string;
  title: string;
  issuer: string;
  credentialId: string;
}

export interface PortfolioData {
  profile: {
    fullName: string;
    roleHeadline: string;
    location: string;
    email: string;
    github: string;
    linkedin: string;
    heroHeadline: string;
    heroLead: string;
    availability: string;
  };
  degree: AcademicDegree;
  semesters: SemesterMetric[];
  courses: CourseItem[];
  honors: AcademicHonor[];
  skills: SkillItem[];
  projects: ProjectCaseStudy[];
  publications: PublicationItem[];
  certifications: CertificationItem[];
}

export interface CustomProfilePatch {
  fullName?: string;
  roleHeadline?: string;
  location?: string;
  email?: string;
  cgpa?: string;
  institution?: string;
  heroHeadline?: string;
  newProject?: Omit<ProjectCaseStudy, 'id'>;
}

export interface ContactFormInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof ContactFormInput, string>>;
}

export const DEFAULT_PORTFOLIO_DATA: PortfolioData = {
  profile: {
    fullName: 'Ani Kakarlapudi',
    roleHeadline: 'B.Tech Mechanical (UCEK) + B.Sc Data Science & AI (IIT Madras)',
    heroHeadline: 'Mechanics, Machine Intelligence, Human DNA & Indian Imperial History.',
    heroLead:
      'Dual-degree engineer and polymath building INNO-V8 funded EMI power-harvesting drones, independent DNA machine learning prototypes, and deep research into Indian royal dynasties and classical Sanskrit chronicles.',
    location: 'Kakinada, Andhra Pradesh, India',
    email: 'ani.kakarlapudi24@gmail.com',
    github: 'github.com/anikakarlapudi',
    linkedin: 'linkedin.com/in/anikakarlapudi',
    availability: '+91-9347022157 · Open to Robotics, AI, Biotech & Cross-Functional Roles',
  },
  degree: {
    degree: 'Dual Degree: B.Tech Mechanical + B.Sc Data Science & AI',
    specialization: 'UCEK JNTU Kakinada (7.2 CGPA) & IIT Madras Online Degree (8.2 CGPA)',
    institution: 'UCEK-JNTUK & Indian Institute of Technology Madras',
    period: '2024 – 2028',
    cgpa: '7.2 / 8.2',
    scale: '10.0',
    standing: 'Class XII 96% (Sri Chaitanya) · Class X 95% (Ravindra Bharathi)',
    thesisTitle: 'Autonomous EMI Power-Harvesting Drone & Embodied AI Mechanics',
    advisor: 'INNO-V8 Innovation Fund & SPARKS (Subbu Kota Foundation)',
    thesisSummary:
      'Bridging mechanical system design (Fusion 360, CATIA, Simulink) with machine intelligence (IIT Madras Data Science & AI 8.2 CGPA, ROS 2, PX4) toward self-sustaining aerial robotics and intelligent mechanical systems.',
  },
  semesters: [
    { semester: 'Class X', sgpa: 9.5, credits: 20, highlight: 'Ravindra Bharathi School (95%)' },
    { semester: 'Class XII', sgpa: 9.6, credits: 24, highlight: 'Sri Chaitanya Jr. College (96%)' },
    { semester: 'IITM AI', sgpa: 8.2, credits: 22, highlight: 'IIT Madras B.Sc Data Science & AI (8.2)' },
    { semester: 'Mech UCEK', sgpa: 7.2, credits: 20, highlight: 'UCEK-JNTUK B.Tech Mechanical (7.2)' },
    { semester: 'CS50 Py', sgpa: 9.2, credits: 16, highlight: 'Harvard University CS50 Python' },
  ],
  courses: [
    {
      code: 'ME-CAD',
      title: 'Mechanical Systems, Kinematics & CAD Modeling',
      track: 'Systems',
      grade: 'A',
      credits: 4,
      summary: '3D mechanical assemblies, wire-gripper kinematics, Fusion 360, CATIA, and structural prototyping.',
    },
    {
      code: 'IITM-ML',
      title: 'Machine Learning, Statistics & Data Science',
      track: 'AI & Math',
      grade: 'A',
      credits: 4,
      summary: 'IIT Madras curriculum (8.2 CGPA) spanning supervised learning, NumPy pipelines, statistical modeling, and local LLMs (Ollama).',
    },
    {
      code: 'ROB-PX4',
      title: 'Autonomous Drones, ROS 2 & Flight Control',
      track: 'Systems',
      grade: 'A+',
      credits: 4,
      summary: 'PX4 autopilot pipelines, Gazebo physics validation, QGroundControl mission planning, and EMI harvesting simulation.',
    },
    {
      code: 'CS50P',
      title: 'Harvard CS50 — Programming with Python',
      track: 'Core CS',
      grade: 'Cert',
      credits: 4,
      summary: 'Completed Harvard University CS50 Python: algorithmic problem solving, unit testing, file I/O, and clean software design.',
    },
    {
      code: 'BIO-ML',
      title: 'Independent Study: Human DNA & Sequence ML',
      track: 'AI & Math',
      grade: 'Lab',
      credits: 4,
      summary: 'Self-directed startup R&D exploring genomic k-mer features, sequence motifs, and machine learning pattern discovery in human DNA.',
    },
    {
      code: 'HIS-SAN',
      title: 'Independent Study: Indian Empires & Classical Sanskrit',
      track: 'Core CS',
      grade: 'Res',
      credits: 3,
      summary: 'Deep personal study of royal Indian dynastic lineages, imperial statecraft, epigraphy, and classical Sanskrit literature.',
    },
  ],
  honors: [
    {
      title: 'INNO-V8 Innovation Fund — Phase 1 Funded',
      organization: 'Competitive Proposal Selection (April 28, 2025)',
      year: '2025',
      detail: 'Awarded Phase 1 funding for leading a 5-person team building an autonomous power-harvesting drone.',
    },
    {
      title: 'SPARKS Program Fellow — Subbu Kota Foundation',
      organization: 'Subbu Kota Foundation Innovation Cohort',
      year: '2025',
      detail: 'Selected into SPARKS to build real-world autonomous drone power-harvesting hardware from concept to simulation.',
    },
    {
      title: 'CS50 Introduction to Programming with Python',
      organization: 'Harvard University',
      year: '2024',
      detail: 'Completed Harvard CS50 Python certification alongside dual university engineering degrees.',
    },
  ],
  skills: [
    {
      id: 'sk-robotics',
      name: 'Autonomous Robotics, Drones & Flight Control',
      domain: 'Robotics & CAD',
      level: 'Advanced',
      depthScore: 93,
      years: 2,
      stack: 'ROS 2 · PX4 · Gazebo · QGroundControl · Arduino · Simulink',
      proof: 'Led a 5-person INNO-V8 funded team simulating autonomous high-voltage wire perching and EMI power extraction.',
    },
    {
      id: 'sk-cad',
      name: 'Mechanical Design, 3D Modeling & Simulation',
      domain: 'Robotics & CAD',
      level: 'Advanced',
      depthScore: 91,
      years: 2,
      stack: 'Fusion 360 · CATIA · Blender · MATLAB · Simulink',
      proof: 'Engineered custom wire-extraction gripper geometry and modeled electromagnetic power transfer & flight stability.',
    },
    {
      id: 'sk-dna-ml',
      name: 'Machine Learning, Data Science & DNA Pattern Analysis',
      domain: 'AI & DNA ML',
      level: 'Advanced',
      depthScore: 92,
      years: 2,
      stack: 'Python · NumPy · IIT Madras ML (8.2 CGPA) · Ollama LLMs · Sequence ML',
      proof: 'Built an independent DNA startup prototype applying machine learning algorithms to detect biological motifs and lineage signatures.',
    },
    {
      id: 'sk-history',
      name: 'Indian Imperial History, Royal Lineages & Sanskrit',
      domain: 'History & Lineages',
      level: 'Researcher',
      depthScore: 95,
      years: 5,
      stack: 'Royal Dynasties · Classical Sanskrit · Copper-Plate Charters · Statecraft',
      proof: 'Born into a royal Indian lineage, independently studied sovereign Indian empires, ancient chronicles, and classical Sanskrit texts.',
    },
    {
      id: 'sk-code',
      name: 'Programming, Web Platforms & DevOps Shipping',
      domain: 'Web & Leadership',
      level: 'Advanced',
      depthScore: 89,
      years: 3,
      stack: 'Python · C · HTML · CSS · JavaScript · Git · GitHub · Vercel · Linux',
      proof: 'Sole developer of Club Apex official site and Torque 2k25 National Symposium platform serving hundreds of students.',
    },
    {
      id: 'sk-lead',
      name: 'Team Leadership, Strategy & Technical Campaigns',
      domain: 'Web & Leadership',
      level: 'Advanced',
      depthScore: 90,
      years: 2,
      stack: '5-Person R&D Lead · Torque 2k25 Coordinator · Digital Growth',
      proof: 'Coordinated national engineering competitions, secured prototype funding, and ran campaigns boosting registrations.',
    },
  ],
  projects: [
    {
      id: 'proj-drone',
      title: 'Power-Harvesting Drone Prototype — EMI Aerial Perching',
      domain: 'Systems',
      year: '2025',
      role: 'Team Lead (5-Person Team) · INNO-V8 Funded',
      headlineMetric: 'INNO-V8 Phase 1 Funded · SPARKS Program · ROS 2 + PX4',
      summary:
        'Autonomous quadcopter that perches on high-voltage power lines and harvests electrical energy via Electromagnetic Induction (EMI) for extended endurance.',
      architecture:
        'Combines a Fusion 360 mechanical wire-extraction gripper, MATLAB/Simulink EMI induction efficiency modeling, and a ROS 2 + PX4 + Gazebo autonomous approach pipeline.',
      outcomes: [
        'Secured competitive Phase 1 funding from INNO-V8 Innovation Fund (April 28, 2025).',
        'Selected for the SPARKS Innovation Program by the Subbu Kota Foundation.',
        'Validated autonomous line approach, flight stability, and wire-clamping mechanics in Gazebo.',
      ],
      technologies: 'Python · MATLAB · Simulink · Fusion 360 · PX4 · ROS 2 · QGroundControl · Blender',
      repositoryLabel: 'emi-power-harvesting-drone',
    },
    {
      id: 'proj-dna-startup',
      title: 'HelixTrace — Independent DNA & ML Discovery Venture',
      domain: 'AI & ML',
      year: '2025',
      role: 'Solo Founder & Independent R&D Builder',
      headlineMetric: 'Self-Built ML Genomics Prototype · Sequence & Lineage Discovery',
      summary:
        'An intense personal startup effort born from deep fascination with human DNA—training machine learning models to detect subtle sequence motifs and ancestral signatures.',
      architecture:
        'Python and NumPy k-mer encoding pipelines paired with unsupervised clustering and local LLM research assistants (Ollama) to explore genomic markers and hereditary patterns.',
      outcomes: [
        'Built end-to-end prototype pipelines from raw biological papers and open genetic datasets.',
        'Explored how ML pattern recognition uncovers hereditary markers and sequence structure.',
        'Forged deep founder grit—iterating through failed experiments, data noise, and self-taught bioinformatics.',
      ],
      technologies: 'Python · NumPy · Machine Learning · Ollama · Sequence Analysis · Data Science',
      repositoryLabel: 'helixtrace-dna-ml-notes',
    },
    {
      id: 'proj-torque',
      title: 'Torque 2k25 — National Technical Symposium Platform',
      domain: 'Graphics & Web',
      year: '2025',
      role: 'Technical & Social Media Coordinator · UCEK-JNTUK',
      headlineMetric: 'Hundreds of National Student Participants · Full-Stack & Growth',
      summary:
        'Official web platform and cross-channel digital campaign engine powering UCEK-JNTUK’s national-level mechanical engineering symposium.',
      architecture:
        'Fast, mobile-first web architecture built from scratch with clean HTML/CSS/JS, paired with targeted social media strategy and on-ground workshop coordination.',
      outcomes: [
        'Served hundreds of engineering participants across India with live event schedules & registrations.',
        'Organized hands-on national technical competitions and engineering workshops.',
        'Drove significant surge in event reach and registrations via coordinated digital campaigns.',
      ],
      technologies: 'HTML · CSS · JavaScript · GitHub · Social Media Campaigns · Event Ops',
      repositoryLabel: 'torque-2k25-ucek',
    },
    {
      id: 'proj-apex',
      title: 'Club Apex Official Platform — UCEK-JNTUK',
      domain: 'Graphics & Web',
      year: '2024',
      role: 'Website Coordinator & Sole Developer',
      headlineMetric: 'Zero-to-One Shipped · Mobile-First · Vercel & GitHub CI',
      summary:
        'Designed, coded, and continuously maintained the official digital home for Club Apex at University College of Engineering, Kakinada.',
      architecture:
        'Responsive frontend deployed via GitHub and Vercel/Netlify workflows for effortless student access on mobile devices.',
      outcomes: [
        'Solely built and launched the entire club web presence from scratch.',
        'Improved student membership accessibility, announcements, and digital outreach.',
        'Maintained reliable version control and rapid mobile updates across club events.',
      ],
      technologies: 'HTML · CSS · JavaScript · Git · GitHub · Vercel · Netlify',
      repositoryLabel: 'club-apex-ucek',
    },
  ],
  publications: [
    {
      id: 'pub-dna',
      title: 'Inside the Human Code: Building ML Prototypes for DNA Pattern Discovery',
      venue: 'Founder Research Log · Independent Genomics Venture',
      year: '2025',
      category: 'Research Paper',
      readTime: 'Founder Story',
      abstract:
        'Why a mechanical engineering and IIT Madras data science student spent relentless late nights studying human DNA—building machine learning algorithms to spot biological sequence signatures and hereditary patterns.',
      keyTakeaways: [
        'Human DNA is nature’s densest living archive—encoding millennia of adaptation and hereditary lineage.',
        'Combining IIT Madras ML (8.2 CGPA) with self-taught bioinformatics opens frontier startup problems.',
        'Real startup grit means pushing through noisy datasets, hard math, and relentless iteration.',
      ],
    },
    {
      id: 'pub-empires',
      title: 'Chronicles of Indian Empires, Royal Lineages & Classical Sanskrit',
      venue: 'Independent Historical & Classical Study',
      year: '2025',
      category: 'Technical Essay',
      readTime: 'Heritage Chronicle',
      abstract:
        'Coming from a royal Indian lineage sparked a lifelong study of sovereign Indian kingdoms—from the Mauryas, Satavahanas, Cholas, Chalukyas, and Kakatiyas to Vijayanagara—alongside classical Sanskrit texts, statecraft, and epigraphy.',
      keyTakeaways: [
        'Studying sovereign dynasties of the Deccan, Andhra, and North India reveals timeless engineering, fortification, and governance.',
        'Reading classical Sanskrit literature and copper-plate charters preserves direct primary insight into Indian civilization.',
        'Understanding dynastic history and heritage sharpens long-horizon leadership and strategic thinking.',
      ],
    },
    {
      id: 'pub-humanoids',
      title: 'Embodied Intelligence: Fusing Mechanical Engineering with AI',
      venue: 'Engineering Vision Note · UCEK & IIT Madras',
      year: '2025',
      category: 'Architecture Note',
      readTime: 'Vision Note',
      abstract:
        'Pursuing Mechanical Engineering alongside IIT Madras Data Science & AI simultaneously is deliberate: the next wave of AI lives inside actuators, power-harvesting drones, and autonomous machines.',
      keyTakeaways: [
        'Pure software AI hits physical limits without mechanical kinematics, materials, and power engineering.',
        'Hands-on EMI drone harvesting teaches real-world constraints that textbooks never show.',
        'Goal: architect intelligent machines where mechanical craft and neural control work as one.',
      ],
    },
  ],
  certifications: [
    {
      title: 'INNO-V8 Innovation Fund — Phase 1 Funding Recipient',
      issuer: 'Autonomous Power-Harvesting Drone Proposal',
      year: 'Apr 2025',
      credentialId: 'INNO-V8-P1',
    },
    {
      title: 'SPARKS Innovation Program Fellow',
      issuer: 'Subbu Kota Foundation',
      year: 'Jan 2025',
      credentialId: 'SPARKS-2025',
    },
    {
      title: 'CS50’s Introduction to Programming with Python',
      issuer: 'Harvard University',
      year: '2024',
      credentialId: 'HARVARD-CS50P',
    },
  ],
};

export function clampExplodeFactor(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function computeExplodedPosition(
  base: Vec3,
  direction: Vec3,
  factor: number,
  magnitude: number,
): Vec3 {
  const f = clampExplodeFactor(factor);
  return {
    x: base.x + direction.x * magnitude * f,
    y: base.y + direction.y * magnitude * f,
    z: base.z + direction.z * magnitude * f,
  };
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  const alpha = 1 - Math.exp(-Math.max(0, lambda) * safeDt);
  return current + (target - current) * alpha;
}

export function isCameraSettled(
  pos: Vec3,
  targetPos: Vec3,
  look: Vec3,
  targetLook: Vec3,
  epsilon = 0.015,
): boolean {
  const posDistSq =
    (pos.x - targetPos.x) ** 2 +
    (pos.y - targetPos.y) ** 2 +
    (pos.z - targetPos.z) ** 2;
  const lookDistSq =
    (look.x - targetLook.x) ** 2 +
    (look.y - targetLook.y) ** 2 +
    (look.z - targetLook.z) ** 2;
  const epsSq = epsilon * epsilon;
  return posDistSq <= epsSq && lookDistSq <= epsSq;
}

export function filterCourses(
  courses: CourseItem[],
  track: string,
): CourseItem[] {
  if (!track || track === 'All') return courses;
  return courses.filter((course) => course.track === track);
}

export function filterSkills(
  skills: SkillItem[],
  domain: string,
  query = '',
): SkillItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  return skills.filter((skill) => {
    const domainMatch = !domain || domain === 'All' || skill.domain === domain;
    if (!domainMatch) return false;
    if (!normalizedQuery) return true;
    return (
      skill.name.toLowerCase().includes(normalizedQuery) ||
      skill.stack.toLowerCase().includes(normalizedQuery) ||
      skill.proof.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function filterProjects(
  projects: ProjectCaseStudy[],
  domain: string,
): ProjectCaseStudy[] {
  if (!domain || domain === 'All') return projects;
  return projects.filter((project) => project.domain === domain);
}

export function filterKnowledge(
  items: PublicationItem[],
  category: string,
  query = '',
): PublicationItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  return items.filter((item) => {
    const categoryMatch =
      !category || category === 'All' || item.category === category;
    if (!categoryMatch) return false;
    if (!normalizedQuery) return true;
    return (
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.abstract.toLowerCase().includes(normalizedQuery) ||
      item.venue.toLowerCase().includes(normalizedQuery)
    );
  });
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContactForm(
  input: ContactFormInput,
): ContactValidationResult {
  const errors: Partial<Record<keyof ContactFormInput, string>> = {};

  const name = input.name.trim();
  const email = input.email.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (name.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }
  if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (subject.length < 3) {
    errors.subject = 'Please add a short subject line.';
  }
  if (message.length < 10) {
    errors.message = 'Please write a message of at least 10 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeAcademicStats(semesters: SemesterMetric[]): {
  averageSgpa: number;
  peakSgpa: number;
  totalCredits: number;
} {
  if (semesters.length === 0) {
    return { averageSgpa: 0, peakSgpa: 0, totalCredits: 0 };
  }
  let weightedSum = 0;
  let totalCredits = 0;
  let peakSgpa = 0;

  for (const sem of semesters) {
    weightedSum += sem.sgpa * sem.credits;
    totalCredits += sem.credits;
    if (sem.sgpa > peakSgpa) {
      peakSgpa = sem.sgpa;
    }
  }

  const averageSgpa =
    totalCredits > 0 ? Number((weightedSum / totalCredits).toFixed(2)) : 0;

  return {
    averageSgpa,
    peakSgpa: Number(peakSgpa.toFixed(2)),
    totalCredits,
  };
}

export function applyProfilePatch(
  base: PortfolioData,
  patch: CustomProfilePatch,
): PortfolioData {
  const next: PortfolioData = {
    ...base,
    profile: { ...base.profile },
    degree: { ...base.degree },
    projects: [...base.projects],
  };

  if (patch.fullName && patch.fullName.trim().length > 0) {
    next.profile.fullName = patch.fullName.trim();
  }
  if (patch.roleHeadline && patch.roleHeadline.trim().length > 0) {
    next.profile.roleHeadline = patch.roleHeadline.trim();
  }
  if (patch.location && patch.location.trim().length > 0) {
    next.profile.location = patch.location.trim();
  }
  if (patch.email && patch.email.trim().length > 0) {
    next.profile.email = patch.email.trim();
  }
  if (patch.heroHeadline && patch.heroHeadline.trim().length > 0) {
    next.profile.heroHeadline = patch.heroHeadline.trim();
  }
  if (patch.cgpa && patch.cgpa.trim().length > 0) {
    next.degree.cgpa = patch.cgpa.trim();
  }
  if (patch.institution && patch.institution.trim().length > 0) {
    next.degree.institution = patch.institution.trim();
  }
  if (patch.newProject && patch.newProject.title.trim().length > 0) {
    const id = `proj-custom-${Date.now()}`;
    next.projects = [
      {
        id,
        ...patch.newProject,
        title: patch.newProject.title.trim(),
        summary: patch.newProject.summary.trim(),
      },
      ...next.projects,
    ];
  }

  return next;
}

export type WorldActId =
  | 'atelier'
  | 'drone'
  | 'dna'
  | 'empires'
  | 'craft'
  | 'contact';

export interface WorldActMeta {
  id: WorldActId;
  shortLabel: string;
  title: string;
  subtitle: string;
  accentHex: string;
  wideProgress: number;
  focalProgress: number;
}

export interface WorldCameraPose {
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  rimHueHex: number;
  accentLightHex: number;
  activeActIndex: number;
  /** 0 = compact/rolled/stowed wide hero state, 1 = fully deployed/unfurled close-up reading state */
  actReveals: Record<WorldActId, number>;
}

export const WORLD_ACT_IDS: readonly WorldActId[] = [
  'atelier',
  'drone',
  'dna',
  'empires',
  'craft',
  'contact',
] as const;

export const WORLD_ACTS_META: readonly WorldActMeta[] = [
  {
    id: 'atelier',
    shortLabel: 'Atelier',
    title: 'Engineering Monolith',
    subtitle: 'B.Tech Mechanical (UCEK) & B.Sc Data Science & AI (IIT Madras)',
    accentHex: '#5ab9fc',
    wideProgress: 0.0,
    focalProgress: 0.1,
  },
  {
    id: 'drone',
    shortLabel: 'EMI Drone',
    title: 'EMI Power-Harvesting Drone',
    subtitle: 'INNO-V8 Phase 1 funded autonomous high-voltage line perching',
    accentHex: '#2dd4bf',
    wideProgress: 0.19,
    focalProgress: 0.29,
  },
  {
    id: 'dna',
    shortLabel: 'HelixTrace',
    title: 'HelixTrace Genomics & ML',
    subtitle: 'Independent human DNA k-mer modeling and motif discovery',
    accentHex: '#38bdf8',
    wideProgress: 0.38,
    focalProgress: 0.48,
  },
  {
    id: 'empires',
    shortLabel: 'Empires',
    title: 'Indian Empires & Sanskrit',
    subtitle: 'Royal dynastic lineages, epigraphy, and classical statecraft',
    accentHex: '#e5a93c',
    wideProgress: 0.57,
    focalProgress: 0.67,
  },
  {
    id: 'craft',
    shortLabel: 'Academics',
    title: 'Dual-Degree Craft & Honors',
    subtitle: 'IITM 8.2 CGPA, UCEK 7.2 CGPA, Harvard CS50, and leadership',
    accentHex: '#60a5fa',
    wideProgress: 0.76,
    focalProgress: 0.85,
  },
  {
    id: 'contact',
    shortLabel: 'Uplink',
    title: 'Direct Correspondence & CV',
    subtitle: 'Kakinada, India — open to robotics, AI, and research roles',
    accentHex: '#5ab9fc',
    wideProgress: 0.93,
    focalProgress: 1.0,
  },
] as const;

/**
 * Compact 8.6-unit vertical spacing connecting 6 uniquely shaped environments
 * with bespoke thematic transitions (HV cables, molecular columns, heritage colonnade,
 * torque shaft, fiber-optic conduits).
 */
export const ACT_Y = {
  atelier: 0,
  drone: -8.6,
  dna: -17.2,
  empires: -25.8,
  craft: -34.4,
  contact: -43.0,
} as const;

export function isPortraitViewport(width: number, height: number): boolean {
  return width > 0 && height > 0 && width < 900 && height > width;
}

interface ScrollKeyframe {
  at: number;
  actIndex: number;
  accentLightHex: number;
  desktop: {
    cameraPosition: Vec3;
    cameraTarget: Vec3;
    rimHueHex: number;
  };
  mobile: {
    cameraPosition: Vec3;
    cameraTarget: Vec3;
    rimHueHex: number;
  };
}

const SCROLL_KEYFRAMES: ScrollKeyframe[] = [
  // 1A. ATELIER WIDE HERO (Aerospace Wind-Tunnel Test Bed)
  {
    at: 0.0,
    actIndex: 0,
    accentLightHex: 0x5ab9fc,
    desktop: {
      cameraPosition: { x: 0.3, y: ACT_Y.atelier + 2.75, z: 8.3 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 1.68, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.62, z: 8.6 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 1.98, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
  },
  // 1B. ATELIER ZOOM-IN + VAULT DOORS OPEN
  {
    at: 0.1,
    actIndex: 0,
    accentLightHex: 0x38bdf8,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.38, z: 3.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 2.32, z: -0.95 },
      rimHueHex: 0x3b82f6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.58, z: 4.95 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 2.54, z: -0.95 },
      rimHueHex: 0x3b82f6,
    },
  },
  // 2A. EMI DRONE WIDE HERO (Open Steel-Girder Substation Grid)
  {
    at: 0.19,
    actIndex: 1,
    accentLightHex: 0x14b8a6,
    desktop: {
      cameraPosition: { x: 0.25, y: ACT_Y.drone + 2.35, z: 8.1 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 1.48, z: 0.25 },
      rimHueHex: 0x2dd4bf,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 2.52, z: 8.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 1.85, z: 0.15 },
      rimHueHex: 0x2dd4bf,
    },
  },
  // 2B. EMI DRONE ZOOM-IN + OVERHEAD BLUEPRINT UNROLLED
  {
    at: 0.29,
    actIndex: 1,
    accentLightHex: 0x2dd4bf,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 3.08, z: 3.45 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 3.02, z: -1.45 },
      rimHueHex: 0x14b8a6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 3.58, z: 4.65 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 3.55, z: -1.45 },
      rimHueHex: 0x14b8a6,
    },
  },
  // 3A. DNA LAB WIDE HERO (Floating Hexagonal Cleanroom Glass Deck)
  {
    at: 0.38,
    actIndex: 2,
    accentLightHex: 0x06b6d4,
    desktop: {
      cameraPosition: { x: -0.32, y: ACT_Y.dna + 2.7, z: 8.3 },
      cameraTarget: { x: -0.1, y: ACT_Y.dna + 1.65, z: 0.0 },
      rimHueHex: 0x22d3ee,
    },
    mobile: {
      cameraPosition: { x: -0.06, y: ACT_Y.dna + 2.58, z: 8.65 },
      cameraTarget: { x: -0.04, y: ACT_Y.dna + 1.92, z: 0.05 },
      rimHueHex: 0x22d3ee,
    },
  },
  // 3B. DNA LAB ZOOM-IN + CYLINDRICAL BIO-SHUTTERS OPEN
  {
    at: 0.48,
    actIndex: 2,
    accentLightHex: 0x22d3ee,
    desktop: {
      cameraPosition: { x: 1.25, y: ACT_Y.dna + 2.15, z: 3.55 },
      cameraTarget: { x: 1.15, y: ACT_Y.dna + 2.08, z: -0.9 },
      rimHueHex: 0x06b6d4,
    },
    mobile: {
      cameraPosition: { x: 0.38, y: ACT_Y.dna + 2.52, z: 4.95 },
      cameraTarget: { x: 0.38, y: ACT_Y.dna + 2.48, z: -0.9 },
      rimHueHex: 0x06b6d4,
    },
  },
  // 4A. INDIAN EMPIRES WIDE HERO (Tiered Carved Sandstone Temple Courtyard)
  {
    at: 0.57,
    actIndex: 3,
    accentLightHex: 0xe5a93c,
    desktop: {
      cameraPosition: { x: 0.24, y: ACT_Y.empires + 2.75, z: 8.5 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 1.65, z: -0.1 },
      rimHueHex: 0xe5a93c,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.68, z: 8.85 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 1.98, z: 0.0 },
      rimHueHex: 0xe5a93c,
    },
  },
  // 4B. INDIAN EMPIRES ZOOM-IN + ROYAL SANSKRIT SCROLL UNROLLED
  {
    at: 0.67,
    actIndex: 3,
    accentLightHex: 0xd97706,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.28, z: 3.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 2.22, z: -1.0 },
      rimHueHex: 0xd97706,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.56, z: 4.95 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 2.52, z: -1.0 },
      rimHueHex: 0xd97706,
    },
  },
  // 5A. CRAFT & ACADEMICS WIDE HERO (Cast-Iron Precision Optical Breadboard)
  {
    at: 0.76,
    actIndex: 4,
    accentLightHex: 0x60a5fa,
    desktop: {
      cameraPosition: { x: -0.24, y: ACT_Y.craft + 2.65, z: 8.4 },
      cameraTarget: { x: 0.0, y: ACT_Y.craft + 1.55, z: 0.1 },
      rimHueHex: 0x3b82f6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.craft + 2.58, z: 8.7 },
      cameraTarget: { x: 0.0, y: ACT_Y.craft + 1.88, z: 0.1 },
      rimHueHex: 0x3b82f6,
    },
  },
  // 5B. CRAFT ZOOM-IN + HINGED DRAFTING FOLIO RAISED
  {
    at: 0.85,
    actIndex: 4,
    accentLightHex: 0x3b82f6,
    desktop: {
      cameraPosition: { x: 1.12, y: ACT_Y.craft + 2.48, z: 3.55 },
      cameraTarget: { x: 1.05, y: ACT_Y.craft + 2.38, z: -1.0 },
      rimHueHex: 0x60a5fa,
    },
    mobile: {
      cameraPosition: { x: 0.32, y: ACT_Y.craft + 2.54, z: 4.95 },
      cameraTarget: { x: 0.32, y: ACT_Y.craft + 2.48, z: -1.0 },
      rimHueHex: 0x60a5fa,
    },
  },
  // 6A. HIGH-TECH ORBITAL COMMAND & HOLO-TERMINAL WIDE HERO
  {
    at: 0.93,
    actIndex: 5,
    accentLightHex: 0x38bdf8,
    desktop: {
      cameraPosition: { x: 0.2, y: ACT_Y.contact + 2.45, z: 7.9 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 1.55, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.52, z: 8.4 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 1.85, z: 0.0 },
      rimHueHex: 0x5ab9fc,
    },
  },
  // 6B. HIGH-TECH HOLOGRAPHIC HUD PROJECTED & ROBOTIC ARMS DEPLOYED FINALE
  {
    at: 1.0,
    actIndex: 5,
    accentLightHex: 0x5ab9fc,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.12, z: 4.35 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 2.04, z: -0.75 },
      rimHueHex: 0x0ea5e9,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.46, z: 5.15 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 2.42, z: -0.75 },
      rimHueHex: 0x0ea5e9,
    },
  },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Quintic C2-continuous easing for silky zero-jerk camera flight */
function smootherstep01(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const rA = (hexA >> 16) & 255;
  const gA = (hexA >> 8) & 255;
  const bA = hexA & 255;
  const rB = (hexB >> 16) & 255;
  const gB = (hexB >> 8) & 255;
  const bB = hexB & 255;
  return (
    (Math.round(lerp(rA, rB, t)) << 16) |
    (Math.round(lerp(gA, gB, t)) << 8) |
    Math.round(lerp(bA, bB, t))
  );
}

export function computeActReveal(
  progress: number,
  openStart: number,
  openEnd: number,
): number {
  if (openEnd <= openStart) return 1;
  return smoothstep01((progress - openStart) / (openEnd - openStart));
}

export function computeSgpaBarHeight(
  score: number,
  minScale = 5.5,
  maxScale = 10.0,
): number {
  const normalized = clamp01((score - minScale) / (maxScale - minScale));
  return Number((0.55 + normalized * 1.45).toFixed(3));
}

export function computeScrollProgress(
  scrollTop: number,
  scrollHeight: number,
  viewportHeight: number,
): number {
  const maxScroll = scrollHeight - viewportHeight;
  if (maxScroll <= 0) return 0;
  return clamp01(scrollTop / maxScroll);
}

export function evaluateWorldCameraPose(
  progress: number,
  isMobile: boolean,
): WorldCameraPose {
  const p = clamp01(progress);

  let lower = SCROLL_KEYFRAMES[0];
  let upper = SCROLL_KEYFRAMES[SCROLL_KEYFRAMES.length - 1];

  for (let i = 0; i < SCROLL_KEYFRAMES.length - 1; i++) {
    if (p >= SCROLL_KEYFRAMES[i].at && p <= SCROLL_KEYFRAMES[i + 1].at) {
      lower = SCROLL_KEYFRAMES[i];
      upper = SCROLL_KEYFRAMES[i + 1];
      break;
    }
  }

  const span = upper.at - lower.at;
  const rawT = span > 0 ? clamp01((p - lower.at) / span) : 0;
  const isInterActTransition = lower.actIndex !== upper.actIndex;

  const easedT = isInterActTransition
    ? smootherstep01(rawT)
    : rawT < 0.06
      ? 0
      : rawT > 0.94
        ? 1
        : smootherstep01((rawT - 0.06) / 0.88);

  const a = isMobile ? lower.mobile : lower.desktop;
  const b = isMobile ? upper.mobile : upper.desktop;

  const camPos = lerpVec3(a.cameraPosition, b.cameraPosition, easedT);
  const camTarget = lerpVec3(a.cameraTarget, b.cameraTarget, easedT);

  // Smooth cinematic crane pull-back & S-curve sweep between worlds
  if (isInterActTransition) {
    const arc = Math.sin(Math.PI * easedT);
    const sweepDir = lower.actIndex % 2 === 0 ? 1 : -1;
    const pullBackZ = isMobile ? 2.8 : 3.2;
    const sweepX = (isMobile ? 0.85 : 1.65) * sweepDir;

    camPos.z += pullBackZ * arc;
    camPos.x += sweepX * arc;
    camTarget.y -= 0.7 * arc;
    camTarget.z -= 0.35 * arc;
  }

  const actReveals: Record<WorldActId, number> = {
    atelier: computeActReveal(p, 0.015, 0.088),
    drone: computeActReveal(p, 0.2, 0.278),
    dna: computeActReveal(p, 0.39, 0.468),
    empires: computeActReveal(p, 0.58, 0.658),
    craft: computeActReveal(p, 0.77, 0.838),
    contact: computeActReveal(p, 0.935, 0.992),
  };

  return {
    cameraPosition: camPos,
    cameraTarget: camTarget,
    rimHueHex: lerpHexColor(a.rimHueHex, b.rimHueHex, easedT),
    accentLightHex: lerpHexColor(
      lower.accentLightHex,
      upper.accentLightHex,
      easedT,
    ),
    activeActIndex: easedT < 0.5 ? lower.actIndex : upper.actIndex,
    actReveals,
  };
}

export function getActiveActFromProgress(progress: number): WorldActId {
  const p = clamp01(progress);
  if (p < 0.15) return 'atelier';
  if (p < 0.34) return 'drone';
  if (p < 0.53) return 'dna';
  if (p < 0.72) return 'empires';
  if (p < 0.89) return 'craft';
  return 'contact';
}

export function isTapGesture(
  deltaX: number,
  deltaY: number,
  durationMs: number,
): boolean {
  const distSq = deltaX * deltaX + deltaY * deltaY;
  return distSq <= 10 * 10 && durationMs <= 450;
}
