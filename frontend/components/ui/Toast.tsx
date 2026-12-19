'use client';

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
  duration?: number;
}

export interface ToastOptions {
  title?: string;
  duration?: number;
  playSound?: boolean;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType, options?: ToastOptions) => void;
  show: (message: string, type?: ToastType, options?: ToastOptions) => void;
  success: (message: string, titleOrOptions?: string | ToastOptions) => void;
  error: (message: string, titleOrOptions?: string | ToastOptions) => void;
  info: (message: string, titleOrOptions?: string | ToastOptions) => void;
  warning: (message: string, titleOrOptions?: string | ToastOptions) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

// =========================================================================
// PURE WEB AUDIO SYNTHESIZER (Luxury Haptic Audio Cues - Zero External Files)
// =========================================================================
function playLuxuryChime(type: ToastType = 'info') {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    if (type === 'success') {
      // High-end Apple-style dual crystalline chime (E5 -> B5 arpeggio)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now); // E5
      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.34);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(987.77, now + 0.08); // B5
      gain2.gain.setValueAtTime(0.0001, now + 0.07);
      gain2.gain.exponentialRampToValueAtTime(0.18, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.55);
    } else if (type === 'error') {
      // Soft damped warning thud
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'warning') {
      // Warm alert tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.07);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.13, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      // Crystalline water-drop ping (G5)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(783.99, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  } catch {
    // Failsafe: gracefully ignore if browser audio autoplay prevents playback
  }
}

// =========================================================================
// INDIVIDUAL LIQUID-GLASS TOAST CARD
// =========================================================================
function GlassToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const duration = toast.duration || 4200;
  const startTimeRef = useRef<number>(Date.now());
  const remainingRef = useRef<number>(duration);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (!isPaused) {
      startTimeRef.current = Date.now();
      interval = setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        const currentRemaining = Math.max(0, remainingRef.current - elapsed);
        setProgress((currentRemaining / duration) * 100);

        if (currentRemaining <= 0) {
          clearInterval(interval);
          onDismiss(toast.id);
        }
      }, 25);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (!isPaused) {
        remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startTimeRef.current));
      }
    };
  }, [isPaused, duration, onDismiss, toast.id]);

  // Status-specific badges and gradients
  const typeConfig = {
    success: {
      badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
      glow: 'shadow-[0_0_20px_rgba(16,185,129,0.22)]',
      progress: 'from-emerald-500 to-teal-400',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      titleFallback: 'Success',
    },
    error: {
      badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25',
      glow: 'shadow-[0_0_20px_rgba(244,63,94,0.22)]',
      progress: 'from-rose-500 to-red-400',
      icon: <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
      titleFallback: 'Error',
    },
    warning: {
      badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
      glow: 'shadow-[0_0_20px_rgba(245,158,11,0.22)]',
      progress: 'from-amber-500 to-orange-400',
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
      titleFallback: 'Attention',
    },
    info: {
      badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
      glow: 'shadow-[0_0_20px_rgba(14,165,233,0.22)]',
      progress: 'from-sky-500 to-indigo-400',
      icon: <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
      titleFallback: 'Notice',
    },
  }[toast.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 28, scale: 0.9, filter: 'blur(10px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{
        opacity: 0,
        y: 12,
        scale: 0.93,
        filter: 'blur(8px)',
        transition: { duration: 0.2, ease: 'easeOut' },
      }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 28,
        mass: 0.75,
      }}
      drag="x"
      dragConstraints={{ left: 0, right: 120 }}
      dragElastic={0.4}
      onDragEnd={(_, info) => {
        if (info.offset.x > 80) {
          onDismiss(toast.id);
        }
      }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`pointer-events-auto relative overflow-hidden group select-none
        w-full max-w-[380px] p-3.5 sm:p-4 rounded-2xl sm:rounded-[22px]
        /* Advanced Liquid Glassmorphism matching image 2 */
        backdrop-blur-2xl backdrop-saturate-200
        bg-white/80 dark:bg-[#14151b]/80
        border border-white/70 dark:border-white/[0.12]
        shadow-[0_16px_40px_-8px_rgba(0,0,0,0.12),0_4px_16px_-2px_rgba(0,0,0,0.06),inset_0_1px_1px_rgba(255,255,255,0.9),inset_0_-1px_1px_rgba(0,0,0,0.03)]
        dark:shadow-[0_20px_50px_-10px_rgba(0,0,0,0.7),0_6px_20px_-3px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.18),inset_0_-1px_1px_rgba(0,0,0,0.4)]
        transition-shadow duration-300 hover:shadow-[0_20px_50px_-6px_rgba(0,0,0,0.18)]
      `}
    >
      {/* Specular gloss top sheen reflection */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 dark:from-white/[0.08] to-transparent pointer-events-none rounded-t-[22px]" />

      <div className="relative z-10 flex items-start gap-3">
        {/* Pulsing Frosted Glass Icon Badge */}
        <div
          className={`flex-shrink-0 w-8 h-8 rounded-full border flex items-center justify-center transition-transform group-hover:scale-105 ${typeConfig.badge} ${typeConfig.glow}`}
        >
          {typeConfig.icon}
        </div>

        {/* Content Body */}
        <div className="flex-1 min-w-0 pr-1 pt-0.5">
          {toast.title && (
            <p className="text-[13px] font-bold text-zinc-900 dark:text-white tracking-tight leading-tight mb-0.5">
              {toast.title}
            </p>
          )}
          <p className="text-xs sm:text-[13px] font-medium text-zinc-700 dark:text-zinc-200 leading-snug break-words">
            {toast.message}
          </p>
        </div>

        {/* Circular Glass Close Button */}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          title="Dismiss notification"
          className="flex-shrink-0 w-6 h-6 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.18] text-zinc-400 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-white flex items-center justify-center transition-all duration-150 active:scale-90"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Micro Progress Indicator (Countdown Bar) */}
      <div className="absolute bottom-0 inset-x-0 h-[2.5px] bg-black/[0.04] dark:bg-white/[0.06]">
        <div
          className={`h-full bg-gradient-to-r ${typeConfig.progress} transition-all ease-linear`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </motion.div>
  );
}

