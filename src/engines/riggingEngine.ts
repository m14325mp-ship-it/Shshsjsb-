import type { BoneNode, RigMesh, SkinVertex } from '../types/studio';
import { createId } from './animationEngine';

export interface WorldBoneTransform {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  worldAngle: number;
  length: number;
  color: string;
  name: string;
  parentId: string | null;
}

/**
 * Computes Forward Kinematics world-space start/end coordinates for every bone.
 */
export function computeWorldBones(bones: BoneNode[]): WorldBoneTransform[] {
  const byId = new Map<string, BoneNode>();
  bones.forEach((b) => byId.set(b.id, b));
  const computed = new Map<string, WorldBoneTransform>();

  function resolve(bone: BoneNode): WorldBoneTransform {
    const cached = computed.get(bone.id);
    if (cached) return cached;

    let startX = bone.x;
    let startY = bone.y;
    let parentAngle = 0;

    if (bone.parentId && byId.has(bone.parentId)) {
      const parent = resolve(byId.get(bone.parentId)!);
      startX = parent.endX;
      startY = parent.endY;
      parentAngle = parent.worldAngle;
    }

    const worldAngle = parentAngle + bone.localAngle;
    const endX = startX + Math.cos(worldAngle) * bone.length;
    const endY = startY + Math.sin(worldAngle) * bone.length;

    const result: WorldBoneTransform = {
      id: bone.id,
      startX,
      startY,
      endX,
      endY,
      worldAngle,
      length: bone.length,
      color: bone.color,
      name: bone.name,
      parentId: bone.parentId,
    };
    computed.set(bone.id, result);
    return result;
  }

  return bones.map(resolve);
}

/**
 * Analytical 2-Bone Inverse Kinematics solver using the Law of Cosines.
 * Returns updated localAngles for both root and child bones.
 */
export function solveTwoBoneIK(
  rootX: number,
  rootY: number,
  L1: number,
  L2: number,
  targetX: number,
  targetY: number,
  bendDirection: 1 | -1 = 1
): { rootAngle: number; childLocalAngle: number } {
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(1e-3, L1 + L2 - 1e-3);
  const minReach = Math.abs(L1 - L2) + 1e-3;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosShoulder = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const shoulderOffset = Math.acos(cosShoulder);

  const cosElbow = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2)));
  const elbowAngle = Math.acos(cosElbow);

  const rootAngle = baseAngle - bendDirection * shoulderOffset;
  const childLocalAngle = bendDirection * (Math.PI - elbowAngle);
  return { rootAngle, childLocalAngle };
}

/**
 * Solves IK along a chain ending at `endBoneId` toward `(targetX, targetY)`.
 * Uses analytical 2-bone solver for 2-link chains, and FABRIK for longer chains.
 */
