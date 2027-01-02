import type { FavoriteCircle, HallCalibration, SpaceMeta } from '../types';
import { parseSpaceCode } from './spaceParser';
import { localToLngLat } from './west1Geometry';
import { SOUTH_H_AISLES_SY, SOUTH_V_AISLES_SX, southToUnified } from './south12Geometry';
import { EAST_H_AISLES_EY, EAST_V_AISLES_EX, eastToUnified } from './east13Geometry';
import { E7_H_AISLES_Y, E7_V_AISLES_X, east7ToUnified } from './east7Geometry';

export interface RouteStop {
  circle: FavoriteCircle;
  meta: SpaceMeta;
}

export interface RouteSegment {
  pathLngLat: [number, number][];
  status: 'visited' | 'upcoming';
}

export interface RouteResult {
  stops: RouteStop[];
  /** Full non-clipping aisle polyline in [lng, lat] coordinates */
  pathLngLat: [number, number][];
  /** Per-leg polylines tagged as visited (blue) or upcoming (red) */
  segments: RouteSegment[];
  totalDistanceM: number;
  estimatedMinutes: number;
  hallOrder: string[];
}

export type SouthToEastMode = 'bridge' | 'outdoor';
export type HallTransferKey = '西1' | '西2' | '南1' | '南2' | '東1' | '東2' | '東3' | '東7';

export const HALL_TRANSFER_LIST: HallTransferKey[] = [
  '西1',
  '西2',
  '南1',
  '南2',
  '東1',
  '東2',
  '東3',
  '東7',
];

export interface HallTransferResult {
  fromHall: HallTransferKey;
  toHall: HallTransferKey;
  pathLngLat: [number, number][];
  fromLngLat: [number, number];
  toLngLat: [number, number];
  totalDistanceM: number;
  estimatedMinutes: number;
  viaNote: string;
}

export const SUPPORTED_HALLS = new Set(['西1', '西2', '南1', '南2', '東1', '東2', '東3', '東7']);

// =========================================================================
// Unified West 1-2 + South 1-2 Orthogonal Aisle Graph
// =========================================================================
const W1_LEFT_V = [5.8, 12.8, 19.0, 25.2, 31.4, 38.2];
const W1_RIGHT_V = [45.6, 51.8, 58.0, 65.6, 73.2, 80.0];

const W2_LEFT_V = [96.0, 102.8, 110.4, 118.0, 124.2, 130.4];
const W2_RIGHT_V = [137.8, 144.6, 150.8, 157.0, 163.2, 170.2];

const FULL_H_AISLES = [5.4, 20.2, 36.8, 50.8, 69.8, 94.6, 113.0, 133.8];
const UPPER_H_AISLES = [94.6, 113.0, 133.8];

const INTER_HALL_CONNECT_YS = [94.6, 113.0, 133.8];
const INTER_HALL_PENALTY_M = 28;
const INTER_BUILDING_PENALTY_M = 65;

interface GraphNode {
  id: number;
  x: number;
  y: number;
}

interface AisleGraph {
  nodes: GraphNode[];
  adj: { to: number; w: number; realDist: number; tag?: 's2e-bridge' | 's2e-outdoor' }[][];
}

