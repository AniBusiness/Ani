import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACT_Y,
  computeActReveal,
  computeScrollProgress,
  computeSgpaBarHeight,
  evaluateWorldCameraPose,
  getActiveActFromProgress,
  isPortraitViewport,
  isTapGesture,
} from './worldChoreography.ts';

test('computeScrollProgress clamps cleanly across document scroll bounds', () => {
  assert.equal(computeScrollProgress(0, 5000, 800), 0);
  assert.equal(computeScrollProgress(-100, 5000, 800), 0);
  assert.equal(computeScrollProgress(4200, 5000, 800), 1);
  assert.equal(computeScrollProgress(6000, 5000, 800), 1);
  assert.equal(computeScrollProgress(2100, 5000, 800), 0.5);
  assert.equal(computeScrollProgress(100, 800, 800), 0);
});

test('computeSgpaBarHeight maps real academic scores proportionally', () => {
  const low = computeSgpaBarHeight(6.6);
  const mid = computeSgpaBarHeight(7.2);
  const iitm = computeSgpaBarHeight(8.2);
  const high = computeSgpaBarHeight(9.6);
  assert.ok(low < mid && mid < iitm && iitm < high);
  assert.ok(low >= 0.55 && high <= 2.0);
});

test('computeActReveal transitions smoothly from 0 (furled) to 1 (unfurled)', () => {
  assert.equal(computeActReveal(0.0, 0.02, 0.09), 0);
  assert.equal(computeActReveal(0.02, 0.02, 0.09), 0);
  const mid = computeActReveal(0.055, 0.02, 0.09);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(computeActReveal(0.09, 0.02, 0.09), 1);
  assert.equal(computeActReveal(0.5, 0.02, 0.09), 1);
});

test('evaluateWorldCameraPose starts wide hero, zooms in with unfurling, and arcs outward during inter-act transitions', () => {
  const wideAtelierDesktop = evaluateWorldCameraPose(0, false);
  const zoomAtelierDesktop = evaluateWorldCameraPose(0.1, false);
  assert.equal(wideAtelierDesktop.activeActIndex, 0);
  assert.equal(wideAtelierDesktop.actReveals.atelier, 0);
  assert.ok(
    wideAtelierDesktop.cameraPosition.z > zoomAtelierDesktop.cameraPosition.z + 3,
    'Atelier starts wide then zooms in on scroll',
  );
  assert.equal(zoomAtelierDesktop.actReveals.atelier, 1);

  // Inter-act transition between Atelier zoom (0.10) and Drone wide (0.19) pulls back in a cinematic orbital arc
  const midTrans = evaluateWorldCameraPose(0.145, false);
  const linearMidZ =
    (zoomAtelierDesktop.cameraPosition.z +
      evaluateWorldCameraPose(0.19, false).cameraPosition.z) /
    2;
  assert.ok(
    midTrans.cameraPosition.z > linearMidZ + 2.5,
    'Transition arcs outward in Z to smoothly clear the outgoing stage',
  );
  assert.ok(
    Math.abs(midTrans.cameraPosition.x) > 1.0,
    'Transition sweeps gently sideways in an orbital curve',
  );

  // Empires: wide hero with furled royal scroll -> zoom-in with fully unrolled scroll
  const empiresWide = evaluateWorldCameraPose(0.57, false);
  const empiresZoom = evaluateWorldCameraPose(0.67, false);
  assert.equal(empiresWide.actReveals.empires, 0);
  assert.equal(empiresZoom.actReveals.empires, 1);
  assert.ok(empiresWide.cameraPosition.z > empiresZoom.cameraPosition.z + 3);

  // Contact Finale: wide observatory arrival -> zoom-in open contact signet
  const contactWide = evaluateWorldCameraPose(0.93, false);
  const contactZoom = evaluateWorldCameraPose(1.0, false);
  assert.equal(contactWide.activeActIndex, 5);
  assert.equal(contactZoom.activeActIndex, 5);
  assert.equal(contactWide.actReveals.contact, 0);
  assert.equal(contactZoom.actReveals.contact, 1);
  assert.ok(contactWide.cameraPosition.z > contactZoom.cameraPosition.z + 2.5);
  assert.ok(Math.abs(contactZoom.cameraTarget.y - (ACT_Y.contact + 2.04)) < 0.1);
});

test('getActiveActFromProgress maps all 6 scroll worlds cleanly', () => {
  assert.equal(getActiveActFromProgress(0.0), 'atelier');
  assert.equal(getActiveActFromProgress(0.1), 'atelier');
  assert.equal(getActiveActFromProgress(0.24), 'drone');
  assert.equal(getActiveActFromProgress(0.44), 'dna');
  assert.equal(getActiveActFromProgress(0.62), 'empires');
  assert.equal(getActiveActFromProgress(0.8), 'craft');
  assert.equal(getActiveActFromProgress(0.96), 'contact');
  assert.equal(getActiveActFromProgress(1.0), 'contact');
});

test('isTapGesture distinguishes taps from scroll drags cleanly', () => {
  assert.equal(isTapGesture(2, -3, 140), true);
  assert.equal(isTapGesture(0, 28, 180), false);
  assert.equal(isTapGesture(2, 2, 700), false);
});

test('isPortraitViewport & mobile camera framing keep portrait distances close and proportional', () => {
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(isPortraitViewport(430, 932), true);
  assert.equal(isPortraitViewport(1280, 720), false);
  assert.equal(isPortraitViewport(844, 390), false);

  const mobileWide = evaluateWorldCameraPose(0.0, true);
  const mobileZoom = evaluateWorldCameraPose(0.1, true);
  assert.ok(mobileWide.cameraPosition.z <= 9.0);
  assert.ok(mobileZoom.cameraPosition.z <= 6.0);
});
