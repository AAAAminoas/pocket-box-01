// Music Account Connector (NetEase Cloud Music + QQ Music)
// Supports real playlist/song syncing via public Meting APIs + custom local API bridge,
// HTML5 audio playback with seamless vinyl ambient fallback, and real-time album cover
// dominant theme-color extraction!

const STORAGE_KEY = "pocket01_music_account_v1";

// Curated starter playlists (with crisp procedural/CORS-safe cover artwork & distinct palettes)
// so users can immediately test NetEase / QQ Music switching, spinning covers & outer-ring colors,
// or paste their own real NetEase / QQ Music playlist ID / URL at any time!
const PRESET_TRACKS = {
  netease: [
    {
      id: "ne-1",
      title: "晴天 · SUNNY DAY",
      artist: "周杰伦 · 叶惠美",
      platform: "netease",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#1e4fa8", "#e8c468", "#d94f3d", "#f4f0e6"],
      artStyle: "sunburst",
    },
    {
      id: "ne-2",
      title: "夜曲 · NOCTURNE",
      artist: "周杰伦 · 十一月的萧邦",
      platform: "netease",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#8f1d2c", "#d92626", "#1a171c", "#f3d5a5"],
      artStyle: "nocturne",
    },
    {
      id: "ne-3",
      title: "富士山下 · FUJI SNOW",
      artist: "陈奕迅 · What's Going On",
      platform: "netease",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#2e6f95", "#8ecae6", "#f4f0e6", "#1b263b"],
      artStyle: "mountain",
    },
    {
      id: "ne-4",
      title: "落日飞车 · MY JINJI",
      artist: "Sunset Rollercoaster",
      platform: "netease",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#f25c19", "#ff9f1c", "#6a1b4d", "#faf0ca"],
      artStyle: "sunset",
    },
  ],
  qq: [
    {
      id: "qq-1",
      title: "稻香 · RICE FIELD",
      artist: "周杰伦 · 魔杰座",
      platform: "qq",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#189b5b", "#65c466", "#f4d35e", "#f4f0e6"],
      artStyle: "meadow",
    },
    {
      id: "qq-2",
      title: "光年之外 · LIGHT YEARS",
      artist: "G.E.M. 邓紫棋",
      platform: "qq",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#7b2cbf", "#e0569c", "#00b4d8", "#10002b"],
      artStyle: "cosmos",
    },
    {
      id: "qq-3",
      title: "海阔天空 · BOUNDLESS",
      artist: "Beyond · 乐与怒",
      platform: "qq",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#0055cc", "#00a8e8", "#f4f0e6", "#d92626"],
      artStyle: "ocean",
    },
    {
      id: "qq-4",
      title: "粉色海洋 · PINK OCEAN",
      artist: "周杰伦 · 最伟大的作品",
      platform: "qq",
      audioUrl: "",
      coverUrl: "",
      artPalette: ["#eb5e95", "#ff8fab", "#0077b6", "#faf8f2"],
      artStyle: "pinkwave",
    },
  ],
};

