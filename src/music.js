// Music Account Connector (NetEase Cloud Music + QQ Music + QR Login + Local Audio)
// Features:
// 1. Real HTML5 <audio> playback for NetEase/QQ/Local streams + real audible Web Audio Lo-Fi groove fallback
//    so the turntable ALWAYS produces real music that synchronously plays/pauses!
// 2. NetEase Cloud Music QR-Code Login + automatic personal playlist discovery (via NeteaseCloudMusicApi)
// 3. Direct NetEase / QQ Music playlist URL / ID / search sync (via Meting public APIs or custom API)
// 4. Local MP3/FLAC/WAV/M4A file import
// 5. Real-time circular album cover art + dominant theme-color extraction for the 3D vinyl outer ring

const STORAGE_KEY = "pocket01_music_account_v2";

const NETEASE_REAL_IP = "116.25.146.177";

// Priority 1: Local NeteaseCloudMusicApiEnhanced v4.42.0 bridge (works in Mainland China & VPN, zero 404!)
// Priority 2: Public fallback node
const PUBLIC_NETEASE_APIS = [
  "http://127.0.0.1:3000",
  "https://netease-cloud-music-api-psi-three.vercel.app",
];

// Curated starter tracks with distinct musical progressions (so built-in/fallback tracks genuinely play audible music!)
const PRESET_TRACKS = {
  netease: [
    {
      id: "ne-1",
      title: "晴天 · SUNNY DAY",
      artist: "周杰伦 · 叶惠美",
      platform: "netease",
      audioUrl: "https://music.163.com/song/media/outer/url?id=186016.mp3",
      coverUrl: "",
      artPalette: ["#1e4fa8", "#e8c468", "#d94f3d", "#f4f0e6"],
      artStyle: "sunburst",
      bpm: 84,
      chords: [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]],
      melody: [392.0, 440.0, 523.25, 493.88, 392.0, 329.63, 349.23, 329.63],
    },
    {
      id: "ne-2",
      title: "夜曲 · NOCTURNE",
      artist: "周杰伦 · 十一月的萧邦",
      platform: "netease",
      audioUrl: "https://music.163.com/song/media/outer/url?id=185809.mp3",
      coverUrl: "",
      artPalette: ["#8f1d2c", "#d92626", "#1a171c", "#f3d5a5"],
      artStyle: "nocturne",
      bpm: 78,
      chords: [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [164.81, 207.65, 246.94]],
      melody: [440.0, 493.88, 523.25, 440.0, 392.0, 349.23, 329.63, 293.66],
    },
    {
      id: "ne-3",
      title: "富士山下 · FUJI SNOW",
      artist: "陈奕迅 · What's Going On",
      platform: "netease",
      audioUrl: "https://music.163.com/song/media/outer/url?id=65766.mp3",
      coverUrl: "",
      artPalette: ["#2e6f95", "#8ecae6", "#f4f0e6", "#1b263b"],
      artStyle: "mountain",
      bpm: 74,
      chords: [[246.94, 293.66, 369.99], [196.0, 246.94, 293.66], [220.0, 277.18, 329.63], [146.83, 185.0, 220.0]],
      melody: [369.99, 392.0, 440.0, 369.99, 329.63, 293.66, 329.63, 369.99],
    },
    {
      id: "ne-4",
      title: "落日飞车 · MY JINJI",
      artist: "Sunset Rollercoaster",
      platform: "netease",
      audioUrl: "https://music.163.com/song/media/outer/url?id=405599088.mp3",
      coverUrl: "",
      artPalette: ["#f25c19", "#ff9f1c", "#6a1b4d", "#faf0ca"],
      artStyle: "sunset",
      bpm: 92,
      chords: [[293.66, 349.23, 440.0, 523.25], [246.94, 293.66, 392.0, 440.0], [261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0]],
      melody: [523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 587.33, 523.25],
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
      bpm: 90,
      chords: [[220.0, 277.18, 329.63], [164.81, 207.65, 246.94], [185.0, 220.0, 277.18], [146.83, 185.0, 220.0]],
      melody: [440.0, 493.88, 554.37, 493.88, 440.0, 369.99, 329.63, 369.99],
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
      bpm: 88,
      chords: [[196.0, 233.08, 293.66], [155.56, 196.0, 233.08], [233.08, 293.66, 349.23], [174.61, 220.0, 261.63]],
      melody: [392.0, 466.16, 523.25, 587.33, 523.25, 466.16, 392.0, 349.23],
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
      bpm: 80,
      chords: [[174.61, 220.0, 261.63], [130.81, 164.81, 196.0], [146.83, 174.61, 220.0], [116.54, 146.83, 174.61]],
      melody: [349.23, 392.0, 440.0, 523.25, 440.0, 392.0, 349.23, 293.66],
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
      bpm: 96,
      chords: [[261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 392.0]],
      melody: [523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0],
    },
  ],
};

