import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, RotateCw, Volume2, X } from 'lucide-react';
import type { StoredTake } from '../lib/storage';
import { stripAudioTags } from '../lib/tags';
import { VoiceAvatar } from './VoiceAvatar';

interface AudioPlayerBarProps {
  take: StoredTake | null;
  autoPlaySignal: number;
  onClose: () => void;
  onPlaybackEnded?: () => void;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  take,
  autoPlaySignal,
  onClose,
  onPlaybackEnded,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [peaks, setPeaks] = useState<number[]>([]);

  const audioUrl = useMemo(() => {
    if (!take) return null;
    const blob = base64ToBlob(take.audioBase64, take.mimeType || 'audio/wav');
    return URL.createObjectURL(blob);
  }, [take]);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Decode real audio peaks for canvas waveform visualization
  useEffect(() => {
    if (!take) {
      setPeaks([]);
      return;
    }
    let cancelled = false;
    const computePeaks = async () => {
      try {
        const blob = base64ToBlob(take.audioBase64, take.mimeType || 'audio/wav');
        const arrayBuf = await blob.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (cancelled) {
          void ctx.close();
          return;
        }
        const channel = decoded.getChannelData(0);
        const barCount = 96;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const extracted: number[] = [];
        let maxPeak = 0.01;
        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          const start = i * blockSize;
          const end = Math.min(channel.length, start + blockSize);
          for (let j = start; j < end; j++) {
            const abs = Math.abs(channel[j]);
            if (abs > sum) sum = abs;
          }
          if (sum > maxPeak) maxPeak = sum;
          extracted.push(sum);
        }
        const normalized = extracted.map((v) => Math.max(0.08, v / maxPeak));
        setPeaks(normalized);
        setDuration(decoded.duration || take.durationSeconds);
        void ctx.close();
      } catch {
        // Fallback deterministic bars if AudioContext decode is blocked
        setPeaks(Array.from({ length: 72 }, (_, i) => 0.2 + ((i * 37) % 70) / 100));
        setDuration(take.durationSeconds || 0);
      }
    };
    void computePeaks();
    return () => {
      cancelled = true;
    };
  }, [take]);

  // Auto-play whenever a new take is selected/generated
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    setCurrentTime(0);
    setIsPlaying(false);
    audio.playbackRate = playbackRate;
    if (autoPlaySignal > 0) {
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [audioUrl, autoPlaySignal]);

  // Keep playbackRate synced
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Draw waveform on canvas whenever progress or peaks update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const count = peaks.length;
    const gap = 2;
    const barWidth = Math.max(2, (width - gap * (count - 1)) / count);

    for (let i = 0; i < count; i++) {
      const x = i * (barWidth + gap);
      const barH = Math.max(4, peaks[i] * (height - 8));
      const y = (height - barH) / 2;
      const barRatio = i / count;
      ctx.fillStyle = barRatio <= progress ? '#111827' : '#d4d4d8';
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, 1.5);
      ctx.fill();
    }
  }, [peaks, currentTime, duration]);

  if (!take || !audioUrl) return null;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const skip = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min(duration || audio.duration || 0, audio.currentTime + delta));
    audio.currentTime = target;
    setCurrentTime(target);
  };

  const handleCanvasSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = ratio * duration;
    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate as (typeof SPEED_OPTIONS)[number]);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
  };

  const voiceSlug = (take.voiceName || 'adam')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = audioUrl;
    const stamp = new Date(take.createdAt).toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `${voiceSlug || 'adam'}-${stamp}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const previewSnippet = stripAudioTags(take.taggedText).slice(0, 52);

  return (
    <aside
      aria-label="Audio playback transport"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 shadow-[0_-4px_20px_rgba(0,0,0,0.04)]"
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          onPlaybackEnded?.();
        }}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        {/* Left: Take metadata + transport controls */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => skip(-5)}
            aria-label="Rewind 5 seconds"
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-md text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-zinc-950 text-white hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => skip(5)}
            aria-label="Forward 5 seconds"
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-md text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <div className="hidden lg:flex items-center gap-2.5 min-w-0 max-w-[260px] pl-1">
            <VoiceAvatar
              voice={take.voiceId || 'adam'}
              sizeClass="w-9 h-9"
              roundedClass="rounded-md"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium text-zinc-900 truncate">
                {take.voiceName || 'Adam'} · {take.tonePreset}
              </span>
              <span className="text-xs text-zinc-500 truncate">{previewSnippet}</span>
            </div>
          </div>
        </div>

        {/* Center: Real Waveform Canvas + Timecode */}
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="text-xs font-mono tabular-nums text-zinc-500 shrink-0 w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <canvas
            ref={canvasRef}
            onClick={handleCanvasSeek}
            title="Click anywhere on waveform to seek"
            className="flex-1 h-10 cursor-pointer rounded"
          />
          <span className="text-xs font-mono tabular-nums text-zinc-500 shrink-0 w-10">
            {formatTime(duration || take.durationSeconds)}
          </span>
        </div>

        {/* Right: Speed, WAV Download, Close */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={cycleSpeed}
            title="Change playback speed"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5 text-zinc-500" />
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download audio file"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-zinc-900 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player"
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
