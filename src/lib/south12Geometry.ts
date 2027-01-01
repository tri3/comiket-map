import type { Feature, Polygon, Point } from 'geojson';
import type { HallCalibration, SpaceMeta } from '../types';
import { localToLngLat } from './west1Geometry';

// Maps South 1-2 diagram coordinates (sx: 0..146 left->right, sy: 0..74 bottom->top)
// into the unified West+South hall-local coordinate frame (matching OSM Way 740163677):
// - sx (t -> b, 南1 -> 南2) runs SE along +localY (176 -> 351)
// - sy (entrance -> back wall) runs NE along -localX (190 -> 105)
export function southToUnified(sx: number, sy: number): [number, number] {
  return [190 - sy * 1.15, 176 + sx * 1.2];
}

function makeSouthRectPolygon(
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  cal: HallCalibration
): Polygon {
  const [x1, y1] = southToUnified(sx, sy);
  const [x2, y2] = southToUnified(sx + sw, sy);
  const [x3, y3] = southToUnified(sx + sw, sy + sh);
  const [x4, y4] = southToUnified(sx, sy + sh);
  const p1 = localToLngLat(x1, y1, cal);
  const p2 = localToLngLat(x2, y2, cal);
  const p3 = localToLngLat(x3, y3, cal);
  const p4 = localToLngLat(x4, y4, cal);
  return {
    type: 'Polygon',
    coordinates: [[p1, p2, p3, p4, p1]],
  };
}

interface SouthColSpec {
  block: string;
  hallKey: '南1' | '南2';
  topRows: number; // 5, 6, or 7
  total: number;   // 42, 44, or 46
}

const SOUTH_COLUMNS: SouthColSpec[] = [
  // 南1 (left 10 columns: t -> k)
  { block: 't', hallKey: '南1', topRows: 6, total: 44 },
  { block: 's', hallKey: '南1', topRows: 6, total: 44 },
  { block: 'r', hallKey: '南1', topRows: 6, total: 44 },
  { block: 'q', hallKey: '南1', topRows: 6, total: 44 },
  { block: 'p', hallKey: '南1', topRows: 6, total: 44 },
  { block: 'o', hallKey: '南1', topRows: 6, total: 44 },
  { block: 'n', hallKey: '南1', topRows: 7, total: 46 },
  { block: 'm', hallKey: '南1', topRows: 7, total: 46 },
  { block: 'l', hallKey: '南1', topRows: 7, total: 46 },
  { block: 'k', hallKey: '南1', topRows: 7, total: 46 },
  // 南2 (right 9 columns: j -> b)
  { block: 'j', hallKey: '南2', topRows: 7, total: 46 },
  { block: 'i', hallKey: '南2', topRows: 6, total: 44 },
  { block: 'h', hallKey: '南2', topRows: 6, total: 44 },
  { block: 'g', hallKey: '南2', topRows: 5, total: 42 },
  { block: 'f', hallKey: '南2', topRows: 5, total: 42 },
  { block: 'e', hallKey: '南2', topRows: 5, total: 42 },
  { block: 'd', hallKey: '南2', topRows: 7, total: 46 },
  { block: 'c', hallKey: '南2', topRows: 7, total: 46 },
  { block: 'b', hallKey: '南2', topRows: 7, total: 46 },
];

// Exported aisle coordinates in South-local diagram units (used by routeOptimizer)
export const SOUTH_COL_PITCH = 6.8;
export const SOUTH_FIRST_COL_X = 8.5;
// 20 vertical aisles in diagram (left of t, between every pair, right of b)
export const SOUTH_V_AISLES_SX: number[] = Array.from(
  { length: 20 },
  (_, i) => SOUTH_FIRST_COL_X - 1.6 + i * SOUTH_COL_PITCH
);
// 4 horizontal cross-aisles in diagram (bottom, label1, label2, top)
export const SOUTH_H_AISLES_SY = [6.2, 27.6, 46.2, 66.2];

export interface South12GeoContribution {
  hallFeatures: Feature<Polygon>[];
  blockLabelFeatures: Feature<Point>[];
  spaceFeatures: Feature<Polygon>[];
  spaceMetas: SpaceMeta[];
  south1CenterLngLat: [number, number];
  south2CenterLngLat: [number, number];
  south12CenterLngLat: [number, number];
}

