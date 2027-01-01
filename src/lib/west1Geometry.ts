import type { Feature, FeatureCollection, Polygon, Point } from 'geojson';
import type { HallCalibration, SpaceMeta } from '../types';
import { generateSouth12GeoData } from './south12Geometry';
import { generateEast13GeoData } from './east13Geometry';
import { generateEast7GeoData } from './east7Geometry';

export const DEFAULT_WEST1_CALIBRATION: HallCalibration = {
  // Measured directly from OSM Way 154080995 (Tokyo Big Sight West Exhibition Hall)
  // Azimuth NE->SE = 146.6 deg, width ~204m (W1+W2), depth ~141-163m
  originLng: 139.795426,
  originLat: 35.629751,
  bearingDeg: 146.6,
  scale: 1.02,
};

export const WEST_HALL_TOTAL_WIDTH = 176;
export const WEST1_CENTER_LOCAL: [number, number] = [38, 74];
export const WEST2_CENTER_LOCAL: [number, number] = [138, 74];
export const WEST12_CENTER_LOCAL: [number, number] = [88, 74];

const METERS_PER_DEG_LAT = 111320;

export function localToLngLat(
  localX: number,
  localY: number,
  cal: HallCalibration
): [number, number] {
  const rad = (cal.bearingDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const sx = localX * cal.scale;
  const sy = localY * cal.scale;

  // +localY points along azimuth cal.bearingDeg; +localX points along cal.bearingDeg + 90°
  const eastM = sx * cos + sy * sin;
  const northM = -sx * sin + sy * cos;

  const metersPerDegLng =
    METERS_PER_DEG_LAT * Math.cos((cal.originLat * Math.PI) / 180);

  return [
    cal.originLng + eastM / metersPerDegLng,
    cal.originLat + northM / METERS_PER_DEG_LAT,
  ];
}

function makeRectPolygon(
  x: number,
  y: number,
  w: number,
  h: number,
  cal: HallCalibration
): Polygon {
  const p1 = localToLngLat(x, y, cal);
  const p2 = localToLngLat(x + w, y, cal);
  const p3 = localToLngLat(x + w, y + h, cal);
  const p4 = localToLngLat(x, y + h, cal);
  return {
    type: 'Polygon',
    coordinates: [[p1, p2, p3, p4, p1]],
  };
}

function makePolyFromPoints(
  pts: [number, number][],
  cal: HallCalibration
): Polygon {
  const ring = pts.map(([x, y]) => localToLngLat(x, y, cal));
  ring.push(ring[0]);
  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}

export interface West1GeoData {
  hallBounds: FeatureCollection<Polygon>;
  blockLabels: FeatureCollection<Point>;
  spaces: FeatureCollection<Polygon>;
  spaceIndex: Map<string, SpaceMeta>;
  spaceByFeatureId: Map<number, SpaceMeta>;
  centerLngLat: [number, number];
  west2CenterLngLat: [number, number];
  west12CenterLngLat: [number, number];
  south1CenterLngLat: [number, number];
  south2CenterLngLat: [number, number];
  south12CenterLngLat: [number, number];
  east1CenterLngLat: [number, number];
  east2CenterLngLat: [number, number];
  east3CenterLngLat: [number, number];
  east13CenterLngLat: [number, number];
  east7CenterLngLat: [number, number];
}

let cachedGeoKey = '';
let cachedGeoData: West1GeoData | null = null;

export function generateWest1GeoData(cal: HallCalibration): West1GeoData {
  const key = `${cal.originLng}|${cal.originLat}|${cal.bearingDeg}|${cal.scale}`;
  if (cachedGeoData && cachedGeoKey === key) {
    return cachedGeoData;
  }

  // Exact symmetric inverted-L footprints of West Hall 1 (left) and West Hall 2 (right)
  const hallFeatures: Feature<Polygon>[] = [
    {
      type: 'Feature',
      properties: {
        name: '西1ホール (1F)',
        hallKey: '西1',
        active: true,
      },
      geometry: makePolyFromPoints(
        [
          [0, 0],
          [44, 0],
          [44, 71],
          [85, 71],
          [85, 141],
          [0, 141],
        ],
        cal
      ),
    },
    {
      type: 'Feature',
      properties: {
        name: '西2ホール (1F)',
        hallKey: '西2',
        active: true,
      },
      geometry: makePolyFromPoints(
        [
          [91, 71],
          [132, 71],
          [132, 0],
          [176, 0],
          [176, 141],
          [91, 141],
        ],
        cal
      ),
    },
    // West 1 <-> West 2 connecting corridor
    {
      type: 'Feature',
      properties: {
        name: '西1・西2 連絡通路',
        hallKey: '西連絡',
        active: false,
      },
      geometry: makeRectPolygon(85, 92, 6, 44, cal),
    },
    // West 1 toilet / central core cutout below め58-61
    {
      type: 'Feature',
      properties: {
        name: '西1トイレ',
        hallKey: '西1設備',
        active: false,
      },
      geometry: makeRectPolygon(47, 74, 15, 11, cal),
    },
    // West 2 toilet / central core cutout below あ58-61
    {
      type: 'Feature',
      properties: {
        name: '西2トイレ',
        hallKey: '西2設備',
        active: false,
      },
      geometry: makeRectPolygon(114, 74, 15, 11, cal),
    },
  ];

  const spaceFeatures: Feature<Polygon>[] = [];
  const blockLabelFeatures: Feature<Point>[] = [];
  const spaceIndex = new Map<string, SpaceMeta>();
  const spaceByFeatureId = new Map<number, SpaceMeta>();

  let nextFeatureId = 1;

  const addSpace = (
    hallKey: '西1' | '西2',
    block: string,
    num: number,
    x: number,
    y: number,
    w: number,
    h: number,
    isWall: boolean,
    accessX: number,
    accessY: number,
    aisleAxis: 'v' | 'h'
  ) => {
    const numStr = String(num).padStart(2, '0');
    const spaceKey = `${hallKey}${block}${numStr}`;
    const label = `${block}${numStr}`;
    const [centerLng, centerLat] = localToLngLat(x + w / 2, y + h / 2, cal);
    const featureId = nextFeatureId++;

    const meta: SpaceMeta = {
      featureId,
      spaceKey,
      hallKey,
      block,
      num,
      label,
      isWall,
      localX: x + w / 2,
      localY: y + h / 2,
      accessX,
      accessY,
      aisleAxis,
      centerLng,
      centerLat,
    };

    spaceIndex.set(spaceKey, meta);
    spaceByFeatureId.set(featureId, meta);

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
      geometry: makeRectPolygon(x, y, w, h, cal),
    });
  };

  const addBlockLabel = (text: string, x: number, y: number, isWall = false) => {
    const [lng, lat] = localToLngLat(x, y, cal);
    blockLabelFeatures.push({
      type: 'Feature',
      properties: { label: text, isWall },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  };

  // Helper to build a vertical double-sided Comiket island:
  // Right column counts UP from 1..halfTotal (bottom -> top), fronting onto rightAisleX
  // Left column counts DOWN from total..halfTotal+1 (bottom -> top), fronting onto leftAisleX
  const addVerticalIsland = (
    hallKey: '西1' | '西2',
    block: string,
    baseX: number,
    leftAisleX: number,
    rightAisleX: number,
    segments: { startY: number; rows: number; rightStartNum: number }[],
    totalSpaces: number,
    labelY: number
  ) => {
    const boothW = 1.65;
    const boothH = 1.7;
    const rowPitch = 1.82;

    addBlockLabel(block, baseX + boothW, labelY, false);

    for (const seg of segments) {
      for (let r = 0; r < seg.rows; r++) {
        const y = seg.startY + r * rowPitch;
        const midY = y + boothH / 2;
        const rightNum = seg.rightStartNum + r;
        const leftNum = totalSpaces + 1 - rightNum;

        // Left side (larger numbers) fronts onto leftAisleX
        addSpace(hallKey, block, leftNum, baseX, y, boothW, boothH, false, leftAisleX, midY, 'v');
        // Right side (smaller numbers) fronts onto rightAisleX
        addSpace(hallKey, block, rightNum, baseX + boothW + 0.14, y, boothW, boothH, false, rightAisleX, midY, 'v');
      }
    }
  };

  const lower52Segments = [
    { startY: 7.0, rows: 6, rightStartNum: 1 },   // 01..06 / 52..47
    { startY: 22.8, rows: 7, rightStartNum: 7 },  // 07..13 / 46..40
    { startY: 38.4, rows: 6, rightStartNum: 14 }, // 14..19 / 39..34
    { startY: 52.2, rows: 7, rightStartNum: 20 }, // 20..26 / 33..27
  ];

  const upper52Segments = [
    { startY: 74.0, rows: 11, rightStartNum: 1 },  // 01..11 / 52..42
    { startY: 97.2, rows: 7, rightStartNum: 12 },  // 12..18 / 41..35
    { startY: 116.0, rows: 8, rightStartNum: 19 }, // 19..26 / 34..27
  ];

  const upper26Segments = [
    { startY: 100.8, rows: 5, rightStartNum: 1 }, // 01..05 / 26..22
    { startY: 116.0, rows: 8, rightStartNum: 6 }, // 06..13 / 21..14
  ];

  const upper28Segments = [
    { startY: 99.0, rows: 6, rightStartNum: 1 },  // 01..06 / 28..23
    { startY: 116.0, rows: 8, rightStartNum: 7 }, // 07..14 / 22..15
  ];

  // =========================================================================
  // WEST HALL 1 (x: 0..85)
  // =========================================================================
  const w1FiveXs = [8.0, 14.2, 20.4, 26.6, 32.8];
  const w1Aisles = [5.8, 12.8, 19.0, 25.2, 31.4, 38.2];

  ['む', 'み', 'ま', 'ほ', 'へ'].forEach((block, idx) => {
    addVerticalIsland('西1', block, w1FiveXs[idx], w1Aisles[idx], w1Aisles[idx + 1], lower52Segments, 52, 20.2);
  });

  ['ふ', 'ひ', 'は', 'の', 'ね'].forEach((block, idx) => {
    addVerticalIsland('西1', block, w1FiveXs[idx], w1Aisles[idx], w1Aisles[idx + 1], upper52Segments, 52, 113.0);
  });

  [
    { block: 'ぬ', x: 40.8, leftAisle: 38.2, rightAisle: 45.6 },
    { block: 'に', x: 47.0, leftAisle: 45.6, rightAisle: 51.8 },
  ].forEach((item) => {
    addVerticalIsland('西1', item.block, item.x, item.leftAisle, item.rightAisle, upper26Segments, 26, 113.0);
  });

  [
    { block: 'な', x: 53.2, leftAisle: 51.8, rightAisle: 58.0 },
    { block: 'と', x: 59.4, leftAisle: 58.0, rightAisle: 65.6 },
    { block: 'て', x: 68.4, leftAisle: 65.6, rightAisle: 73.2 },
    { block: 'つ', x: 74.6, leftAisle: 73.2, rightAisle: 80.0 },
  ].forEach((item) => {
    addVerticalIsland('西1', item.block, item.x, item.leftAisle, item.rightAisle, upper28Segments, 28, 113.0);
  });

  // West 1 Wall "め" (01..73, 62..65 organizer area skipped)
  const bottomWallW = 1.82;
  for (let i = 0; i < 15; i++) {
    const x = 36.2 - i * (bottomWallW + 0.14);
    addSpace('西1', 'め', i + 1, x, 1.5, bottomWallW, 2.3, true, x + bottomWallW / 2, 5.4, 'h');
  }
  addBlockLabel('め', 39.2, 2.6, true);

  const sideWallGroups: { startNum: number; startY: number }[] = [
    { startNum: 16, startY: 7.2 },
    { startNum: 19, startY: 22.8 },
    { startNum: 22, startY: 38.4 },
    { startNum: 25, startY: 56.0 },
    { startNum: 28, startY: 76.5 },
    { startNum: 31, startY: 97.5 },
    { startNum: 34, startY: 113.8 },
    { startNum: 37, startY: 127.0 },
  ];
  for (const grp of sideWallGroups) {
    for (let k = 0; k < 3; k++) {
      const y = grp.startY + k * 2.15;
      addSpace('西1', 'め', grp.startNum + k, 1.6, y, 2.3, 1.95, true, 5.8, y + 0.975, 'v');
    }
  }
  addBlockLabel('め', 2.7, 17.5, true);
  addBlockLabel('め', 2.7, 108.5, true);

  const w1TopWallGroups: { startNum: number; startX: number }[] = [
    { startNum: 40, startX: 8.2 },
    { startNum: 43, startX: 18.0 },
    { startNum: 46, startX: 27.6 },
    { startNum: 49, startX: 47.0 },
    { startNum: 52, startX: 58.6 },
    { startNum: 55, startX: 70.6 },
  ];
  for (const grp of w1TopWallGroups) {
    for (let k = 0; k < 3; k++) {
      const x = grp.startX + k * 2.15;
      addSpace('西1', 'め', grp.startNum + k, x, 136.5, 1.95, 2.3, true, x + 0.975, 133.8, 'h');
    }
  }
  addBlockLabel('め（壁）', 39.5, 137.6, true);

  for (let k = 0; k < 4; k++) {
    const x = 57.2 - k * 2.1;
    addSpace('西1', 'め', 58 + k, x, 88.0, 1.9, 2.4, true, x + 0.95, 94.6, 'h');
  }
  addBlockLabel('め', 60.4, 89.2, true);

  for (let k = 0; k < 4; k++) {
    const y = 38.5 - k * 2.15;
    addSpace('西1', 'め', 66 + k, 40.0, y, 2.3, 1.95, true, 38.2, y + 0.975, 'v');
  }
  for (let k = 0; k < 4; k++) {
    const y = 17.5 - k * 2.15;
    addSpace('西1', 'め', 70 + k, 40.0, y, 2.3, 1.95, true, 38.2, y + 0.975, 'v');
  }
  addBlockLabel('め', 41.1, 26.5, true);

  // =========================================================================
  // WEST HALL 2 (x: 91..176, exact mirror of West Hall 1 around x = 88)
  // =========================================================================
  const w2FiveXs = [139.8, 146.0, 152.2, 158.4, 164.6];
  const w2Aisles = [137.8, 144.6, 150.8, 157.0, 163.2, 170.2];

  // Lower right wing: か, お, え, う, い (52 spaces each)
  ['か', 'お', 'え', 'う', 'い'].forEach((block, idx) => {
    addVerticalIsland('西2', block, w2FiveXs[idx], w2Aisles[idx], w2Aisles[idx + 1], lower52Segments, 52, 20.2);
  });

  // Upper right wing: さ, こ, け, く, き (52 spaces each)
  ['さ', 'こ', 'け', 'く', 'き'].forEach((block, idx) => {
    addVerticalIsland('西2', block, w2FiveXs[idx], w2Aisles[idx], w2Aisles[idx + 1], upper52Segments, 52, 113.0);
  });

  // Upper left wing of West 2: ち, た, そ, せ (28 spaces), す, し (26 spaces)
  [
    { block: 'ち', x: 98.0, leftAisle: 96.0, rightAisle: 102.8 },
    { block: 'た', x: 104.2, leftAisle: 102.8, rightAisle: 110.4 },
    { block: 'そ', x: 113.2, leftAisle: 110.4, rightAisle: 118.0 },
    { block: 'せ', x: 119.4, leftAisle: 118.0, rightAisle: 124.2 },
  ].forEach((item) => {
    addVerticalIsland('西2', item.block, item.x, item.leftAisle, item.rightAisle, upper28Segments, 28, 113.0);
  });

  [
    { block: 'す', x: 125.6, leftAisle: 124.2, rightAisle: 130.4 },
    { block: 'し', x: 131.8, leftAisle: 130.4, rightAisle: 137.8 },
  ].forEach((item) => {
    addVerticalIsland('西2', item.block, item.x, item.leftAisle, item.rightAisle, upper26Segments, 26, 113.0);
  });

  // West 2 Wall "あ" (01..73, mirror of "め")
  // 01..15: Bottom wall, left -> right
  for (let i = 0; i < 15; i++) {
    const x = 138.0 + i * (bottomWallW + 0.14);
    addSpace('西2', 'あ', i + 1, x, 1.5, bottomWallW, 2.3, true, x + bottomWallW / 2, 5.4, 'h');
  }
  addBlockLabel('あ', 136.5, 2.6, true);

  // 16..39: Far-right wall, bottom -> top in groups of 3
  for (const grp of sideWallGroups) {
    for (let k = 0; k < 3; k++) {
      const y = grp.startY + k * 2.15;
      addSpace('西2', 'あ', grp.startNum + k, 172.1, y, 2.3, 1.95, true, 170.2, y + 0.975, 'v');
    }
  }
  addBlockLabel('あ', 173.3, 108.5, true);

  // 40..57: Top wall, right -> left in groups of 3
  const w2TopWallGroups: { startNum: number; startX: number }[] = [
    { startNum: 40, startX: 165.8 },
    { startNum: 43, startX: 156.0 },
    { startNum: 46, startX: 146.4 },
    { startNum: 49, startX: 127.0 },
    { startNum: 52, startX: 115.4 },
    { startNum: 55, startX: 103.4 },
  ];
  for (const grp of w2TopWallGroups) {
    for (let k = 0; k < 3; k++) {
      const x = grp.startX - k * 2.15;
      addSpace('西2', 'あ', grp.startNum + k, x, 136.5, 1.95, 2.3, true, x + 0.975, 133.8, 'h');
    }
  }
  addBlockLabel('あ（壁）', 136.5, 137.6, true);

  // 58..61: Horizontal wall above West 2 toilet, left -> right
  for (let k = 0; k < 4; k++) {
    const x = 116.9 + k * 2.1;
    addSpace('西2', 'あ', 58 + k, x, 88.0, 1.9, 2.4, true, x + 0.95, 94.6, 'h');
  }
  addBlockLabel('あ', 114.6, 89.2, true);

  // 66..69 & 70..73: Lower-left atrium wall of West 2, top -> bottom
  for (let k = 0; k < 4; k++) {
    const y = 38.5 - k * 2.15;
    addSpace('西2', 'あ', 66 + k, 133.7, y, 2.3, 1.95, true, 137.8, y + 0.975, 'v');
  }
  for (let k = 0; k < 4; k++) {
    const y = 17.5 - k * 2.15;
    addSpace('西2', 'あ', 70 + k, 133.7, y, 2.3, 1.95, true, 137.8, y + 0.975, 'v');
  }
  addBlockLabel('あ', 134.9, 26.5, true);

  // =========================================================================
  // SOUTH HALL 1 & 2 + EAST HALL 1, 2, 3 (unified coordinate system)
  // =========================================================================
  const south = generateSouth12GeoData(cal, nextFeatureId);
  hallFeatures.push(...south.hallFeatures);
  blockLabelFeatures.push(...south.blockLabelFeatures);
  spaceFeatures.push(...south.spaceFeatures);
  for (const meta of south.spaceMetas) {
    spaceIndex.set(meta.spaceKey, meta);
    spaceByFeatureId.set(meta.featureId, meta);
  }
  nextFeatureId += south.spaceMetas.length + 1;

  const east = generateEast13GeoData(cal, nextFeatureId);
  hallFeatures.push(...east.hallFeatures);
  blockLabelFeatures.push(...east.blockLabelFeatures);
  spaceFeatures.push(...east.spaceFeatures);
  for (const meta of east.spaceMetas) {
    spaceIndex.set(meta.spaceKey, meta);
    spaceByFeatureId.set(meta.featureId, meta);
  }
  nextFeatureId += east.spaceMetas.length + 1;

  const east7 = generateEast7GeoData(cal, nextFeatureId);
  hallFeatures.push(...east7.hallFeatures);
  blockLabelFeatures.push(...east7.blockLabelFeatures);
  spaceFeatures.push(...east7.spaceFeatures);
  for (const meta of east7.spaceMetas) {
    spaceIndex.set(meta.spaceKey, meta);
    spaceByFeatureId.set(meta.featureId, meta);
  }

  const result: West1GeoData = {
    hallBounds: { type: 'FeatureCollection', features: hallFeatures },
    blockLabels: { type: 'FeatureCollection', features: blockLabelFeatures },
    spaces: { type: 'FeatureCollection', features: spaceFeatures },
    spaceIndex,
    spaceByFeatureId,
    centerLngLat: localToLngLat(WEST1_CENTER_LOCAL[0], WEST1_CENTER_LOCAL[1], cal),
    west2CenterLngLat: localToLngLat(WEST2_CENTER_LOCAL[0], WEST2_CENTER_LOCAL[1], cal),
    west12CenterLngLat: localToLngLat(WEST12_CENTER_LOCAL[0], WEST12_CENTER_LOCAL[1], cal),
    south1CenterLngLat: south.south1CenterLngLat,
    south2CenterLngLat: south.south2CenterLngLat,
    south12CenterLngLat: south.south12CenterLngLat,
    east1CenterLngLat: east.east1CenterLngLat,
    east2CenterLngLat: east.east2CenterLngLat,
    east3CenterLngLat: east.east3CenterLngLat,
    east13CenterLngLat: east.east13CenterLngLat,
    east7CenterLngLat: east7.east7CenterLngLat,
  };
  cachedGeoKey = key;
  cachedGeoData = result;
  return result;
}
