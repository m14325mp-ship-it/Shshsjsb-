import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeEffectivePressure,
  floodFillImageData,
  hexToRgb,
  rgbToHex,
  UndoStack,
} from '../drawingEngine.ts';
import {
  computeMotionPath,
  EASING_PRESETS,
  evaluateCubicBezier,
  evaluateProperty,
  evaluateTrackTransform,
  formatTimecode,
  moveCelFrame,
  upsertKeyframe,
} from '../animationEngine.ts';
import {
  buildSkinMeshForBones,
  computeWorldBones,
  createDefaultArmRig,
  evaluateSkinnedMesh,
  solveBoneChainIK,
  solveTwoBoneIK,
} from '../riggingEngine.ts';
import {
  addEmptyToolSlot,
  createDefaultLayoutPreset,
  groupTwoToolSlots,
  reorderToolSlots,
  ungroupToolSlot,
} from '../layoutEngine.ts';
import type { TimelineTrack } from '../../types/studio.ts';

function makeTrack(): TimelineTrack {
  return {
    id: 'trk_test',
    name: 'Test Track',
    type: 'animation',
    color: '#ff2d6b',
    visible: true,
    locked: false,
    muted: false,
    expanded: true,
    layerIds: ['l1'],
    frames: [{ id: 'c1', startFrame: 0, duration: 6, layerId: 'l1' }],
    keyframes: [],
    motionPath: [],
    bones: [],
    audioClips: [],
    videoClips: [],
  };
}

test('Drawing Engine: hex/rgb round-trip and stylus pressure', () => {
  const rgb = hexToRgb('#ff2d6b');
  assert.deepEqual(rgb, { r: 255, g: 45, b: 107 });
  assert.equal(rgbToHex(rgb.r, rgb.g, rgb.b), '#ff2d6b');

  // Stylus pen respects hardware pressure directly
  assert.equal(computeEffectivePressure(0.72, 'pen', 12, 16), 0.72);
  // Mouse falls back smoothly inside 0.28..0.95
  const fallback = computeEffectivePressure(0.5, 'mouse', 20, 16);
  assert.ok(fallback >= 0.28 && fallback <= 0.95);
});

test('Drawing Engine: scanline flood fill fills contiguous bounded region', () => {
  const w = 10, h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  // Paint a vertical black wall at x=5
  for (let y = 0; y < h; y++) {
    const idx = (y * w + 5) * 4;
    data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 255;
  }
  const fakeImgData = { width: w, height: h, data } as ImageData;
  const filled = floodFillImageData(fakeImgData, 2, 2, '#ff0000', 5);
  assert.equal(filled, 50); // Left half x=0..4, y=0..9
  // Right half stays transparent
  assert.equal(data[(2 * w + 7) * 4 + 3], 0);
});

test('Drawing Engine: Undo/Redo stack', () => {
  const stack = new UndoStack(5);
  assert.equal(stack.canUndo, false);
  stack.push({ layerId: 'l1', imageDataUrl: 'state1' });
  stack.push({ layerId: 'l1', imageDataUrl: 'state2' });
  assert.equal(stack.canUndo, true);
  const u1 = stack.undo({ layerId: 'l1', imageDataUrl: 'state3' });
  assert.equal(u1?.imageDataUrl, 'state2');
  const r1 = stack.redo({ layerId: 'l1', imageDataUrl: 'state2' });
  assert.equal(r1?.imageDataUrl, 'state3');
});

test('Animation Engine: timecode formatting and Bezier solver', () => {
  assert.equal(formatTimecode(0, 24), '00:00:00.000');
  assert.equal(formatTimecode(24, 24), '00:00:01.000');
  assert.equal(formatTimecode(36, 12), '00:00:03.000');

  assert.equal(evaluateCubicBezier(EASING_PRESETS.linear, 0.5), 0.5);
  const easeMid = evaluateCubicBezier(EASING_PRESETS.easeIn, 0.5);
  assert.ok(easeMid < 0.5, 'easeIn must be slower than linear at t=0.5');
});

test('Animation Engine: keyframe interpolation across properties & motion paths', () => {
  let track = makeTrack();
  track = upsertKeyframe(track, 0, 'x', 0, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 10, 'x', 100, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 0, 'y', 0, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 10, 'y', 50, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 0, 'opacity', 0, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 10, 'opacity', 1, EASING_PRESETS.linear);
  track = upsertKeyframe(track, 0, 'visibility', true);
  track = upsertKeyframe(track, 5, 'visibility', false);
  track = upsertKeyframe(track, 0, 'color', '#000000', EASING_PRESETS.linear);
  track = upsertKeyframe(track, 10, 'color', '#ffffff', EASING_PRESETS.linear);

  const tf = evaluateTrackTransform(track, 5);
  assert.equal(Math.round(tf.x), 50);
  assert.equal(Math.round(tf.y), 25);
  assert.equal(Number(tf.opacity.toFixed(2)), 0.5);
  assert.equal(tf.visibility, false);
  assert.equal(evaluateProperty(track.keyframes, 'color', 5, '#000000'), '#808080');

  const path = computeMotionPath(track, 5);
  assert.ok(path.length >= 6);

  const moved = moveCelFrame(track, 'c1', 4);
  assert.equal(moved.frames[0].startFrame, 4);
});

