import type { Feature, Polygon, Point } from 'geojson';
import type { HallCalibration, SpaceMeta } from '../types';
import { localToLngLat } from './west1Geometry';

// Maps East 1-3 local diagram coordinates (ex: 0..260 left->right [E3->E1], ey: 0..94 bottom->top [Galleria->Outer wall])
// directly into the unified Tokyo Big Sight coordinate frame (OSM Way 543048841 SE wing):
// - ex -> localX (-397 .. -137)
// - ey -> localY (-45 .. +49)
export function eastToUnified(ex: number, ey: number): [number, number] {
  return [-397 + ex, -45 + ey];
}

function makeEastRectPolygon(
  ex: number,
  ey: number,
  ew: number,
  eh: number,
  cal: HallCalibration
): Polygon {
  const [x1, y1] = eastToUnified(ex, ey);
  const [x2, y2] = eastToUnified(ex + ew, ey);
  const [x3, y3] = eastToUnified(ex + ew, ey + eh);
  const [x4, y4] = eastToUnified(ex, ey + eh);
  const p1 = localToLngLat(x1, y1, cal);
  const p2 = localToLngLat(x2, y2, cal);
  const p3 = localToLngLat(x3, y3, cal);
  const p4 = localToLngLat(x4, y4, cal);
  return {
    type: 'Polygon',
    coordinates: [[p1, p2, p3, p4, p1]],
  };
}

interface EastColSpec {
  block: string;
  hallKey: '東1' | '東2' | '東3';
  kind: '52' | '60' | '48';
}

// 35 vertical columns left -> right (東3 -> 東2 -> 東1)
const EAST_COLUMNS: EastColSpec[] = [
  // 東3 (13 columns)
  { block: 'ユ', hallKey: '東3', kind: '52' },
  { block: 'ヤ', hallKey: '東3', kind: '60' },
  { block: 'モ', hallKey: '東3', kind: '60' },
  { block: 'メ', hallKey: '東3', kind: '60' },
  { block: 'ム', hallKey: '東3', kind: '60' },
  { block: 'ミ', hallKey: '東3', kind: '60' },
  { block: 'マ', hallKey: '東3', kind: '60' },
  { block: 'ホ', hallKey: '東3', kind: '60' },
  { block: 'ヘ', hallKey: '東3', kind: '60' },
  { block: 'フ', hallKey: '東3', kind: '60' },
  { block: 'ヒ', hallKey: '東3', kind: '60' },
  { block: 'ハ', hallKey: '東3', kind: '48' },
  { block: 'ノ', hallKey: '東3', kind: '48' },
  // 東2 (12 columns)
  { block: 'ネ', hallKey: '東2', kind: '60' },
  { block: 'ヌ', hallKey: '東2', kind: '60' },
  { block: 'ニ', hallKey: '東2', kind: '60' },
  { block: 'ナ', hallKey: '東2', kind: '60' },
  { block: 'ト', hallKey: '東2', kind: '60' },
  { block: 'テ', hallKey: '東2', kind: '60' },
  { block: 'ツ', hallKey: '東2', kind: '60' },
  { block: 'チ', hallKey: '東2', kind: '60' },
  { block: 'タ', hallKey: '東2', kind: '60' },
  { block: 'ソ', hallKey: '東2', kind: '60' },
  { block: 'セ', hallKey: '東2', kind: '48' },
  { block: 'ス', hallKey: '東2', kind: '48' },
  // 東1 (10 columns)
  { block: 'シ', hallKey: '東1', kind: '60' },
  { block: 'サ', hallKey: '東1', kind: '60' },
  { block: 'コ', hallKey: '東1', kind: '60' },
  { block: 'ケ', hallKey: '東1', kind: '60' },
  { block: 'ク', hallKey: '東1', kind: '60' },
  { block: 'キ', hallKey: '東1', kind: '60' },
  { block: 'カ', hallKey: '東1', kind: '60' },
  { block: 'オ', hallKey: '東1', kind: '60' },
  { block: 'エ', hallKey: '東1', kind: '60' },
  { block: 'ウ', hallKey: '東1', kind: '60' },
];

export const EAST_COL_PITCH = 6.8;
export const EAST_FIRST_COL_EX = 11.0;

