'use client';

import React, { useId } from 'react';
import { motion } from 'framer-motion';

export interface TabItem<T extends string | number = string> {
  id?: T;
  val?: T;
  value?: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

interface SegmentedTabsProps<T extends string | number = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (tabId: T) => void;
  layoutId?: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  playSound?: boolean;
  variant?: 'default' | 'accent' | 'subtle';
}

// Ultra-subtle, tactile haptic mechanical click via Web Audio API
function playTabClickSound() {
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
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // High frequency micro tactile pop (feels like mechanical micro-switch)
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1300, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.022);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.025);
  } catch {
    // Fail silently
  }
}

export function SegmentedTabs<T extends string | number = string>({
  tabs,
  activeTab,
  onChange,
  layoutId,
  size = 'sm',
  className = '',
  playSound = true,
  variant = 'default',
}: SegmentedTabsProps<T>) {
  const autoId = useId();
  const activeLayoutId = layoutId || `tab-pill-${autoId}`;

  const sizeClasses = {
    xs: 'text-[11px] px-2.5 py-1 gap-1',
    sm: 'text-xs px-3.5 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
  }[size];

  const handleTabClick = (val: T) => {
    if (val !== activeTab) {
      if (playSound) {
        playTabClickSound();
      }
      onChange(val);
    }
  };

  return (
    <div
      role="tablist"
      className={`inline-flex items-center p-1 rounded-full relative select-none
        /* Frosted Glass Container matching Finexy style */
        bg-[#f0f2f5]/90 dark:bg-zinc-800/80 backdrop-blur-xl
        border border-black/[0.06] dark:border-white/[0.08]
        shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]
        ${className}
      `}
    >
      {tabs.map((tab) => {
        const tabValue = (tab.id !== undefined ? tab.id : tab.val !== undefined ? tab.val : tab.value) as T;
        const isActive = activeTab === tabValue;

        return (
          <button
            key={String(tabValue)}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => handleTabClick(tabValue)}
            className={`relative ${sizeClasses} rounded-full font-bold transition-colors duration-200 inline-flex items-center justify-center whitespace-nowrap focus:outline-hidden ${
              isActive
                ? 'text-white dark:text-zinc-950 z-10'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white z-0'
            }`}
          >
            {/* Smooth Gliding Pill with Spring Physics & Specular Sheen */}
            {isActive && (
              <motion.div
                layoutId={activeLayoutId}
                transition={{
                  type: 'spring',
                  stiffness: 480,
                  damping: 32,
                  mass: 0.7,
                }}
                className={`absolute inset-0 rounded-full overflow-hidden ${
                  variant === 'accent'
                    ? 'bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white shadow-[0_3px_12px_rgba(255,90,54,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)]'
                    : 'bg-gradient-to-b from-zinc-900 to-zinc-950 text-white shadow-[0_3px_12px_rgba(0,0,0,0.22),inset_0_1px_1px_rgba(255,255,255,0.25)] dark:from-white dark:to-zinc-100 dark:text-zinc-950 dark:shadow-[0_3px_14px_rgba(255,255,255,0.2),inset_0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              >
                {/* Micro glossy specular top highlight */}
                <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 dark:from-white/40 to-transparent pointer-events-none rounded-t-full" />
              </motion.div>
            )}

            {/* Tab Content (Icon, Label, Badge) */}
            <span className="relative z-10 inline-flex items-center gap-1.5 transition-transform active:scale-95">
              {tab.icon && <span className="flex-shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full font-extrabold bg-black/15 dark:bg-white/20">
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
