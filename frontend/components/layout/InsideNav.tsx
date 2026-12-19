'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { activeNavHref, useNavGroups } from './Sidebar';
import { ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

export function InsideNav() {
  const pathname = usePathname();
  const groups = useNavGroups();
  const activeHref = activeNavHref(pathname);

  // Find which group the current route belongs to
  const currentGroup = groups.find((group) => group.items.some((sub) => sub.href === activeHref));

  // If on a page not in the 7 groups (or root dashboard with 1 item), don't show or show minimal
  if (!currentGroup || currentGroup.items.length <= 1) {
    return null;
  }

  const activeSubItem = currentGroup.items.find((sub) => sub.href === activeHref);

  return (
    <div className="w-full bg-white/85 dark:bg-[#121316]/85 backdrop-blur-md border-b border-black/[0.05] dark:border-white/[0.06] px-4 md:px-6 py-2.5 transition-all">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {/* Left: Group Identifier & Breadcrumb */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-bold tracking-tight text-zinc-700 dark:text-zinc-200 uppercase">
            {currentGroup.name}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {activeSubItem?.name || currentGroup.name}
          </span>
        </div>

        {/* Center / Right: Fast Sub-Navigation Pills (Inside Menu) */}
        <nav
          aria-label="Sub-navigation"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {currentGroup.items.map((sub, idx) => {
            const SubIcon = sub.icon;
            const isActive = sub.href === activeHref;

            return (
              <Link
                key={sub.href}
                href={sub.href}
                className={`group relative flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold select-none transition-colors flex-shrink-0 ${
                  isActive
                    ? 'text-white dark:text-zinc-950 font-bold'
                    : 'text-zinc-600 dark:text-zinc-400 bg-[#f4f5f8] dark:bg-zinc-850 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 border border-black/[0.04] dark:border-white/[0.06]'
                }`}
                title={`Switch to ${sub.name} (Shortcut: ${idx + 1})`}
              >
                {/* Fluid Spring Morphing Pill */}
                {isActive && (
                  <motion.div
                    layoutId="insideNavActivePill"
                    className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-white shadow-sm"
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 32,
                      mass: 0.8,
                    }}
                  />
                )}

                <SubIcon
                  className={`relative z-10 h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-white dark:text-zinc-950' : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                />
                <span className="relative z-10 truncate">{sub.name}</span>
                {isActive && (
                  <span className="relative z-10 h-1.5 w-1.5 rounded-full bg-[#FF5A36] shadow-sm ml-0.5" />
                )}
                {sub.badge && (
                  <span className="relative z-10 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-[#FF5A36] text-white">
                    {sub.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
