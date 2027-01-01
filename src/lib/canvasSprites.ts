import type maplibregl from 'maplibre-gl';
import { C109_QUEUE_DATASET } from '../data/queues/c109';
import { C109_COSPLAY_DATASET } from '../data/cosplay/c109';

const FONT_FAMILY =
  '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, sans-serif';

const PIXEL_RATIO = 2;

const ALL_BLOCKS = [
  // West 1
  'む', 'み', 'ま', 'ほ', 'へ',
  'ふ', 'ひ', 'は', 'の', 'ね',
  'ぬ', 'に', 'な', 'と', 'て', 'つ',
  'め',
  // West 2
  'あ', 'い', 'う', 'え', 'お',
  'か', 'き', 'く', 'け', 'こ',
  'さ', 'し', 'す', 'せ', 'そ',
  'た', 'ち',
  // South 1 & South 2
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j',
  'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't',
  // East 1, 2, 3
  'ア', 'ウ', 'エ', 'オ',
  'カ', 'キ', 'ク', 'ケ', 'コ',
  'サ', 'シ', 'ス', 'セ', 'ソ',
  'タ', 'チ', 'ツ', 'テ', 'ト',
  'ナ', 'ニ', 'ヌ', 'ネ', 'ノ',
  'ハ', 'ヒ', 'フ', 'ヘ', 'ホ',
  'マ', 'ミ', 'ム', 'メ', 'モ',
  'ヤ', 'ユ',
  // East 7 (uppercase A..W)
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W',
];

function renderCanvasToImageData(
  logicalW: number,
  logicalH: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): { width: number; height: number; data: Uint8Array } {
  const w = Math.max(2, Math.ceil(logicalW * PIXEL_RATIO));
  const h = Math.max(2, Math.ceil(logicalH * PIXEL_RATIO));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { width: w, height: h, data: new Uint8Array(w * h * 4) };
  }
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  draw(ctx, logicalW, logicalH);
  const img = ctx.getImageData(0, 0, w, h);
  return { width: w, height: h, data: new Uint8Array(img.data.buffer) };
}

function measureTextWidth(text: string, font: string): number {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return text.length * 12;
  ctx.font = font;
  return ctx.measureText(text).width;
}

