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
