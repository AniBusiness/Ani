import type {
  ContactFormInput,
  ContactValidationResult,
  CourseItem,
  CustomProfilePatch,
  PortfolioData,
  ProjectCaseStudy,
  PublicationItem,
  SemesterMetric,
  SkillItem,
  Vec3,
} from './types';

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
