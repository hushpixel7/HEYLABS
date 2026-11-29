import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

export type StudioView = 'studio' | 'gallery' | 'history' | 'guide';

interface TopBarProps {
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onOpenSignIn: () => void;
  onNewScript: () => void;
  takesCount: number;
}

const NAV_ITEMS: Array<{ id: StudioView; label: string }> = [
  { id: 'studio', label: 'Speech Studio' },
  { id: 'gallery', label: 'Voice Gallery' },
  { id: 'history', label: 'Take History' },
  { id: 'guide', label: 'Auto-Tag Guide' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  isSignedIn,
  isAdmin,
  onOpenAdmin,
  onOpenSignIn,
  onNewScript,
  takesCount,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('studio')}
          className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          HEY LABS
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 h-full"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative h-full inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'history' && takesCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    ({takesCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-950"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Desktop App Install + 1 primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Sign In
            </button>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              HEY LABS Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewScript}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              New Script
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-4 px-4 py-2 border-t border-zinc-100 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive
                  ? 'border-zinc-950 text-zinc-950'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {item.label}
              {item.id === 'history' && takesCount > 0 ? ` (${takesCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
