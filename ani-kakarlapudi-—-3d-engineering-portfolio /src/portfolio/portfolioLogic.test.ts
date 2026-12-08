import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PORTFOLIO_DATA } from './defaultData';
import {
  applyProfilePatch,
  clampExplodeFactor,
  computeAcademicStats,
  computeExplodedPosition,
  dampValue,
  filterCourses,
  filterKnowledge,
  filterProjects,
  filterSkills,
  isCameraSettled,
  validateContactForm,
} from './portfolioLogic';

test('clampExplodeFactor bounds values cleanly between 0 and 1', () => {
  assert.equal(clampExplodeFactor(-0.5), 0);
  assert.equal(clampExplodeFactor(0.45), 0.45);
  assert.equal(clampExplodeFactor(2.4), 1);
  assert.equal(clampExplodeFactor(Number.NaN), 0);
});

test('computeExplodedPosition offsets along vector proportionally to factor', () => {
  const base = { x: 1, y: 2, z: 3 };
  const dir = { x: 0, y: 1, z: 0 };
  const half = computeExplodedPosition(base, dir, 0.5, 4);
  assert.deepEqual(half, { x: 1, y: 4, z: 3 });

  const clamped = computeExplodedPosition(base, dir, 2, 4);
  assert.deepEqual(clamped, { x: 1, y: 6, z: 3 });
});

test('dampValue approaches target smoothly and settles within epsilon', () => {
  let current = 0;
  for (let i = 0; i < 60; i++) {
    current = dampValue(current, 10, 6, 0.016);
  }
  assert.ok(Math.abs(10 - current) < 0.05);

  assert.equal(
    isCameraSettled(
      { x: 1.005, y: 2, z: 3 },
      { x: 1, y: 2, z: 3 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      0.015,
    ),
    true,
  );
  assert.equal(
    isCameraSettled(
      { x: 1.5, y: 2, z: 3 },
      { x: 1, y: 2, z: 3 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      0.015,
    ),
    false,
  );
});

test('filtering courses, skills, projects, and knowledge returns exact domain matches', () => {
  const systemsCourses = filterCourses(DEFAULT_PORTFOLIO_DATA.courses, 'Systems');
  assert.ok(systemsCourses.length > 0);
  assert.ok(systemsCourses.every((c) => c.track === 'Systems'));

  const roboticsSkills = filterSkills(
    DEFAULT_PORTFOLIO_DATA.skills,
    'Robotics & CAD',
    'ros 2',
  );
  assert.equal(roboticsSkills.length, 1);
  assert.ok(roboticsSkills[0].name.includes('Robotics'));

  const aiProjects = filterProjects(DEFAULT_PORTFOLIO_DATA.projects, 'AI & ML');
  assert.ok(aiProjects.length > 0);
  assert.ok(aiProjects.every((p) => p.domain === 'AI & ML'));

  const papers = filterKnowledge(
    DEFAULT_PORTFOLIO_DATA.publications,
    'Research Paper',
    'dna',
  );
  assert.equal(papers.length, 1);
});

test('computeAcademicStats computes credit-weighted SGPA and peak', () => {
  const stats = computeAcademicStats(DEFAULT_PORTFOLIO_DATA.semesters);
  assert.equal(stats.totalCredits, 102);
  assert.equal(stats.peakSgpa, 9.6);
  assert.ok(stats.averageSgpa >= 8.7 && stats.averageSgpa <= 9.0);
});

test('validateContactForm rejects empty or invalid inputs and accepts valid submissions', () => {
  const invalid = validateContactForm({
    name: 'A',
    email: 'not-an-email',
    subject: '',
    message: 'hi',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.subject);
  assert.ok(invalid.errors.message);

  const valid = validateContactForm({
    name: 'Dr. Priya Nair',
    email: 'priya.nair@research.org',
    subject: 'Distributed Systems Role',
    message: 'We reviewed your VeritasKV paper and would like to schedule an engineering interview.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('applyProfilePatch updates profile fields and prepends custom projects cleanly', () => {
  const updated = applyProfilePatch(DEFAULT_PORTFOLIO_DATA, {
    fullName: 'Anirudh Kakarlapudi',
    cgpa: '9.65',
    newProject: {
      title: 'ZeroCopy Mesh Router',
      year: '2026',
      domain: 'Systems',
      role: 'Author',
      headlineMetric: '420k packets/sec',
      summary: 'High-throughput user-space packet router built on io_uring.',
      architecture: 'Single-threaded shard-per-core ring dispatcher.',
      technologies: 'Rust · io_uring',
      outcomes: ['Zero kernel-to-user copies on fast path.'],
      repositoryLabel: 'zerocopy-router',
    },
  });

  assert.equal(updated.profile.fullName, 'Anirudh Kakarlapudi');
  assert.equal(updated.degree.cgpa, '9.65');
  assert.equal(updated.projects.length, DEFAULT_PORTFOLIO_DATA.projects.length + 1);
  assert.equal(updated.projects[0].title, 'ZeroCopy Mesh Router');
  // Original default data must remain unmutated
  assert.equal(DEFAULT_PORTFOLIO_DATA.profile.fullName, 'Ani Kakarlapudi');
});