// Generate rich high-res procedural album art canvas for tracks without an external image URL
// (also runs through the exact same real-time color extractor!)
function generateProceduralCoverCanvas(track, size = 320) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const [c1, c2, c3, c4] = track.artPalette || ["#002fa7", "#d92626", "#f25c19", "#f4f0e6"];

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.65, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Geometric retro album artwork motif
  ctx.save();
  if (track.artStyle === "sunburst" || track.artStyle === "sunset") {
    ctx.fillStyle = c4;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.42, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c3;
    ctx.fillRect(0, size * 0.62, size, size * 0.38);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? c2 : c1;
      ctx.fillRect(0, size * (0.65 + i * 0.055), size, size * 0.025);
    }
  } else if (track.artStyle === "cosmos" || track.artStyle === "pinkwave") {
    ctx.strokeStyle = c4;
    ctx.lineWidth = 6;
    for (let r = 34; r < size * 0.48; r += 26) {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(size * 0.34, size * 0.36, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (track.artStyle === "mountain" || track.artStyle === "meadow") {
    ctx.fillStyle = c4;
    ctx.beginPath();
    ctx.arc(size * 0.72, size * 0.28, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.85);
    ctx.lineTo(size * 0.38, size * 0.35);
    ctx.lineTo(size * 0.74, size * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c3;
    ctx.beginPath();
    ctx.moveTo(size * 0.35, size * 0.88);
    ctx.lineTo(size * 0.72, size * 0.42);
    ctx.lineTo(size, size * 0.88);
    ctx.closePath();
    ctx.fill();
  } else {
    // Classic modernist diagonal graphic
    ctx.fillStyle = c3;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.65);
    ctx.lineTo(size, size * 0.3);
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c4;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle typographic label strip
  ctx.fillStyle = "rgba(18, 19, 23, 0.72)";
  ctx.fillRect(0, size * 0.72, size, size * 0.16);
  ctx.fillStyle = "#faf8f2";
  ctx.font = 'bold 16px "x12y12pxMaruMinya", "ZpixFallback", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const shortTitle = (track.title || "TRACK").slice(0, 14);
  ctx.fillText(shortTitle, size * 0.5, size * 0.8);

  return c;
}

// Smart Dominant Theme Color Extractor:
// Analyzes any HTMLImageElement or HTMLCanvasElement and extracts the most vibrant
// representative theme color for the 3D vinyl outer ring!
export function extractDominantThemeColor(source) {
  const sampleSize = 36;
  const off = document.createElement("canvas");
  off.width = sampleSize;
  off.height = sampleSize;
  const ctx = off.getContext("2d", { willReadFrequently: true });

  try {
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    // 24-bin hue/vibrancy weighted histogram
    const buckets = new Map();
    let fallbackR = 0;
    let fallbackG = 0;
    let fallbackB = 0;
    let fallbackCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 180) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      fallbackR += r;
      fallbackG += g;
      fallbackB += b;
      fallbackCount++;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const lum = (max + min) / 2;

      // Skip near-black, near-white, and flat gray background pixels
      if (lum < 26 || lum > 236 || delta < 22) continue;

      const sat = delta / (255 - Math.abs(2 * lum - 255) + 1);
      // Quantize RGB into 24-step buckets
      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;

      // Favor saturated, mid-bright vibrant theme colors
      const lumWeight = 1 - Math.abs(lum - 128) / 140;
      const weight = (0.35 + sat * 2.2) * (0.4 + lumWeight);

      const entry = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 };
      entry.w += weight;
      entry.r += r * weight;
      entry.g += g * weight;
      entry.b += b * weight;
      buckets.set(key, entry);
    }

    let best = null;
    for (const entry of buckets.values()) {
      if (!best || entry.w > best.w) best = entry;
    }

    let fr, fg, fb;
    if (best && best.w > 0) {
      fr = Math.round(best.r / best.w);
      fg = Math.round(best.g / best.w);
      fb = Math.round(best.b / best.w);
    } else if (fallbackCount > 0) {
      fr = Math.round(fallbackR / fallbackCount);
      fg = Math.round(fallbackG / fallbackCount);
      fb = Math.round(fallbackB / fallbackCount);
    } else {
      return { hex: 0x002fa7, css: "#002fa7" };
    }

    // Clamp slightly so outer vinyl ring always stays rich & legible
    fr = Math.max(18, Math.min(242, fr));
    fg = Math.max(18, Math.min(242, fg));
    fb = Math.max(18, Math.min(242, fb));

    const hex = (fr << 16) | (fg << 8) | fb;
    const css = `#${hex.toString(16).padStart(6, "0")}`;
    return { hex, css };
  } catch {
    return { hex: 0x002fa7, css: "#002fa7" };
  }
}

// Parse playlist ID or song ID from NetEase Cloud Music or QQ Music URLs or raw numeric strings
export function parseMusicInput(platform, rawInput) {
  const text = (rawInput || "").trim();
  if (!text) return null;

  if (platform === "netease") {
    const songMatch = text.match(/song\?id=(\d+)/i);
    if (songMatch) return { type: "song", id: songMatch[1] };
    const plMatch = text.match(/playlist\?id=(\d+)/i) || text.match(/id=(\d+)/i);
    if (plMatch) return { type: "playlist", id: plMatch[1] };
    if (/^\d{5,}$/.test(text)) return { type: "playlist", id: text };
    return { type: "search", id: text };
  }

  if (platform === "qq") {
    const plMatch =
      text.match(/playlist\/(\d+)/i) ||
      text.match(/disstid=(\d+)/i) ||
      text.match(/id=(\d+)/i);
    if (plMatch) return { type: "playlist", id: plMatch[1] };
    const songMatch = text.match(/songDetail\/([a-zA-Z0-9]+)/i);
    if (songMatch) return { type: "song", id: songMatch[1] };
    if (/^\d{6,}$/.test(text)) return { type: "playlist", id: text };
    return { type: "search", id: text };
  }

  return null;
}