export function solveBoneChainIK(
  bones: BoneNode[],
  endBoneId: string,
  targetX: number,
  targetY: number,
  iterations = 12
): BoneNode[] {
  const byId = new Map<string, BoneNode>(bones.map((b) => [b.id, { ...b }]));
  const chain: BoneNode[] = [];
  let cursor = byId.get(endBoneId);
  while (cursor) {
    chain.unshift(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  if (chain.length === 0) return bones;

  const world = computeWorldBones(bones);
  const worldMap = new Map(world.map((w) => [w.id, w]));

  if (chain.length === 1) {
    const root = chain[0];
    const ang = Math.atan2(targetY - root.y, targetX - root.x);
    byId.set(root.id, { ...root, localAngle: ang, ikTarget: { x: targetX, y: targetY } });
    return bones.map((b) => byId.get(b.id) ?? b);
  }

  if (chain.length === 2) {
    const root = chain[0];
    const child = chain[1];
    const bendDir: 1 | -1 = child.localAngle < 0 ? -1 : 1;
    const { rootAngle, childLocalAngle } = solveTwoBoneIK(
      root.x,
      root.y,
      root.length,
      child.length,
      targetX,
      targetY,
      bendDir
    );
    byId.set(root.id, { ...root, localAngle: rootAngle });
    byId.set(child.id, { ...child, localAngle: childLocalAngle, ikTarget: { x: targetX, y: targetY } });
    return bones.map((b) => byId.get(b.id) ?? b);
  }

  // FABRIK iterative solver for 3+ bone chains
  const joints: { x: number; y: number }[] = [];
  const rootW = worldMap.get(chain[0].id)!;
  joints.push({ x: rootW.startX, y: rootW.startY });
  for (const b of chain) {
    const w = worldMap.get(b.id)!;
    joints.push({ x: w.endX, y: w.endY });
  }
  const lengths = chain.map((b) => b.length);
  const origin = { x: joints[0].x, y: joints[0].y };

  for (let iter = 0; iter < iterations; iter++) {
    // Backward pass from target to root
    joints[joints.length - 1] = { x: targetX, y: targetY };
    for (let i = joints.length - 2; i >= 0; i--) {
      const dx = joints[i].x - joints[i + 1].x;
      const dy = joints[i].y - joints[i + 1].y;
      const d = Math.hypot(dx, dy) || 1;
      joints[i] = {
        x: joints[i + 1].x + (dx / d) * lengths[i],
        y: joints[i + 1].y + (dy / d) * lengths[i],
      };
    }
    // Forward pass anchored at origin
    joints[0] = { x: origin.x, y: origin.y };
    for (let i = 0; i < lengths.length; i++) {
      const dx = joints[i + 1].x - joints[i].x;
      const dy = joints[i + 1].y - joints[i].y;
      const d = Math.hypot(dx, dy) || 1;
      joints[i + 1] = {
        x: joints[i].x + (dx / d) * lengths[i],
        y: joints[i].y + (dy / d) * lengths[i],
      };
    }
  }

  // Convert solved joints back to localAngles
  let parentWorldAngle = 0;
  for (let i = 0; i < chain.length; i++) {
    const bone = chain[i];
    const worldAngle = Math.atan2(joints[i + 1].y - joints[i].y, joints[i + 1].x - joints[i].x);
    const localAngle = worldAngle - parentWorldAngle;
    parentWorldAngle = worldAngle;
    byId.set(bone.id, {
      ...bone,
      localAngle,
      ...(i === chain.length - 1 ? { ikTarget: { x: targetX, y: targetY } } : {}),
    });
  }
  return bones.map((b) => byId.get(b.id) ?? b);
}

/**
 * Shortest distance from point (px, py) to segment (ax, ay)-(bx, by).
 */
function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/**
 * Generates a Multi-Influence Linear Blend Skinning (LBS) mesh around a bone hierarchy.
 * Each vertex receives normalized weights from up to 3 closest influencing bones.
 */
export function buildSkinMeshForBones(bones: BoneNode[], padding = 34): RigMesh {
  const world = computeWorldBones(bones);
  const vertices: SkinVertex[] = [];
  const edges: [number, number][] = [];

  for (const b of world) {
    const nx = -Math.sin(b.worldAngle);
    const ny = Math.cos(b.worldAngle);
    const segs = 3;
    const baseIdx = vertices.length;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const cx = b.startX + (b.endX - b.startX) * t;
      const cy = b.startY + (b.endY - b.startY) * t;
      const leftPt = { x: cx + nx * padding, y: cy + ny * padding };
      const rightPt = { x: cx - nx * padding, y: cy - ny * padding };

      [leftPt, rightPt].forEach((pt) => {
        const rawWeights = world.map((wb) => {
          const d = pointToSegmentDist(pt.x, pt.y, wb.startX, wb.startY, wb.endX, wb.endY);
          return { boneId: wb.id, weight: 1 / (d * d + 120) };
        });
        rawWeights.sort((a, z) => z.weight - a.weight);
        const top = rawWeights.slice(0, 3);
        const sum = top.reduce((acc, w) => acc + w.weight, 0) || 1;
        vertices.push({
          id: createId('vtx'),
          restX: pt.x,
          restY: pt.y,
          weights: top.map((w) => ({ boneId: w.boneId, weight: w.weight / sum })),
        });
      });

      const li = baseIdx + s * 2;
      const ri = baseIdx + s * 2 + 1;
      edges.push([li, ri]);
      if (s > 0) {
        edges.push([li - 2, li], [ri - 2, ri], [li - 2, ri]);
      }
    }
  }
  return { vertices, edges };
}

/**
 * Evaluates deformed skin mesh vertex positions using Linear Blend Skinning (LBS)
 * with multiple bone influences per vertex.
 */
export function evaluateSkinnedMesh(
  mesh: RigMesh,
  bones: BoneNode[],
  restWorldBones?: WorldBoneTransform[]
): { x: number; y: number }[] {
  const currentWorld = computeWorldBones(bones);
  const currentMap = new Map(currentWorld.map((w) => [w.id, w]));

  const restList =
    restWorldBones ??
    computeWorldBones(
      bones.map((b) => ({ ...b, localAngle: b.restAngle }))
    );
  const restMap = new Map(restList.map((w) => [w.id, w]));

  return mesh.vertices.map((v) => {
    let outX = 0;
    let outY = 0;
    let totalW = 0;

    for (const inf of v.weights) {
      const rw = restMap.get(inf.boneId);
      const cw = currentMap.get(inf.boneId);
      if (!rw || !cw) continue;

      const relX = v.restX - rw.startX;
      const relY = v.restY - rw.startY;
      const dAngle = cw.worldAngle - rw.worldAngle;
      const cos = Math.cos(dAngle);
      const sin = Math.sin(dAngle);

      const rotX = relX * cos - relY * sin + cw.startX;
      const rotY = relX * sin + relY * cos + cw.startY;

      outX += rotX * inf.weight;
      outY += rotY * inf.weight;
      totalW += inf.weight;
    }

    if (totalW <= 1e-6) return { x: v.restX, y: v.restY };
    return { x: outX / totalW, y: outY / totalW };
  });
}

/**
 * Creates a ready-to-use 3-bone articulated IK arm rig centered on the canvas.
 */
export function createDefaultArmRig(canvasWidth: number, canvasHeight: number): {
  bones: BoneNode[];
  rigMesh: RigMesh;
} {
  const rootId = createId('bone');
  const midId = createId('bone');
  const tipId = createId('bone');

  const rootX = canvasWidth * 0.36;
  const rootY = canvasHeight * 0.52;

  const bones: BoneNode[] = [
    {
      id: rootId,
      name: 'Shoulder / Upper Arm',
      parentId: null,
      length: 135,
      localAngle: -0.35,
      restAngle: -0.35,
      x: rootX,
      y: rootY,
      color: '#ff2d6b',
    },
    {
      id: midId,
      name: 'Forearm',
      parentId: rootId,
      length: 120,
      localAngle: 0.65,
      restAngle: 0.65,
      x: 0,
      y: 0,
      color: '#38bdf8',
    },
    {
      id: tipId,
      name: 'Hand (IK)',
      parentId: midId,
      length: 62,
      localAngle: -0.25,
      restAngle: -0.25,
      x: 0,
      y: 0,
      color: '#fbbf24',
      isIkEndEffector: true,
    },
  ];
  const rigMesh = buildSkinMeshForBones(bones, 28);
  return { bones, rigMesh };
}