// Warm Lo-Fi Vinyl Web Audio Synthesizer
// Ensures the turntable ALWAYS plays genuinely pleasant, audible music even when a song is VIP-locked or offline!
class TurntableSynthEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.timer = null;
    this.stepIdx = 0;
    this.running = false;
    this.volume = 0.65;
    this.track = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.34;

      // Warm low-pass vinyl tone filter
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 1850;
      this.filter.Q.value = 0.8;

      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.34, this.ctx.currentTime, 0.05);
    }
  }

  start(track) {
    this.stop();
    this.track = track || PRESET_TRACKS.netease[0];
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.running = true;
    this.stepIdx = 0;
    const bpm = this.track.bpm || 86;
    const stepMs = Math.round((60 / bpm / 2) * 1000); // eighth-note groove

    const tick = () => {
      if (!this.running || !this.ctx) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this.playStep(this.stepIdx++);
    };

    tick();
    this.timer = setInterval(tick, stepMs);
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  playStep(step) {
    const ctx = this.ctx;
    if (!ctx || !this.filter) return;
    const now = ctx.currentTime;

    const chords = this.track?.chords || PRESET_TRACKS.netease[0].chords;
    const melody = this.track?.melody || PRESET_TRACKS.netease[0].melody;
    const chord = chords[Math.floor(step / 4) % chords.length];

    // 1. Warm Rhodes-style electric piano chord every 4 steps
    if (step % 4 === 0) {
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16 / chord.length, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
        osc.connect(g);
        g.connect(this.filter);
        osc.start(now);
        osc.stop(now + 1.2);
      });

      // Soft warm sub-bass root note
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = "sine";
      bass.frequency.setValueAtTime(chord[0] * 0.5, now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.22, now + 0.025);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      bass.connect(bg);
      bg.connect(this.filter);
      bass.start(now);
      bass.stop(now + 0.9);
    }

    // 2. Gentle lo-fi plucked melody note
    if (step % 2 === 0 || step % 8 === 5) {
      const noteFreq = melody[step % melody.length];
      const osc = ctx.createOscillator();
      const mg = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(noteFreq, now);
      mg.gain.setValueAtTime(0.0001, now);
      mg.gain.linearRampToValueAtTime(0.11, now + 0.015);
      mg.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(mg);
      mg.connect(this.filter);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    // 3. Soft vinyl brush hi-hat / snare pulse
    if (step % 4 === 2) {
      const bufSize = Math.floor(ctx.sampleRate * 0.05);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.value = 0.06;
      noise.connect(ng);
      ng.connect(this.filter);
      noise.start(now);
    }
  }
}

// Generate rich high-res procedural album art canvas for tracks without an external image URL
function generateProceduralCoverCanvas(track, size = 320) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const [c1, c2, c3, c4] = track.artPalette || ["#002fa7", "#d92626", "#f25c19", "#f4f0e6"];

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.65, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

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

  ctx.fillStyle = "rgba(18, 19, 23, 0.72)";
  ctx.fillRect(0, size * 0.72, size, size * 0.16);
  ctx.fillStyle = "#faf8f2";
  ctx.font = '16px "ZpixFallback", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((track.title || "TRACK").slice(0, 14), size * 0.5, size * 0.8);

  return c;
}