function buildUnifiedAisleGraph(): AisleGraph {
  const nodes: GraphNode[] = [];
  const keyToId = new Map<string, number>();

  const getOrAdd = (x: number, y: number): number => {
    const key = `${x.toFixed(2)},${y.toFixed(2)}`;
    const existing = keyToId.get(key);
    if (existing !== undefined) return existing;
    const id = nodes.length;
    nodes.push({ id, x, y });
    keyToId.set(key, id);
    return id;
  };

  // --- West 1 & West 2 nodes ---
  for (const x of W1_LEFT_V) for (const y of FULL_H_AISLES) getOrAdd(x, y);
  for (const x of W1_RIGHT_V) for (const y of UPPER_H_AISLES) getOrAdd(x, y);
  for (const x of W2_LEFT_V) for (const y of UPPER_H_AISLES) getOrAdd(x, y);
  for (const x of W2_RIGHT_V) for (const y of FULL_H_AISLES) getOrAdd(x, y);

  // --- South 1 & South 2 nodes ---
  const southGrid: number[][] = SOUTH_V_AISLES_SX.map((sx) =>
    SOUTH_H_AISLES_SY.map((sy) => {
      const [ux, uy] = southToUnified(sx, sy);
      return getOrAdd(ux, uy);
    })
  );

  // --- East 1, 2, 3 nodes ---
  const eastGrid: number[][] = EAST_V_AISLES_EX.map((ex) =>
    EAST_H_AISLES_EY.map((ey) => {
      const [ux, uy] = eastToUnified(ex, ey);
      return getOrAdd(ux, uy);
    })
  );

  // --- East 7 nodes ---
  const east7Grid: number[][] = E7_V_AISLES_X.map((e7x) =>
    E7_H_AISLES_Y.map((e7y) => {
      const [ux, uy] = east7ToUnified(e7x, e7y);
      return getOrAdd(ux, uy);
    })
  );

  // --- West-South connecting exits & concourse spine ---
  // Exit 1: between あ30 and あ31 (West 2 SW wall at x=170.2, y=94.6) -> SW concourse
  const w2ExitA3031 = getOrAdd(170.2, 94.6);
  const concourseW2Side = getOrAdd(193.5, 94.6);
  const concourseBridgeTop = getOrAdd(193.5, 148.0);
  // Exit 2: between め57 and あ57 (center back between W1 & W2 at x=88.0, y=133.8) -> back alley -> South 1
  const w12CenterExit = getOrAdd(88.0, 133.8);
  const alleyCenter = getOrAdd(88.0, 146.0);

  const [s1EntryX, s1EntryY] = southToUnified(30, -2.5);
  const [s2EntryX, s2EntryY] = southToUnified(105, -2.5);
  const concourseS1 = getOrAdd(s1EntryX, s1EntryY);
  const concourseS2 = getOrAdd(s2EntryX, s2EntryY);

  // --- East Galleria & real Comiket West<->East outdoor crosswalk route ---
  // (West 1 -> Prayer room -> SE along road -> West 2 Gate crosswalk -> NW on East side -> East Terminal -> East 1)
  const [galE3X, galE3Y] = eastToUnified(48, -34);
  const [galE2X, galE2Y] = eastToUnified(138, -34);
  const [galE1X, galE1Y] = eastToUnified(220, -34);
  const galE3 = getOrAdd(galE3X, galE3Y);
  const galE2 = getOrAdd(galE2X, galE2Y);
  const galE1 = getOrAdd(galE1X, galE1Y);

  const w1Exit = getOrAdd(5.8, 5.4);
  const prayerRoom = getOrAdd(-12, -10);
  const westRoadTop = getOrAdd(-32, -16);
  const westGateCrosswalk = getOrAdd(-34, 114);
  const eastRoadCrosswalk = getOrAdd(-68, 108);
  const eastRoadReturn = getOrAdd(-74, 38);
  const eastTerminalTurn = getOrAdd(-110, 48);
  // Real East 1 south ア-wall entrance (東1/E1, between ア32 and ア33 at ex=211, ey=96 -> localX=-186, localY=51)
  const east1E1SouthDoor = getOrAdd(-186, 51);

  // --- Narrow alley between South 1 (Lawson side) and back of West 1/2 (西1-E / 西1-D / 西1-C) ---
  const [s1NorthExitX, s1NorthExitY] = southToUnified(2, 68);
  const s1NorthExit = getOrAdd(s1NorthExitX, s1NorthExitY);
  const alleySouthTurn = getOrAdd(104, 146);
  const alleyW1Corner = getOrAdd(-10, 146);
  // Side shutter exit between め30 and め31 on West 1 NE wall (x=5.8, y=94.6 -> outer inner-sidewalk at x=-14, y=94.6)
  const w1ExitMe3031 = getOrAdd(5.8, 94.6);
  const w1SidewalkMe3031 = getOrAdd(-14, 94.6);
  const w1InnerSidewalk = getOrAdd(-14, 52);

  // --- Route ③ (東 → 西・南) & Route ⑩ (南 → 東): exact centerline of 西・東 連絡ブリッジ + 2F concourse ---
  const akadamaCorner = getOrAdd(-150, -79);
  const bridgeEast = getOrAdd(-150, -84);
  const bridgeMid = getOrAdd(-110, -108);
  const bridgeWest = getOrAdd(-70, -133);
  const bridgeWestTip = getOrAdd(-56, -142);
  const prontoCorner = getOrAdd(14, -66);
  const concourseMid = getOrAdd(108, -54);
  const concourseEastBend = getOrAdd(176, -48);
  const atriumCenter = getOrAdd(84, 5.4);
  const w1AtriumEntry = getOrAdd(38.2, 5.4);
  const w2AtriumEntry = getOrAdd(137.8, 5.4);

  // Route ⑩: South 2 outer 2F walkway -> concourse below Eatit -> Pronto corner -> Bridge -> Galleria
  const s2Outer2F = getOrAdd(206, 165);
  const w2Outer2F = getOrAdd(206, -24);

  // Route ⑤: West 2 right-side outer bypass (signposted West -> South)
  const w2ExitRightTop = getOrAdd(170.2, 20.2);
  const concourseW2Top = getOrAdd(193.5, 20.2);

  // Route ②: East 1-3 -> East 7/8 outdoor sea-side bypass (東3-D / sea exits -> 東8-A -> 東8 -> 東7)
  const [e3SeaExitX, e3SeaExitY] = eastToUnified(10, 102);
  const [e2SeaExitX, e2SeaExitY] = eastToUnified(138, 102);
  const [e1SeaExitX, e1SeaExitY] = eastToUnified(220, 102);
  const e3SeaExit = getOrAdd(e3SeaExitX, e3SeaExitY);
  const e2SeaExit = getOrAdd(e2SeaExitX, e2SeaExitY);
  const e1SeaExit = getOrAdd(e1SeaExitX, e1SeaExitY);
  const [e3DExitX, e3DExitY] = eastToUnified(-14, 54);
  const e3DExit = getOrAdd(e3DExitX, e3DExitY);
  const east8AEntry = getOrAdd(-438, -2);
  const east8Thru = getOrAdd(-458, -38);

  const adj: { to: number; w: number; realDist: number; tag?: 's2e-bridge' | 's2e-outdoor' }[][] = Array.from(
    { length: nodes.length },
    () => []
  );

  const addEdge = (a: number, b: number, penalty = 0) => {
    const na = nodes[a];
    const nb = nodes[b];
    const realDist = Math.hypot(na.x - nb.x, na.y - nb.y);
    const w = realDist + penalty;
    adj[a].push({ to: b, w, realDist });
    adj[b].push({ to: a, w, realDist });
  };

  const addDirectedEdge = (
    from: number,
    to: number,
    penalty = 0,
    tag?: 's2e-bridge' | 's2e-outdoor'
  ) => {
    const na = nodes[from];
    const nb = nodes[to];
    const realDist = Math.hypot(na.x - nb.x, na.y - nb.y);
    adj[from].push({ to, w: realDist + penalty, realDist, tag });
  };

  // West 1 edges
  for (const x of W1_LEFT_V) {
    for (let i = 0; i < FULL_H_AISLES.length - 1; i++) {
      addEdge(getOrAdd(x, FULL_H_AISLES[i]), getOrAdd(x, FULL_H_AISLES[i + 1]));
    }
  }
  for (const y of FULL_H_AISLES) {
    for (let i = 0; i < W1_LEFT_V.length - 1; i++) {
      addEdge(getOrAdd(W1_LEFT_V[i], y), getOrAdd(W1_LEFT_V[i + 1], y));
    }
  }
  for (const x of W1_RIGHT_V) {
    for (let i = 0; i < UPPER_H_AISLES.length - 1; i++) {
      addEdge(getOrAdd(x, UPPER_H_AISLES[i]), getOrAdd(x, UPPER_H_AISLES[i + 1]));
    }
  }
  const w1UpperXs = [38.2, ...W1_RIGHT_V];
  for (const y of UPPER_H_AISLES) {
    for (let i = 0; i < w1UpperXs.length - 1; i++) {
      addEdge(getOrAdd(w1UpperXs[i], y), getOrAdd(w1UpperXs[i + 1], y));
    }
  }

  // West 2 edges
  for (const x of W2_RIGHT_V) {
    for (let i = 0; i < FULL_H_AISLES.length - 1; i++) {
      addEdge(getOrAdd(x, FULL_H_AISLES[i]), getOrAdd(x, FULL_H_AISLES[i + 1]));
    }
  }
  for (const y of FULL_H_AISLES) {
    for (let i = 0; i < W2_RIGHT_V.length - 1; i++) {
      addEdge(getOrAdd(W2_RIGHT_V[i], y), getOrAdd(W2_RIGHT_V[i + 1], y));
    }
  }
  for (const x of W2_LEFT_V) {
    for (let i = 0; i < UPPER_H_AISLES.length - 1; i++) {
      addEdge(getOrAdd(x, UPPER_H_AISLES[i]), getOrAdd(x, UPPER_H_AISLES[i + 1]));
    }
  }
  const w2UpperXs = [...W2_LEFT_V, 137.8];
  for (const y of UPPER_H_AISLES) {
    for (let i = 0; i < w2UpperXs.length - 1; i++) {
      addEdge(getOrAdd(w2UpperXs[i], y), getOrAdd(w2UpperXs[i + 1], y));
    }
  }

  // West 1 <-> West 2 connecting corridors
  for (const y of INTER_HALL_CONNECT_YS) {
    addEdge(getOrAdd(80.0, y), getOrAdd(96.0, y), INTER_HALL_PENALTY_M);
  }

  // South 1 & South 2 internal orthogonal aisle grid
  for (let vi = 0; vi < SOUTH_V_AISLES_SX.length; vi++) {
    for (let hi = 0; hi < SOUTH_H_AISLES_SY.length - 1; hi++) {
      addEdge(southGrid[vi][hi], southGrid[vi][hi + 1]);
    }
  }
  for (let hi = 0; hi < SOUTH_H_AISLES_SY.length; hi++) {
    for (let vi = 0; vi < SOUTH_V_AISLES_SX.length - 1; vi++) {
      // Slight penalty across the 南1 <-> 南2 hall boundary (between column k [idx 10] and j)
      const boundaryPenalty = vi === 9 ? 10 : 0;
      addEdge(southGrid[vi][hi], southGrid[vi + 1][hi], boundaryPenalty);
    }
  }

  // Route ⑤: West -> South signposted outer bypass on West 2 right side (bidirectional for South -> West 2 too)
  addEdge(w2ExitRightTop, concourseW2Top, INTER_BUILDING_PENALTY_M * 0.7);
  addEdge(concourseW2Top, concourseW2Side);
  addEdge(w2ExitA3031, concourseW2Side, INTER_BUILDING_PENALTY_M * 0.7);
  addEdge(concourseW2Side, concourseBridgeTop);
  addEdge(concourseBridgeTop, concourseS1);
  addEdge(concourseS1, concourseS2);
  addEdge(concourseS1, southGrid[4][0]);
  addEdge(concourseS2, southGrid[15][0]);

  // West 1 & West 2 center exit (between め57 and あ57) -> back alley (slight regulation penalty vs ⑤ outer bypass)
  addEdge(getOrAdd(80.0, 133.8), w12CenterExit, 35);
  addEdge(getOrAdd(96.0, 133.8), w12CenterExit, 35);
  addEdge(w12CenterExit, alleyCenter);

  // East 1, 2, 3 internal orthogonal aisle grid
  for (let vi = 0; vi < EAST_V_AISLES_EX.length; vi++) {
    for (let hi = 0; hi < EAST_H_AISLES_EY.length - 1; hi++) {
      addEdge(eastGrid[vi][hi], eastGrid[vi][hi + 1]);
    }
  }
  for (let hi = 0; hi < EAST_H_AISLES_EY.length; hi++) {
    for (let vi = 0; vi < EAST_V_AISLES_EX.length - 1; vi++) {
      // Slight penalty across East 3|2 (vi=12) and East 2|1 (vi=24) boundaries
      const boundaryPenalty = vi === 12 || vi === 24 ? 12 : 0;
      addEdge(eastGrid[vi][hi], eastGrid[vi + 1][hi], boundaryPenalty);
    }
  }

  // East Galleria spine (bidirectional inside Galleria for ① and ⑦)
  addEdge(galE3, galE2);
  addEdge(galE2, galE1);
  addEdge(galE3, eastGrid[6][0]);
  addEdge(galE2, eastGrid[18][0]);
  addEdge(galE1, eastGrid[30][0]);

  // Route ④ (DIRECTED: West -> East ONLY — West 1 outdoor -> crosswalk -> East 1 sea-side ア wall)
  addDirectedEdge(w1Exit, prayerRoom, INTER_BUILDING_PENALTY_M);
  addDirectedEdge(prayerRoom, westRoadTop);
  addDirectedEdge(westRoadTop, westGateCrosswalk);
  addDirectedEdge(westGateCrosswalk, eastRoadCrosswalk, INTER_BUILDING_PENALTY_M);
  addDirectedEdge(eastRoadCrosswalk, eastRoadReturn);
  addDirectedEdge(eastRoadReturn, eastTerminalTurn);
  addDirectedEdge(eastTerminalTurn, east1E1SouthDoor);
  addDirectedEdge(east1E1SouthDoor, eastGrid[30][4]);

  // Route ③ (DIRECTED: East -> West/South ONLY — Galleria -> 赤玉 -> 連絡ブリッジ -> Pronto corner -> Atrium -> West 1/2)
  addDirectedEdge(galE1, akadamaCorner, INTER_BUILDING_PENALTY_M);
  addDirectedEdge(akadamaCorner, bridgeEast);
  addDirectedEdge(bridgeEast, bridgeMid);
  addDirectedEdge(bridgeMid, bridgeWest);
  addDirectedEdge(bridgeWest, bridgeWestTip);
  addDirectedEdge(bridgeWestTip, prontoCorner);
  addDirectedEdge(prontoCorner, atriumCenter);
  addDirectedEdge(atriumCenter, w1AtriumEntry);
  addDirectedEdge(atriumCenter, w2AtriumEntry);

  // Route ⑩ (DIRECTED: South -> East ONLY — South 2 -> 2F outer walkway -> below Eatit -> Pronto corner -> 連絡ブリッジ -> 赤玉 -> Galleria)
  addDirectedEdge(concourseS2, s2Outer2F, INTER_BUILDING_PENALTY_M, 's2e-bridge');
  addDirectedEdge(concourseS1, s2Outer2F, INTER_BUILDING_PENALTY_M + 15, 's2e-bridge');
  addDirectedEdge(s2Outer2F, w2Outer2F);
  addDirectedEdge(w2Outer2F, concourseEastBend);
  addDirectedEdge(concourseEastBend, concourseMid);
  addDirectedEdge(concourseMid, prontoCorner);
  addDirectedEdge(prontoCorner, bridgeWestTip);
  addDirectedEdge(bridgeWestTip, bridgeWest);
  addDirectedEdge(bridgeWest, bridgeMid);
  addDirectedEdge(bridgeMid, bridgeEast);
  addDirectedEdge(bridgeEast, akadamaCorner);
  addDirectedEdge(akadamaCorner, galE1);

  // Narrow alley: bidirectional access between South 1, め57/あ57 center exit, め30/め31 side exit, and West 1 inner sidewalk
  addEdge(southGrid[0][3], s1NorthExit);
  addEdge(s1NorthExit, alleySouthTurn, INTER_BUILDING_PENALTY_M);
  addEdge(alleySouthTurn, alleyCenter);
  addEdge(alleyCenter, alleyW1Corner);
  addEdge(alleyW1Corner, w1SidewalkMe3031);
  addEdge(w1ExitMe3031, w1SidewalkMe3031);
  addEdge(w1SidewalkMe3031, w1InnerSidewalk);
  addDirectedEdge(w1InnerSidewalk, prayerRoom, 0, 's2e-outdoor');

  // East 7 internal orthogonal aisle grid
  for (let vi = 0; vi < E7_V_AISLES_X.length; vi++) {
    for (let hi = 0; hi < E7_H_AISLES_Y.length - 1; hi++) {
      addEdge(east7Grid[vi][hi], east7Grid[vi][hi + 1]);
    }
  }
  for (let hi = 0; hi < E7_H_AISLES_Y.length; hi++) {
    for (let vi = 0; vi < E7_V_AISLES_X.length - 1; vi++) {
      addEdge(east7Grid[vi][hi], east7Grid[vi + 1][hi]);
    }
  }

  // Route ① (DIRECTED: East 7 -> East 1-3 via 東7-C -> Galleria)
  addDirectedEdge(east7Grid[0][1], galE3, INTER_HALL_PENALTY_M);

  // Route ⑦ (DIRECTED: East 1-3 -> East 7 via Galleria)
  addDirectedEdge(galE3, east7Grid[0][1], INTER_HALL_PENALTY_M);

  // Route ② (DIRECTED: East 1-3 -> East 7 via sea-side exits / 東3-D -> 東8-A -> 東8 -> 東7)
  addDirectedEdge(eastGrid[30][4], e1SeaExit, INTER_HALL_PENALTY_M * 0.5);
  addDirectedEdge(eastGrid[18][4], e2SeaExit, INTER_HALL_PENALTY_M * 0.5);
  addDirectedEdge(eastGrid[6][4], e3SeaExit, INTER_HALL_PENALTY_M * 0.5);
  addDirectedEdge(e1SeaExit, e2SeaExit);
  addDirectedEdge(e2SeaExit, e3SeaExit);
  addDirectedEdge(e3SeaExit, e3DExit);
  addDirectedEdge(eastGrid[0][2], e3DExit, INTER_HALL_PENALTY_M * 0.5);
  addDirectedEdge(e3DExit, east8AEntry, INTER_HALL_PENALTY_M);
  addDirectedEdge(east8AEntry, east8Thru);
  addDirectedEdge(east8Thru, east7Grid[0][0]);

  return { nodes, adj };
}