// 36 vertical aisle X coordinates in East-local units (left of ユ, between every pair, right of ウ)
export const EAST_V_AISLES_EX: number[] = Array.from(
  { length: 36 },
  (_, i) => EAST_FIRST_COL_EX - 1.6 + i * EAST_COL_PITCH
);
// 5 horizontal cross-aisles in East-local units (bottom, seg1-2, main center label aisle, seg3-4, top)
export const EAST_H_AISLES_EY = [4.0, 22.8, 43.2, 63.6, 84.4];

export interface East13GeoContribution {
  hallFeatures: Feature<Polygon>[];
  blockLabelFeatures: Feature<Point>[];
  spaceFeatures: Feature<Polygon>[];
  spaceMetas: SpaceMeta[];
  east1CenterLngLat: [number, number];
  east2CenterLngLat: [number, number];
  east3CenterLngLat: [number, number];
  east13CenterLngLat: [number, number];
}

export function generateEast13GeoData(
  cal: HallCalibration,
  startFeatureId: number
): East13GeoContribution {
  const hallFeatures: Feature<Polygon>[] = [
    {
      type: 'Feature',
      properties: { name: '東3ホール (1F)', hallKey: '東3', active: true },
      geometry: makeEastRectPolygon(0, 0, 96, 94, cal),
    },
    {
      type: 'Feature',
      properties: { name: '東2ホール (1F)', hallKey: '東2', active: true },
      geometry: makeEastRectPolygon(96, 0, 84, 94, cal),
    },
    {
      type: 'Feature',
      properties: { name: '東1ホール (1F)', hallKey: '東1', active: true },
      geometry: makeEastRectPolygon(180, 0, 80, 94, cal),
    },
    // East Galleria & exact OSM Connecting Bridge (Way 154080996, diagonal toward Conference Tower / Restaurant wing)
    {
      type: 'Feature',
      properties: { name: '東ガレリア', hallKey: '東ガレリア', active: false },
      geometry: makeEastRectPolygon(0, -34, 260, 24, cal),
    },
    {
      type: 'Feature',
      properties: { name: '西・東 連絡ブリッジ', hallKey: '西東連絡', active: false },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-154.2, -95.0],
            [-141.5, -102.9],
            [-79.0, -141.8],
            [-61.8, -124.6],
            [-145.2, -72.7],
            [-154.7, -85.2],
            [-154.2, -95.0],
          ].map(([x, y]) => localToLngLat(x, y, cal)),
        ],
      },
    },
  ];

  const spaceFeatures: Feature<Polygon>[] = [];
  const blockLabelFeatures: Feature<Point>[] = [];
  const spaceMetas: SpaceMeta[] = [];

  let nextFeatureId = startFeatureId;

  const addSpace = (
    hallKey: '東1' | '東2' | '東3',
    block: string,
    num: number,
    ex: number,
    ey: number,
    ew: number,
    eh: number,
    isWall: boolean,
    accessEx: number,
    accessEy: number,
    aisleAxis: 'v' | 'h'
  ) => {
    const numStr = String(num).padStart(2, '0');
    const spaceKey = `${hallKey}${block}${numStr}`;
    const label = `${block}${numStr}`;
    const [localX, localY] = eastToUnified(ex + ew / 2, ey + eh / 2);
    const [accessX, accessY] = eastToUnified(accessEx, accessEy);
    const [centerLng, centerLat] = localToLngLat(localX, localY, cal);
    const featureId = nextFeatureId++;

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
      geometry: makeEastRectPolygon(ex, ey, ew, eh, cal),
    });
  };

  const addBlockLabel = (text: string, ex: number, ey: number, isWall = false) => {
    const [lx, ly] = eastToUnified(ex, ey);
    const [lng, lat] = localToLngLat(lx, ly, cal);
    blockLabelFeatures.push({
      type: 'Feature',
      properties: { label: text, isWall },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  };

  // =========================================================
  // 1. 35 VERTICAL ISLANDS (ユ -> ウ)
  // =========================================================
  const boothW = 1.75;
  const boothH = 2.05;
  const rowPitch = 2.18;

  const segsByKind: Record<
    '52' | '60' | '48',
    { total: number; segments: { startEy: number; rows: number; rightStartNum: number }[] }
  > = {
    '60': {
      total: 60,
      segments: [
        { startEy: 6.2, rows: 7, rightStartNum: 1 },   // 01..07 / 60..54
        { startEy: 24.8, rows: 8, rightStartNum: 8 },  // 08..15 / 53..46
        { startEy: 45.2, rows: 8, rightStartNum: 16 }, // 16..23 / 45..38
        { startEy: 65.6, rows: 7, rightStartNum: 24 }, // 24..30 / 37..31
      ],
    },
    '52': {
      total: 52,
      segments: [
        { startEy: 6.2, rows: 7, rightStartNum: 1 },   // 01..07 / 52..46
        { startEy: 24.8, rows: 7, rightStartNum: 8 },  // 08..14 / 45..39
        { startEy: 49.5, rows: 6, rightStartNum: 15 }, // 15..20 / 38..33
        { startEy: 65.6, rows: 6, rightStartNum: 21 }, // 21..26 / 32..27
      ],
    },
    '48': {
      total: 48,
      segments: [
        { startEy: 10.5, rows: 5, rightStartNum: 1 },  // 01..05 / 48..44
        { startEy: 24.8, rows: 7, rightStartNum: 6 },  // 06..12 / 43..37
        { startEy: 45.2, rows: 6, rightStartNum: 13 }, // 13..18 / 36..31
        { startEy: 65.6, rows: 6, rightStartNum: 19 }, // 19..24 / 30..25
      ],
    },
  };

  EAST_COLUMNS.forEach((col, idx) => {
    const baseEx = EAST_FIRST_COL_EX + idx * EAST_COL_PITCH;
    const leftAisleEx = EAST_V_AISLES_EX[idx];
    const rightAisleEx = EAST_V_AISLES_EX[idx + 1];
    const spec = segsByKind[col.kind];

    addBlockLabel(col.block, baseEx + boothW, 43.2, false);

    for (const seg of spec.segments) {
      for (let r = 0; r < seg.rows; r++) {
        const ey = seg.startEy + r * rowPitch;
        const midEy = ey + boothH / 2;
        const rightNum = seg.rightStartNum + r;
        const leftNum = spec.total + 1 - rightNum;

        addSpace(col.hallKey, col.block, leftNum, baseEx, ey, boothW, boothH, false, leftAisleEx, midEy, 'v');
        addSpace(col.hallKey, col.block, rightNum, baseEx + boothW + 0.14, ey, boothW, boothH, false, rightAisleEx, midEy, 'v');
      }
    }
  });

  // =========================================================
  // 2. WALL BLOCK "ア" (exact grouped layout with entrance & pillar gaps: 01..95)
  // =========================================================
  const rightWallAisleEx = EAST_V_AISLES_EX[35];
  // Right wall (東1, bottom -> top: 01..22)
  const eastRightWallGroups: { startNum: number; count: number; startEy: number }[] = [
    { startNum: 1, count: 3, startEy: 4.5 },   // 01..03
    { startNum: 4, count: 4, startEy: 14.5 },  // 04..07
    { startNum: 8, count: 4, startEy: 27.5 },  // 08..11 (below E1 entrance)
    { startNum: 12, count: 4, startEy: 49.0 }, // 12..15 (above E1 entrance)
    { startNum: 16, count: 4, startEy: 62.0 }, // 16..19
    { startNum: 20, count: 3, startEy: 74.5 }, // 20..22
  ];
  for (const grp of eastRightWallGroups) {
    for (let k = 0; k < grp.count; k++) {
      const ey = grp.startEy + k * 2.55;
      addSpace('東1', 'ア', grp.startNum + k, 254.0, ey, 2.8, 2.3, true, rightWallAisleEx, ey + 1.15, 'v');
    }
  }
  addBlockLabel('ア', 255.4, 24.5, true);
  addBlockLabel('ア', 255.4, 72.0, true);

  // Top wall (right -> left: 23..73 across 東1 / 東2 / 東3 with exact entrance & pillar gaps)
  const eastTopWallGroups: {
    hallKey: '東1' | '東2' | '東3';
    startNum: number;
    count: number;
    rightEx: number;
  }[] = [
    // 東1 (right of E1 top entrance)
    { hallKey: '東1', startNum: 23, count: 2, rightEx: 249.5 }, // 23..24
    { hallKey: '東1', startNum: 25, count: 1, rightEx: 242.5 }, // 25
    { hallKey: '東1', startNum: 26, count: 2, rightEx: 237.5 }, // 26..27
    { hallKey: '東1', startNum: 28, count: 2, rightEx: 230.5 }, // 28..29
    { hallKey: '東1', startNum: 30, count: 3, rightEx: 222.5 }, // 30..32
    // 東1 (left of E1 top entrance, right of E1|E2 pillar)
    { hallKey: '東1', startNum: 33, count: 2, rightEx: 199.5 }, // 33..34
    { hallKey: '東1', startNum: 35, count: 3, rightEx: 192.5 }, // 35..37
    { hallKey: '東1', startNum: 38, count: 2, rightEx: 183.0 }, // 38..39
    // 東2 (right of E2 top entrance)
    { hallKey: '東2', startNum: 40, count: 2, rightEx: 164.5 }, // 40..41
    { hallKey: '東2', startNum: 42, count: 3, rightEx: 157.5 }, // 42..44
    { hallKey: '東2', startNum: 45, count: 2, rightEx: 148.0 }, // 45..46
    { hallKey: '東2', startNum: 47, count: 3, rightEx: 140.5 }, // 47..49
    // 東2 (left of E2 top entrance, right of E2|E3 pillar)
    { hallKey: '東2', startNum: 50, count: 2, rightEx: 117.0 }, // 50..51
    { hallKey: '東2', startNum: 52, count: 3, rightEx: 110.0 }, // 52..54
    { hallKey: '東2', startNum: 55, count: 2, rightEx: 100.5 }, // 55..56
    // 東3 (right of E3 top entrance)
    { hallKey: '東3', startNum: 57, count: 2, rightEx: 81.5 },  // 57..58
    { hallKey: '東3', startNum: 59, count: 2, rightEx: 74.5 },  // 59..60
    { hallKey: '東3', startNum: 61, count: 3, rightEx: 67.5 },  // 61..63
    { hallKey: '東3', startNum: 64, count: 3, rightEx: 57.5 },  // 64..66
    // 東3 (left of E3 top entrance to top-left corner)
    { hallKey: '東3', startNum: 67, count: 2, rightEx: 31.0 },  // 67..68
    { hallKey: '東3', startNum: 69, count: 3, rightEx: 23.5 },  // 69..71
    { hallKey: '東3', startNum: 72, count: 2, rightEx: 12.5 },  // 72..73
  ];
  for (const grp of eastTopWallGroups) {
    for (let k = 0; k < grp.count; k++) {
      const ex = grp.rightEx - k * 2.45;
      addSpace(grp.hallKey, 'ア', grp.startNum + k, ex, 88.2, 2.25, 2.8, true, ex + 1.12, EAST_H_AISLES_EY[4], 'h');
    }
  }
  addBlockLabel('ア（壁）', 130, 89.6, true);

  // Left wall (東3, top -> bottom: 74..88 + 93..95)
  const leftWallAisleEx = EAST_V_AISLES_EX[0];
  const eastLeftWallGroups: { startNum: number; count: number; topEy: number }[] = [
    { startNum: 74, count: 3, topEy: 79.5 }, // 74..76
    { startNum: 77, count: 4, topEy: 69.5 }, // 77..80
    { startNum: 81, count: 4, topEy: 56.5 }, // 81..84 (above E3 entrance)
    { startNum: 85, count: 4, topEy: 35.0 }, // 85..88 (below E3 entrance)
    { startNum: 93, count: 3, topEy: 11.5 }, // 93..95 (bottom-left corner)
  ];
  for (const grp of eastLeftWallGroups) {
    for (let k = 0; k < grp.count; k++) {
      const ey = grp.topEy - k * 2.55;
      addSpace('東3', 'ア', grp.startNum + k, 2.8, ey, 2.8, 2.3, true, leftWallAisleEx, ey + 1.15, 'v');
    }
  }
  addBlockLabel('ア', 4.2, 21.0, true);
  addBlockLabel('東ガレリア', 130, -22, true);
  {
    const [bLng, bLat] = localToLngLat(-110, -108, cal);
    blockLabelFeatures.push({
      type: 'Feature',
      properties: { label: '連絡ブリッジ', isWall: true },
      geometry: { type: 'Point', coordinates: [bLng, bLat] },
    });
  }

  const [e3x, e3y] = eastToUnified(48, 45);
  const [e2x, e2y] = eastToUnified(138, 45);
  const [e1x, e1y] = eastToUnified(220, 45);
  const [e13x, e13y] = eastToUnified(130, 45);

  return {
    hallFeatures,
    blockLabelFeatures,
    spaceFeatures,
    spaceMetas,
    east1CenterLngLat: localToLngLat(e1x, e1y, cal),
    east2CenterLngLat: localToLngLat(e2x, e2y, cal),
    east3CenterLngLat: localToLngLat(e3x, e3y, cal),
    east13CenterLngLat: localToLngLat(e13x, e13y, cal),
  };
}