// =========================================================================
// CONTEXT PROVIDER & CONTAINER
// =========================================================================
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = 'info', options?: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      const duration = options?.duration || 4200;
      const title = options?.title;

      if (options?.playSound !== false) {
        playLuxuryChime(type);
      }

      setToasts((prev) => [
        ...prev,
        {
          id,
          type,
          message,
          title,
          duration,
        },
      ]);
    },
    [],
  );

  const success = useCallback(
    (message: string, titleOrOptions?: string | ToastOptions) => {
      const opts: ToastOptions =
        typeof titleOrOptions === 'string'
          ? { title: titleOrOptions }
          : titleOrOptions || {};
      toast(message, 'success', opts);
    },
    [toast],
  );

  const error = useCallback(
    (message: string, titleOrOptions?: string | ToastOptions) => {
      const opts: ToastOptions =
        typeof titleOrOptions === 'string'
          ? { title: titleOrOptions }
          : titleOrOptions || {};
      toast(message, 'error', opts);
    },
    [toast],
  );

  const info = useCallback(
    (message: string, titleOrOptions?: string | ToastOptions) => {
      const opts: ToastOptions =
        typeof titleOrOptions === 'string'
          ? { title: titleOrOptions }
          : titleOrOptions || {};
      toast(message, 'info', opts);
    },
    [toast],
  );

  const warning = useCallback(
    (message: string, titleOrOptions?: string | ToastOptions) => {
      const opts: ToastOptions =
        typeof titleOrOptions === 'string'
          ? { title: titleOrOptions }
          : titleOrOptions || {};
      toast(message, 'warning', opts);
    },
    [toast],
  );

  return (
    <ToastContext.Provider
      value={{
        toast,
        show: toast,
        success,
        error,
        info,
        warning,
      }}
    >
      {children}

      {/* Floating Pop-up Toast Container with Smooth Spring Layout */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[9999] flex flex-col-reverse items-end gap-3 pointer-events-none max-w-[calc(100vw-2.5rem)]"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <GlassToastCard key={t.id} toast={t} onDismiss={removeToast} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

// =========================================================================
// BACKWARD COMPATIBLE STANDALONE COMPONENT
// =========================================================================
export function Toast({
  message,
  type = 'info',
  onClose,
}: {
  message: string;
  type?: ToastType;
  onClose?: () => void;
}) {
  return (
    <div className="fixed bottom-5 right-5 z-[9999] pointer-events-none">
      <GlassToastCard
        toast={{
          id: 'static',
          type,
          message,
        }}
        onDismiss={() => onClose && onClose()}
      />
    </div>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
