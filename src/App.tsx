import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Volume1,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  Subtitles,
  Settings,
  ListVideo,
  FolderOpen,
  Upload,
  Shuffle,
  Repeat,
  Repeat1,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Camera,
  Moon,
  Sun,
  Clock,
  ShieldCheck,
  Keyboard,
  Tv,
  RotateCcw,
  RotateCw,
  Check,
  X,
  AlertCircle,
  Info,
  Search,
  History,
  FileVideo,
  Sliders,
  Sparkles,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  Volume,
  Eye,
  Timer,
  Headphones,
  Download,
} from 'lucide-react';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export type ThemeMode = 'dark' | 'light';
export type RepeatMode = 'off' | 'all' | 'one';
export type LongPressLeftAction = 'slowmo' | 'rewind';

export interface SubtitleCue {
  id: number;
  start: number; // seconds
  end: number;   // seconds
  text: string;
}

export interface SubtitleStyle {
  fontSize: number;      // px (14 - 42)
  color: string;         // hex
  bgOpacity: number;     // 0 - 1
  bottomOffset: number;  // px (24 - 160)
}

export interface ShortcutMap {
  playPause: string;
  playPauseAlt: string;
  seekBack: string;
  seekForward: string;
  jumpBack: string;
  jumpForward: string;
  volUp: string;
  volDown: string;
  mute: string;
  fullscreen: string;
  speedUp: string;
  speedDown: string;
  speedReset: string;
  nextFrame: string;
  prevFrame: string;
  pip: string;
  theater: string;
  subtitles: string;
  hold2x: string;
}

export interface ControlVisibility {
  skipButtons: boolean;
  stepSeekButtons: boolean;
  volume: boolean;
  subtitles: boolean;
  speed: boolean;
  audioTracks: boolean;
  screenshot: boolean;
  sleepTimer: boolean;
  theater: boolean;
  pip: boolean;
  fullscreen: boolean;
}

export interface AppSettings {
  defaultSpeed: number;
  defaultVolume: number;
  seekStep: number;         // default 5s
  doubleTapStep: number;    // default 10s
  longPressLeftAction: LongPressLeftAction;
  subtitleStyle: SubtitleStyle;
  shortcuts: ShortcutMap;
  autoHideDelay: number;    // ms (default 2500)
  autoplayNext: boolean;
  rememberPosition: boolean;
  controlVisibility: ControlVisibility;
  theme: ThemeMode;
}

export interface VideoQueueItem {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  duration?: number;
  width?: number;
  height?: number;
  file?: File;
  objectUrl?: string;
  fileHandle?: any; // FileSystemFileHandle when available
  unavailable?: boolean;
  savedPosition?: number;
  addedAt: number;
}

export interface WatchHistoryRecord {
  key: string; // `${name}::${size}::${lastModified}`
  name: string;
  size: number;
  type: string;
  lastModified: number;
  duration: number;
  lastPosition: number;
  totalWatchSeconds: number;
  lastWatchedAt: number;
  width?: number;
  height?: number;
  fileHandle?: any;
}

interface AudioTrackInfo {
  index: number;
  label: string;
  language: string;
  enabled: boolean;
}

// ============================================================================
// CONSTANTS & DEFAULTS
// ============================================================================

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];

const DEFAULT_SHORTCUTS: ShortcutMap = {
  playPause: ' ',
  playPauseAlt: 'k',
  seekBack: 'ArrowLeft',
  seekForward: 'ArrowRight',
  jumpBack: 'j',
  jumpForward: 'l',
  volUp: 'ArrowUp',
  volDown: 'ArrowDown',
  mute: 'm',
  fullscreen: 'f',
  speedUp: '>',
  speedDown: '<',
  speedReset: 'Backspace',
  nextFrame: '.',
  prevFrame: ',',
  pip: 'p',
  theater: 't',
  subtitles: 'c',
  hold2x: ']',
};

const DEFAULT_SETTINGS: AppSettings = {
  defaultSpeed: 1,
  defaultVolume: 1,
  seekStep: 5,
  doubleTapStep: 10,
  longPressLeftAction: 'slowmo',
  subtitleStyle: {
    fontSize: 22,
    color: '#ffffff',
    bgOpacity: 0.75,
    bottomOffset: 68,
  },
  shortcuts: DEFAULT_SHORTCUTS,
  autoHideDelay: 2500,
  autoplayNext: true,
  rememberPosition: true,
  controlVisibility: {
    skipButtons: true,
    stepSeekButtons: true,
    volume: true,
    subtitles: true,
    speed: true,
    audioTracks: true,
    screenshot: true,
    sleepTimer: true,
    theater: true,
    pip: true,
    fullscreen: true,
  },
  theme: 'dark',
};

const SETTINGS_STORAGE_KEY = 'localtube_settings_v1';
const PLAYLIST_META_STORAGE_KEY = 'localtube_playlist_meta_v1';

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i > 1 ? 2 : 1))} ${sizes[i]}`;
}

function getFileSignature(file: { name: string; size: number; lastModified: number }): string {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

function formatKeyDisplay(key: string): string {
  if (key === ' ') return 'Space';
  if (key === 'ArrowLeft') return '←';
  if (key === 'ArrowRight') return '→';
  if (key === 'ArrowUp') return '↑';
  if (key === 'ArrowDown') return '↓';
  if (key === 'Backspace') return 'Backspace';
  if (key.length === 1) return key.toUpperCase();
  return key;
}

function parseTimestampToSeconds(ts: string): number {
  const cleaned = ts.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = parseFloat(parts[0]) || 0;
    const m = parseFloat(parts[1]) || 0;
    const s = parseFloat(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = parseFloat(parts[0]) || 0;
    const s = parseFloat(parts[1]) || 0;
    return m * 60 + s;
  }
  return 0;
}

function parseSubtitles(content: string): SubtitleCue[] {
  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  let idx = 1;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const timeParts = lines[timeLineIdx].split('-->');
    if (timeParts.length < 2) continue;

    const start = parseTimestampToSeconds(timeParts[0]);
    const endRaw = timeParts[1].trim().split(/\s+/)[0];
    const end = parseTimestampToSeconds(endRaw);
    const textLines = lines.slice(timeLineIdx + 1);
    if (textLines.length === 0) continue;

    // Strip basic HTML tags like <i>, <b>, <font> safely
    const cleanText = textLines
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (cleanText && end >= start) {
      cues.push({
        id: idx++,
        start,
        end,
        text: cleanText,
      });
    }
  }

  return cues.sort((a, b) => a.start - b.start);
}

// ============================================================================
// INDEXEDDB STORAGE LAYER (Metadata, Watch History, Optional FileHandles)
// ============================================================================

const DB_NAME = 'LocalTubeDB';
const DB_VERSION = 1;
const STORE_HISTORY = 'watchHistory';
const STORE_PLAYLIST = 'playlistMeta';

function openLocalTubeDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLIST)) {
        db.createObjectStore(STORE_PLAYLIST, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGetHistory(key: string): Promise<WatchHistoryRecord | null> {
  try {
    const db = await openLocalTubeDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_HISTORY, 'readonly');
      const store = tx.objectStore(STORE_HISTORY);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function dbGetAllHistory(): Promise<WatchHistoryRecord[]> {
  try {
    const db = await openLocalTubeDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_HISTORY, 'readonly');
      const store = tx.objectStore(STORE_HISTORY);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as WatchHistoryRecord[];
        resolve(list.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function dbPutHistory(record: WatchHistoryRecord): Promise<void> {
  try {
    const db = await openLocalTubeDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      const store = tx.objectStore(STORE_HISTORY);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota or private mode failures
  }
}

async function dbClearHistory(): Promise<void> {
  try {
    const db = await openLocalTubeDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

async function dbSavePlaylistItems(items: VideoQueueItem[]): Promise<void> {
  try {
    const db = await openLocalTubeDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PLAYLIST, 'readwrite');
      const store = tx.objectStore(STORE_PLAYLIST);
      store.clear();
      items.forEach((item, order) => {
        // Store lightweight metadata + optional FileSystemFileHandle (never raw bytes)
        store.put({
          id: item.id,
          name: item.name,
          size: item.size,
          type: item.type,
          lastModified: item.lastModified,
          duration: item.duration,
          width: item.width,
          height: item.height,
          fileHandle: item.fileHandle,
          addedAt: item.addedAt,
          order,
        });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Fallback to localStorage without handles
    try {
      const serializable = items.map(({ file, objectUrl, fileHandle, ...rest }) => rest);
      localStorage.setItem(PLAYLIST_META_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore
    }
  }
}

async function dbLoadPlaylistItems(): Promise<VideoQueueItem[]> {
  try {
    const db = await openLocalTubeDB();
    const rows: any[] = await new Promise((resolve) => {
      const tx = db.transaction(STORE_PLAYLIST, 'readonly');
      const req = tx.objectStore(STORE_PLAYLIST).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    if (rows.length > 0) {
      rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        size: r.size,
        type: r.type,
        lastModified: r.lastModified,
        duration: r.duration,
        width: r.width,
        height: r.height,
        fileHandle: r.fileHandle,
        addedAt: r.addedAt || Date.now(),
        unavailable: true, // Requires user gesture or handle permission on fresh session
      }));
    }
  } catch {
    // Fallback
  }
  try {
    const raw = localStorage.getItem(PLAYLIST_META_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((p: any) => ({ ...p, unavailable: true }))
      : [];
  } catch {
    return [];
  }
}

// ============================================================================
// COMPONENT: ProgressBar (Isolated timeupdate subscription to avoid re-renders)
// ============================================================================

interface ProgressBarProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  duration: number;
  onSeek: (time: number) => void;
  cues?: SubtitleCue[];
}

const ProgressBar: React.FC<ProgressBarProps> = React.memo(
  ({ videoRef, duration, onSeek }) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const playedBarRef = useRef<HTMLDivElement>(null);
    const thumbRef = useRef<HTMLDivElement>(null);
    const bufferedBarRef = useRef<HTMLDivElement>(null);

    const [hoverTime, setHoverTime] = useState<number | null>(null);
    const [hoverPercent, setHoverPercent] = useState<number>(0);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const isScrubbingRef = useRef(false);

    const updateVisualBars = useCallback(
      (currentTime: number, dur: number, bufferedEnd: number) => {
        const safeDur = dur > 0 ? dur : 0;
        const pct = safeDur > 0 ? Math.min(100, Math.max(0, (currentTime / safeDur) * 100)) : 0;
        const bufPct = safeDur > 0 ? Math.min(100, Math.max(0, (bufferedEnd / safeDur) * 100)) : 0;

        if (playedBarRef.current) {
          playedBarRef.current.style.width = `${pct}%`;
        }
        if (thumbRef.current) {
          thumbRef.current.style.left = `${pct}%`;
        }
        if (bufferedBarRef.current) {
          bufferedBarRef.current.style.width = `${bufPct}%`;
        }
      },
      []
    );

    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const syncFromVideo = () => {
        if (isScrubbingRef.current) return;
        let bufferedEnd = 0;
        try {
          if (video.buffered.length > 0) {
            bufferedEnd = video.buffered.end(video.buffered.length - 1);
          }
        } catch {
          bufferedEnd = 0;
        }
        updateVisualBars(video.currentTime, video.duration || duration, bufferedEnd);
      };

      syncFromVideo();
      video.addEventListener('timeupdate', syncFromVideo);
      video.addEventListener('progress', syncFromVideo);
      video.addEventListener('seeked', syncFromVideo);
      video.addEventListener('loadedmetadata', syncFromVideo);

      return () => {
        video.removeEventListener('timeupdate', syncFromVideo);
        video.removeEventListener('progress', syncFromVideo);
        video.removeEventListener('seeked', syncFromVideo);
        video.removeEventListener('loadedmetadata', syncFromVideo);
      };
    }, [videoRef, duration, updateVisualBars]);

    const calcPositionFromClientX = useCallback(
      (clientX: number) => {
        const el = trackRef.current;
        if (!el) return { ratio: 0, time: 0 };
        const rect = el.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        const dur = videoRef.current?.duration || duration || 0;
        return { ratio, time: ratio * dur };
      },
      [videoRef, duration]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      isScrubbingRef.current = true;
      setIsScrubbing(true);

      const { ratio, time } = calcPositionFromClientX(e.clientX);
      setHoverPercent(ratio * 100);
      setHoverTime(time);
      updateVisualBars(time, duration, 0);
      onSeek(time);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const { ratio, time } = calcPositionFromClientX(e.clientX);
      setHoverPercent(ratio * 100);
      setHoverTime(time);

      if (isScrubbingRef.current) {
        updateVisualBars(time, duration, 0);
        onSeek(time);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (isScrubbingRef.current) {
        isScrubbingRef.current = false;
        setIsScrubbing(false);
        const { time } = calcPositionFromClientX(e.clientX);
        onSeek(time);
      }
    };

    const handlePointerLeave = () => {
      if (!isScrubbingRef.current) {
        setHoverTime(null);
      }
    };

    return (
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        role="slider"
        aria-label="Video timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration || 0)}
        tabIndex={0}
        className="group/progress relative w-full h-5 flex items-center cursor-pointer select-none touch-none"
      >
        {/* Hover Timestamp Preview Pill */}
        {hoverTime !== null && duration > 0 && (
          <div
            style={{ left: `clamp(28px, ${hoverPercent}%, calc(100% - 28px))` }}
            className="pointer-events-none absolute -top-8 -translate-x-1/2 px-2 py-0.5 rounded bg-zinc-900/95 text-white text-xs font-mono font-medium border border-white/15 shadow-lg whitespace-nowrap z-30"
          >
            {formatTime(hoverTime)}
          </div>
        )}

        {/* Base Track */}
        <div
          className={`relative w-full rounded-full bg-white/25 transition-all duration-150 ${
            isScrubbing ? 'h-2' : 'h-1 group-hover/progress:h-1.5'
          }`}
        >
          {/* Buffered Range */}
          <div
            ref={bufferedBarRef}
            style={{ width: '0%' }}
            className="absolute inset-y-0 left-0 rounded-full bg-white/35 pointer-events-none"
          />

          {/* Hover Preview Ghost Bar */}
          {hoverTime !== null && (
            <div
              style={{ width: `${hoverPercent}%` }}
              className="absolute inset-y-0 left-0 rounded-full bg-white/30 pointer-events-none"
            />
          )}

          {/* Played Progress Bar */}
          <div
            ref={playedBarRef}
            style={{ width: '0%' }}
            className="absolute inset-y-0 left-0 rounded-full bg-red-600 pointer-events-none"
          />
        </div>

        {/* Scrubber Thumb */}
        <div
          ref={thumbRef}
          style={{ left: '0%' }}
          className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600 shadow-md ring-2 ring-white/80 transition-transform duration-150 ${
            isScrubbing
              ? 'w-4 h-4 scale-110'
              : 'w-3.5 h-3.5 scale-0 group-hover/progress:scale-100'
          }`}
        />
      </div>
    );
  }
);