const UNIFIED_GRAPH = buildUnifiedAisleGraph();

interface PathSegment {
  cost: number;
  realDist: number;
  points: [number, number][];
}

function attachPointToAisleNodes(
  graph: AisleGraph,
  x: number,
  y: number,
  axis: 'v' | 'h'
): { nodeId: number; w: number }[] {
  const EPS = 0.35;
  const links: { nodeId: number; w: number }[] = [];

  if (axis === 'v') {
    let below: { id: number; d: number } | null = null;
    let above: { id: number; d: number } | null = null;
    for (const n of graph.nodes) {
      if (Math.abs(n.x - x) > EPS) continue;
      const dy = n.y - y;
      if (dy <= 0 && (!below || -dy < below.d)) below = { id: n.id, d: -dy };
      if (dy >= 0 && (!above || dy < above.d)) above = { id: n.id, d: dy };
    }
    if (below) links.push({ nodeId: below.id, w: below.d });
    if (above && above.id !== below?.id) links.push({ nodeId: above.id, w: above.d });
  } else {
    let left: { id: number; d: number } | null = null;
    let right: { id: number; d: number } | null = null;
    for (const n of graph.nodes) {
      if (Math.abs(n.y - y) > EPS) continue;
      const dx = n.x - x;
      if (dx <= 0 && (!left || -dx < left.d)) left = { id: n.id, d: -dx };
      if (dx >= 0 && (!right || dx < right.d)) right = { id: n.id, d: dx };
    }
    if (left) links.push({ nodeId: left.id, w: left.d });
    if (right && right.id !== left?.id) links.push({ nodeId: right.id, w: right.d });
  }

  return links;
}

