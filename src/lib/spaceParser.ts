import type { ParsedSpace } from '../types';

const SPACE_RE = /^(東|西|南)(\d+)([^\d]+)(\d+)(ab|a|b)?$/i;

export function parseSpaceCode(raw: string): ParsedSpace | null {
  const trimmed = raw.trim().replace(/\s+/g, '');
  const m = SPACE_RE.exec(trimmed);
  if (!m) return null;
  const area = m[1] as '東' | '西' | '南';
  const hallNum = Number(m[2]);
  const block = m[3];
  const num = Number(m[4]);
  const side = (m[5]?.toLowerCase() ?? '') as 'a' | 'b' | 'ab' | '';
  const hallKey = `${area}${hallNum}`;
  const numStr = String(num).padStart(2, '0');
  return {
    raw: trimmed,
    area,
    hallNum,
    hallKey,
    block,
    num,
    side,
    spaceKey: `${hallKey}${block}${numStr}`,
  };
}

export const CATALOG_COLORS: Record<number, { hex: string; name: string }> = {
  1: { hex: '#f97316', name: 'オレンジ' },
  2: { hex: '#e824e8', name: 'ピンク' },
  3: { hex: '#facc15', name: '黄' },
  4: { hex: '#16a34a', name: '緑' },
  5: { hex: '#0ea5e9', name: '水色' },
  6: { hex: '#9333ea', name: '紫' },
  7: { hex: '#2563eb', name: '青' },
  8: { hex: '#4ade00', name: '黄緑' },
  9: { hex: '#ef4444', name: '赤' },
};

export function getCatalogColor(colorId: number): string {
  return CATALOG_COLORS[colorId]?.hex ?? '#38bdf8';
}

export function getDayLabel(day: number): string {
  if (day === 2) return '12/30';
  if (day === 3) return '12/31';
  return `Day${day}`;
}