export function generateSouth12GeoData(
  cal: HallCalibration,
  startFeatureId: number
): South12GeoContribution {
  const hallFeatures: Feature<Polygon>[] = [
    {
      type: 'Feature',
      properties: {
        name: '南1ホール (1F)',
        hallKey: '南1',
        active: true,
      },
      geometry: makeSouthRectPolygon(0, 0, 74.5, 74, cal),
    },
    {
      type: 'Feature',
      properties: {
        name: '南2ホール (1F)',
        hallKey: '南2',
        active: true,
      },
      geometry: makeSouthRectPolygon(74.5, 0, 71.5, 74, cal),
    },
    // West-South connecting concourse along the SW edge (sx = 0..146, sy = -7..0)
    {
      type: 'Feature',
      properties: {
        name: '西・南 連絡コンコース',
        hallKey: '西南連絡',
        active: false,
      },
      geometry: makeSouthRectPolygon(-22, -6, 168, 6, cal),
    },
  ];

  const spaceFeatures: Feature<Polygon>[] = [];
  const blockLabelFeatures: Feature<Point>[] = [];
  const spaceMetas: SpaceMeta[] = [];

  let nextFeatureId = startFeatureId;

  const addSpace = (
    hallKey: '南1' | '南2',
    block: string,
    num: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    isWall: boolean,
    accessSx: number,
    accessSy: number,
    southAxis: 'v' | 'h'
  ) => {
    const numStr = String(num).padStart(2, '0');
    const spaceKey = `${hallKey}${block}${numStr}`;
    const label = `${block}${numStr}`;
    const [localX, localY] = southToUnified(sx + sw / 2, sy + sh / 2);
    const [accessX, accessY] = southToUnified(accessSx, accessSy);
    const [centerLng, centerLat] = localToLngLat(localX, localY, cal);
    const featureId = nextFeatureId++;

    // Because southToUnified swaps X/Y axes (sx -> +localY, sy -> -localX),
    // a South-vertical aisle ('v') is a unified horizontal aisle ('h') and vice versa!
    const aisleAxis: 'v' | 'h' = southAxis === 'v' ? 'h' : 'v';

    const meta: SpaceMeta = {
      featureId,
      spaceKey,
      hallKey,
      block,
      num,
      label,
      isWall,
      localX,
      localY,
      accessX,
      accessY,
      aisleAxis,
      centerLng,
      centerLat,
    };

    spaceMetas.push(meta);
    spaceFeatures.push({
      type: 'Feature',
      id: featureId,
      properties: {
        featureId,
        spaceKey,
        hallKey,
        block,
        num,
        label,
        isWall,
      },
      geometry: makeSouthRectPolygon(sx, sy, sw, sh, cal),
    });
  };

  const addBlockLabel = (text: string, sx: number, sy: number, isWall = false) => {
    const [lx, ly] = southToUnified(sx, sy);
    const [lng, lat] = localToLngLat(lx, ly, cal);
    blockLabelFeatures.push({
      type: 'Feature',
      properties: { label: text, isWall },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  };

  // =========================================================
  // 1. 19 VERTICAL ISLANDS (t -> b)
  // =========================================================
  const boothW = 1.75;
  const boothH = 1.95;
  const rowPitch = 2.08;

  SOUTH_COLUMNS.forEach((col, idx) => {
    const baseSx = SOUTH_FIRST_COL_X + idx * SOUTH_COL_PITCH;
    const leftAisleSx = SOUTH_V_AISLES_SX[idx];
    const rightAisleSx = SOUTH_V_AISLES_SX[idx + 1];

    addBlockLabel(col.block, baseSx + boothW, 27.6, false);
    addBlockLabel(col.block, baseSx + boothW, 46.2, false);

    const segments = [
      { startSy: 8.2, rows: 9, rightStartNum: 1 },            // 01..09
      { startSy: 30.0, rows: 7, rightStartNum: 10 },          // 10..16
      { startSy: 48.6, rows: col.topRows, rightStartNum: 17 }, // 17..21/22/23
    ];

    for (const seg of segments) {
      for (let r = 0; r < seg.rows; r++) {
        const sy = seg.startSy + r * rowPitch;
        const midSy = sy + boothH / 2;
        const rightNum = seg.rightStartNum + r;
        const leftNum = col.total + 1 - rightNum;

        addSpace(col.hallKey, col.block, leftNum, baseSx, sy, boothW, boothH, false, leftAisleSx, midSy, 'v');
        addSpace(col.hallKey, col.block, rightNum, baseSx + boothW + 0.14, sy, boothW, boothH, false, rightAisleSx, midSy, 'v');
      }
    }
  });

  // =========================================================
  // 2. WALL BLOCK "a" (01..32 in 南2, 33..54 in 南1)
  // =========================================================
  // 01..04: Bottom-right wall (南2, left -> right)
  const botRightXs = [126.5, 128.7, 132.2, 134.4];
  botRightXs.forEach((sx, i) => {
    addSpace('南2', 'a', i + 1, sx, 2.0, 2.0, 2.4, true, sx + 1.0, SOUTH_H_AISLES_SY[0], 'h');
  });

  // 05..20: Far-right wall (南2, bottom -> top)
  const rightWallYs = [
    10.5, // 05
    16.5, 18.8, // 06..07
    23.5, 25.8, 28.1, 30.4, 32.7, // 08..12
    38.5, 40.8, 43.1, 45.4, // 13..16
    51.0, 53.3, // 17..18
    58.5, 60.8, // 19..20
  ];
  const rightEdgeAisleSx = SOUTH_V_AISLES_SX[19];
  rightWallYs.forEach((sy, i) => {
    addSpace('南2', 'a', 5 + i, 141.0, sy, 2.5, 2.1, true, rightEdgeAisleSx, sy + 1.05, 'v');
  });
  addBlockLabel('a（壁）', 142.2, 65.5, true);

  // 21..32: Top-right wall (南2, right -> left)
  const topRightWall: { num: number; sx: number; sy: number }[] = [
    { num: 21, sx: 132.5, sy: 69.5 },
    { num: 22, sx: 130.3, sy: 69.5 },
    { num: 23, sx: 124.5, sy: 69.5 },
    { num: 24, sx: 122.3, sy: 69.5 },
    { num: 25, sx: 116.5, sy: 69.5 },
    { num: 26, sx: 114.3, sy: 69.5 },
    { num: 27, sx: 105.5, sy: 67.6 },
    { num: 28, sx: 103.3, sy: 67.6 },
    { num: 29, sx: 101.1, sy: 67.6 },
    { num: 30, sx: 91.5, sy: 69.5 },
    { num: 31, sx: 85.8, sy: 69.5 },
    { num: 32, sx: 83.6, sy: 69.5 },
  ];
  for (const w of topRightWall) {
    addSpace('南2', 'a', w.num, w.sx, w.sy, 2.0, 2.4, true, w.sx + 1.0, SOUTH_H_AISLES_SY[3], 'h');
  }

  // 33..44: Top-left wall (南1, right -> left)
  const topLeftWall: { num: number; sx: number; sy: number }[] = [
    { num: 33, sx: 62.5, sy: 69.5 },
    { num: 34, sx: 60.3, sy: 69.5 },
    { num: 35, sx: 54.5, sy: 69.5 },
    { num: 36, sx: 52.3, sy: 69.5 },
    { num: 37, sx: 46.5, sy: 69.5 },
    { num: 38, sx: 44.3, sy: 69.5 },
    { num: 39, sx: 26.8, sy: 69.5 },
    { num: 40, sx: 24.6, sy: 69.5 },
    { num: 41, sx: 22.4, sy: 69.5 },
    { num: 42, sx: 16.5, sy: 69.5 },
    { num: 43, sx: 10.5, sy: 69.5 },
    { num: 44, sx: 8.3, sy: 69.5 },
  ];
  for (const w of topLeftWall) {
    addSpace('南1', 'a', w.num, w.sx, w.sy, 2.0, 2.4, true, w.sx + 1.0, SOUTH_H_AISLES_SY[3], 'h');
  }
  addBlockLabel('a（壁）', 74.0, 70.5, true);

  // 45..50: Far-left wall (南1, top -> bottom)
  const leftWallYs = [25.0, 22.7, 17.5, 15.2, 10.2, 7.9];
  const leftEdgeAisleSx = SOUTH_V_AISLES_SX[0];
  leftWallYs.forEach((sy, i) => {
    addSpace('南1', 'a', 45 + i, 2.2, sy, 2.5, 2.1, true, leftEdgeAisleSx, sy + 1.05, 'v');
  });

  // 51..54: Bottom-center wall (南1, left -> right)
  for (let i = 0; i < 4; i++) {
    const sx = 54.0 + i * 2.2;
    addSpace('南1', 'a', 51 + i, sx, 2.0, 2.0, 2.4, true, sx + 1.0, SOUTH_H_AISLES_SY[0], 'h');
  }
  addBlockLabel('西・南コンコース', 60, -3, true);

  const [s1x, s1y] = southToUnified(38, 37);
  const [s2x, s2y] = southToUnified(110, 37);
  const [s12x, s12y] = southToUnified(74, 37);

  return {
    hallFeatures,
    blockLabelFeatures,
    spaceFeatures,
    spaceMetas,
    south1CenterLngLat: localToLngLat(s1x, s1y, cal),
    south2CenterLngLat: localToLngLat(s2x, s2y, cal),
    south12CenterLngLat: localToLngLat(s12x, s12y, cal),
  };
}