function shortestAislePath(
  a: SpaceMeta,
  b: SpaceMeta,
  southToEastMode: SouthToEastMode = 'bridge'
): PathSegment {
  const EPS = 0.35;
  const ax = a.accessX;
  const ay = a.accessY;
  const bx = b.accessX;
  const by = b.accessY;

  if (a.hallKey === b.hallKey) {
    if (a.aisleAxis === 'v' && b.aisleAxis === 'v' && Math.abs(ax - bx) <= EPS) {
      const d = Math.abs(ay - by);
      return {
        cost: d,
        realDist: d,
        points: [
          [a.localX, a.localY],
          [ax, ay],
          [bx, by],
          [b.localX, b.localY],
        ],
      };
    }
    if (a.aisleAxis === 'h' && b.aisleAxis === 'h' && Math.abs(ay - by) <= EPS) {
      const d = Math.abs(ax - bx);
      return {
        cost: d,
        realDist: d,
        points: [
          [a.localX, a.localY],
          [ax, ay],
          [bx, by],
          [b.localX, b.localY],
        ],
      };
    }
  }

  const baseCount = UNIFIED_GRAPH.nodes.length;
  const startId = baseCount;
  const endId = baseCount + 1;
  const totalNodes = baseCount + 2;

  const startLinks = attachPointToAisleNodes(UNIFIED_GRAPH, ax, ay, a.aisleAxis);
  const endLinks = attachPointToAisleNodes(UNIFIED_GRAPH, bx, by, b.aisleAxis);

  const dist = new Float64Array(totalNodes).fill(Infinity);
  const realD = new Float64Array(totalNodes).fill(Infinity);
  const prev = new Int32Array(totalNodes).fill(-1);
  const visited = new Uint8Array(totalNodes);

  dist[startId] = 0;
  realD[startId] = 0;

  const endLinkMap = new Map<number, number>();
  for (const l of endLinks) endLinkMap.set(l.nodeId, l.w);

  for (let iter = 0; iter < totalNodes; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < totalNodes; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endId) break;
    visited[u] = 1;

    if (u === startId) {
      for (const l of startLinks) {
        if (dist[u] + l.w < dist[l.nodeId]) {
          dist[l.nodeId] = dist[u] + l.w;
          realD[l.nodeId] = realD[u] + l.w;
          prev[l.nodeId] = u;
        }
      }
    } else if (u < baseCount) {
      const isSouthToEast = a.hallKey.startsWith('南') && b.hallKey.startsWith('東');
      for (const edge of UNIFIED_GRAPH.adj[u]) {
        if (southToEastMode === 'outdoor' && edge.tag === 's2e-bridge') continue;
        if (southToEastMode === 'bridge' && isSouthToEast && edge.tag === 's2e-outdoor') continue;
        if (dist[u] + edge.w < dist[edge.to]) {
          dist[edge.to] = dist[u] + edge.w;
          realD[edge.to] = realD[u] + edge.realDist;
          prev[edge.to] = u;
        }
      }
      const toEndW = endLinkMap.get(u);
      if (toEndW !== undefined && dist[u] + toEndW < dist[endId]) {
        dist[endId] = dist[u] + toEndW;
        realD[endId] = realD[u] + toEndW;
        prev[endId] = u;
      }
    }
  }

  if (!Number.isFinite(dist[endId])) {
    const d = Math.abs(ax - bx) + Math.abs(ay - by);
    return {
      cost: d,
      realDist: d,
      points: [
        [a.localX, a.localY],
        [ax, ay],
        [bx, by],
        [b.localX, b.localY],
      ],
    };
  }

  const midPts: [number, number][] = [];
  let cur = prev[endId];
  while (cur !== -1 && cur !== startId) {
    const n = UNIFIED_GRAPH.nodes[cur];
    midPts.push([n.x, n.y]);
    cur = prev[cur];
  }
  midPts.reverse();

  return {
    cost: dist[endId],
    realDist: realD[endId],
    points: [
      [a.localX, a.localY],
      [ax, ay],
      ...midPts,
      [bx, by],
      [b.localX, b.localY],
    ],
  };
}