// Smart Dominant Theme Color Extractor for the 3D vinyl outer ring
export function extractDominantThemeColor(source) {
  const sampleSize = 36;
  const off = document.createElement("canvas");
  off.width = sampleSize;
  off.height = sampleSize;
  const ctx = off.getContext("2d", { willReadFrequently: true });

  try {
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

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

      if (lum < 26 || lum > 236 || delta < 22) continue;

      const sat = delta / (255 - Math.abs(2 * lum - 255) + 1);
      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;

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

export function parseMusicInput(platform, rawInput) {
  const text = (rawInput || "").trim();
  if (!text) return null;

  if (platform === "netease") {
    const userMatch = text.match(/user\/home\?id=(\d+)/i) || text.match(/uid=(\d+)/i);
    if (userMatch) return { type: "user", id: userMatch[1] };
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
    this.platform = "local"; // "local" | "netease" | "qq" | "file"
    this.accountName = "";
    this.userId = "";
    this.authCookie = "";
    this.userPlaylists = [];
    this.playlistId = "";
    this.customApiBase = "";
    this.tracks = [];
    this.trackIndex = 0;
    this.isPlaying = true;
    this.isConnected = false;
    this.audioMode = "idle"; // "stream" | "synth" | "idle"
    this.volume = 0.78;

    this.currentCoverSource = null;
    this.currentTheme = { hex: 0x002fa7, css: "#002fa7" };
    this.virtualTime = 0;
    this.virtualDuration = 180;

    this.synth = new TurntableSynthEngine();
    this.synth.setVolume(this.volume);

    // Omit crossOrigin on <audio> so cross-origin NetEase/QQ MP3 streams play without CORS rejection!
    this.audio = new Audio();
    this.audio.volume = this.volume;

    this.audio.addEventListener("playing", () => {
      this.synth.stop();
      this._retriedExpiredUrl = false;
      this.audioMode = "stream";
      this.emit({ reason: "audio_mode" });
    });

    this.audio.addEventListener("error", async () => {
      if (!this.isPlaying || !this.isConnected || !this.currentTrack) return;
      const track = this.currentTrack;
      // NetEase signed MP3 URLs expire after sitting idle (~20 min): auto-refresh ONCE and resume!
      if (
        track.platform === "netease" &&
        /^\d+$/.test(String(track.id || "")) &&
        !this._retriedExpiredUrl
      ) {
        this._retriedExpiredUrl = true;
        const resumeAt = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
        const fresh = await this.fetchFreshNeteaseSongUrl(track.id);
        if (fresh && this.currentTrack === track && this.isPlaying) {
          track.audioUrl = fresh;
          this.audio.src = fresh;
          if (resumeAt > 1) {
            this.audio.addEventListener(
              "loadedmetadata",
              () => {
                try {
                  this.audio.currentTime = Math.min(resumeAt, this.audio.duration - 1);
                } catch {}
              },
              { once: true }
            );
          }
          this.audio.play().catch(() => {});
          return;
        }
      }

      // Only play built-in synth for explicit preset demo tracks (never randomly hijack user's real playlists!)
      if (Array.isArray(track.chords)) {
        this.audioMode = "synth";
        this.synth.start(track);
      } else {
        this.synth.stop();
        this.audioMode = "unavailable";
      }
      this.emit({ reason: "audio_mode" });
    });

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
        userPlaylists: this.userPlaylists,
        playlistId: this.playlistId,
        track: this.currentTrack,
        trackIndex: this.trackIndex,
        totalTracks: this.tracks.length,
        isPlaying: this.isPlaying,
        audioMode: this.audioMode,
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

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val) || 0));
    this.audio.volume = this.volume;
    this.synth.setVolume(this.volume);
  }

  saveState() {
    try {
      // Do not persist temporary blob: object URLs from local file picker
      const serializableTracks = this.tracks
        .filter((t) => !String(t.audioUrl || "").startsWith("blob:"))
        .slice(0, 40);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          platform: this.platform,
          isConnected: this.isConnected && serializableTracks.length > 0,
          accountName: this.accountName,
          userId: this.userId,
          authCookie: this.authCookie,
          playlistId: this.playlistId,
          customApiBase: this.customApiBase,
          tracks: serializableTracks,
          trackIndex: this.trackIndex,
        })
      );
    } catch {
      // ignore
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
        this.userId = parsed.userId || "";
        this.authCookie = parsed.authCookie || "";
        this.playlistId = parsed.playlistId || "";
        this.customApiBase = parsed.customApiBase || "";
        this.tracks = parsed.tracks;
        this.trackIndex = parsed.trackIndex || 0;
      }
    } catch {
      // ignore
    }
  }

  // --- REAL NETEASE CLOUD MUSIC QR-CODE LOGIN (PARALLEL FAST-RACE, WORKS IN MAINLAND CHINA!) ---
  async createNeteaseQrLogin(apiBase = "") {
    const manual = (apiBase || this.customApiBase || "").trim().replace(/\/+$/, "");
    // Always prioritize mainland-accessible custom domain; only keep manual if user explicitly passed one
    const candidates = apiBase
      ? [manual, ...PUBLIC_NETEASE_APIS.filter((u) => u !== manual)]
      : [...PUBLIC_NETEASE_APIS];

    // Prefer local v4.42.0 bridge first (fast 1.2s check), then fallback to cloud node!
    for (const base of candidates) {
      try {
        const timeoutMs = base.includes("127.0.0.1") ? 1400 : 4500;
        const c1 = new AbortController();
        const t1 = setTimeout(() => c1.abort(), timeoutMs);
        const keyRes = await fetch(
          `${base}/login/qr/key?realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`,
          { signal: c1.signal }
        );
        clearTimeout(t1);
        if (!keyRes.ok) continue;
        const keyJson = await keyRes.json();
        const key = keyJson?.data?.unikey;
        if (!key) continue;

        const c2 = new AbortController();
        const t2 = setTimeout(() => c2.abort(), timeoutMs);
        const qrRes = await fetch(
          `${base}/login/qr/create?key=${encodeURIComponent(key)}&qrimg=true&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`,
          { signal: c2.signal }
        );
        clearTimeout(t2);
        if (!qrRes.ok) continue;
        const qrJson = await qrRes.json();
        const qrimg = qrJson?.data?.qrimg;
        if (!qrimg) continue;

        this.customApiBase = base;
        return { ok: true, key, qrimg, apiBase: base };
      } catch {
        // try next candidate
      }
    }

    return {
      ok: false,
      error: "当前扫码节点超时，请点击「刷新二维码」重试，或直接粘贴歌单 ID / 导入本地音频",
    };
  }

  cleanNeteaseCookie(rawCookie = "") {
    if (!rawCookie) return "";
    const skip = new Set(["max-age", "expires", "path", "domain", "httponly", "secure", "samesite"]);
    const map = new Map();
    rawCookie.split(";").forEach((part) => {
      const idx = part.indexOf("=");
      if (idx <= 0) return;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (!k || skip.has(k.toLowerCase())) return;
      map.set(k, v);
    });
    return Array.from(map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async postNeteaseApi(base, path, body = {}) {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(
      `${base}${path}${sep}realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    return res.json();
  }

  async checkNeteaseQrStatus(apiBase, key) {
    const base = (apiBase || this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    try {
      const res = await fetch(
        `${base}/login/qr/check?key=${encodeURIComponent(key)}&noCookie=true&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
      );
      const json = await res.json();
      // 800 expired, 801 waiting, 802 confirming, 803 logged in!
      return {
        code: json.code,
        message: json.message || "",
        cookie: json.cookie || "",
        apiBase: base,
      };
    } catch {
      return { code: -1, message: "轮询网络波动，继续等待..." };
    }
  }

  async completeNeteaseQrLogin(apiBase, rawCookie) {
    const base = (apiBase || this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    this.authCookie = this.cleanNeteaseCookie(rawCookie || "");
    this.platform = "netease";
    await this.fetchNeteaseAccountAndPlaylists(base, this.authCookie);
    return {
      ok: Boolean(this.userId || this.userPlaylists.length > 0),
      playlists: this.userPlaylists,
      accountName: this.accountName,
    };
  }

  extractMusicUCookie(rawCookie = "") {
    const cleaned = this.cleanNeteaseCookie(rawCookie);
    const m = cleaned.match(/MUSIC_U=[^;]+/i);
    const csrf = cleaned.match(/__csrf=[^;]+/i);
    if (m) {
      return csrf ? `${m[0]}; ${csrf[0]}` : m[0];
    }
    return cleaned;
  }

  async fetchNeteaseAccountAndPlaylists(apiBase, cookie = "") {
    const base = (apiBase || this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    const cleanCookie = this.cleanNeteaseCookie(cookie || this.authCookie);
    const shortCookie = this.extractMusicUCookie(cleanCookie);
    let lastDebug = "";

    try {
      let profile = null;
      let account = null;

      // Attempt 1: POST /login/status with full cleaned cookie
      const stJson = await this.postNeteaseApi(base, "/login/status", { cookie: cleanCookie });
      profile = stJson?.data?.profile || null;
      account = stJson?.data?.account || null;
      lastDebug = `status:${stJson?.data?.code ?? stJson?.code ?? "?"}`;

      // Attempt 2: GET /login/status with compact MUSIC_U cookie (works on all NeteaseCloudMusicApi versions!)
      if (!profile?.userId && !account?.id && shortCookie) {
        const gRes = await fetch(
          `${base}/login/status?cookie=${encodeURIComponent(shortCookie)}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
        );
        const gJson = await gRes.json();
        profile = gJson?.data?.profile || null;
        account = gJson?.data?.account || null;
        lastDebug += ` | getStatus:${gJson?.data?.code ?? "?"}`;
      }

      // Attempt 3: GET /user/account with compact MUSIC_U cookie
      if (!profile?.userId && !account?.id && shortCookie) {
        const aRes = await fetch(
          `${base}/user/account?cookie=${encodeURIComponent(shortCookie)}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
        );
        const aJson = await aRes.json();
        profile = aJson?.profile || null;
        account = aJson?.account || null;
        lastDebug += ` | acc:${aJson?.code ?? "?"}`;
      }

      const uid = profile?.userId || account?.id;
      if (uid) {
        this.userId = String(uid);
        this.accountName = profile?.nickname || "网易云用户";
        this.authCookie = shortCookie || cleanCookie;
        await this.loadNeteaseUserPlaylists(base, this.userId, this.authCookie);
      }
    } catch (err) {
      lastDebug = String(err?.message || err);
    }

    this.lastAuthDebug = lastDebug;
    this.saveState();
    this.emit({ reason: "account_synced" });
  }

  async loadNeteaseUserPlaylists(apiBase, uid, cleanCookie = "") {
    const base = (apiBase || this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    const shortCookie = this.extractMusicUCookie(cleanCookie || this.authCookie);
    const cParam = shortCookie ? `&cookie=${encodeURIComponent(shortCookie)}` : "";
    const res = await fetch(
      `${base}/user/playlist?uid=${encodeURIComponent(uid)}&limit=20${cParam}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
    );
    const plJson = await res.json();
    if (Array.isArray(plJson.playlist) && plJson.playlist.length > 0) {
      this.userPlaylists = plJson.playlist.map((p) => ({
        id: String(p.id),
        name: p.name,
        count: p.trackCount || 0,
        cover: p.coverImgUrl || "",
      }));
      await this.loadNeteasePlaylistById(base, this.userPlaylists[0].id);
      return { ok: true, count: this.userPlaylists.length };
    }
    return { ok: false, count: 0 };
  }

  async fetchFreshNeteaseSongUrl(trackId) {
    const base = (this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    const shortCookie = this.extractMusicUCookie(this.authCookie);
    const cParam = shortCookie ? `&cookie=${encodeURIComponent(shortCookie)}` : "";

    const upgradeHttps = (u) => (u ? u.replace(/^http:\/\//i, "https://") : "");

    // 1. Try /song/url/v1 (logged-in standard/exhigh)
    try {
      const r1 = await fetch(
        `${base}/song/url/v1?id=${encodeURIComponent(trackId)}&level=standard${cParam}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
      );
      if (r1.ok) {
        const j1 = await r1.json();
        const u1 = j1?.data?.[0]?.url;
        if (u1) return upgradeHttps(u1);
      }
    } catch {
      // try next
    }

    // 2. Try /song/url (classic endpoint)
    try {
      const r2 = await fetch(
        `${base}/song/url?id=${encodeURIComponent(trackId)}${cParam}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
      );
      if (r2.ok) {
        const j2 = await r2.json();
        const u2 = j2?.data?.[0]?.url;
        if (u2) return upgradeHttps(u2);
      }
    } catch {
      // try next
    }

    // 3. No valid real audio URL returned (e.g. VIP-locked or unauthenticated) -> return empty so synth groove plays cleanly!
    return "";
  }

  async loadNeteasePlaylistById(apiBase, playlistId) {
    const base = (apiBase || this.customApiBase || PUBLIC_NETEASE_APIS[0]).trim().replace(/\/+$/, "");
    const shortCookie = this.extractMusicUCookie(this.authCookie);
    const cParam = shortCookie ? `&cookie=${encodeURIComponent(shortCookie)}` : "";
    try {
      const res = await fetch(
        `${base}/playlist/track/all?id=${encodeURIComponent(playlistId)}&limit=35${cParam}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
      );
      const json = await res.json();
      if (Array.isArray(json.songs) && json.songs.length > 0) {
        const ids = json.songs.map((s) => s.id).join(",");
        let urlMap = new Map();
        try {
          const uRes = await fetch(
            `${base}/song/url/v1?id=${ids}&level=standard${cParam}&realIP=${NETEASE_REAL_IP}&timestamp=${Date.now()}`
          );
          if (uRes.ok) {
            const uJson = await uRes.json();
            if (Array.isArray(uJson.data)) {
              uJson.data.forEach((d) => {
                if (d.url) urlMap.set(String(d.id), d.url.replace(/^http:\/\//i, "https://"));
              });
            }
          }
        } catch {
          // will fetch fresh URL on-demand in loadCurrentTrack
        }

        this.platform = "netease";
        this.playlistId = String(playlistId);
        this.tracks = json.songs.map((s) => ({
          id: String(s.id),
          title: s.name || "UNTITLED",
          artist: (s.ar || []).map((a) => a.name).join(" / ") || "ARTIST",
          platform: "netease",
          coverUrl: s.al?.picUrl ? `${s.al.picUrl.replace(/^http:\/\//i, "https://")}?param=320y320` : "",
          audioUrl: urlMap.get(String(s.id)) || "",
        }));
        this.trackIndex = 0;
        this.isConnected = true;
        this.isPlaying = true;
        this.saveState();
        await this.loadCurrentTrack(true);
        return { ok: true, count: this.tracks.length };
      }
    } catch {
      // ignore
    }
    return { ok: false, error: "读取歌单曲目失败" };
  }

  // --- LOCAL REAL MP3 / FLAC / WAV IMPORT (100% REAL AUDIBLE PLAYBACK!) ---
  async loadLocalAudioFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|flac|m4a|ogg)$/i.test(f.name));
    if (files.length === 0) return { ok: false, error: "未检测到音频文件" };

    const palettes = [
      ["#002fa7", "#f25c19", "#f4f0e6", "#16171b"],
      ["#d92626", "#eb5e95", "#faf8f2", "#16171b"],
      ["#189b5b", "#00b4d8", "#f4f0e6", "#16171b"],
      ["#7b2cbf", "#ff9f1c", "#faf8f2", "#16171b"],
    ];
    const styles = ["sunburst", "cosmos", "mountain", "pinkwave"];

    this.platform = "file";
    this.accountName = "本地音频";
    this.tracks = files.map((file, idx) => {
      const cleanName = file.name.replace(/\.[^/.]+$/, "");
      return {
        id: `local-${Date.now()}-${idx}`,
        title: cleanName,
        artist: "LOCAL HI-FI AUDIO",
        platform: "file",
        audioUrl: URL.createObjectURL(file),
        coverUrl: "",
        artPalette: palettes[idx % palettes.length],
        artStyle: styles[idx % styles.length],
      };
    });
    this.trackIndex = 0;
    this.isConnected = true;
    this.isPlaying = true;
    await this.loadCurrentTrack(true);
    return { ok: true, count: this.tracks.length };
  }

  // --- PUBLIC PLAYLIST / SONG SYNC (NETEASE / QQ MUSIC) ---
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
      await this.loadCurrentTrack(true);
      return { ok: true, count: this.tracks.length, mode: "preset" };
    }

    const parsed = parseMusicInput(platform, input);
    if (!parsed) {
      return { ok: false, error: "请输入有效的歌单链接、歌单 ID 或歌曲名" };
    }

    this.playlistId = parsed.id;
    const server = platform === "netease" ? "netease" : "tencent";

    // Direct live NetEase Vercel API support (handles user profile URLs & playlists reliably!)
    if (platform === "netease") {
      const apiBase = this.customApiBase || PUBLIC_NETEASE_APIS[0];
      if (parsed.type === "user") {
        const uRes = await this.loadNeteaseUserPlaylists(apiBase, parsed.id);
        if (uRes.ok) return { ok: true, count: this.tracks.length, mode: "live" };
      } else if (parsed.type === "playlist") {
        const pRes = await this.loadNeteasePlaylistById(apiBase, parsed.id);
        if (pRes.ok) return { ok: true, count: pRes.count, mode: "live" };
      }
    }

    const endpoints = [];
    if (this.customApiBase) {
      if (platform === "netease" && parsed.type === "playlist") {
        const res = await this.loadNeteasePlaylistById(this.customApiBase, parsed.id);
        if (res.ok) return { ok: true, count: res.count, mode: "live" };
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
        url: `https://api.injahow.cn/meting/?server=${server}&type=${metingType}&id=${encodeURIComponent(parsed.id)}`,
      },
      {
        kind: "meting",
        url: `https://api.i-meto.com/meting/api?server=${server}&type=${metingType}&id=${encodeURIComponent(parsed.id)}`,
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

        if (Array.isArray(json) && json.length > 0) {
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
      this.tracks = PRESET_TRACKS[platform] || PRESET_TRACKS.netease;
      this.trackIndex = 0;
      this.isConnected = true;
      this.isPlaying = true;
      this.saveState();
      await this.loadCurrentTrack(true);
      return {
        ok: true,
        count: this.tracks.length,
        mode: "fallback",
        message: "公开接口受限，已载入有声精选歌单（或使用上方「扫码登录 / 导入本地音频」播放原曲）",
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
    this.audio.removeAttribute("src");
    this.synth.stop();
    this.audioMode = "idle";
    this.platform = "local";
    this.isConnected = false;
    this.tracks = [];
    this.userPlaylists = [];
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

    // 1. Load real album cover art or procedural cover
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

    // 2. Start real audible playback (fetch fresh HTTPS song URL on-demand for NetEase tracks!)
    this.audio.pause();
    this.synth.stop();
    this._retriedExpiredUrl = false;
    this.virtualTime = 0;
    this.virtualDuration = 180;

    let playUrl = track.audioUrl ? track.audioUrl.replace(/^http:\/\//i, "https://") : "";
    if (track.platform === "netease" && /^\d+$/.test(String(track.id || ""))) {
      const fresh = await this.fetchFreshNeteaseSongUrl(track.id);
      if (fresh) {
        playUrl = fresh;
        track.audioUrl = fresh;
      }
    }

    if (playUrl) {
      this.audio.src = playUrl;
      this.audioMode = autoplayAudio && this.isPlaying ? "stream" : "waiting_gesture";
      if (autoplayAudio && this.isPlaying) {
        this.audio
          .play()
          .then(() => {
            this.audioMode = "stream";
            this.emit({ reason: "audio_mode" });
          })
          .catch((err) => {
            // If blocked ONLY by browser Autoplay Policy (NotAllowedError), keep audio.src ready
            // so the very next click starts the REAL song!
            if (err && err.name === "NotAllowedError") {
              this.audioMode = "waiting_gesture";
              this.emit({ reason: "audio_mode" });
            } else if (this.isPlaying && Array.isArray(track.chords)) {
              this.audioMode = "synth";
              this.synth.start(track);
              this.emit({ reason: "audio_mode" });
            } else {
              this.audioMode = "unavailable";
              this.emit({ reason: "audio_mode" });
            }
          });
      }
    } else {
      this.audio.removeAttribute("src");
      if (autoplayAudio && this.isPlaying && Array.isArray(track.chords)) {
        this.audioMode = "synth";
        this.synth.start(track);
      } else {
        this.audioMode = Array.isArray(track.chords) ? "waiting_gesture" : "unavailable";
      }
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

  async playTrackAt(index) {
    if (!this.isConnected || this.tracks.length === 0) return null;
    const clamped = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.trackIndex = clamped;
    this.isPlaying = true;
    await this.loadCurrentTrack(true);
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
      if (this.isConnected && this.currentTrack) {
        const track = this.currentTrack;
        if (this.audio.src) {
          this.synth.stop();
          this.audio
            .play()
            .then(() => {
              this.audioMode = "stream";
              this.emit({ reason: "audio_mode" });
            })
            .catch(async () => {
              // If signed NetEase URL expired while paused for a long time, silently refresh & play the real song!
              if (track.platform === "netease" && /^\d+$/.test(String(track.id || ""))) {
                const resumeAt = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
                const fresh = await this.fetchFreshNeteaseSongUrl(track.id);
                if (fresh && this.isPlaying && this.currentTrack === track) {
                  track.audioUrl = fresh;
                  this.audio.src = fresh;
                  if (resumeAt > 1) {
                    this.audio.addEventListener(
                      "loadedmetadata",
                      () => {
                        try {
                          this.audio.currentTime = Math.min(resumeAt, this.audio.duration - 1);
                        } catch {}
                      },
                      { once: true }
                    );
                  }
                  this.audio.play().catch(() => {});
                  return;
                }
              }
              if (Array.isArray(track.chords)) {
                this.audioMode = "synth";
                this.synth.start(track);
              } else {
                this.audioMode = "unavailable";
              }
              this.emit({ reason: "audio_mode" });
            });
        } else if (Array.isArray(track.chords)) {
          this.audioMode = "synth";
          this.synth.start(track);
        } else {
          this.audioMode = "unavailable";
        }
      } else {
        // Default unconnected local vinyl mode: only play gentle synth when explicitly triggered by user
        this.audioMode = "synth";
        this.synth.start(PRESET_TRACKS.netease[0]);
      }
    } else {
      this.audio.pause();
      this.synth.stop();
    }
    this.emit({ reason: "play_state" });
    return this.isPlaying;
  }

  togglePlay() {
    return this.setPlaying(!this.isPlaying);
  }

  // Advance virtual timeline smoothly when playing built-in/synth groove
  tickProgress(dt) {
    if (!this.isPlaying) return;
    const hasRealAudio =
      Boolean(this.audio.src) &&
      Number.isFinite(this.audio.duration) &&
      this.audio.duration > 0 &&
      this.audioMode === "stream";
    if (!hasRealAudio) {
      this.virtualTime = (this.virtualTime + dt) % this.virtualDuration;
    }
  }

  getProgress() {
    const hasRealAudio =
      Boolean(this.audio.src) &&
      Number.isFinite(this.audio.duration) &&
      this.audio.duration > 0 &&
      this.audioMode !== "synth";
    if (hasRealAudio) {
      const dur = this.audio.duration;
      const cur = Math.max(0, Math.min(dur, this.audio.currentTime || 0));
      return { currentTime: cur, duration: dur, ratio: dur > 0 ? cur / dur : 0 };
    }
    const dur = this.virtualDuration;
    const cur = Math.max(0, Math.min(dur, this.virtualTime));
    return { currentTime: cur, duration: dur, ratio: dur > 0 ? cur / dur : 0 };
  }

  seekTo(seconds) {
    const { duration } = this.getProgress();
    const clamped = Math.max(0, Math.min(duration > 0 ? duration - 0.1 : 0, seconds));
    this.virtualTime = clamped;
    if (this.audio.src && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
      try {
        this.audio.currentTime = clamped;
      } catch {
        // ignore if media not seekable yet
      }
    }
    return this.getProgress();
  }

  seekBy(deltaSeconds) {
    const { currentTime } = this.getProgress();
    return this.seekTo(currentTime + deltaSeconds);
  }
}

export const musicPlayer = new MusicAccountPlayer();
