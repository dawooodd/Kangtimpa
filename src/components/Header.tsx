import React from 'react';
import { Settings } from 'lucide-react';

export type MainTab = 'check' | 'edit';

interface HeaderProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenDeveloperDrawer: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenDeveloperDrawer,
}) => {
  return (
    <header className="h-14 bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-800/80 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 sticky top-0 z-30 shrink-0 select-none">
      {/* Zone 1: Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('check')}
        className="text-base font-bold tracking-tight text-zinc-100 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md px-1 py-0.5"
      >
        Kangtimpa
      </button>

      {/* Zone 2: Primary 2-Tab Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="flex items-center bg-zinc-900 p-1 rounded-lg border border-zinc-800"
      >
        <div role="tablist" aria-label="Mode aplikasi" className="flex items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'check'}
            onClick={() => onSelectTab('check')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              activeTab === 'check'
                ? 'bg-zinc-800 text-zinc-50 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Cek Foto
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'edit'}
            onClick={() => onSelectTab('edit')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              activeTab === 'edit'
                ? 'bg-zinc-800 text-zinc-50 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Edit Meme
          </button>
        </div>
      </nav>

      {/* Zone 3: Developer Mode Trigger */}
      <div className="flex items-center justify-end shrink-0">
        <button
          type="button"
          onClick={onOpenDeveloperDrawer}
          aria-label="Mode Pengembang"
          title="Mode Pengembang"
          className="w-10 h-10 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
