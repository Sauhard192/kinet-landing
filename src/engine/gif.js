// Animated GIF playback. Canvas drawImage only ever paints a GIF's first
// frame, so GIFs are decoded here into whole frames and the frame shown is
// picked from the timeline time, not the wall clock. Scrubbing, looping and
// export therefore all show the same frame at the same moment.
//
// Each GIF draws into one canvas that keeps its identity across frames, so
// the renderers' caches (pre-shrunk copies, 3D textures) stay keyed to it;
// `canvas.version` changes whenever a different frame is painted.

const MAX_BYTES = 384 * 1024 * 1024; // decoded frames kept per GIF, at most
const MAX_PLAYERS = 32;
const players = new Map();
const gifCanvases = new WeakSet();

export const isGifSource = (src) =>
  typeof src === "string" && src.startsWith("data:image/gif");
export const isGifCanvas = (image) => gifCanvases.has(image);

function bytesOf(src) {
  const binary = atob(src.slice(src.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Variable-width LZW, as GIF image data uses it.
function lzw(minSize, data, count) {
  const clear = 1 << minSize, end = clear + 1;
  const prefix = new Int16Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  const out = new Uint8Array(count);
  let size = minSize + 1, mask = (1 << size) - 1, next = end + 1,
    prev = -1, first = 0, op = 0, bits = 0, buf = 0, i = 0;
  while (op < count) {
    while (bits < size && i < data.length) { buf |= data[i++] << bits; bits += 8; }
    if (bits < size) break;
    const code = buf & mask;
    buf >>>= size; bits -= size;
    if (code === clear) { size = minSize + 1; mask = (1 << size) - 1; next = end + 1; prev = -1; continue; }
    if (code === end) break;
    if (prev < 0) {
      if (code >= clear) break;
      out[op++] = first = code;
      prev = code;
      continue;
    }
    if (code > next) break; // corrupt stream
    let c = code, sp = 0;
    if (code === next) { stack[sp++] = first; c = prev; }
    while (c > end) { stack[sp++] = suffix[c]; c = prefix[c]; }
    first = c;
    stack[sp++] = c;
    while (sp && op < count) out[op++] = stack[--sp];
    if (next < 4096) {
      prefix[next] = prev; suffix[next] = first; next++;
      if (next > mask && size < 12) { size++; mask = (1 << size) - 1; }
    }
    prev = code;
  }
  return out;
}

// Parse a GIF and composite its frames (honouring disposal and
// transparency). Calls `frame(rgba, delayMs)` for each full-screen frame.
function parse(bytes, frame) {
  const u16 = (p) => bytes[p] | (bytes[p + 1] << 8);
  if (String.fromCharCode(...bytes.subarray(0, 3)) !== "GIF") throw Error("Not a GIF");
  const width = u16(6), height = u16(8), packed = bytes[10];
  let p = 13, global = null;
  if (packed & 0x80) { const n = 3 << ((packed & 7) + 1); global = bytes.subarray(p, p + n); p += n; }
  const screen = new Uint8ClampedArray(width * height * 4);
  let delay = 0, disposal = 0, transparent = -1;
  const skipBlocks = () => { while (p < bytes.length && bytes[p]) p += bytes[p] + 1; p++; };
  while (p < bytes.length) {
    const block = bytes[p++];
    if (block === 0x3b) break;
    if (block === 0x21) {
      const label = bytes[p++];
      if (label === 0xf9 && bytes[p] >= 4) {
        const flags = bytes[p + 1];
        disposal = (flags >> 2) & 7;
        delay = u16(p + 2);
        transparent = flags & 1 ? bytes[p + 4] : -1;
      }
      skipBlocks();
      continue;
    }
    if (block !== 0x2c) break;
    const left = u16(p), top = u16(p + 2), w = u16(p + 4), h = u16(p + 6), flags = bytes[p + 8];
    p += 9;
    let table = global;
    if (flags & 0x80) { const n = 3 << ((flags & 7) + 1); table = bytes.subarray(p, p + n); p += n; }
    const minSize = bytes[p++];
    const start = p;
    let length = 0;
    while (p < bytes.length && bytes[p]) { length += bytes[p]; p += bytes[p] + 1; }
    p++;
    const data = new Uint8Array(length);
    for (let q = start, o = 0; bytes[q]; q += bytes[q] + 1) { data.set(bytes.subarray(q + 1, q + 1 + bytes[q]), o); o += bytes[q]; }
    const pixels = lzw(minSize, data, w * h);
    // Interlaced images store rows in four passes.
    const rows = Array.from({ length: h }, (_, r) => r);
    if (flags & 0x40) {
      rows.length = 0;
      for (const [from, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let r = from; r < h; r += step) rows.push(r);
    }
    const saved = disposal === 3 ? screen.slice() : null;
    if (table) {
      for (let k = 0; k < h; k++) {
        const y = top + rows[k];
        if (y >= height) continue;
        for (let x = 0; x < w && left + x < width; x++) {
          const index = pixels[k * w + x];
          if (index === transparent || index * 3 >= table.length) continue;
          const o = (y * width + left + x) * 4;
          screen[o] = table[index * 3];
          screen[o + 1] = table[index * 3 + 1];
          screen[o + 2] = table[index * 3 + 2];
          screen[o + 3] = 255;
        }
      }
    }
    // Browsers play 0–1 hundredths as 100 ms; match them.
    frame(screen.slice(), delay < 2 ? 100 : delay * 10, width, height);
    if (disposal === 2) {
      for (let y = top; y < Math.min(height, top + h); y++)
        screen.fill(0, (y * width + left) * 4, (y * width + Math.min(width, left + w)) * 4);
    } else if (saved) screen.set(saved);
    delay = 0; disposal = 0; transparent = -1;
  }
}

async function decode(src) {
  const raw = [];
  let size = 0;
  parse(bytesOf(src), (rgba, ms, width, height) => {
    size += rgba.length;
    if (size > MAX_BYTES) throw Error("GIF too large to animate");
    raw.push({ rgba, ms, width, height });
  });
  if (raw.length < 2) return null;
  const { width, height } = raw[0];
  const frames = [], ends = [];
  let total = 0;
  for (const f of raw) {
    frames.push(await createImageBitmap(new ImageData(f.rgba, width, height)));
    f.rgba = null;
    ends.push((total += f.ms));
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.version = 0;
  gifCanvases.add(canvas);
  return { frames, ends, total, canvas, ctx: canvas.getContext("2d"), index: -1 };
}

// Start decoding `src` (once); resolves when its frames are ready or it
// turned out to be a still / unreadable GIF.
export function loadGif(src) {
  if (!players.has(src)) {
    const player = { ready: null };
    player.promise = decode(src)
      .then((ready) => { player.ready = ready; })
      .catch(() => {});
    players.set(src, player);
    if (players.size > MAX_PLAYERS) {
      const [oldSrc, old] = players.entries().next().value;
      old.ready?.frames.forEach((f) => f.close?.());
      players.delete(oldSrc);
    }
  }
  return players.get(src).promise;
}

// The canvas showing `src` at `time` seconds, or null while decoding (or for
// a GIF that does not animate) so callers fall back to the still image.
export function gifFrame(src, time) {
  loadGif(src);
  const gif = players.get(src).ready;
  if (!gif) return null;
  const ms = ((time * 1000) % gif.total + gif.total) % gif.total;
  let index = 0;
  while (index < gif.ends.length - 1 && ms >= gif.ends[index]) index++;
  if (index !== gif.index) {
    gif.ctx.clearRect(0, 0, gif.canvas.width, gif.canvas.height);
    gif.ctx.drawImage(gif.frames[index], 0, 0);
    gif.index = index;
    gif.canvas.version++;
  }
  return gif.canvas;
}