// ============================================================================
// COMPONENT: VolumeControl
// ============================================================================

interface VolumeControlProps {
  volume: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onVolumeChange: (val: number) => void;
}

const VolumeControl: React.FC<VolumeControlProps> = ({
  volume,
  isMuted,
  onToggleMute,
  onVolumeChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const effectiveVol = isMuted ? 0 : volume;

  const VolumeIcon =
    effectiveVol === 0 ? VolumeX : effectiveVol < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className="flex items-center gap-1.5"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onToggleMute}
        title={isMuted || volume === 0 ? 'Unmute (M)' : 'Mute (M)'}
        aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
        className="p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/10 transition"
      >
        <VolumeIcon className="w-5 h-5" />
      </button>

      <div
        className={`flex items-center gap-2 overflow-hidden transition-all duration-200 ${
          expanded ? 'w-28 opacity-100 pr-1' : 'w-16 sm:w-20 opacity-95'
        }`}
      >
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={effectiveVol}
          aria-label="Volume"
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-red-500"
        />
        <span className="hidden md:inline text-[11px] font-mono text-white/80 w-8 text-right">
          {Math.round(effectiveVol * 100)}%
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENT: PlaybackSpeedMenu
// ============================================================================

interface PlaybackSpeedMenuProps {
  speed: number;
  tempHoldActive: boolean;
  onSelectSpeed: (speed: number) => void;
}

const PlaybackSpeedMenu: React.FC<PlaybackSpeedMenuProps> = ({
  speed,
  tempHoldActive,
  onSelectSpeed,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div
      ref={menuRef}
      className="relative"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Playback speed (Shift+< / Shift+>)"
        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition flex items-center gap-1 ${
          tempHoldActive
            ? 'bg-red-600 text-white animate-pulse'
            : speed !== 1
            ? 'bg-white/15 text-red-400 hover:bg-white/25'
            : 'text-white/90 hover:text-white hover:bg-white/10'
        }`}
      >
        <span>{speed}x</span>
      </button>

      {open && (
        <div className="absolute bottom-full right-0 mb-2 w-40 max-h-64 overflow-y-auto rounded-xl bg-zinc-900/95 backdrop-blur-md border border-white/15 shadow-2xl py-1.5 z-50">
          <div className="px-3 py-1 text-[11px] uppercase tracking-wider text-zinc-400 font-semibold border-b border-white/10">
            Playback Speed
          </div>
          {SPEED_OPTIONS.map((opt) => {
            const active = Math.abs(speed - opt) < 0.001;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onSelectSpeed(opt);
                  setOpen(false);
                }}
                className={`w-full px-3 py-1.5 text-left text-xs font-mono flex items-center justify-between hover:bg-white/10 transition ${
                  active ? 'text-red-400 font-bold bg-white/5' : 'text-zinc-200'
                }`}
              >
                <span>{opt === 1 ? '1x (Normal)' : `${opt}x`}</span>
                {active && <Check className="w-3.5 h-3.5 text-red-500" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPONENT: SubtitleManager (Loader, Parser & Customization Popover)
// ============================================================================

interface SubtitleManagerProps {
  cues: SubtitleCue[];
  enabled: boolean;
  fileName: string | null;
  styleConfig: SubtitleStyle;
  onToggleEnabled: () => void;
  onLoadSubtitleFile: (file: File) => void;
  onClearSubtitles: () => void;
  onUpdateStyle: (patch: Partial<SubtitleStyle>) => void;
}

const SubtitleManager: React.FC<SubtitleManagerProps> = ({
  cues,
  enabled,
  fileName,
  styleConfig,
  onToggleEnabled,
  onLoadSubtitleFile,
  onClearSubtitles,
  onUpdateStyle,
}) => {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div
      ref={popoverRef}
      className="relative flex items-center"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onLoadSubtitleFile(f);
          e.target.value = '';
        }}
      />

      <button
        type="button"
        onClick={() => {
          if (cues.length > 0) {
            onToggleEnabled();
          } else {
            setOpen((p) => !p);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setOpen((p) => !p);
        }}
        title={
          cues.length > 0
            ? `Subtitles ${enabled ? 'ON' : 'OFF'} (C) • Click gear icon to customize`
            : 'Load Subtitles (.srt / .vtt)'
        }
        className={`relative p-2 rounded-lg transition ${
          enabled && cues.length > 0
            ? 'text-red-400 bg-white/10'
            : 'text-white/90 hover:text-white hover:bg-white/10'
        }`}
      >
        <Subtitles className="w-5 h-5" />
        {enabled && cues.length > 0 && (
          <span className="absolute bottom-1 left-2 right-2 h-0.5 bg-red-500 rounded-full" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        title="Subtitle file & appearance settings"
        aria-label="Subtitle settings"
        className="p-1 -ml-1 rounded text-white/70 hover:text-white hover:bg-white/10 transition text-[10px]"
      >
        ▾
      </button>

      {open && (
        <div className="absolute bottom-full right-0 mb-2 w-72 rounded-xl bg-zinc-900/95 backdrop-blur-md border border-white/15 shadow-2xl p-3.5 z-50 text-zinc-100 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Subtitles (.SRT / .VTT)
            </span>
            {cues.length > 0 && (
              <button
                type="button"
                onClick={onToggleEnabled}
                className={`px-2 py-0.5 rounded text-xs font-medium ${
                  enabled
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {enabled ? 'Enabled' : 'Disabled'}
              </button>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center justify-center gap-2 transition"
            >
              <Upload className="w-3.5 h-3.5 text-red-400" />
              <span>{fileName ? 'Replace Subtitle File' : 'Load .SRT or .VTT File'}</span>
            </button>

            {fileName && (
              <div className="flex items-center justify-between bg-zinc-800/80 px-2.5 py-1.5 rounded-lg text-xs">
                <span className="truncate text-zinc-300 max-w-[175px]" title={fileName}>
                  {fileName} ({cues.length} cues)
                </span>
                <button
                  type="button"
                  onClick={onClearSubtitles}
                  className="text-zinc-400 hover:text-red-400 p-0.5"
                  title="Remove subtitles"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Customization Sliders */}
          <div className="space-y-2.5 pt-1 border-t border-white/10 text-xs">
            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Font Size</span>
                <span className="font-mono text-zinc-200">{styleConfig.fontSize}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={42}
                value={styleConfig.fontSize}
                onChange={(e) =>
                  onUpdateStyle({ fontSize: parseInt(e.target.value, 10) })
                }
                className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Background Opacity</span>
                <span className="font-mono text-zinc-200">
                  {Math.round(styleConfig.bgOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={styleConfig.bgOpacity}
                onChange={(e) =>
                  onUpdateStyle({ bgOpacity: parseFloat(e.target.value) })
                }
                className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Vertical Position</span>
                <span className="font-mono text-zinc-200">{styleConfig.bottomOffset}px</span>
              </div>
              <input
                type="range"
                min={24}
                max={180}
                step={4}
                value={styleConfig.bottomOffset}
                onChange={(e) =>
                  onUpdateStyle({ bottomOffset: parseInt(e.target.value, 10) })
                }
                className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Text Color</span>
              <div className="flex items-center gap-1.5">
                {['#ffffff', '#fde047', '#38bdf8', '#4ade80'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateStyle({ color: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border ${
                      styleConfig.color === hex
                        ? 'border-red-500 scale-110 ring-2 ring-red-500/50'
                        : 'border-white/30'
                    }`}
                    aria-label={`Subtitle color ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPONENT: PlayerControls
// ============================================================================

interface PlayerControlsProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  visible: boolean;
  isPlaying: boolean;
  duration: number;
  volume: number;
  isMuted: boolean;
  speed: number;
  tempHold2x: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  seekStep: number;
  isFullscreen: boolean;
  isTheater: boolean;
  pipSupported: boolean;
  isPip: boolean;
  visibilityConfig: ControlVisibility;
  subtitles: {
    cues: SubtitleCue[];
    enabled: boolean;
    fileName: string | null;
    styleConfig: SubtitleStyle;
  };
  audioTracks: AudioTrackInfo[];
  sleepMinutesLeft: number | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onSeekRelative: (delta: number) => void;
  onToggleMute: () => void;
  onVolumeChange: (val: number) => void;
  onSelectSpeed: (speed: number) => void;
  onToggleFullscreen: () => void;
  onToggleTheater: () => void;
  onTogglePip: () => void;
  onCaptureScreenshot: () => void;
  onSelectAudioTrack: (index: number) => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onToggleSubtitles: () => void;
  onLoadSubtitleFile: (file: File) => void;
  onClearSubtitles: () => void;
  onUpdateSubtitleStyle: (patch: Partial<SubtitleStyle>) => void;
}

const PlayerControls: React.FC<PlayerControlsProps> = ({
  videoRef,
  visible,
  isPlaying,
  duration,
  volume,
  isMuted,
  speed,
  tempHold2x,
  hasPrev,
  hasNext,
  seekStep,
  isFullscreen,
  isTheater,
  pipSupported,
  isPip,
  visibilityConfig,
  subtitles,
  audioTracks,
  sleepMinutesLeft,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onSeekRelative,
  onToggleMute,
  onVolumeChange,
  onSelectSpeed,
  onToggleFullscreen,
  onToggleTheater,
  onTogglePip,
  onCaptureScreenshot,
  onSelectAudioTrack,
  onSetSleepTimer,
  onToggleSubtitles,
  onLoadSubtitleFile,
  onClearSubtitles,
  onUpdateSubtitleStyle,
}) => {
  const [showRemaining, setShowRemaining] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [openMenu, setOpenMenu] = useState<'audio' | 'sleep' | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => setDisplayTime(video.currentTime || 0);
    onTime();
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('seeked', onTime);
    video.addEventListener('loadedmetadata', onTime);
    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('seeked', onTime);
      video.removeEventListener('loadedmetadata', onTime);
    };
  }, [videoRef]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className={`absolute inset-x-0 bottom-0 z-30 pt-14 pb-2.5 px-3 sm:px-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent transition-opacity duration-200 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Interactive Timeline */}
      <ProgressBar videoRef={videoRef} duration={duration} onSeek={onSeek} />

      {/* Bottom Controls Row */}
      <div className="flex items-center justify-between gap-1 sm:gap-2 mt-1">
        {/* Left Control Cluster */}
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
          {visibilityConfig.skipButtons && (
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              title="Previous video"
              aria-label="Previous video"
              className="p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition"
            >
              <SkipBack className="w-5 h-5" />
            </button>
          )}

          {/* Play / Pause */}
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause (K)' : 'Play (K)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="p-2 rounded-lg text-white hover:bg-white/15 transition"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-white" />
            ) : (
              <Play className="w-5 h-5 fill-white" />
            )}
          </button>

          {visibilityConfig.skipButtons && (
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              title="Next video"
              aria-label="Next video"
              className="p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          )}

          {visibilityConfig.stepSeekButtons && (
            <>
              <button
                type="button"
                onClick={() => onSeekRelative(-seekStep)}
                title={`Rewind ${seekStep}s (←)`}
                aria-label={`Rewind ${seekStep} seconds`}
                className="hidden sm:flex p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSeekRelative(seekStep)}
                title={`Forward ${seekStep}s (→)`}
                aria-label={`Forward ${seekStep} seconds`}
                className="hidden sm:flex p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </>
          )}

          {visibilityConfig.volume && (
            <VolumeControl
              volume={volume}
              isMuted={isMuted}
              onToggleMute={onToggleMute}
              onVolumeChange={onVolumeChange}
            />
          )}

          {/* Timecode Display (click to toggle elapsed vs remaining) */}
          <button
            type="button"
            onClick={() => setShowRemaining((p) => !p)}
            title="Click to toggle remaining time"
            className="ml-1 px-1.5 py-1 rounded text-xs font-mono text-white/90 hover:bg-white/10 whitespace-nowrap transition"
          >
            {showRemaining && duration > 0
              ? `-${formatTime(Math.max(0, duration - displayTime))}`
              : formatTime(displayTime)}{' '}
            <span className="text-white/50">/</span> {formatTime(duration)}
          </button>
        </div>

        {/* Right Control Cluster */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          {visibilityConfig.subtitles && (
            <SubtitleManager
              cues={subtitles.cues}
              enabled={subtitles.enabled}
              fileName={subtitles.fileName}
              styleConfig={subtitles.styleConfig}
              onToggleEnabled={onToggleSubtitles}
              onLoadSubtitleFile={onLoadSubtitleFile}
              onClearSubtitles={onClearSubtitles}
              onUpdateStyle={onUpdateSubtitleStyle}
            />
          )}

          {visibilityConfig.speed && (
            <PlaybackSpeedMenu
              speed={speed}
              tempHoldActive={tempHold2x}
              onSelectSpeed={onSelectSpeed}
            />
          )}

          {/* Audio Track Selector */}
          {visibilityConfig.audioTracks && (
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === 'audio' ? null : 'audio'))
                }
                title="Audio Tracks"
                aria-label="Audio Tracks"
                className="p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition"
              >
                <Headphones className="w-4 h-4" />
              </button>
              {openMenu === 'audio' && (
                <div className="absolute bottom-full right-0 mb-2 w-64 rounded-xl bg-zinc-900/95 backdrop-blur-md border border-white/15 shadow-2xl p-3 z-50 text-xs text-zinc-200">
                  <div className="font-semibold uppercase tracking-wider text-zinc-400 pb-1.5 mb-2 border-b border-white/10 flex items-center justify-between">
                    <span>Audio Tracks</span>
                    <button
                      type="button"
                      onClick={() => setOpenMenu(null)}
                      className="text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {audioTracks.length > 0 ? (
                    <div className="space-y-1">
                      {audioTracks.map((t) => (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() => {
                            onSelectAudioTrack(t.index);
                            setOpenMenu(null);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left hover:bg-white/10 ${
                            t.enabled ? 'text-red-400 font-semibold bg-white/5' : ''
                          }`}
                        >
                          <span>
                            {t.label || `Track ${t.index + 1}`}{' '}
                            {t.language ? `(${t.language})` : ''}
                          </span>
                          {t.enabled && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-zinc-400 leading-relaxed">
                      Default browser audio stream active. Multi-track switching
                      requires experimental <code className="text-zinc-300">audioTracks</code> API support in your browser.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Screenshot Capture */}
          {visibilityConfig.screenshot && (
            <button
              type="button"
              onClick={onCaptureScreenshot}
              title="Capture current frame screenshot (PNG)"
              aria-label="Capture screenshot"
              className="hidden sm:flex p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition"
            >
              <Camera className="w-4 h-4" />
            </button>
          )}

          {/* Sleep Timer */}
          {visibilityConfig.sleepTimer && (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === 'sleep' ? null : 'sleep'))
                }
                title="Sleep Timer"
                aria-label="Sleep Timer"
                className={`p-2 rounded-lg transition flex items-center gap-1 ${
                  sleepMinutesLeft !== null
                    ? 'text-amber-400 bg-white/10'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <Timer className="w-4 h-4" />
                {sleepMinutesLeft !== null && (
                  <span className="text-[11px] font-mono">{sleepMinutesLeft}m</span>
                )}
              </button>
              {openMenu === 'sleep' && (
                <div className="absolute bottom-full right-0 mb-2 w-44 rounded-xl bg-zinc-900/95 backdrop-blur-md border border-white/15 shadow-2xl py-1.5 z-50 text-xs text-zinc-200">
                  <div className="px-3 py-1 text-[11px] uppercase tracking-wider text-zinc-400 font-semibold border-b border-white/10">
                    Sleep Timer
                  </div>
                  {[null, 15, 30, 45, 60, 90].map((mins) => (
                    <button
                      key={String(mins)}
                      type="button"
                      onClick={() => {
                        onSetSleepTimer(mins);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left hover:bg-white/10 flex items-center justify-between ${
                        sleepMinutesLeft === mins ? 'text-amber-400 font-semibold' : ''
                      }`}
                    >
                      <span>{mins === null ? 'Off' : `${mins} minutes`}</span>
                      {sleepMinutesLeft === mins && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Theater Mode */}
          {visibilityConfig.theater && (
            <button
              type="button"
              onClick={onToggleTheater}
              title={isTheater ? 'Default view (T)' : 'Theater mode (T)'}
              aria-label="Toggle Theater mode"
              className={`hidden md:flex p-2 rounded-lg transition ${
                isTheater
                  ? 'text-red-400 bg-white/10'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              <Tv className="w-4 h-4" />
            </button>
          )}

          {/* Picture-in-Picture */}
          {visibilityConfig.pip && pipSupported && (
            <button
              type="button"
              onClick={onTogglePip}
              title="Picture-in-Picture (P)"
              aria-label="Picture-in-Picture"
              className={`p-2 rounded-lg transition ${
                isPip
                  ? 'text-red-400 bg-white/10'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              <PictureInPicture2 className="w-4 h-4" />
            </button>
          )}

          {/* Fullscreen */}
          {visibilityConfig.fullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
              aria-label="Fullscreen"
              className="p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/10 transition"
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5" />
              ) : (
                <Maximize className="w-5 h-5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENT: VideoUploader (Empty-state dropzone + File Picker + FS Access API)
// ============================================================================

interface VideoUploaderProps {
  theme: ThemeMode;
  onFilesSelected: (files: File[], handles?: any[]) => void;
  compact?: boolean;
}

const VideoUploader: React.FC<VideoUploaderProps> = ({
  theme,
  onFilesSelected,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragHover, setDragHover] = useState(false);

  const supportsFileSystemAccess =
    typeof window !== 'undefined' && 'showOpenFilePicker' in window;

  const handleOpenFileSystemPicker = async () => {
    try {
      const handles = await (window as any).showOpenFilePicker({
        multiple: true,
        types: [
          {
            description: 'Video & Subtitle Files',
            accept: {
              'video/*': ['.mp4', '.webm', '.ogg', '.mov', '.m4v', '.mkv', '.avi'],
              'text/vtt': ['.vtt'],
              'application/x-subrip': ['.srt'],
            },
          },
        ],
      });
      const files: File[] = [];
      for (const h of handles) {
        const file = await h.getFile();
        files.push(file);
      }
      if (files.length > 0) {
        onFilesSelected(files, handles);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        inputRef.current?.click();
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragHover(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  if (compact) {
    return (
      <>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="video/*,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi,.srt,.vtt"
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) onFilesSelected(list);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-500 active:scale-[0.98] text-white text-sm font-medium shadow-md shadow-red-600/20 transition"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Open Video</span>
        </button>
      </>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragHover(true);
      }}
      onDragLeave={() => setDragHover(false)}
      onDrop={handleDrop}
      className={`w-full h-full min-h-[340px] sm:min-h-[440px] rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center p-6 sm:p-10 text-center ${
        dragHover
          ? 'border-red-500 bg-red-500/10 scale-[0.995]'
          : theme === 'dark'
          ? 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
          : 'border-zinc-300 bg-zinc-100/80 hover:border-zinc-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="video/*,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi,.srt,.vtt"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          if (list.length > 0) onFilesSelected(list);
          e.target.value = '';
        }}
      />

      <div className="w-16 h-16 rounded-2xl bg-red-600/15 border border-red-500/30 flex items-center justify-center mb-5 shadow-inner">
        <FileVideo className="w-8 h-8 text-red-500" />
      </div>

      <h2
        className={`text-xl sm:text-2xl font-bold tracking-tight mb-2 ${
          theme === 'dark' ? 'text-white' : 'text-zinc-900'
        }`}
      >
        Watch Your Local Videos Instantly
      </h2>

      <p
        className={`max-w-md text-sm mb-6 leading-relaxed ${
          theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'
        }`}
      >
        Drag and drop video files (MP4, WebM, MOV, Ogg) or subtitles (.SRT, .VTT)
        here, or select files from your device to build a playlist.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold text-sm shadow-lg shadow-red-600/25 transition"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Select Video Files</span>
        </button>

        {supportsFileSystemAccess && (
          <button
            type="button"
            onClick={handleOpenFileSystemPicker}
            title="Allows granting quick re-access to files in future sessions"
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-medium transition ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800/80 hover:bg-zinc-800 text-zinc-200'
                : 'border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-800'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Open with Persistent Handle</span>
          </button>
        )}
      </div>

      <div
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium border ${
          theme === 'dark'
            ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-300'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}
      >
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>Your videos stay on your device. Nothing is uploaded.</span>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENT: VideoPlayer (Core HTML5 Video + Gesture Layer + OSD + Captions)
// ============================================================================

interface GestureHUDState {
  type:
    | 'seek-left'
    | 'seek-right'
    | 'play-pause'
    | 'volume'
    | 'brightness'
    | 'scrub'
    | 'hold2x'
    | 'holdLeft'
    | 'frame'
    | 'toast';
  label: string;
  sublabel?: string;
  progress?: number; // 0 - 1
  key: number;
}

interface VideoPlayerProps {
  currentItem: VideoQueueItem | null;
  settings: AppSettings;
  isTheater: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  cues: SubtitleCue[];
  subtitlesEnabled: boolean;
  subtitleFileName: string | null;
  sleepMinutesLeft: number | null;
  onToggleTheater: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVideoEnded: () => void;
  onMetadataLoaded: (meta: {
    duration: number;
    width: number;
    height: number;
  }) => void;
  onWatchTick: (currentTime: number, deltaSeconds: number) => void;
  onLoadSubtitleFile: (file: File) => void;
  onToggleSubtitles: () => void;
  onClearSubtitles: () => void;
  onUpdateSubtitleStyle: (patch: Partial<SubtitleStyle>) => void;
  onSetSleepTimer: (mins: number | null) => void;
  onRelinkItem: (item: VideoQueueItem) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRegisterExternalActions?: (actions: {
    triggerHud: (hud: Omit<GestureHUDState, 'key'>) => void;
    videoElement: () => HTMLVideoElement | null;
  }) => void;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({
  currentItem,
  settings,
  isTheater,
  hasPrev,
  hasNext,
  cues,
  subtitlesEnabled,
  subtitleFileName,
  sleepMinutesLeft,
  onToggleTheater,
  onPrev,
  onNext,
  onVideoEnded,
  onMetadataLoaded,
  onWatchTick,
  onLoadSubtitleFile,
  onToggleSubtitles,
  onClearSubtitles,
  onUpdateSubtitleStyle,
  onSetSleepTimer,
  onRelinkItem,
  onUpdateSettings,
  onRegisterExternalActions,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(settings.defaultVolume);
  const [isMuted, setIsMuted] = useState(false);
  const [speed, setSpeed] = useState(settings.defaultSpeed);
  const [tempHold2x, setTempHold2x] = useState(false);
  const [brightness, setBrightness] = useState(1); // 0.2 to 1.5
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPip, setIsPip] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeCueText, setActiveCueText] = useState<string>('');
  const [videoError, setVideoError] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioTracks, setAudioTracks] = useState<AudioTrackInfo[]>([]);
  const [hud, setHud] = useState<GestureHUDState | null>(null);

  const speedBeforeHoldRef = useRef<number>(settings.defaultSpeed);
  // Remembers the user's previous rate while the double-tap 2x toggle is active.
  const tapSpeedRestoreRef = useRef<number>(settings.defaultSpeed === 2 ? 1 : settings.defaultSpeed);
  const hideTimerRef = useRef<number | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const lastWatchTickRef = useRef<number>(Date.now());
  const pendingResumeRef = useRef<number | null>(null);

  const triggerHud = useCallback((payload: Omit<GestureHUDState, 'key'>) => {
    setHud({ ...payload, key: Date.now() + Math.random() });
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => {
      setHud(null);
    }, 950);
  }, []);

  useEffect(() => {
    onRegisterExternalActions?.({
      triggerHud,
      videoElement: () => videoRef.current,
    });
  }, [onRegisterExternalActions, triggerHud]);

  // Auto-hide controls management
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (videoRef.current && !videoRef.current.paused) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, settings.autoHideDelay);
    }
  }, [settings.autoHideDelay]);

  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    } else {
      revealControls();
    }
  }, [isPlaying, revealControls]);

  // Load new video source cleanly
  useEffect(() => {
    const video = videoRef.current;
    setVideoError(null);
    setAutoplayBlocked(false);
    setActiveCueText('');
    setAudioTracks([]);

    if (!video || !currentItem || !currentItem.objectUrl) {
      setIsPlaying(false);
      setDuration(0);
      return;
    }

    pendingResumeRef.current =
      settings.rememberPosition && currentItem.savedPosition && currentItem.savedPosition > 1
        ? currentItem.savedPosition
        : null;

    video.src = currentItem.objectUrl;
    video.playbackRate = speed;
    video.volume = volume;
    video.muted = isMuted;
    video.load();

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setAutoplayBlocked(true);
        });
    }
  }, [currentItem?.id, currentItem?.objectUrl]);

  // Sync volume & speed changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Fullscreen & PiP listeners
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onEnterPip = () => setIsPip(true);
    const onLeavePip = () => setIsPip(false);
    video.addEventListener('enterpictureinpicture', onEnterPip);
    video.addEventListener('leavepictureinpicture', onLeavePip);
    return () => {
      video.removeEventListener('enterpictureinpicture', onEnterPip);
      video.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, []);

  // Subtitle cue matching + watch stats tick
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const t = video.currentTime;

      // Update active subtitle cue
      if (subtitlesEnabled && cues.length > 0) {
        const match = cues.find((c) => t >= c.start && t <= c.end);
        setActiveCueText(match ? match.text : '');
      } else {
        setActiveCueText('');
      }

      // Accumulate watch time
      if (!video.paused) {
        const now = Date.now();
        const delta = Math.min(2, (now - lastWatchTickRef.current) / 1000);
        lastWatchTickRef.current = now;
        if (delta > 0.2) {
          onWatchTick(t, delta);
        }
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, [cues, subtitlesEnabled, onWatchTick]);

  // Core Player Actions
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || !currentItem?.objectUrl) return;
    if (video.paused) {
      video
        .play()
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
          lastWatchTickRef.current = Date.now();
        })
        .catch(() => setAutoplayBlocked(true));
    } else {
      video.pause();
      setIsPlaying(false);
    }
    revealControls();
  }, [currentItem?.objectUrl, revealControls]);

  const seekTo = useCallback((targetTime: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    const clamped = Math.min(video.duration, Math.max(0, targetTime));
    video.currentTime = clamped;
  }, []);

  const seekRelative = useCallback(
    (delta: number, showHud = false) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      const next = Math.min(video.duration, Math.max(0, video.currentTime + delta));
      video.currentTime = next;
      if (showHud) {
        triggerHud({
          type: delta < 0 ? 'seek-left' : 'seek-right',
          label: `${delta > 0 ? '+' : ''}${Math.round(delta)}s`,
          sublabel: formatTime(next),
        });
      }
      revealControls();
    },
    [revealControls, triggerHud]
  );

  const adjustVolume = useCallback(
    (newVol: number, showHud = true) => {
      const clamped = Math.min(1, Math.max(0, Number(newVol.toFixed(2))));
      setVolume(clamped);
      if (clamped > 0 && isMuted) setIsMuted(false);
      onUpdateSettings({ defaultVolume: clamped });
      if (showHud) {
        triggerHud({
          type: 'volume',
          label: `${Math.round(clamped * 100)}%`,
          sublabel: 'Volume',
          progress: clamped,
        });
      }
    },
    [isMuted, onUpdateSettings, triggerHud]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      triggerHud({
        type: 'volume',
        label: next ? 'Muted' : `${Math.round(volume * 100)}%`,
        sublabel: 'Audio',
        progress: next ? 0 : volume,
      });
      return next;
    });
  }, [volume, triggerHud]);

  const changeSpeed = useCallback(
    (newSpeed: number, persist = true) => {
      const clamped = Math.min(4, Math.max(0.25, Number(newSpeed.toFixed(2))));
      setSpeed(clamped);
      if (persist) {
        onUpdateSettings({ defaultSpeed: clamped });
      }
      triggerHud({
        type: 'toast',
        label: `${clamped}x`,
        sublabel: 'Playback Speed',
      });
    },
    [onUpdateSettings, triggerHud]
  );

  const stepFrame = useCallback(
    (direction: 1 | -1) => {
      const video = videoRef.current;
      if (!video) return;
      if (!video.paused) {
        video.pause();
        setIsPlaying(false);
      }
      const frameDuration = 1 / 30;
      const target = Math.min(
        video.duration || 0,
        Math.max(0, video.currentTime + direction * frameDuration)
      );
      video.currentTime = target;
      triggerHud({
        type: 'frame',
        label: direction > 0 ? 'Next Frame (+1/30s)' : 'Prev Frame (-1/30s)',
        sublabel: formatTime(target),
      });
    },
    [triggerHud]
  );

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen denied or unsupported
    }
  }, []);

  const togglePip = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // PiP unavailable
    }
  }, []);

  const captureScreenshot = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const baseName = (currentItem?.name || 'localtube-frame').replace(/\.[^.]+$/, '');
        a.href = url;
        a.download = `${baseName}_${Math.floor(video.currentTime)}s.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        triggerHud({
          type: 'toast',
          label: 'Screenshot Saved',
          sublabel: `${video.videoWidth}×${video.videoHeight} PNG`,
        });
      }, 'image/png');
    } catch {
      triggerHud({
        type: 'toast',
        label: 'Screenshot Blocked',
        sublabel: 'Browser media restriction',
      });
    }
  }, [currentItem?.name, triggerHud]);

  const handleSelectAudioTrack = (index: number) => {
    const video = videoRef.current as any;
    if (!video?.audioTracks) return;
    const updated: AudioTrackInfo[] = [];
    for (let i = 0; i < video.audioTracks.length; i++) {
      video.audioTracks[i].enabled = i === index;
      updated.push({
        index: i,
        label: video.audioTracks[i].label || `Track ${i + 1}`,
        language: video.audioTracks[i].language || '',
        enabled: i === index,
      });
    }
    setAudioTracks(updated);
  };

  // ============================================================================
  // KEYBOARD SHORTCUTS (Global listener respecting inputs & custom bindings)
  // ============================================================================

  useEffect(() => {
    const holdKeyLower = settings.shortcuts.hold2x.toLowerCase();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.dataset.recordingShortcut === 'true')
      ) {
        return;
      }

      if (!currentItem?.objectUrl) return;

      const key = e.key;
      const keyLower = key.toLowerCase();
      const sc = settings.shortcuts;

      // Hold key for temporary 2x playback
      if (keyLower === holdKeyLower && !e.repeat) {
        e.preventDefault();
        if (!tempHold2x) {
          speedBeforeHoldRef.current = speed;
          setTempHold2x(true);
          setSpeed(2);
        }
        return;
      }

      // 0 - 9 percentage jump
      if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[0-9]$/.test(key)) {
        e.preventDefault();
        const pct = parseInt(key, 10) / 10;
        const dur = videoRef.current?.duration || 0;
        if (dur > 0) {
          seekTo(dur * pct);
          triggerHud({
            type: 'toast',
            label: `${pct * 100}%`,
            sublabel: formatTime(dur * pct),
          });
        }
        return;
      }

      if (key === sc.playPause || keyLower === sc.playPauseAlt.toLowerCase()) {
        e.preventDefault();
        togglePlay();
      } else if (key === sc.seekBack) {
        e.preventDefault();
        seekRelative(-settings.seekStep, true);
      } else if (key === sc.seekForward) {
        e.preventDefault();
        seekRelative(settings.seekStep, true);
      } else if (keyLower === sc.jumpBack.toLowerCase()) {
        e.preventDefault();
        seekRelative(-settings.doubleTapStep, true);
      } else if (keyLower === sc.jumpForward.toLowerCase()) {
        e.preventDefault();
        seekRelative(settings.doubleTapStep, true);
      } else if (key === sc.volUp) {
        e.preventDefault();
        adjustVolume(volume + 0.05, true);
      } else if (key === sc.volDown) {
        e.preventDefault();
        adjustVolume(volume - 0.05, true);
      } else if (keyLower === sc.mute.toLowerCase()) {
        e.preventDefault();
        toggleMute();
      } else if (keyLower === sc.fullscreen.toLowerCase()) {
        e.preventDefault();
        toggleFullscreen();
      } else if (key === sc.speedUp || (e.shiftKey && key === '.')) {
        e.preventDefault();
        const nextIdx = SPEED_OPTIONS.findIndex((s) => s > speed + 0.001);
        if (nextIdx !== -1) changeSpeed(SPEED_OPTIONS[nextIdx]);
      } else if (key === sc.speedDown || (e.shiftKey && key === ',')) {
        e.preventDefault();
        const prev = [...SPEED_OPTIONS].reverse().find((s) => s < speed - 0.001);
        if (prev !== undefined) changeSpeed(prev);
      } else if (key === sc.speedReset) {
        e.preventDefault();
        changeSpeed(1);
      } else if (key === sc.nextFrame && !e.shiftKey) {
        e.preventDefault();
        stepFrame(1);
      } else if (key === sc.prevFrame && !e.shiftKey) {
        e.preventDefault();
        stepFrame(-1);
      } else if (keyLower === sc.pip.toLowerCase()) {
        e.preventDefault();
        togglePip();
      } else if (keyLower === sc.theater.toLowerCase()) {
        e.preventDefault();
        onToggleTheater();
      } else if (keyLower === sc.subtitles.toLowerCase()) {
        e.preventDefault();
        if (cues.length > 0) {
          onToggleSubtitles();
          triggerHud({
            type: 'toast',
            label: !subtitlesEnabled ? 'Subtitles ON' : 'Subtitles OFF',
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === holdKeyLower && tempHold2x) {
        setTempHold2x(false);
        setSpeed(speedBeforeHoldRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    currentItem?.objectUrl,
    settings,
    speed,
    volume,
    tempHold2x,
    cues.length,
    subtitlesEnabled,
    togglePlay,
    seekTo,
    seekRelative,
    adjustVolume,
    toggleMute,
    toggleFullscreen,
    changeSpeed,
    stepFrame,
    togglePip,
    onToggleTheater,
    onToggleSubtitles,
    triggerHud,
  ]);

  // ============================================================================
  // MOUSE & TOUCH GESTURES (Double click/tap, Wheel volume, Swipe & Long-press)
  // ============================================================================

  const clickTimeoutRef = useRef<number | null>(null);
  const lastTouchEndAtRef = useRef<number>(0);
  const lastTapRef = useRef<{ time: number } | null>(null);

  const touchStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    zone: 'left' | 'center' | 'right';
    mode: 'none' | 'horizontal' | 'vertical-left' | 'vertical-right';
    initialBrightness: number;
    initialVideoTime: number;
    scrubTargetTime: number;
    longPressTimer: number | null;
    longPressTriggered: boolean;
    rewindInterval: number | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    zone: 'center',
    mode: 'none',
    initialBrightness: 1,
    initialVideoTime: 0,
    scrubTargetTime: 0,
    longPressTimer: null,
    longPressTriggered: false,
    rewindInterval: null,
  });

  const getHorizontalZone = (clientX: number, rect: DOMRect): 'left' | 'center' | 'right' => {
    const rel = (clientX - rect.left) / rect.width;
    if (rel < 0.33) return 'left';
    if (rel > 0.67) return 'right';
    return 'center';
  };

  // Double-tap/double-click toggles temporary 2x without changing the saved default.
  const toggleTap2x = () => {
    if (Math.abs(speed - 2) < 0.001) {
      const restoreSpeed = tapSpeedRestoreRef.current === 2 ? 1 : tapSpeedRestoreRef.current;
      setSpeed(restoreSpeed);
      triggerHud({
        type: 'toast',
        label: `${restoreSpeed}x`,
        sublabel: 'Playback Speed Restored',
      });
    } else {
      tapSpeedRestoreRef.current = speed;
      setSpeed(2);
      triggerHud({
        type: 'toast',
        label: '2x Speed',
        sublabel: 'Double-tap again to restore',
      });
    }
    revealControls();
  };

  // Desktop Click & Double-Click on Video Stage
  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!currentItem?.objectUrl) return;
    if (clickTimeoutRef.current) {
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      return;
    }
    clickTimeoutRef.current = window.setTimeout(() => {
      clickTimeoutRef.current = null;
      togglePlay();
    }, 220);
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!currentItem?.objectUrl) return;
    // Mobile browsers may synthesize a dblclick after touch events; the touch
    // handler already processed it, so avoid applying the gesture twice.
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    if (clickTimeoutRef.current) {
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
    toggleTap2x();
  };

  // Desktop Mouse Wheel Volume over player
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!currentItem?.objectUrl) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    adjustVolume(volume + delta, true);
  };

  // Touch Gestures (Double-tap, Vertical Brightness/Volume Swipe, Horizontal Scrub, Long-Press)
  const cleanupTouchTimers = () => {
    const ts = touchStateRef.current;
    if (ts.longPressTimer) {
      window.clearTimeout(ts.longPressTimer);
      ts.longPressTimer = null;
    }
    if (ts.rewindInterval) {
      window.clearInterval(ts.rewindInterval);
      ts.rewindInterval = null;
    }
    if (ts.longPressTriggered) {
      ts.longPressTriggered = false;
      setTempHold2x(false);
      setSpeed(speedBeforeHoldRef.current);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!currentItem?.objectUrl || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const zone = getHorizontalZone(touch.clientX, rect);

    cleanupTouchTimers();

    const ts = touchStateRef.current;
    ts.active = true;
    ts.startX = touch.clientX;
    ts.startY = touch.clientY;
    ts.startTime = Date.now();
    ts.zone = zone;
    ts.mode = 'none';
    ts.initialBrightness = brightness;
    ts.initialVideoTime = videoRef.current?.currentTime || 0;
    ts.scrubTargetTime = ts.initialVideoTime;

    // Long-press timer (450ms)
    ts.longPressTimer = window.setTimeout(() => {
      if (!ts.active || ts.mode !== 'none') return;
      ts.longPressTriggered = true;
      speedBeforeHoldRef.current = speed;

      if (zone === 'right') {
        setTempHold2x(true);
        setSpeed(2);
        triggerHud({
          type: 'hold2x',
          label: '2x Speed >>',
          sublabel: 'Release to restore',
        });
      } else if (zone === 'left') {
        if (settings.longPressLeftAction === 'slowmo') {
          setSpeed(0.5);
          triggerHud({
            type: 'holdLeft',
            label: '0.5x Slow Motion',
            sublabel: 'Release to restore',
          });
        } else {
          triggerHud({
            type: 'holdLeft',
            label: '<< Rewinding',
            sublabel: 'Hold left side',
          });
          ts.rewindInterval = window.setInterval(() => {
            seekRelative(-2, false);
          }, 220);
        }
      }
    }, 450);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const ts = touchStateRef.current;
    if (!ts.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - ts.startX;
    const dy = touch.clientY - ts.startY;
    const rect = e.currentTarget.getBoundingClientRect();

    if (ts.mode === 'none') {
      if (Math.abs(dx) > 14 || Math.abs(dy) > 14) {
        if (ts.longPressTimer) {
          window.clearTimeout(ts.longPressTimer);
          ts.longPressTimer = null;
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          ts.mode = 'horizontal';
        } else {
          ts.mode = ts.zone === 'left' ? 'vertical-left' : 'vertical-right';
        }
      }
    }

    if (ts.mode === 'vertical-left') {
      // Adjust CSS video brightness filter (20% - 150%)
      const deltaRatio = -dy / (rect.height * 0.65);
      const nextB = Math.min(1.5, Math.max(0.2, ts.initialBrightness + deltaRatio));
      setBrightness(nextB);
      triggerHud({
        type: 'brightness',
        label: `${Math.round(nextB * 100)}%`,
        sublabel: 'Video Brightness (Browser Filter)',
        progress: (nextB - 0.2) / 1.3,
      });
    } else if (ts.mode === 'vertical-right') {
      // Deliberately no volume gesture on the right side of the video.
    } else if (ts.mode === 'horizontal') {
      const dur = videoRef.current?.duration || 0;
      if (dur > 0) {
        const spanSeconds = Math.min(180, dur);
        const deltaSec = (dx / rect.width) * spanSeconds;
        const target = Math.min(dur, Math.max(0, ts.initialVideoTime + deltaSec));
        ts.scrubTargetTime = target;
        const diff = Math.round(target - ts.initialVideoTime);
        triggerHud({
          type: 'scrub',
          label: formatTime(target),
          sublabel: `${diff >= 0 ? '+' : ''}${diff}s`,
          progress: target / dur,
        });
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const ts = touchStateRef.current;
    if (!ts.active) return;
    ts.active = false;
    lastTouchEndAtRef.current = Date.now();

    const wasLongPress = ts.longPressTriggered;
    cleanupTouchTimers();

    if (ts.mode === 'horizontal') {
      seekTo(ts.scrubTargetTime);
      return;
    }

    if (ts.mode === 'none' && !wasLongPress) {
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (prevTap && now - prevTap.time < 280) {
        // The two taps may land in different parts of the video; location is irrelevant.
        lastTapRef.current = null;
        toggleTap2x();
      } else {
        lastTapRef.current = { time: now };
        revealControls();
      }
    }
  };

  const handleTouchCancel = () => {
    const ts = touchStateRef.current;
    ts.active = false;
    lastTapRef.current = null;
    cleanupTouchTimers();
  };

  // ============================================================================
  // RENDER VIDEO STAGE
  // ============================================================================

  if (!currentItem) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      onMouseLeave={() => {
        if (isPlaying) setControlsVisible(false);
      }}
      onWheel={handleWheel}
      className={`relative w-full bg-black overflow-hidden select-none group ${
        isFullscreen
          ? 'h-screen rounded-none'
          : isTheater
          ? 'aspect-video max-h-[82vh] rounded-none sm:rounded-xl'
          : 'aspect-video max-h-[75vh] rounded-xl sm:rounded-2xl shadow-2xl border border-white/10'
      }`}
    >
      {/* Missing File State (e.g., Restored from IndexedDB without active permission yet) */}
      {!currentItem.objectUrl ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-950 text-white">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4">
            <AlertCircle className="w-7 h-7 text-amber-400" />
          </div>
          <h3 className="text-lg font-bold mb-1 max-w-lg truncate">
            {currentItem.name}
          </h3>
          <p className="text-sm text-zinc-400 max-w-md mb-5">
            For browser privacy & security, local file streams are not stored in
            browser storage across reloads. Re-select this file to resume
            {currentItem.savedPosition && currentItem.savedPosition > 2
              ? ` at ${formatTime(currentItem.savedPosition)}`
              : ''}
            .
          </p>
          <button
            type="button"
            onClick={() => onRelinkItem(currentItem)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition shadow-lg"
          >
            <RefreshCw className="w-4 h-4" />
            <span>
              {currentItem.fileHandle
                ? 'Grant Access & Resume'
                : 'Re-select Video File'}
            </span>
          </button>
        </div>
      ) : (
        <>
          {/* HTML5 Video Element */}
          <video
            ref={videoRef}
            playsInline
            preload="metadata"
            style={{ filter: `brightness(${brightness})` }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || 0);
              onMetadataLoaded({
                duration: v.duration || 0,
                width: v.videoWidth || 0,
                height: v.videoHeight || 0,
              });

              if (
                pendingResumeRef.current !== null &&
                v.duration > pendingResumeRef.current + 1
              ) {
                v.currentTime = pendingResumeRef.current;
                pendingResumeRef.current = null;
              }

              // Populate audioTracks if browser supports experimental API
              const anyV = v as any;
              if (anyV.audioTracks && anyV.audioTracks.length > 0) {
                const tracks: AudioTrackInfo[] = [];
                for (let i = 0; i < anyV.audioTracks.length; i++) {
                  tracks.push({
                    index: i,
                    label: anyV.audioTracks[i].label || `Track ${i + 1}`,
                    language: anyV.audioTracks[i].language || '',
                    enabled: Boolean(anyV.audioTracks[i].enabled),
                  });
                }
                setAudioTracks(tracks);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              onVideoEnded();
            }}
            onError={(e) => {
              const err = e.currentTarget.error;
              let msg =
                'This video container or codec could not be decoded natively by your browser.';
              if (err) {
                if (err.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
                  msg =
                    'Unsupported video container or codec. Browsers natively support MP4 (H.264/AAC), WebM (VP9/AV1), and Ogg. Files encoded with HEVC/H.265, AC3/DTS audio, or certain MKV containers depend on OS/browser hardware decoders.';
                } else if (err.code === MediaError.MEDIA_ERR_DECODE) {
                  msg =
                    'Playback aborted due to a corrupted stream or unsupported codec profile in this file.';
                }
              }
              setVideoError(msg);
            }}
            className="w-full h-full object-contain bg-black"
          />

          {/* Interactive Gesture Overlay Layer */}
          <div
            onClick={handleStageClick}
            onDoubleClick={handleStageDoubleClick}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            className={`absolute inset-0 z-10 ${
              controlsVisible ? 'cursor-pointer' : 'cursor-none'
            }`}
          />

          {/* Top Gradient Title & Sleep Timer Pill */}
          <div
            className={`absolute inset-x-0 top-0 z-20 p-3 sm:p-4 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-center justify-between pointer-events-none transition-opacity duration-200 ${
              controlsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-white font-medium text-sm sm:text-base truncate drop-shadow">
                {currentItem.name}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {brightness !== 1 && (
                <span className="px-2 py-0.5 rounded-full bg-black/70 border border-white/15 text-[11px] font-mono text-zinc-200">
                  Brightness {Math.round(brightness * 100)}%
                </span>
              )}
              {sleepMinutesLeft !== null && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-xs font-mono text-amber-300">
                  Sleep in {sleepMinutesLeft}m
                </span>
              )}
            </div>
          </div>

          {/* Synchronized Subtitle Overlay */}
          {subtitlesEnabled && activeCueText && (
            <div
              style={{ bottom: `${settings.subtitleStyle.bottomOffset}px` }}
              className="pointer-events-none absolute inset-x-4 z-20 flex justify-center text-center transition-all duration-150"
            >
              <div
                style={{
                  fontSize: `${settings.subtitleStyle.fontSize}px`,
                  color: settings.subtitleStyle.color,
                  backgroundColor: `rgba(0, 0, 0, ${settings.subtitleStyle.bgOpacity})`,
                }}
                className="px-3.5 py-1.5 rounded-lg max-w-3xl leading-snug whitespace-pre-line font-medium shadow-lg"
              >
                {activeCueText}
              </div>
            </div>
          )}

          {/* Visual Gesture / Action HUD Feedback */}
          {hud && (
            <div
              key={hud.key}
              className={`pointer-events-none absolute z-30 flex items-center justify-center ${
                hud.type === 'seek-left'
                  ? 'inset-y-0 left-0 w-1/3 bg-white/10 rounded-r-full'
                  : hud.type === 'seek-right'
                  ? 'inset-y-0 right-0 w-1/3 bg-white/10 rounded-l-full'
                  : 'inset-0'
              }`}
            >
              <div className="px-4 py-3 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 text-white shadow-2xl flex flex-col items-center gap-1 min-w-[110px]">
                <span className="text-base sm:text-lg font-bold tracking-tight">
                  {hud.label}
                </span>
                {hud.sublabel && (
                  <span className="text-[11px] text-zinc-300 font-mono">
                    {hud.sublabel}
                  </span>
                )}
                {typeof hud.progress === 'number' && (
                  <div className="w-24 h-1.5 rounded-full bg-white/20 overflow-hidden mt-1">
                    <div
                      style={{
                        width: `${Math.min(100, Math.max(0, hud.progress * 100))}%`,
                      }}
                      className="h-full bg-red-500 rounded-full"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Autoplay Blocked Prompt */}
          {autoplayBlocked && !videoError && (
            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-xs"
            >
              <div className="px-6 py-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-semibold flex items-center gap-3 shadow-2xl">
                <Play className="w-6 h-6 fill-white" />
                <span>Click to Start Playback</span>
              </div>
            </button>
          )}

          {/* Codec / Format Error Overlay */}
          {videoError && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-6 bg-zinc-950/95 text-center">
              <div className="max-w-lg space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6 text-red-400" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Unable to Play Video Format
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {videoError}
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  {hasNext && (
                    <button
                      type="button"
                      onClick={onNext}
                      className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                    >
                      Skip to Next Video
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* YouTube-Style Control Bar */}
          <PlayerControls
            videoRef={videoRef}
            visible={controlsVisible}
            isPlaying={isPlaying}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            speed={speed}
            tempHold2x={tempHold2x}
            hasPrev={hasPrev}
            hasNext={hasNext}
            seekStep={settings.seekStep}
            isFullscreen={isFullscreen}
            isTheater={isTheater}
            pipSupported={
              typeof document !== 'undefined' &&
              Boolean(document.pictureInPictureEnabled)
            }
            isPip={isPip}
            visibilityConfig={settings.controlVisibility}
            subtitles={{
              cues,
              enabled: subtitlesEnabled,
              fileName: subtitleFileName,
              styleConfig: settings.subtitleStyle,
            }}
            audioTracks={audioTracks}
            sleepMinutesLeft={sleepMinutesLeft}
            onTogglePlay={togglePlay}
            onPrev={onPrev}
            onNext={onNext}
            onSeek={seekTo}
            onSeekRelative={(d) => seekRelative(d, true)}
            onToggleMute={toggleMute}
            onVolumeChange={(v) => adjustVolume(v, false)}
            onSelectSpeed={(s) => changeSpeed(s, true)}
            onToggleFullscreen={toggleFullscreen}
            onToggleTheater={onToggleTheater}
            onTogglePip={togglePip}
            onCaptureScreenshot={captureScreenshot}
            onSelectAudioTrack={handleSelectAudioTrack}
            onSetSleepTimer={onSetSleepTimer}
            onToggleSubtitles={onToggleSubtitles}
            onLoadSubtitleFile={onLoadSubtitleFile}
            onClearSubtitles={onClearSubtitles}
            onUpdateSubtitleStyle={onUpdateSubtitleStyle}
          />
        </>
      )}
    </div>
  );
};

// ============================================================================
// COMPONENT: Playlist (Queue + Reorder + Shuffle/Repeat + Recently Played)
// ============================================================================

interface PlaylistProps {
  theme: ThemeMode;
  queue: VideoQueueItem[];
  currentIndex: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  autoplayNext: boolean;
  history: WatchHistoryRecord[];
  onSelectIndex: (index: number) => void;
  onRemoveItem: (id: string) => void;
  onClearQueue: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleAutoplay: () => void;
  onAddFiles: (files: File[]) => void;
  onRelinkItem: (item: VideoQueueItem) => void;
  onRelinkHistoryItem: (rec: WatchHistoryRecord) => void;
  onClearHistory: () => void;
}

const Playlist: React.FC<PlaylistProps> = ({
  theme,
  queue,
  currentIndex,
  shuffle,
  repeatMode,
  autoplayNext,
  history,
  onSelectIndex,
  onRemoveItem,
  onClearQueue,
  onReorder,
  onToggleShuffle,
  onCycleRepeat,
  onToggleAutoplay,
  onAddFiles,
  onRelinkItem,
  onRelinkHistoryItem,
  onClearHistory,
}) => {
  const [tab, setTab] = useState<'queue' | 'history'>('queue');
  const [filter, setFilter] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const filteredQueue = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return queue
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => !q || item.name.toLowerCase().includes(q));
  }, [queue, filter]);

  const cardBg =
    theme === 'dark'
      ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100'
      : 'bg-white border-zinc-200 text-zinc-900 shadow-sm';

  const mutedText = theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500';

  return (
    <div className={`rounded-2xl border overflow-hidden flex flex-col ${cardBg}`}>
      {/* Header Tabs & Controls */}
      <div
        className={`p-3.5 border-b flex flex-wrap items-center justify-between gap-2 ${
          theme === 'dark' ? 'border-zinc-800 bg-zinc-950/50' : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'queue'
                ? 'bg-red-600 text-white'
                : theme === 'dark'
                ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200'
            }`}
          >
            <ListVideo className="w-3.5 h-3.5" />
            <span>Playlist ({queue.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'history'
                ? 'bg-red-600 text-white'
                : theme === 'dark'
                ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Recently Played ({history.length})</span>
          </button>
        </div>

        {tab === 'queue' && (
          <div className="flex items-center gap-1">
            <input
              ref={addInputRef}
              type="file"
              multiple
              accept="video/*,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi"
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files || []);
                if (list.length > 0) onAddFiles(list);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => addInputRef.current?.click()}
              title="Add videos to queue"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                theme === 'dark'
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                  : 'bg-zinc-200 hover:bg-zinc-300 text-zinc-800'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-red-500" />
              <span>Add</span>
            </button>

            <button
              type="button"
              onClick={onToggleShuffle}
              title={shuffle ? 'Shuffle ON' : 'Shuffle OFF'}
              className={`p-1.5 rounded-lg transition ${
                shuffle
                  ? 'bg-red-600/20 text-red-400 ring-1 ring-red-500/40'
                  : `${mutedText} hover:bg-white/10`
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              title={`Repeat: ${repeatMode.toUpperCase()}`}
              className={`p-1.5 rounded-lg transition ${
                repeatMode !== 'off'
                  ? 'bg-red-600/20 text-red-400 ring-1 ring-red-500/40'
                  : `${mutedText} hover:bg-white/10`
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAutoplay}
              title={`Autoplay next: ${autoplayNext ? 'ON' : 'OFF'}`}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                autoplayNext
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : `${mutedText} border border-transparent hover:bg-white/5`
              }`}
            >
              Autoplay
            </button>

            {queue.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                title="Clear playlist"
                className={`p-1.5 rounded-lg hover:text-red-400 transition ${mutedText}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* QUEUE TAB */}
      {tab === 'queue' && (
        <>
          {queue.length > 3 && (
            <div className="px-3 pt-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter playlist..."
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border outline-none transition ${
                    theme === 'dark'
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-200 focus:border-red-500'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900 focus:border-red-500'
                  }`}
                />
              </div>
            </div>
          )}

          <div className="p-2.5 max-h-[460px] overflow-y-auto space-y-1.5">
            {filteredQueue.length === 0 ? (
              <div className={`py-10 text-center text-xs ${mutedText}`}>
                {queue.length === 0
                  ? 'Your queue is empty. Open or drop video files to start watching.'
                  : 'No matching videos in queue.'}
              </div>
            ) : (
              filteredQueue.map(({ item, originalIndex }) => {
                const isActive = originalIndex === currentIndex;
                const isUnavailable = !item.objectUrl;

                return (
                  <div
                    key={item.id}
                    draggable={!filter}
                    onDragStart={() => setDragIdx(originalIndex)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(originalIndex);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null && dragIdx !== originalIndex) {
                        onReorder(dragIdx, originalIndex);
                      }
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    onClick={() => onSelectIndex(originalIndex)}
                    className={`group flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition ${
                      isActive
                        ? theme === 'dark'
                          ? 'bg-red-600/15 border-red-500/40'
                          : 'bg-red-50 border-red-300'
                        : dragOverIdx === originalIndex
                        ? 'border-red-500 bg-red-500/5'
                        : theme === 'dark'
                        ? 'border-transparent hover:bg-zinc-800/70'
                        : 'border-transparent hover:bg-zinc-100'
                    }`}
                  >
                    {/* Drag Handle */}
                    <div
                      className={`cursor-grab active:cursor-grabbing p-0.5 ${mutedText}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>

                    {/* Index / Now Playing Badge */}
                    <div className="w-6 text-center text-xs font-mono shrink-0">
                      {isActive ? (
                        <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      ) : (
                        <span className={mutedText}>{originalIndex + 1}</span>
                      )}
                    </div>

                    {/* Video Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`text-xs sm:text-sm font-medium truncate ${
                            isActive ? 'text-red-400 font-semibold' : ''
                          }`}
                          title={item.name}
                        >
                          {item.name}
                        </p>
                      </div>
                      <div
                        className={`flex flex-wrap items-center gap-2 text-[11px] mt-0.5 ${mutedText}`}
                      >
                        <span>{formatBytes(item.size)}</span>
                        {item.duration ? (
                          <span>• {formatTime(item.duration)}</span>
                        ) : null}
                        {item.width && item.height ? (
                          <span>
                            • {item.width}×{item.height}
                          </span>
                        ) : null}
                        {isUnavailable && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-medium">
                            Needs re-select
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Re-link / Reorder / Remove Actions */}
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isUnavailable && (
                        <button
                          type="button"
                          onClick={() => onRelinkItem(item)}
                          title="Re-select local file"
                          className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/15 transition"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={originalIndex === 0}
                        onClick={() => onReorder(originalIndex, originalIndex - 1)}
                        title="Move up"
                        className={`p-1 rounded hover:bg-white/10 disabled:opacity-25 ${mutedText}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={originalIndex === queue.length - 1}
                        onClick={() => onReorder(originalIndex, originalIndex + 1)}
                        title="Move down"
                        className={`p-1 rounded hover:bg-white/10 disabled:opacity-25 ${mutedText}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        title="Remove from queue"
                        className={`p-1.5 rounded-lg hover:text-red-400 hover:bg-red-500/10 transition ${mutedText}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* HISTORY TAB */}
      {tab === 'history' && (
        <div className="p-2.5 max-h-[460px] overflow-y-auto space-y-2">
          {history.length === 0 ? (
            <div className={`py-10 text-center text-xs ${mutedText}`}>
              No watch history yet. Local metadata (resume positions & watch
              time) is stored privately in your browser's IndexedDB.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-2 pb-1">
                <span className={`text-[11px] ${mutedText}`}>
                  Stored locally in IndexedDB • Zero cloud sync
                </span>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[11px] text-red-400 hover:underline"
                >
                  Clear History
                </button>
              </div>
              {history.map((rec) => {
                const pct =
                  rec.duration > 0
                    ? Math.min(100, Math.round((rec.lastPosition / rec.duration) * 100))
                    : 0;
                return (
                  <div
                    key={rec.key}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 ${
                      theme === 'dark'
                        ? 'bg-zinc-950/60 border-zinc-800/80'
                        : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-medium truncate">
                        {rec.name}
                      </p>
                      <div
                        className={`flex flex-wrap items-center gap-2 text-[11px] mt-0.5 ${mutedText}`}
                      >
                        <span>{formatBytes(rec.size)}</span>
                        <span>
                          • Resume: {formatTime(rec.lastPosition)} /{' '}
                          {formatTime(rec.duration)} ({pct}%)
                        </span>
                        <span>
                          • Watched: {formatTime(rec.totalWatchSeconds)}
                        </span>
                      </div>
                      <div className="w-full h-1 rounded-full bg-zinc-700/40 mt-1.5 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-red-600 rounded-full"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRelinkHistoryItem(rec)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-red-600/15 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/30 text-xs font-semibold transition flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3" />
                      <span>Resume</span>
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPONENT: KeyboardShortcutsHelp Modal
// ============================================================================

interface KeyboardShortcutsHelpProps {
  theme: ThemeMode;
  shortcuts: ShortcutMap;
  seekStep: number;
  doubleTapStep: number;
  onClose: () => void;
}

const KeyboardShortcutsHelp: React.FC<KeyboardShortcutsHelpProps> = ({
  theme,
  shortcuts,
  seekStep,
  doubleTapStep,
  onClose,
}) => {
  const groups = [
    {
      title: 'Playback & Navigation',
      items: [
        {
          label: 'Play / Pause',
          keys: [
            formatKeyDisplay(shortcuts.playPause),
            formatKeyDisplay(shortcuts.playPauseAlt),
          ],
        },
        {
          label: `Rewind ${seekStep}s / Forward ${seekStep}s`,
          keys: [
            formatKeyDisplay(shortcuts.seekBack),
            formatKeyDisplay(shortcuts.seekForward),
          ],
        },
        {
          label: `Jump Back ${doubleTapStep}s / Forward ${doubleTapStep}s`,
          keys: [
            formatKeyDisplay(shortcuts.jumpBack),
            formatKeyDisplay(shortcuts.jumpForward),
          ],
        },
        {
          label: 'Jump to 0% – 90% of video',
          keys: ['0', '9'],
        },
        {
          label: 'Previous / Next Frame (paused)',
          keys: [
            formatKeyDisplay(shortcuts.prevFrame),
            formatKeyDisplay(shortcuts.nextFrame),
          ],
        },
      ],
    },
    {
      title: 'Speed & Audio',
      items: [
        {
          label: 'Decrease / Increase Speed',
          keys: [
            `Shift + ${formatKeyDisplay(shortcuts.speedDown)}`,
            `Shift + ${formatKeyDisplay(shortcuts.speedUp)}`,
          ],
        },
        {
          label: 'Reset Speed to 1x',
          keys: [formatKeyDisplay(shortcuts.speedReset)],
        },
        {
          label: 'Hold for Temporary 2x Speed',
          keys: [`Hold ${formatKeyDisplay(shortcuts.hold2x)}`],
        },
        {
          label: 'Volume Up / Down (+5% / -5%)',
          keys: [
            formatKeyDisplay(shortcuts.volUp),
            formatKeyDisplay(shortcuts.volDown),
          ],
        },
        {
          label: 'Mute / Unmute',
          keys: [formatKeyDisplay(shortcuts.mute)],
        },
      ],
    },
    {
      title: 'Display & Subtitles',
      items: [
        {
          label: 'Toggle Fullscreen',
          keys: [formatKeyDisplay(shortcuts.fullscreen)],
        },
        {
          label: 'Toggle Theater Mode',
          keys: [formatKeyDisplay(shortcuts.theater)],
        },
        {
          label: 'Toggle Picture-in-Picture',
          keys: [formatKeyDisplay(shortcuts.pip)],
        },
        {
          label: 'Toggle Subtitles (CC)',
          keys: [formatKeyDisplay(shortcuts.subtitles)],
        },
      ],
    },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl ${
          theme === 'dark'
            ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800/60">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold">Keyboard Shortcuts & Gestures</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800/60 text-zinc-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {groups.map((grp) => (
            <div key={grp.title} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-red-500">
                {grp.title}
              </h3>
              <div className="space-y-2">
                {grp.items.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span
                      className={
                        theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
                      }
                    >
                      {row.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {row.keys.map((k, i) => (
                        <kbd
                          key={i}
                          className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold border ${
                            theme === 'dark'
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                              : 'bg-zinc-100 border-zinc-300 text-zinc-800'
                          }`}
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Touch & Mouse Gestures Reference */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-red-500">
              Touch & Mouse Gestures
            </h3>
            <ul
              className={`space-y-1.5 text-xs ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              <li>• Double-click / tap left or right third: Seek ±{doubleTapStep}s</li>
              <li>• Mouse wheel over player: Adjust volume</li>
              <li>• Swipe vertically (left side): Video brightness filter</li>
              <li>• Swipe vertically (right side): Adjust volume</li>
              <li>• Swipe horizontally: Scrub timeline smoothly</li>
              <li>• Long-press right side: Temporary 2x speed</li>
              <li>• Long-press left side: 0.5x slow-mo or rewind</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENT: SettingsPanel Modal
// ============================================================================

interface SettingsPanelProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}

const SHORTCUT_LABELS: { key: keyof ShortcutMap; label: string }[] = [
  { key: 'playPause', label: 'Play / Pause (Primary)' },
  { key: 'playPauseAlt', label: 'Play / Pause (Alt)' },
  { key: 'seekBack', label: 'Step Rewind' },
  { key: 'seekForward', label: 'Step Forward' },
  { key: 'jumpBack', label: 'Jump Rewind (10s)' },
  { key: 'jumpForward', label: 'Jump Forward (10s)' },
  { key: 'volUp', label: 'Volume Up' },
  { key: 'volDown', label: 'Volume Down' },
  { key: 'mute', label: 'Mute / Unmute' },
  { key: 'fullscreen', label: 'Fullscreen' },
  { key: 'theater', label: 'Theater Mode' },
  { key: 'pip', label: 'Picture-in-Picture' },
  { key: 'subtitles', label: 'Toggle Subtitles' },
  { key: 'speedUp', label: 'Increase Speed' },
  { key: 'speedDown', label: 'Decrease Speed' },
  { key: 'speedReset', label: 'Reset Speed (1x)' },
  { key: 'prevFrame', label: 'Previous Frame' },
  { key: 'nextFrame', label: 'Next Frame' },
  { key: 'hold2x', label: 'Hold for 2x Speed' },
];

const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onUpdate,
  onReset,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<
    'playback' | 'controls' | 'shortcuts'
  >('playback');
  const [recordingKey, setRecordingKey] = useState<keyof ShortcutMap | null>(null);
  const [shortcutConflict, setShortcutConflict] = useState<string | null>(null);

  const handleShortcutCapture = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    field: keyof ShortcutMap
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setRecordingKey(null);
      setShortcutConflict(null);
      return;
    }
    const newKey = e.key;
    const conflictEntry = Object.entries(settings.shortcuts).find(
      ([k, v]) => k !== field && v.toLowerCase() === newKey.toLowerCase()
    );
    if (conflictEntry) {
      setShortcutConflict(
        `"${formatKeyDisplay(newKey)}" is already assigned to ${conflictEntry[0]}.`
      );
      return;
    }
    setShortcutConflict(null);
    onUpdate({
      shortcuts: {
        ...settings.shortcuts,
        [field]: newKey,
      },
    });
    setRecordingKey(null);
  };

  const isDark = settings.theme === 'dark';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark
            ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between ${
            isDark ? 'border-zinc-800' : 'border-zinc-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold">LocalTube Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`px-5 pt-3 border-b flex gap-2 ${
            isDark ? 'border-zinc-800 bg-zinc-950/40' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          {[
            { id: 'playback', label: 'Playback & Behavior' },
            { id: 'controls', label: 'Control Bar & Theme' },
            { id: 'shortcuts', label: 'Keyboard Shortcuts' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSection(t.id as any)}
              className={`pb-2.5 px-2 text-xs sm:text-sm font-semibold border-b-2 transition ${
                activeSection === t.id
                  ? 'border-red-500 text-red-500'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm flex-1">
          {activeSection === 'playback' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Default Playback Speed
                  </label>
                  <select
                    value={settings.defaultSpeed}
                    onChange={(e) =>
                      onUpdate({ defaultSpeed: parseFloat(e.target.value) })
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-white'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    }`}
                  >
                    {SPEED_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}x
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Default Volume ({Math.round(settings.defaultVolume * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.defaultVolume}
                    onChange={(e) =>
                      onUpdate({ defaultVolume: parseFloat(e.target.value) })
                    }
                    className="w-full mt-2 accent-red-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Arrow Key Seek Step (seconds)
                  </label>
                  <select
                    value={settings.seekStep}
                    onChange={(e) =>
                      onUpdate({ seekStep: parseInt(e.target.value, 10) })
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-white'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    }`}
                  >
                    {[2, 5, 10, 15, 30].map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} seconds
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Double-Tap / J & L Jump Duration
                  </label>
                  <select
                    value={settings.doubleTapStep}
                    onChange={(e) =>
                      onUpdate({ doubleTapStep: parseInt(e.target.value, 10) })
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-white'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    }`}
                  >
                    {[5, 10, 15, 20, 30, 60].map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} seconds
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Controls Auto-Hide Delay
                  </label>
                  <select
                    value={settings.autoHideDelay}
                    onChange={(e) =>
                      onUpdate({ autoHideDelay: parseInt(e.target.value, 10) })
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-white'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    }`}
                  >
                    <option value={1500}>1.5 seconds</option>
                    <option value={2500}>2.5 seconds</option>
                    <option value={4000}>4 seconds</option>
                    <option value={6000}>6 seconds</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                    Mobile Long-Press Left Side Action
                  </label>
                  <select
                    value={settings.longPressLeftAction}
                    onChange={(e) =>
                      onUpdate({
                        longPressLeftAction: e.target.value as LongPressLeftAction,
                      })
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-white'
                        : 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    }`}
                  >
                    <option value="slowmo">0.5x Slow Motion while holding</option>
                    <option value="rewind">Continuous Rewind while holding</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-zinc-800/60">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-medium">Autoplay Next Video</div>
                    <div className="text-xs text-zinc-400">
                      Automatically advance through your playlist queue
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoplayNext}
                    onChange={(e) =>
                      onUpdate({ autoplayNext: e.target.checked })
                    }
                    className="w-4 h-4 accent-red-600"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-medium">Remember Playback Position</div>
                    <div className="text-xs text-zinc-400">
                      Save timestamps locally in IndexedDB to resume later
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.rememberPosition}
                    onChange={(e) =>
                      onUpdate({ rememberPosition: e.target.checked })
                    }
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
              </div>
            </>
          )}

          {activeSection === 'controls' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-2">
                  Appearance Theme
                </label>
                <div className="flex gap-3">
                  {(['dark', 'light'] as ThemeMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdate({ theme: m })}
                      className={`flex-1 py-2.5 px-4 rounded-xl border font-medium capitalize flex items-center justify-center gap-2 transition ${
                        settings.theme === m
                          ? 'border-red-500 bg-red-600/15 text-red-400'
                          : isDark
                          ? 'border-zinc-800 bg-zinc-950 text-zinc-300'
                          : 'border-zinc-300 bg-zinc-50 text-zinc-700'
                      }`}
                    >
                      {m === 'dark' ? (
                        <Moon className="w-4 h-4" />
                      ) : (
                        <Sun className="w-4 h-4" />
                      )}
                      <span>{m} Mode</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-2">
                  Visible Player Control Bar Buttons
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      ['skipButtons', 'Previous / Next Video'],
                      ['stepSeekButtons', 'Step Back / Forward Buttons'],
                      ['volume', 'Volume Slider'],
                      ['subtitles', 'Subtitles (CC) Menu'],
                      ['speed', 'Playback Speed Selector'],
                      ['audioTracks', 'Audio Track Selector'],
                      ['screenshot', 'Frame Screenshot Button'],
                      ['sleepTimer', 'Sleep Timer'],
                      ['theater', 'Theater Mode'],
                      ['pip', 'Picture-in-Picture'],
                      ['fullscreen', 'Fullscreen Button'],
                    ] as [keyof ControlVisibility, string][]
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer text-xs ${
                        isDark
                          ? 'bg-zinc-950/60 border-zinc-800'
                          : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={settings.controlVisibility[key]}
                        onChange={(e) =>
                          onUpdate({
                            controlVisibility: {
                              ...settings.controlVisibility,
                              [key]: e.target.checked,
                            },
                          })
                        }
                        className="w-4 h-4 accent-red-600"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'shortcuts' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400">
                Click any key button below and press the new key you want to
                bind. Press <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded">Esc</kbd> to cancel.
              </p>

              {shortcutConflict && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs">
                  {shortcutConflict}
                </div>
              )}

              <div className="space-y-1.5">
                {SHORTCUT_LABELS.map(({ key, label }) => {
                  const isRec = recordingKey === key;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                        isDark
                          ? 'bg-zinc-950/60 border-zinc-800'
                          : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <span>{label}</span>
                      <button
                        type="button"
                        data-recording-shortcut={isRec ? 'true' : 'false'}
                        onClick={() => {
                          setShortcutConflict(null);
                          setRecordingKey(isRec ? null : key);
                        }}
                        onKeyDown={(e) => {
                          if (isRec) handleShortcutCapture(e, key);
                        }}
                        className={`px-3 py-1 rounded-lg font-mono font-semibold border transition min-w-[84px] text-center ${
                          isRec
                            ? 'bg-red-600 text-white border-red-500 animate-pulse'
                            : isDark
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:border-zinc-500'
                            : 'bg-white border-zinc-300 text-zinc-800 hover:border-zinc-400'
                        }`}
                      >
                        {isRec
                          ? 'Press key...'
                          : formatKeyDisplay(settings.shortcuts[key])}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3.5 border-t flex items-center justify-between ${
            isDark ? 'border-zinc-800 bg-zinc-950/50' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-red-400 hover:text-red-300 transition"
          >
            Reset All Settings to Default
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APPLICATION: App
// ============================================================================

export function App() {
  // Load persisted settings from localStorage
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          subtitleStyle: {
            ...DEFAULT_SETTINGS.subtitleStyle,
            ...(parsed.subtitleStyle || {}),
          },
          shortcuts: {
            ...DEFAULT_SETTINGS.shortcuts,
            ...(parsed.shortcuts || {}),
          },
          controlVisibility: {
            ...DEFAULT_SETTINGS.controlVisibility,
            ...(parsed.controlVisibility || {}),
          },
        };
      }
    } catch {
      // Use defaults
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  // Playlist & Playback State
  const [queue, setQueue] = useState<VideoQueueItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isTheater, setIsTheater] = useState(false);
  const [showPlaylistPanel, setShowPlaylistPanel] = useState(true);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [globalDragOver, setGlobalDragOver] = useState(false);

  // Subtitles State
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [subtitleFileName, setSubtitleFileName] = useState<string | null>(null);

  // Watch History & Session Stats
  const [history, setHistory] = useState<WatchHistoryRecord[]>([]);
  const [sessionWatchSeconds, setSessionWatchSeconds] = useState(0);

  // Sleep Timer State
  const [sleepEndTimestamp, setSleepEndTimestamp] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  // Keep track of all created Object URLs so every single one is revoked on cleanup
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const externalPlayerActionsRef = useRef<{
    triggerHud: (hud: Omit<GestureHUDState, 'key'>) => void;
    videoElement: () => HTMLVideoElement | null;
  } | null>(null);

  const relinkTargetRef = useRef<{
    queueItemId?: string;
    historyRecord?: WatchHistoryRecord;
  } | null>(null);
  const relinkFileInputRef = useRef<HTMLInputElement>(null);

  const currentItem =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Hydrate persisted metadata (watch history & playlist metadata) from IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [savedHistory, savedPlaylist] = await Promise.all([
        dbGetAllHistory(),
        dbLoadPlaylistItems(),
      ]);
      if (!mounted) return;
      setHistory(savedHistory);
      if (savedPlaylist.length > 0) {
        // Attach saved resume timestamps
        const historyMap = new Map(savedHistory.map((h) => [h.key, h]));
        const hydrated = savedPlaylist.map((item) => {
          const rec = historyMap.get(getFileSignature(item));
          return rec ? { ...item, savedPosition: rec.lastPosition } : item;
        });
        setQueue(hydrated);
      }
    })();

    return () => {
      mounted = false;
      // Revoke all remaining Object URLs on unmount
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear();
    };
  }, []);

  // Persist playlist metadata changes to IndexedDB
  useEffect(() => {
    dbSavePlaylistItems(queue);
  }, [queue]);

  // Sleep timer countdown ticker
  useEffect(() => {
    if (!sleepEndTimestamp) {
      setSleepMinutesLeft(null);
      return;
    }
    const tick = () => {
      const remainingMs = sleepEndTimestamp - Date.now();
      if (remainingMs <= 0) {
        setSleepEndTimestamp(null);
        setSleepMinutesLeft(null);
        const v = externalPlayerActionsRef.current?.videoElement();
        if (v && !v.paused) {
          v.pause();
        }
        externalPlayerActionsRef.current?.triggerHud({
          type: 'toast',
          label: 'Sleep Timer Paused Video',
        });
      } else {
        setSleepMinutesLeft(Math.ceil(remainingMs / 60000));
      }
    };
    tick();
    const id = window.setInterval(tick, 5000);
    return () => window.clearInterval(id);
  }, [sleepEndTimestamp]);

  const handleSetSleepTimer = useCallback((minutes: number | null) => {
    if (minutes === null) {
      setSleepEndTimestamp(null);
      setSleepMinutesLeft(null);
    } else {
      setSleepEndTimestamp(Date.now() + minutes * 60 * 1000);
      setSleepMinutesLeft(minutes);
    }
  }, []);

  // Subtitle file loader
  const handleLoadSubtitleFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseSubtitles(text);
      if (parsed.length === 0) {
        externalPlayerActionsRef.current?.triggerHud({
          type: 'toast',
          label: 'No Valid Cues Found',
          sublabel: 'Check .SRT or .VTT formatting',
        });
        return;
      }
      setCues(parsed);
      setSubtitleFileName(file.name);
      setSubtitlesEnabled(true);
      externalPlayerActionsRef.current?.triggerHud({
        type: 'toast',
        label: 'Subtitles Loaded',
        sublabel: `${parsed.length} cues from ${file.name}`,
      });
    } catch {
      // Ignore invalid read
    }
  }, []);

  // Import selected or dropped local files (supports both videos and .srt/.vtt subtitles)
  const handleFilesSelected = useCallback(
    async (files: File[], handles?: any[]) => {
      const videoFiles: { file: File; handle?: any }[] = [];
      const subtitleFiles: File[] = [];

      files.forEach((f, idx) => {
        const lower = f.name.toLowerCase();
        if (lower.endsWith('.srt') || lower.endsWith('.vtt')) {
          subtitleFiles.push(f);
        } else if (
          f.type.startsWith('video/') ||
          /\.(mp4|webm|ogg|ogv|mov|m4v|mkv|avi|3gp)$/i.test(lower)
        ) {
          videoFiles.push({ file: f, handle: handles?.[idx] });
        }
      });

      if (subtitleFiles.length > 0) {
        handleLoadSubtitleFile(subtitleFiles[0]);
      }

      if (videoFiles.length === 0) return;

      const historyRecords = await dbGetAllHistory();
      const historyMap = new Map(historyRecords.map((h) => [h.key, h]));

      const newItems: VideoQueueItem[] = videoFiles.map(({ file, handle }) => {
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.add(url);
        const sig = getFileSignature(file);
        const prevRec = historyMap.get(sig);

        return {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'video/unknown',
          lastModified: file.lastModified,
          file,
          objectUrl: url,
          fileHandle: handle,
          unavailable: false,
          savedPosition: prevRec?.lastPosition,
          addedAt: Date.now(),
        };
      });

      setQueue((prev) => {
        const updated = [...prev];
        let firstPlayableIdx = -1;

        for (const item of newItems) {
          // If an unavailable placeholder with same signature exists, replace it cleanly
          const existingIdx = updated.findIndex(
            (q) =>
              !q.objectUrl &&
              q.name === item.name &&
              q.size === item.size
          );
          if (existingIdx !== -1) {
            updated[existingIdx] = item;
            if (firstPlayableIdx === -1) firstPlayableIdx = existingIdx;
          } else {
            updated.push(item);
            if (firstPlayableIdx === -1) firstPlayableIdx = updated.length - 1;
          }
        }

        // Start playing immediately if nothing is actively playing
        if (
          currentIndex === -1 ||
          !prev[currentIndex] ||
          !prev[currentIndex].objectUrl
        ) {
          setCurrentIndex(firstPlayableIdx);
        }
        return updated;
      });
    },
    [currentIndex, handleLoadSubtitleFile]
  );

  // Re-link a restored item via FileSystemFileHandle permission or file picker
  const handleRelinkItem = useCallback(async (item: VideoQueueItem) => {
    if (item.fileHandle && typeof item.fileHandle.requestPermission === 'function') {
      try {
        const perm = await item.fileHandle.requestPermission({ mode: 'read' });
        if (perm === 'granted') {
          const file: File = await item.fileHandle.getFile();
          const url = URL.createObjectURL(file);
          objectUrlsRef.current.add(url);
          setQueue((prev) =>
            prev.map((q) =>
              q.id === item.id
                ? { ...q, file, objectUrl: url, unavailable: false }
                : q
            )
          );
          return;
        }
      } catch {
        // Fallback to manual file picker
      }
    }
    relinkTargetRef.current = { queueItemId: item.id };
    relinkFileInputRef.current?.click();
  }, []);

  const handleRelinkHistoryItem = useCallback(
    async (rec: WatchHistoryRecord) => {
      if (rec.fileHandle && typeof rec.fileHandle.requestPermission === 'function') {
        try {
          const perm = await rec.fileHandle.requestPermission({ mode: 'read' });
          if (perm === 'granted') {
            const file: File = await rec.fileHandle.getFile();
            handleFilesSelected([file], [rec.fileHandle]);
            return;
          }
        } catch {
          // Fallback to manual picker
        }
      }
      relinkTargetRef.current = { historyRecord: rec };
      relinkFileInputRef.current?.click();
    },
    [handleFilesSelected]
  );

  const onRelinkInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const target = relinkTargetRef.current;
    relinkTargetRef.current = null;

    if (target?.queueItemId) {
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.add(url);
      setQueue((prev) =>
        prev.map((q) =>
          q.id === target.queueItemId
            ? {
                ...q,
                name: file.name,
                size: file.size,
                type: file.type || q.type,
                lastModified: file.lastModified,
                file,
                objectUrl: url,
                unavailable: false,
              }
            : q
        )
      );
    } else {
      handleFilesSelected([file]);
    }
  };

  // Queue Manipulation (always revoking object URLs on removal/clear)
  const handleRemoveItem = useCallback(
    (id: string) => {
      setQueue((prev) => {
        const idx = prev.findIndex((i) => i.id === id);
        if (idx === -1) return prev;
        const target = prev[idx];
        if (target.objectUrl) {
          URL.revokeObjectURL(target.objectUrl);
          objectUrlsRef.current.delete(target.objectUrl);
        }
        const next = prev.filter((i) => i.id !== id);
        if (next.length === 0) {
          setCurrentIndex(-1);
        } else if (idx < currentIndex) {
          setCurrentIndex((c) => Math.max(0, c - 1));
        } else if (idx === currentIndex) {
          setCurrentIndex((c) => Math.min(next.length - 1, c));
        }
        return next;
      });
    },
    [currentIndex]
  );

  const handleClearQueue = useCallback(() => {
    queue.forEach((item) => {
      if (item.objectUrl) {
        URL.revokeObjectURL(item.objectUrl);
        objectUrlsRef.current.delete(item.objectUrl);
      }
    });
    setQueue([]);
    setCurrentIndex(-1);
  }, [queue]);

  const handleReorderQueue = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx) return;
      setQueue((prev) => {
        const updated = [...prev];
        const [moved] = updated.splice(fromIdx, 1);
        updated.splice(toIdx, 0, moved);
        return updated;
      });
      setCurrentIndex((curr) => {
        if (curr === fromIdx) return toIdx;
        if (fromIdx < curr && toIdx >= curr) return curr - 1;
        if (fromIdx > curr && toIdx <= curr) return curr + 1;
        return curr;
      });
    },
    []
  );

  // Next / Previous / Ended Logic
  const playNext = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let rand = currentIndex;
      while (rand === currentIndex) {
        rand = Math.floor(Math.random() * queue.length);
      }
      setCurrentIndex(rand);
      return;
    }
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(currentIndex + 1);
    } else if (repeatMode === 'all') {
      setCurrentIndex(0);
    }
  }, [queue.length, shuffle, currentIndex, repeatMode]);

  const playPrev = useCallback(() => {
    if (queue.length === 0) return;
    const v = externalPlayerActionsRef.current?.videoElement();
    if (v && v.currentTime > 3) {
      v.currentTime = 0;
      return;
    }
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else if (repeatMode === 'all') {
      setCurrentIndex(queue.length - 1);
    }
  }, [queue.length, currentIndex, repeatMode]);

  const handleVideoEnded = useCallback(() => {
    if (repeatMode === 'one') {
      const v = externalPlayerActionsRef.current?.videoElement();
      if (v) {
        v.currentTime = 0;
        v.play().catch(() => {});
      }
      return;
    }
    if (settings.autoplayNext) {
      playNext();
    }
  }, [repeatMode, settings.autoplayNext, playNext]);

  // Metadata & Watch Statistics Persistence
  const handleMetadataLoaded = useCallback(
    (meta: { duration: number; width: number; height: number }) => {
      if (!currentItem) return;
      setQueue((prev) =>
        prev.map((q) =>
          q.id === currentItem.id
            ? {
                ...q,
                duration: meta.duration,
                width: meta.width,
                height: meta.height,
              }
            : q
        )
      );
    },
    [currentItem]
  );

  const lastDbSaveRef = useRef<number>(0);

  const handleWatchTick = useCallback(
    async (currentTime: number, deltaSeconds: number) => {
      setSessionWatchSeconds((s) => s + deltaSeconds);
      if (!currentItem) return;

      const now = Date.now();
      if (now - lastDbSaveRef.current < 3000) return;
      lastDbSaveRef.current = now;

      const sig = getFileSignature(currentItem);
      const existing = await dbGetHistory(sig);
      const record: WatchHistoryRecord = {
        key: sig,
        name: currentItem.name,
        size: currentItem.size,
        type: currentItem.type,
        lastModified: currentItem.lastModified,
        duration: currentItem.duration || existing?.duration || 0,
        lastPosition: currentTime,
        totalWatchSeconds: (existing?.totalWatchSeconds || 0) + 3,
        lastWatchedAt: now,
        width: currentItem.width || existing?.width,
        height: currentItem.height || existing?.height,
        fileHandle: currentItem.fileHandle || existing?.fileHandle,
      };
      await dbPutHistory(record);
      setHistory((prev) => {
        const filtered = prev.filter((h) => h.key !== sig);
        return [record, ...filtered].slice(0, 40);
      });
    },
    [currentItem]
  );

  // Global Window Drag-and-Drop Overlay
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter++;
        setGlobalDragOver(true);
      }
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setGlobalDragOver(false);
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
      }
    };
    const onDrop = (e: DragEvent) => {
      dragCounter = 0;
      setGlobalDragOver(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        handleFilesSelected(Array.from(e.dataTransfer.files));
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFilesSelected]);

  const isDark = settings.theme === 'dark';

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        isDark ? 'bg-[#0b0b0d] text-zinc-100' : 'bg-zinc-100 text-zinc-900'
      }`}
    >
      {/* Hidden input for re-linking missing files */}
      <input
        ref={relinkFileInputRef}
        type="file"
        accept="video/*,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi"
        className="hidden"
        onChange={onRelinkInputChange}
      />

      {/* Full-Screen Drag & Drop Overlay */}
      {globalDragOver && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm border-4 border-dashed border-red-500 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <Upload className="w-14 h-14 text-red-500 mb-3 animate-bounce" />
          <h2 className="text-2xl font-bold text-white mb-1">
            Drop Videos or Subtitles to Play Locally
          </h2>
          <p className="text-sm text-zinc-300">
            Your videos stay on your device. Nothing is uploaded.
          </p>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TOP NAVIGATION BAR                                                   */}
      {/* ==================================================================== */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md ${
          isDark
            ? 'bg-[#0f0f12]/90 border-zinc-800/80'
            : 'bg-white/90 border-zinc-200'
        }`}
      >
        <div className="max-w-[1600px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shadow-md shadow-red-600/30">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-white fill-current"
                aria-hidden="true"
              >
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight">
                  Local<span className="text-red-500">Tube</span>
                </span>
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    isDark
                      ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  100% Offline & Local
                </span>
              </div>
            </div>
          </div>

          {/* Right Navigation Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <VideoUploader
              theme={settings.theme}
              onFilesSelected={handleFilesSelected}
              compact
            />

            <button
              type="button"
              onClick={() => setShowPlaylistPanel((p) => !p)}
              title="Toggle Playlist Panel"
              className={`relative px-3 py-2 rounded-full text-xs sm:text-sm font-medium flex items-center gap-1.5 border transition ${
                showPlaylistPanel
                  ? isDark
                    ? 'bg-zinc-800 border-zinc-700 text-white'
                    : 'bg-zinc-200 border-zinc-300 text-zinc-900'
                  : isDark
                  ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800/60'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <ListVideo className="w-4 h-4 text-red-500" />
              <span className="hidden sm:inline">Playlist</span>
              {queue.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold">
                  {queue.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              title="Keyboard Shortcuts & Gestures"
              aria-label="Keyboard Shortcuts"
              className={`p-2 rounded-full border transition ${
                isDark
                  ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              title="Settings"
              aria-label="Settings"
              className={`p-2 rounded-full border transition ${
                isDark
                  ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: isDark ? 'light' : 'dark' })
              }
              title={`Switch to ${isDark ? 'Light' : 'Dark'} Theme`}
              aria-label="Toggle Theme"
              className={`p-2 rounded-full border transition ${
                isDark
                  ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* MAIN WORKSPACE: PLAYER + METADATA + PLAYLIST                         */}
      {/* ==================================================================== */}
      <main
        className={`mx-auto transition-all ${
          isTheater ? 'max-w-full px-0 sm:px-4 pt-2 pb-10' : 'max-w-[1600px] px-3 sm:px-6 py-4 sm:py-6'
        }`}
      >
        <div
          className={`grid gap-5 ${
            isTheater || !showPlaylistPanel
              ? 'grid-cols-1'
              : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* Left / Main Video Column */}
          <div
            className={
              isTheater || !showPlaylistPanel
                ? 'w-full'
                : 'lg:col-span-8 xl:col-span-9'
            }
          >
            {currentItem ? (
              <VideoPlayer
                currentItem={currentItem}
                settings={settings}
                isTheater={isTheater}
                hasPrev={currentIndex > 0 || repeatMode === 'all'}
                hasNext={
                  currentIndex + 1 < queue.length ||
                  repeatMode === 'all' ||
                  (shuffle && queue.length > 1)
                }
                cues={cues}
                subtitlesEnabled={subtitlesEnabled}
                subtitleFileName={subtitleFileName}
                sleepMinutesLeft={sleepMinutesLeft}
                onToggleTheater={() => setIsTheater((t) => !t)}
                onPrev={playPrev}
                onNext={playNext}
                onVideoEnded={handleVideoEnded}
                onMetadataLoaded={handleMetadataLoaded}
                onWatchTick={handleWatchTick}
                onLoadSubtitleFile={handleLoadSubtitleFile}
                onToggleSubtitles={() => setSubtitlesEnabled((s) => !s)}
                onClearSubtitles={() => {
                  setCues([]);
                  setSubtitleFileName(null);
                }}
                onUpdateSubtitleStyle={(patch) =>
                  updateSettings({
                    subtitleStyle: { ...settings.subtitleStyle, ...patch },
                  })
                }
                onSetSleepTimer={handleSetSleepTimer}
                onRelinkItem={handleRelinkItem}
                onUpdateSettings={updateSettings}
                onRegisterExternalActions={(actions) => {
                  externalPlayerActionsRef.current = actions;
                }}
              />
            ) : (
              <VideoUploader
                theme={settings.theme}
                onFilesSelected={handleFilesSelected}
              />
            )}

            {/* Video Title, Technical Specs, Watch Stats & Privacy Assurance */}
            <div
              className={`mt-4 rounded-2xl border p-4 sm:p-5 ${
                isDark
                  ? 'bg-zinc-900/80 border-zinc-800/90'
                  : 'bg-white border-zinc-200 shadow-xs'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-base sm:text-xl font-bold break-words">
                    {currentItem ? currentItem.name : 'No Video Loaded'}
                  </h1>

                  {/* Technical Metadata Pills */}
                  <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                    {currentItem && (
                      <>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-mono ${
                            isDark
                              ? 'bg-zinc-800 text-zinc-200'
                              : 'bg-zinc-100 text-zinc-800'
                          }`}
                        >
                          {formatBytes(currentItem.size)}
                        </span>
                        {currentItem.width && currentItem.height ? (
                          <span
                            className={`px-2.5 py-1 rounded-lg font-mono ${
                              isDark
                                ? 'bg-zinc-800 text-zinc-200'
                                : 'bg-zinc-100 text-zinc-800'
                            }`}
                          >
                            {currentItem.width}×{currentItem.height}
                            {currentItem.height >= 2160
                              ? ' (4K)'
                              : currentItem.height >= 1080
                              ? ' (1080p)'
                              : currentItem.height >= 720
                              ? ' (720p)'
                              : ''}
                          </span>
                        ) : null}
                        {currentItem.type && (
                          <span
                            className={`px-2.5 py-1 rounded-lg font-mono ${
                              isDark
                                ? 'bg-zinc-800 text-zinc-300'
                                : 'bg-zinc-100 text-zinc-700'
                            }`}
                          >
                            {currentItem.type}
                          </span>
                        )}
                      </>
                    )}

                    <span
                      className={`px-2.5 py-1 rounded-lg font-mono flex items-center gap-1 ${
                        isDark
                          ? 'bg-zinc-800/80 text-zinc-300'
                          : 'bg-zinc-100 text-zinc-700'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-red-500" />
                      Session Watch: {formatTime(sessionWatchSeconds)}
                    </span>
                  </div>
                </div>

                {/* Prominent Privacy Guarantee Badge */}
                <div
                  className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs ${
                    isDark
                      ? 'bg-emerald-950/35 border-emerald-800/50 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Your videos stay on your device. Nothing is uploaded.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right / Bottom Playlist & Recently Played Column */}
          {showPlaylistPanel && (
            <div
              className={
                isTheater
                  ? 'w-full max-w-5xl mx-auto mt-2'
                  : 'lg:col-span-4 xl:col-span-3'
              }
            >
              <Playlist
                theme={settings.theme}
                queue={queue}
                currentIndex={currentIndex}
                shuffle={shuffle}
                repeatMode={repeatMode}
                autoplayNext={settings.autoplayNext}
                history={history}
                onSelectIndex={(idx) => {
                  const target = queue[idx];
                  setCurrentIndex(idx);
                  if (target && !target.objectUrl) {
                    handleRelinkItem(target);
                  }
                }}
                onRemoveItem={handleRemoveItem}
                onClearQueue={handleClearQueue}
                onReorder={handleReorderQueue}
                onToggleShuffle={() => setShuffle((s) => !s)}
                onCycleRepeat={() =>
                  setRepeatMode((r) =>
                    r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'
                  )
                }
                onToggleAutoplay={() =>
                  updateSettings({ autoplayNext: !settings.autoplayNext })
                }
                onAddFiles={(files) => handleFilesSelected(files)}
                onRelinkItem={handleRelinkItem}
                onRelinkHistoryItem={handleRelinkHistoryItem}
                onClearHistory={async () => {
                  await dbClearHistory();
                  setHistory([]);
                }}
              />
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {showShortcutsModal && (
        <KeyboardShortcutsHelp
          theme={settings.theme}
          shortcuts={settings.shortcuts}
          seekStep={settings.seekStep}
          doubleTapStep={settings.doubleTapStep}
          onClose={() => setShowShortcutsModal(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsPanel
          settings={settings}
          onUpdate={updateSettings}
          onReset={resetSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}

export default App;