/**
 * 2-Stage Inter-Hall Route Optimizer:
 * Stage 1: Order halls starting from the origin circle's hall by nearest real inter-hall cost
 *          (prevents inefficient ping-ponging across halls/buildings).
 * Stage 2: Within each hall, optimize booth visiting order via Nearest-Neighbor + 2-opt
 *          strictly along the orthogonal aisle graph.
 */
export function buildWest1Route(
  circles: FavoriteCircle[],
  spaceIndex: Map<string, SpaceMeta>,
  calibration: HallCalibration,
  originCircleId: number | null,
  options: { includeVisited: boolean; priorityFirst: boolean; southToEastMode?: SouthToEastMode }
): RouteResult {
  const southToEastMode: SouthToEastMode = options.southToEastMode ?? 'bridge';
  const candidates: RouteStop[] = [];

  for (const circle of circles) {
    if (!options.includeVisited && circle.visited && circle.id !== originCircleId) {
      continue;
    }
    const parsed = parseSpaceCode(circle.space);
    if (!parsed || !SUPPORTED_HALLS.has(parsed.hallKey)) continue;
    const meta = spaceIndex.get(parsed.spaceKey);
    if (!meta) continue;
    candidates.push({ circle, meta });
  }

  if (candidates.length === 0) {
    return { stops: [], pathLngLat: [], segments: [], totalDistanceM: 0, estimatedMinutes: 0, hallOrder: [] };
  }

  const segCache = new Map<string, PathSegment>();
  const getSeg = (a: SpaceMeta, b: SpaceMeta): PathSegment => {
    const key = `${a.spaceKey}->${b.spaceKey}`;
    const hit = segCache.get(key);
    if (hit) return hit;
    const computed = shortestAislePath(a, b, southToEastMode);
    segCache.set(key, computed);
    return computed;
  };

  const aisleCost = (a: SpaceMeta, b: SpaceMeta) => getSeg(a, b).cost;

  const twoOpt = (route: RouteStop[]): RouteStop[] => {
    if (route.length <= 3) return route;
    const arr = [...route];
    let improved = true;
    let guard = 0;

    while (improved && guard < 40) {
      improved = false;
      guard++;
      for (let i = 1; i < arr.length - 1; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i - 1].meta;
          const b = arr[i].meta;
          const c = arr[j].meta;
          const d = j + 1 < arr.length ? arr[j + 1].meta : null;

          const currentCost = aisleCost(a, b) + (d ? aisleCost(c, d) : 0);
          const swappedCost = aisleCost(a, c) + (d ? aisleCost(b, d) : 0);

          if (swappedCost + 0.01 < currentCost) {
            const reversed = arr.slice(i, j + 1).reverse();
            arr.splice(i, j - i + 1, ...reversed);
            improved = true;
          }
        }
      }
    }
    return arr;
  };

  const solveHallLeg = (start: RouteStop, pool: RouteStop[]): RouteStop[] => {
    const ordered: RouteStop[] = [start];
    const remaining = [...pool];
    while (remaining.length > 0) {
      const last = ordered[ordered.length - 1];
      let bestIdx = 0;
      let bestCost = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = aisleCost(last.meta, remaining[i].meta);
        if (d < bestCost) {
          bestCost = d;
          bestIdx = i;
        }
      }
      ordered.push(remaining.splice(bestIdx, 1)[0]);
    }
    return twoOpt(ordered);
  };

  let originIdx = candidates.findIndex((s) => s.circle.id === originCircleId);
  if (originIdx === -1) {
    originIdx = candidates.findIndex((s) => s.circle.priority);
    if (originIdx === -1) originIdx = 0;
  }

  const origin = candidates[originIdx];

  // Group remaining stops by hall
  const byHall = new Map<string, RouteStop[]>();
  for (let i = 0; i < candidates.length; i++) {
    if (i === originIdx) continue;
    const stop = candidates[i];
    const list = byHall.get(stop.meta.hallKey) ?? [];
    list.push(stop);
    byHall.set(stop.meta.hallKey, list);
  }

  // Stage 1: Visit origin's hall first, then greedily pick the nearest unvisited hall
  const finalRoute: RouteStop[] = [origin];
  const hallOrder: string[] = [origin.meta.hallKey];

  const NEARBY_PICKUP_DIST_M = 18;

  const solveGroupWithPriority = (anchor: RouteStop, stops: RouteStop[]): RouteStop[] => {
    if (stops.length === 0) return [];
    if (!options.priorityFirst) {
      return solveHallLeg(anchor, stops).slice(1);
    }

    const pri = stops.filter((s) => s.circle.priority);
    const remainingNorm = stops.filter((s) => !s.circle.priority);

    // Helper: pick up normal stops right next to a priority stop (within ~18m real aisle walk)
    const pickupNearbyNorm = (center: RouteStop, current: RouteStop): { picked: RouteStop[]; last: RouteStop } => {
      const picked: RouteStop[] = [];
      let cur = current;
      while (remainingNorm.length > 0) {
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < remainingNorm.length; i++) {
          const distFromCenter = getSeg(center.meta, remainingNorm[i].meta).realDist;
          if (distFromCenter <= NEARBY_PICKUP_DIST_M) {
            const distFromCur = getSeg(cur.meta, remainingNorm[i].meta).realDist;
            if (distFromCur < bestDist) {
              bestDist = distFromCur;
              bestIdx = i;
            }
          }
        }
        if (bestIdx === -1) break;
        const next = remainingNorm.splice(bestIdx, 1)[0];
        picked.push(next);
        cur = next;
      }
      return { picked, last: cur };
    };

    const result: RouteStop[] = [];
    let current = anchor;

    // If anchor itself is a priority stop in this hall, grab nearby normal favorites right around it first
    if (anchor.circle.priority && remainingNorm.length > 0) {
      const { picked, last } = pickupNearbyNorm(anchor, current);
      result.push(...picked);
      current = last;
    }

    // Visit remaining priority stops in this hall, picking up nearby normal stops around each
    if (pri.length > 0) {
      const orderedPri = solveHallLeg(current, pri).slice(1);
      for (const p of orderedPri) {
        result.push(p);
        current = p;
        if (remainingNorm.length > 0) {
          const { picked, last } = pickupNearbyNorm(p, current);
          result.push(...picked);
          current = last;
        }
      }
    }

    // Then visit any remaining normal stops in this hall
    if (remainingNorm.length > 0) {
      result.push(...solveHallLeg(current, remainingNorm).slice(1));
    }

    return result;
  };

  // Finish origin hall first
  const originHallRest = byHall.get(origin.meta.hallKey) ?? [];
  byHall.delete(origin.meta.hallKey);
  finalRoute.push(...solveGroupWithPriority(origin, originHallRest));

  // Then pick nearest next hall based on true inter-hall aisle cost
  while (byHall.size > 0) {
    const lastStop = finalRoute[finalRoute.length - 1];
    let bestHall = '';
    let bestCost = Infinity;

    for (const [hallKey, stops] of byHall.entries()) {
      for (const s of stops) {
        const c = aisleCost(lastStop.meta, s.meta);
        if (c < bestCost) {
          bestCost = c;
          bestHall = hallKey;
        }
      }
    }

    const nextStops = byHall.get(bestHall) ?? [];
    byHall.delete(bestHall);
    hallOrder.push(bestHall);
    finalRoute.push(...solveGroupWithPriority(lastStop, nextStops));
  }

  // Stitch full aisle-following polyline & per-leg visited/upcoming segments
  let totalRealDist = 0;
  const fullLocalPoints: [number, number][] = [];
  const segments: RouteSegment[] = [];

  for (let i = 1; i < finalRoute.length; i++) {
    const seg = getSeg(finalRoute[i - 1].meta, finalRoute[i].meta);
    totalRealDist += seg.realDist;
    const segLocal: [number, number][] = [];
    for (const pt of seg.points) {
      const prevSegPt = segLocal[segLocal.length - 1];
      if (!prevSegPt || Math.hypot(prevSegPt[0] - pt[0], prevSegPt[1] - pt[1]) > 0.05) {
        segLocal.push(pt);
      }
      const prevPt = fullLocalPoints[fullLocalPoints.length - 1];
      if (!prevPt || Math.hypot(prevPt[0] - pt[0], prevPt[1] - pt[1]) > 0.05) {
        fullLocalPoints.push(pt);
      }
    }
    if (segLocal.length >= 2) {
      const status: 'visited' | 'upcoming' =
        finalRoute[i - 1].circle.visited && finalRoute[i].circle.visited ? 'visited' : 'upcoming';
      segments.push({
        pathLngLat: segLocal.map(([x, y]) => localToLngLat(x, y, calibration)),
        status,
      });
    }
  }

  const pathLngLat = fullLocalPoints.map(([x, y]) =>
    localToLngLat(x, y, calibration)
  );

  const realMeters = Math.round(totalRealDist * calibration.scale);
  const estimatedMinutes = Math.max(1, Math.round(realMeters / 45));

  return {
    stops: finalRoute,
    pathLngLat,
    segments,
    totalDistanceM: realMeters,
    estimatedMinutes,
    hallOrder,
  };
}

