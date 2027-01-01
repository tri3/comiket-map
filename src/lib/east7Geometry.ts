import type { Feature, Polygon, Point } from 'geojson';
import type { HallCalibration, SpaceMeta } from '../types';
import { localToLngLat } from './west1Geometry';

// Maps East 7 diagram coordinates (e7x: 0..176, e7y: 0..190) strictly INSIDE
// OSM Way 577366022 (East New Exhibition Hall, localY: -200 .. -52, diagonal coastline):
// - At e7y=0  (localY=-52):  coastline is at localX=-506 (e7x=57)
// - At e7y=190(localY=-200): coastline is at localX=-598 (e7x=184)
export function east7ToUnified(e7x: number, e7y: number): [number, number] {
  return [-465 - e7x * 0.72, -52 - e7y * 0.78];
}

function makeE7RectPolygon(
  e7x: number,
  e7y: number,
  ew: number,
  eh: number,
  cal: HallCalibration
): Polygon {
  const [x1, y1] = east7ToUnified(e7x, e7y);
  const [x2, y2] = east7ToUnified(e7x + ew, e7y);
  const [x3, y3] = east7ToUnified(e7x + ew, e7y + eh);
  const [x4, y4] = east7ToUnified(e7x, e7y + eh);
  const p1 = localToLngLat(x1, y1, cal);
  const p2 = localToLngLat(x2, y2, cal);
  const p3 = localToLngLat(x3, y3, cal);
  const p4 = localToLngLat(x4, y4, cal);
  return {
    type: 'Polygon',
    coordinates: [[p1, p2, p3, p4, p1]],
  };
}

function makeE7PolyFromPoints(pts: [number, number][], cal: HallCalibration): Polygon {
  const ring = pts.map(([x, y]) => {
    const [ux, uy] = east7ToUnified(x, y);
    return localToLngLat(ux, uy, cal);
  });
  ring.push(ring[0]);
  return { type: 'Polygon', coordinates: [ring] };
}

// Column X positions in East 7 local units (3 groups separated by wider aisles, clear of diagonal wall)
const E7_COL_XS = [
  // Group 1 (4 cols): M,L,K,J (upper) / W,V,U,T (lower) -> ends at 29.0
  8.0, 13.8, 19.6, 25.4,
  // Group 2 (3 cols): I,H,G (upper) / S,R,Q (lower) -> ends at 48.8
  33.6, 39.4, 45.2,
  // Group 3 (5 cols): F,E,D,C,B (upper) / P (lower col 0 only -> ends at 57.0)
  53.4, 59.2, 65.0, 70.8, 76.6,
];

// Exported aisle coordinates for routeOptimizer
export const E7_V_AISLES_X = [
  6.0, 12.6, 18.4, 24.2, 31.3,
  38.2, 44.0, 51.1,
  58.0, 63.8, 69.6, 75.4, 82.0,
];
// 6 horizontal cross-aisles: bottom, lower-label, center-concourse, upper-bottom, upper-label, top
export const E7_H_AISLES_Y = [6.0, 44.0, 92.0, 100.0, 138.0, 178.0];

export interface East7GeoContribution {
  hallFeatures: Feature<Polygon>[];
  blockLabelFeatures: Feature<Point>[];
  spaceFeatures: Feature<Polygon>[];
  spaceMetas: SpaceMeta[];
  east7CenterLngLat: [number, number];
}