function addSpriteById(map: maplibregl.Map, id: string): void {
  if (!id || map.hasImage(id)) return;

  // 1. Block label: "lbl-block-dark:ま" / "lbl-block-light:ま"
  if (id.startsWith('lbl-block-dark:') || id.startsWith('lbl-block-light:')) {
    const isLight = id.startsWith('lbl-block-light:');
    const text = id.slice(isLight ? 'lbl-block-light:'.length : 'lbl-block-dark:'.length);
    const font = `800 15px ${FONT_FAMILY}`;
    const tw = measureTextWidth(text, font);
    const w = Math.ceil(tw + 12);
    const h = 22;

    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(text, w / 2, h / 2 + 0.5);
      ctx.fillStyle = isLight ? '#0f172a' : '#fde047';
      ctx.fillText(text, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 2. Space number inside booth: "lbl-space-dark:41" / "lbl-space-light:41"
  if (id.startsWith('lbl-space-dark:') || id.startsWith('lbl-space-light:')) {
    const isLight = id.startsWith('lbl-space-light:');
    const text = id.slice(isLight ? 'lbl-space-light:'.length : 'lbl-space-dark:'.length);
    const font = `800 12px ${FONT_FAMILY}`;
    const w = 24;
    const h = 16;
    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(text, w / 2, h / 2 + 0.5);
      ctx.fillStyle = isLight ? '#1e293b' : '#f1f5f9';
      ctx.fillText(text, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 3. Favorite pin glyph (always keeps hiragana visible, e.g. "ま", "★ま", "✓ま", "起ま")
  if (id.startsWith('lbl-pin:')) {
    const text = id.slice('lbl-pin:'.length);
    const isTwoChar = text.length >= 2;
    const font = `900 ${isTwoChar ? 10 : 12}px ${FONT_FAMILY}`;
    const w = isTwoChar ? 28 : 22;
    const h = 22;
    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeText(text, w / 2, h / 2 + 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 4. Favorite name pill below pin: "lbl-favname-dark:..." / "lbl-favname-light:..."
  if (id.startsWith('lbl-favname-dark:') || id.startsWith('lbl-favname-light:')) {
    const isLight = id.startsWith('lbl-favname-light:');
    const raw = id.slice(isLight ? 'lbl-favname-light:'.length : 'lbl-favname-dark:'.length);
    const text = raw.length > 13 ? `${raw.slice(0, 12)}…` : raw;
    const font = `700 11px ${FONT_FAMILY}`;
    const tw = measureTextWidth(text, font);
    const w = Math.ceil(tw + 14);
    const h = 20;
    const r = 6;

    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.55)' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(0.5, 0.5, w - 1, h - 1, r);
      } else {
        ctx.rect(0.5, 0.5, w - 1, h - 1);
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
      ctx.fillText(text, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 5. Route order badge number: "lbl-stop:1"
  if (id.startsWith('lbl-stop:')) {
    const text = id.slice('lbl-stop:'.length);
    const font = `900 11px ${FONT_FAMILY}`;
    const w = 20;
    const h = 20;
    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 6. Queue flow directional arrow: "queue-arrow:#f97316"
  if (id.startsWith('queue-arrow:')) {
    const color = id.slice('queue-arrow:'.length) || '#f97316';
    const w = 20;
    const h = 20;
    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(4, 3);
      ctx.lineTo(17, 10);
      ctx.lineTo(4, 17);
      ctx.lineTo(7.5, 10);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 6b. Large translucent watermark flow arrow: "queue-wm-arrow:#06b6d4"
  if (id.startsWith('queue-wm-arrow:')) {
    const color = id.slice('queue-wm-arrow:'.length) || '#22c55e';
    const w = 60;
    const h = 60;
    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.lineTo(54, 30);
      ctx.lineTo(8, 55);
      ctx.lineTo(20, 30);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 7. Queue area / landmark / extension direction pill: "lbl-queue-dark:#f97316|wait|テキスト"
  if (id.startsWith('lbl-queue-dark:') || id.startsWith('lbl-queue-light:')) {
    const isLight = id.startsWith('lbl-queue-light:');
    const rest = id.slice(isLight ? 'lbl-queue-light:'.length : 'lbl-queue-dark:'.length);
    const parts = rest.split('|');
    const color = parts[0] || '#f97316';
    const kind = parts.length >= 3 ? parts[1] : 'landmark';
    const text = parts.length >= 3 ? parts.slice(2).join('|') : (parts[1] || rest);
    const prefix =
      kind === 'station' ? '駅 '
      : kind === 'bus' ? '🚌 '
      : kind === 'wait' ? '● '
      : kind === 'entry' ? '▶ '
      : '';
    const fullText = `${prefix}${text}`;
    const font = `800 11px ${FONT_FAMILY}`;
    const tw = measureTextWidth(fullText, font);
    const w = Math.ceil(tw + 16);
    const h = 23;
    const r = 7;

    const img = renderCanvasToImageData(w, h, (ctx) => {
      const isHighlight = kind === 'wait' || kind === 'entry';
      ctx.fillStyle = isHighlight
        ? color
        : isLight
          ? 'rgba(255, 255, 255, 0.94)'
          : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = isHighlight ? '#ffffff' : color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(1, 1, w - 2, h - 2, r);
      } else {
        ctx.rect(1, 1, w - 2, h - 2);
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isHighlight
        ? '#0f172a'
        : isLight
          ? '#0f172a'
          : '#ffffff';
      ctx.fillText(fullText, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
    return;
  }

  // 8. Cosplay area & changing room pill: "lbl-cosplay-dark:#ec4899|area|東8内外"
  if (id.startsWith('lbl-cosplay-dark:') || id.startsWith('lbl-cosplay-light:')) {
    const isLight = id.startsWith('lbl-cosplay-light:');
    const rest = id.slice(isLight ? 'lbl-cosplay-light:'.length : 'lbl-cosplay-dark:'.length);
    const parts = rest.split('|');
    const color = parts[0] || '#ec4899';
    const kind = parts.length >= 3 ? parts[1] : 'area';
    const text = parts.length >= 3 ? parts.slice(2).join('|') : (parts[1] || rest);
    const prefix = kind === 'changing' ? '更衣室 ' : '📷 ';
    const fullText = `${prefix}${text}`;
    const font = `800 11px ${FONT_FAMILY}`;
    const tw = measureTextWidth(fullText, font);
    const w = Math.ceil(tw + 16);
    const h = 23;
    const r = 7;

    const img = renderCanvasToImageData(w, h, (ctx) => {
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(1, 1, w - 2, h - 2, r);
      } else {
        ctx.rect(1, 1, w - 2, h - 2);
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isLight ? '#0f172a' : '#ffffff';
      ctx.fillText(fullText, w / 2, h / 2 + 0.5);
    });
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
  }
}

/**
 * Synchronously preloads all West 1 block letters, space numbers (01..73),
 * favorite pin hiragana badges, and route stop numbers so iOS Safari renders
 * them immediately on frame 1 even in complete airplane mode.
 */
export function preloadOfflineSprites(map: maplibregl.Map, theme: 'dark' | 'light'): void {
  const bPrefix = `lbl-block-${theme}:`;
  const sPrefix = `lbl-space-${theme}:`;

  for (const b of ALL_BLOCKS) {
    addSpriteById(map, `${bPrefix}${b}`);
    addSpriteById(map, `lbl-pin:${b}`);
    addSpriteById(map, `lbl-pin:★${b}`);
    addSpriteById(map, `lbl-pin:✓${b}`);
    addSpriteById(map, `lbl-pin:起${b}`);
  }
  addSpriteById(map, `${bPrefix}め（壁）`);
  addSpriteById(map, `${bPrefix}あ（壁）`);
  addSpriteById(map, `${bPrefix}a（壁）`);
  addSpriteById(map, `${bPrefix}ア（壁）`);
  addSpriteById(map, `${bPrefix}A（壁）`);
  addSpriteById(map, `${bPrefix}東ガレリア`);
  addSpriteById(map, `${bPrefix}連絡ブリッジ`);
  addSpriteById(map, `${bPrefix}西・南コンコース`);
  addSpriteById(map, `${bPrefix}東3・7連絡通路`);

  for (let n = 1; n <= 95; n++) {
    addSpriteById(map, `${sPrefix}${String(n).padStart(2, '0')}`);
  }
  for (let i = 1; i <= 50; i++) {
    addSpriteById(map, `lbl-stop:${i}`);
  }

  // Preload offline queue arrows and landmark pills for airplane-mode readability
  for (const cat of C109_QUEUE_DATASET.categories) {
    addSpriteById(map, `queue-arrow:${cat.color}`);
    addSpriteById(map, `queue-wm-arrow:${cat.color}`);
    for (const lm of cat.landmarks) {
      addSpriteById(map, `lbl-queue-${theme}:${lm.color ?? cat.color}|${lm.kind}|${lm.name}`);
    }
  }

  // Preload offline cosplay area & changing room pills
  for (const item of C109_COSPLAY_DATASET.items) {
    addSpriteById(map, `lbl-cosplay-${theme}:${item.color}|${item.kind}|${item.shortLabel}`);
  }
}

export function registerOfflineCanvasSprites(map: maplibregl.Map): void {
  map.on('styleimagemissing', (e) => {
    addSpriteById(map, e.id);
  });
}