function pickRepresentativeSpace(
  hallKey: HallTransferKey,
  spaceIndex: Map<string, SpaceMeta>
): SpaceMeta | null {
  const inHall: SpaceMeta[] = [];
  for (const meta of spaceIndex.values()) {
    if (meta.hallKey === hallKey && !meta.isWall) {
      inHall.push(meta);
    }
  }
  if (inHall.length === 0) return null;
  let sumX = 0;
  let sumY = 0;
  for (const m of inHall) {
    sumX += m.localX;
    sumY += m.localY;
  }
  const cx = sumX / inHall.length;
  const cy = sumY / inHall.length;
  let best = inHall[0];
  let bestDist = Infinity;
  for (const m of inHall) {
    const d = Math.hypot(m.localX - cx, m.localY - cy);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best;
}

function describeHallTransfer(
  fromHall: HallTransferKey,
  toHall: HallTransferKey,
  southToEastMode: SouthToEastMode
): string {
  const isFromWest = fromHall.startsWith('西');
  const isFromSouth = fromHall.startsWith('南');
  const isFromEast = fromHall.startsWith('東');
  const isToWest = toHall.startsWith('西');
  const isToSouth = toHall.startsWith('南');
  const isToEast = toHall.startsWith('東');

  if (fromHall === toHall) return '同一ホール内';
  if (isFromWest && isToEast) return '西1外 → 道路横断 → 東1海側（④）';
  if (isFromEast && (isToWest || isToSouth)) return '東ガレリア → 2F連絡ブリッジ → アトリウム（③）';
  if (isFromSouth && isToEast) {
    return southToEastMode === 'bridge'
      ? '南2横 → 2F外渡り廊下 → 連絡ブリッジ（⑩）'
      : '南1裏通路 → 西1外 → 道路横断（④）';
  }
  if (isFromWest && isToSouth) return '西2右外回り（⑤）／中央通路';
  if (isFromSouth && isToWest) return '南コンコース／西1裏通路';
  if (fromHall === '東7' && isToEast) return '東7-C → 東ガレリア（①）';
  if (isFromEast && toHall === '東7') return '東ガレリア（⑦）／海側・東8外回り（②）';
  return '館内連絡通路';
}

export function buildHallTransferRoute(
  fromHall: HallTransferKey,
  toHall: HallTransferKey,
  spaceIndex: Map<string, SpaceMeta>,
  calibration: HallCalibration,
  southToEastMode: SouthToEastMode = 'bridge'
): HallTransferResult | null {
  const fromMeta = pickRepresentativeSpace(fromHall, spaceIndex);
  const toMeta = pickRepresentativeSpace(toHall, spaceIndex);
  if (!fromMeta || !toMeta) return null;

  if (fromHall === toHall) {
    return {
      fromHall,
      toHall,
      pathLngLat: [],
      fromLngLat: [fromMeta.centerLng, fromMeta.centerLat],
      toLngLat: [toMeta.centerLng, toMeta.centerLat],
      totalDistanceM: 0,
      estimatedMinutes: 0,
      viaNote: '同一ホール内',
    };
  }

  const seg = shortestAislePath(fromMeta, toMeta, southToEastMode);
  const pathLngLat = seg.points.map(([x, y]) => localToLngLat(x, y, calibration));
  const realMeters = Math.round(seg.realDist * calibration.scale);
  const estimatedMinutes = Math.max(1, Math.round(realMeters / 45));

  return {
    fromHall,
    toHall,
    pathLngLat,
    fromLngLat: [fromMeta.centerLng, fromMeta.centerLat],
    toLngLat: [toMeta.centerLng, toMeta.centerLat],
    totalDistanceM: realMeters,
    estimatedMinutes,
    viaNote: describeHallTransfer(fromHall, toHall, southToEastMode),
  };
}