export function generateEast7GeoData(
  cal: HallCalibration,
  startFeatureId: number
): East7GeoContribution {
  // Trapezoid footprint matching OSM Way 577366022 (diagonal coastline on right!)
  const hallFeatures: Feature<Polygon>[] = [
    {
      type: 'Feature',
      properties: { name: '東7ホール (1F)', hallKey: '東7', active: true },
      geometry: makeE7PolyFromPoints(
        [
          [0, 0],
          [56, 0],
          [178, 190],
          [0, 190],
        ],
        cal
      ),
    },
    // Connecting corridor between East 3/Galleria and East 7
    {
      type: 'Feature',
      properties: { name: '東3・東7 連絡通路', hallKey: '東7連絡', active: false },
      geometry: makeE7RectPolygon(-66, 20, 66, 18, cal),
    },
  ];

  const spaceFeatures: Feature<Polygon>[] = [];
  const blockLabelFeatures: Feature<Point>[] = [];
  const spaceMetas: SpaceMeta[] = [];

  let nextFeatureId = startFeatureId;

  const addSpace = (
    block: string,
    num: number,
    e7x: number,
    e7y: number,
    ew: number,
    eh: number,
    isWall: boolean,
    accessX7: number,
    accessY7: number,
    aisleAxis: 'v' | 'h'
  ) => {
    const numStr = String(num).padStart(2, '0');
    const spaceKey = `東7${block}${numStr}`;
    const label = `${block}${numStr}`;
    const [localX, localY] = east7ToUnified(e7x + ew / 2, e7y + eh / 2);
    const [accessX, accessY] = east7ToUnified(accessX7, accessY7);
    const [centerLng, centerLat] = localToLngLat(localX, localY, cal);
    const featureId = nextFeatureId++;

    const meta: SpaceMeta = {
      featureId,
      spaceKey,
      hallKey: '東7',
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
        hallKey: '東7',
        block,
        num,
        label,
        isWall,
      },
      geometry: makeE7RectPolygon(e7x, e7y, ew, eh, cal),
    });
  };

  const addBlockLabel = (text: string, e7x: number, e7y: number, isWall = false) => {
    const [lx, ly] = east7ToUnified(e7x, e7y);
    const [lng, lat] = localToLngLat(lx, ly, cal);
    blockLabelFeatures.push({
      type: 'Feature',
      properties: { label: text, isWall },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  };

  const boothW = 1.75;
  const boothH = 2.65;
  const rowPitch = 2.82;

  const addE7Island = (
    block: string,
    colIdx: number,
    segments: { startY: number; rows: number; rightStartNum: number }[],
    total: number,
    labelY: number
  ) => {
    const baseX = E7_COL_XS[colIdx];
    const leftAisleX = E7_V_AISLES_X[colIdx];
    const rightAisleX = E7_V_AISLES_X[colIdx + 1];

    addBlockLabel(block, baseX + boothW, labelY, false);

    for (const seg of segments) {
      for (let r = 0; r < seg.rows; r++) {
        const y = seg.startY + r * rowPitch;
        const midY = y + boothH / 2;
        const rightNum = seg.rightStartNum + r;
        const leftNum = total + 1 - rightNum;

        addSpace(block, leftNum, baseX, y, boothW, boothH, false, leftAisleX, midY, 'v');
        addSpace(block, rightNum, baseX + boothW + 0.14, y, boothW, boothH, false, rightAisleX, midY, 'v');
      }
    }
  };

  // =========================================================
  // 1. UPPER HALF: 12 columns M -> B (all 48 spaces: 12 + 12 rows)
  // =========================================================
  const upperBlocks = ['M', 'L', 'K', 'J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B'];
  upperBlocks.forEach((block, idx) => {
    addE7Island(
      block,
      idx,
      [
        { startY: 102.0, rows: 12, rightStartNum: 1 },  // 01..12 / 48..37
        { startY: 141.0, rows: 12, rightStartNum: 13 }, // 13..24 / 36..25
      ],
      48,
      138.0
    );
  });

  // =========================================================
  // 2. LOWER HALF: W,V,U,T (48), S,R,Q (46), P (24)
  // =========================================================
  ['W', 'V', 'U', 'T'].forEach((block, idx) => {
    addE7Island(
      block,
      idx,
      [
        { startY: 8.0, rows: 12, rightStartNum: 1 },   // 01..12 / 48..37
        { startY: 47.0, rows: 12, rightStartNum: 13 }, // 13..24 / 36..25
      ],
      48,
      44.0
    );
  });

  ['S', 'R', 'Q'].forEach((block, i) => {
    const idx = 4 + i;
    addE7Island(
      block,
      idx,
      [
        { startY: 10.8, rows: 11, rightStartNum: 1 },  // 01..11 / 46..36
        { startY: 47.0, rows: 12, rightStartNum: 12 }, // 12..23 / 35..24
      ],
      46,
      44.0
    );
  });

  // P (24 spaces: upper segment only, 12 rows)
  addE7Island(
    'P',
    7,
    [{ startY: 47.0, rows: 12, rightStartNum: 1 }], // 01..12 / 24..13
    24,
    44.0
  );

  // =========================================================
  // 3. WALL BLOCK "A" (01..18 diagonal, 23..34 top, 35..48 left)
  // =========================================================
  // 01..18: Diagonal right wall, stepping cleanly outside Q (48.8) and P (57.0)
  const diagGroups = [
    { startNum: 1, count: 4, startY: 8 },
    { startNum: 5, count: 4, startY: 26 },
    { startNum: 9, count: 3, startY: 46 },
    { startNum: 12, count: 4, startY: 61 },
    { startNum: 16, count: 3, startY: 80 },
  ];
  for (const grp of diagGroups) {
    for (let k = 0; k < grp.count; k++) {
      const y = grp.startY + k * 3.4;
      const diagX = 56 + (y / 118) * 56;
      addSpace('A', grp.startNum + k, diagX, y, 2.6, 2.6, true, E7_V_AISLES_X[8], Math.min(y, 92.0), 'v');
    }
  }
  addBlockLabel('A（壁）', 88, 72, true);

  // 23..34: Top wall (right -> left above M..J)
  for (let i = 0; i < 12; i++) {
    const num = 23 + i;
    const x = 35.0 - i * 2.55;
    addSpace('A', num, x, 183.0, 2.25, 2.8, true, x + 1.12, E7_H_AISLES_Y[5], 'h');
  }
  addBlockLabel('A', 44, 184.5, true);

  // 35..48: Left wall (top -> bottom next to W)
  const leftWallYs = [
    72, 68.5, 65, 61.5, // 35..38
    54, 50.5, 47, 43.5, // 39..42
    35, 31.5,           // 43..44
    22, 18.5, 15, 11.5, // 45..48
  ];
  leftWallYs.forEach((y, i) => {
    addSpace('A', 35 + i, 1.8, y, 2.6, 2.6, true, E7_V_AISLES_X[0], y + 1.3, 'v');
  });
  addBlockLabel('東3・7連絡通路', -33, 29, true);

  const [cx, cy] = east7ToUnified(55, 95);

  return {
    hallFeatures,
    blockLabelFeatures,
    spaceFeatures,
    spaceMetas,
    east7CenterLngLat: localToLngLat(cx, cy, cal),
  };
}