test('Rigging Engine: Forward Kinematics, 2-Bone IK, FABRIK & Multi-Influence Skinning', () => {
  const { bones } = createDefaultArmRig(1280, 720);
  const world = computeWorldBones(bones);
  assert.equal(world.length, 3);
  assert.equal(Math.round(world[1].startX), Math.round(world[0].endX));

  // Analytical 2-bone IK convergence
  const solved2 = solveTwoBoneIK(0, 0, 100, 100, 120, 60, 1);
  const ex = Math.cos(solved2.rootAngle) * 100 + Math.cos(solved2.rootAngle + solved2.childLocalAngle) * 100;
  const ey = Math.sin(solved2.rootAngle) * 100 + Math.sin(solved2.rootAngle + solved2.childLocalAngle) * 100;
  assert.ok(Math.hypot(ex - 120, ey - 60) < 0.5, '2-bone IK end effector should hit target');

  // FABRIK 3-bone IK chain convergence
  const tipId = bones[2].id;
  const targetX = bones[0].x + 190;
  const targetY = bones[0].y + 80;
  const fabrikBones = solveBoneChainIK(bones, tipId, targetX, targetY, 20);
  const fabrikWorld = computeWorldBones(fabrikBones);
  const tipEnd = fabrikWorld[2];
  assert.ok(Math.hypot(tipEnd.endX - targetX, tipEnd.endY - targetY) < 2, 'FABRIK tip should converge near target');

  // Multi-influence skinning normalized weights
  const mesh = buildSkinMeshForBones(bones, 24);
  assert.ok(mesh.vertices.length > 0);
  const weightSum = mesh.vertices[0].weights.reduce((acc, w) => acc + w.weight, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-4, 'Skin vertex weights must sum to 1');
  const deformed = evaluateSkinnedMesh(mesh, fabrikBones);
  assert.equal(deformed.length, mesh.vertices.length);
});

test('Layout Engine: reorder, group, ungroup, and empty slots', () => {
  const layout = createDefaultLayoutPreset();
  const reordered = reorderToolSlots(layout.toolSlots, 0, 2);
  assert.equal(reordered[2].id, layout.toolSlots[0].id);

  const grouped = groupTwoToolSlots(reordered, 0, 1, 'Brushes');
  assert.equal(grouped[0].kind, 'group');
  if (grouped[0].kind === 'group') {
    assert.equal(grouped[0].tools.length, 2);
  }

  const ungrouped = ungroupToolSlot(grouped, 0);
  assert.equal(ungrouped.length, reordered.length);

  const withEmpty = addEmptyToolSlot(ungrouped);
  assert.equal(withEmpty[withEmpty.length - 1].kind, 'empty');
});

test('Additive Engine Helpers: resize/move/split cel, retime keyframes, reorder layers, stroke smoothing', async () => {
  const {
    moveCelToFrame,
    moveKeyframesAtFrame,
    reorderArrayItem,
    resizeCelFrame,
    splitCelAtFrame,
  } = await import('../animationEngine.ts');
  const { applyPressureCurve, smoothStrokePoint } = await import('../drawingEngine.ts');

  let track = makeTrack(); // frame c1: start=0, dur=6
  track = moveCelToFrame(track, 'c1', 4, 48);
  assert.equal(track.frames[0].startFrame, 4);

  track = resizeCelFrame(track, 'c1', 2, 10, 48);
  assert.equal(track.frames[0].startFrame, 2);
  assert.equal(track.frames[0].duration, 10);

  track = splitCelAtFrame(track, 'c1', 7);
  assert.equal(track.frames.length, 2);
  assert.equal(track.frames[0].duration, 5);
  assert.equal(track.frames[1].startFrame, 7);
  assert.equal(track.frames[1].duration, 5);

  track = upsertKeyframe(track, 2, 'x', 10);
  track = moveKeyframesAtFrame(track, 2, 9, 48);
  assert.equal(track.keyframes[0].frame, 9);

  const arr = reorderArrayItem(['a', 'b', 'c'], 0, 2);
  assert.deepEqual(arr, ['b', 'c', 'a']);

  const smoothed = smoothStrokePoint(
    { x: 0, y: 0, pressure: 0.2, time: 0 },
    { x: 10, y: 20, pressure: 1, time: 16 },
    0.5
  );
  assert.equal(smoothed.x, 5);
  assert.equal(smoothed.y, 10);
  assert.ok(applyPressureCurve(0.5, 0.85) > 0.5);
});