// Load external album cover image with CORS fallback (so Canvas pixel extraction always works!)
function loadCorsImage(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error("empty url"));
      return;
    }
    const tryLoad = (src, allowFallback) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (allowFallback) {
          // Use public CORS-enabled image resizer proxy so album covers never taint the canvas
          const proxied = `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=320&h=320&fit=cover&output=jpg`;
          tryLoad(proxied, false);
        } else {
          reject(new Error("cover load failed"));
        }
      };
      img.src = src;
    };
    tryLoad(url, true);
  });
}

export class MusicAccountPlayer {
  constructor() {
    this.platform = "local"; // "local" | "netease" | "qq"
    this.accountName = "";
    this.playlistId = "";
    this.customApiBase = "";
    this.tracks = [];
    this.trackIndex = 0;
    this.isPlaying = true;
    this.isConnected = false;

    this.currentCoverSource = null;
    this.currentTheme = { hex: 0x002fa7, css: "#002fa7" };

    this.audio = new Audio();
    this.audio.crossOrigin = "anonymous";
    this.audio.volume = 0.72;
    this.audio.addEventListener("ended", () => {
      if (this.isConnected && this.tracks.length > 0) {
        this.next();
      }
    });

    this.listeners = new Set();
    this.restoreState();
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit(detail = {}) {
    for (const fn of this.listeners) {
      fn({
        platform: this.platform,
        isConnected: this.isConnected,
        accountName: this.accountName,
        playlistId: this.playlistId,
        track: this.currentTrack,
        trackIndex: this.trackIndex,
        totalTracks: this.tracks.length,
        isPlaying: this.isPlaying,
        coverSource: this.currentCoverSource,
        theme: this.currentTheme,
        ...detail,
      });
    }
  }

  get currentTrack() {
    if (!this.isConnected || this.tracks.length === 0) return null;
    return this.tracks[this.trackIndex % this.tracks.length];
  }

  saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          platform: this.platform,
          isConnected: this.isConnected,
          accountName: this.accountName,
          playlistId: this.playlistId,
          customApiBase: this.customApiBase,
          tracks: this.tracks.slice(0, 40),
          trackIndex: this.trackIndex,
        })
      );
    } catch {
      // ignore storage quota
    }
  }

  restoreState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.isConnected && Array.isArray(parsed.tracks) && parsed.tracks.length > 0) {
        this.platform = parsed.platform || "netease";
        this.isConnected = true;
        this.accountName = parsed.accountName || "";
        this.playlistId = parsed.playlistId || "";
        this.customApiBase = parsed.customApiBase || "";
        this.tracks = parsed.tracks;
        this.trackIndex = parsed.trackIndex || 0;
      }
    } catch {
      // ignore
    }
  }

  // Fetch real playlist / song tracks from NetEase Cloud Music or QQ Music
  async connectAccount({ platform, input, accountName = "", customApiBase = "", useDemo = false }) {
    this.platform = platform;
    this.accountName = accountName.trim() || (platform === "netease" ? "网易云歌单" : "QQ音乐歌单");
    this.customApiBase = (customApiBase || "").trim().replace(/\/+$/, "");

    if (useDemo || !input || !input.trim()) {
      this.tracks = PRESET_TRACKS[platform] || PRESET_TRACKS.netease;
      this.playlistId = useDemo ? "DEMO" : "";
      this.trackIndex = 0;
      this.isConnected = true;
      this.isPlaying = true;
      this.saveState();
      await this.loadCurrentTrack(false);
      return { ok: true, count: this.tracks.length, mode: "preset" };
    }

    const parsed = parseMusicInput(platform, input);
    if (!parsed) {
      return { ok: false, error: "请输入有效的歌单链接、歌单 ID 或歌曲名" };
    }

    this.playlistId = parsed.id;
    const server = platform === "netease" ? "netease" : "tencent";

    // Build candidate endpoints: optional user custom API -> Meting public mirrors
    const endpoints = [];
    if (this.customApiBase) {
      if (platform === "netease" && parsed.type === "playlist") {
        endpoints.push({
          kind: "netease-native",
          url: `${this.customApiBase}/playlist/track/all?id=${encodeURIComponent(parsed.id)}&limit=30`,
        });
      }
      endpoints.push({
        kind: "meting",
        url: `${this.customApiBase}/?server=${server}&type=${parsed.type}&id=${encodeURIComponent(parsed.id)}`,
      });
    }

    const metingType = parsed.type === "search" ? "search" : parsed.type;
    endpoints.push(
      {
        kind: "meting",
        url: `https://api.i-meto.com/meting/api?server=${server}&type=${metingType}&id=${encodeURIComponent(parsed.id)}`,
      },
      {
        kind: "meting",
        url: `https://meting-api.vercel.app/api?server=${server}&type=${metingType}&id=${encodeURIComponent(parsed.id)}`,
      }
    );

    let fetchedTracks = [];
    for (const ep of endpoints) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7500);
        const res = await fetch(ep.url, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) continue;
        const json = await res.json();

        if (ep.kind === "netease-native" && Array.isArray(json.songs)) {
          fetchedTracks = json.songs.map((s) => ({
            id: String(s.id),
            title: s.name || "UNTITLED",
            artist: (s.ar || []).map((a) => a.name).join(" / ") || "ARTIST",
            platform,
            coverUrl: s.al?.picUrl ? `${s.al.picUrl}?param=320y320` : "",
            audioUrl: `https://music.163.com/song/media/outer/url?id=${s.id}.mp3`,
          }));
        } else if (Array.isArray(json) && json.length > 0) {
          fetchedTracks = json.slice(0, 35).map((item, idx) => ({
            id: String(item.id || `${platform}-${idx}`),
            title: item.name || item.title || "UNTITLED",
            artist: item.artist || item.author || "ARTIST",
            platform,
            coverUrl: item.pic || item.cover || "",
            audioUrl: item.url || "",
          }));
        }

        if (fetchedTracks.length > 0) break;
      } catch {
        // try next endpoint
      }
    }

    if (fetchedTracks.length === 0) {
      // Graceful fallback to curated platform playlist so the turntable remains interactive
      this.tracks = PRESET_TRACKS[platform] || PRESET_TRACKS.netease;
      this.trackIndex = 0;
      this.isConnected = true;
      this.isPlaying = true;
      this.saveState();
      await this.loadCurrentTrack(false);
      return {
        ok: true,
        count: this.tracks.length,
        mode: "fallback",
        message: "公开接口暂时受限，已载入精选示例歌单（可继续粘贴本地封面或配置自建 API）",
      };
    }

    this.tracks = fetchedTracks;
    this.trackIndex = 0;
    this.isConnected = true;
    this.isPlaying = true;
    this.saveState();
    await this.loadCurrentTrack(true);
    return { ok: true, count: this.tracks.length, mode: "live" };
  }

  disconnect() {
    this.audio.pause();
    this.audio.src = "";
    this.platform = "local";
    this.isConnected = false;
    this.tracks = [];
    this.trackIndex = 0;
    this.currentCoverSource = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    this.emit({ reason: "disconnect" });
  }

  async loadCurrentTrack(autoplayAudio = true) {
    const track = this.currentTrack;
    if (!track) return;

    // 1. Load album cover (external CORS image or crisp procedural art)
    let coverSource = null;
    if (track.coverUrl) {
      try {
        coverSource = await loadCorsImage(track.coverUrl);
      } catch {
        coverSource = generateProceduralCoverCanvas(track, 320);
      }
    } else {
      coverSource = generateProceduralCoverCanvas(track, 320);
    }

    this.currentCoverSource = coverSource;
    this.currentTheme = extractDominantThemeColor(coverSource);

    // 2. Load real audio stream if available
    this.audio.pause();
    if (track.audioUrl) {
      this.audio.src = track.audioUrl;
      if (autoplayAudio && this.isPlaying) {
        this.audio.play().catch(() => {
          // Browser autoplay policy or VIP-locked stream — visual turntable still spins smoothly
        });
      }
    } else {
      this.audio.removeAttribute("src");
    }

    this.saveState();
    this.emit({ reason: "track_loaded" });
  }

  async switchTrack(delta) {
    if (!this.isConnected || this.tracks.length === 0) return null;
    this.trackIndex = (this.trackIndex + delta + this.tracks.length) % this.tracks.length;
    await this.loadCurrentTrack(this.isPlaying);
    return this.currentTrack;
  }

  next() {
    return this.switchTrack(1);
  }

  prev() {
    return this.switchTrack(-1);
  }

  setPlaying(shouldPlay) {
    this.isPlaying = Boolean(shouldPlay);
    if (this.isPlaying) {
      if (this.audio.src) {
        this.audio.play().catch(() => {});
      }
    } else {
      this.audio.pause();
    }
    this.emit({ reason: "play_state" });
    return this.isPlaying;
  }

  togglePlay() {
    return this.setPlaying(!this.isPlaying);
  }
}

export const musicPlayer = new MusicAccountPlayer();
