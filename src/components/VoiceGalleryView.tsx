import React, { useMemo, useState } from 'react';
import { Check, Loader2, Play, Search, Square } from 'lucide-react';
import {
  VOICES,
  VOICE_CATEGORIES,
  getVoiceById,
  type VoiceCategory,
  type VoiceDefinition,
} from '../lib/voices';
import { VoiceAvatar } from './VoiceAvatar';

interface VoiceGalleryViewProps {
  selectedVoiceId: string;
  loadingDemoVoiceId: string | null;
  playingDemoVoiceId: string | null;
  demoError: string | null;
  onListenDemo: (voice: VoiceDefinition) => void;
  onSelectVoiceForStudio: (voice: VoiceDefinition) => void;
}

const GALLERY_SECTIONS: Array<{
  category: VoiceCategory;
  title: string;
  subtitle: string;
}> = [
  {
    category: 'creator_male',
    title: 'Popular Creator Voices · Male',
    subtitle: 'Adam, Brian, Liam, Josh, James, Daniel, and Charlie.',
  },
  {
    category: 'creator_female',
    title: 'Popular Creator Voices · Female',
    subtitle: 'Jessica, Matilda, Sarah, Rachel, Bella, Amelia, and Grace.',
  },
  {
    category: 'narrator_specialist',
    title: 'Narrators & Specialists',
    subtitle: 'Mark, Brittney, Allison, Christopher, Henry, Archer, and William Shanks.',
  },
  {
    category: 'character_iconic',
    title: 'Character & Iconic Voices',
    subtitle:
      'Grandpa Spuds Oxley, Bunty, Michael C. Vincent, plus Iconic Marketplace talent such as Sir Michael Caine, Stan Lee, and Optimus Prime.',
  },
];

export const VoiceGalleryView: React.FC<VoiceGalleryViewProps> = ({
  selectedVoiceId,
  loadingDemoVoiceId,
  playingDemoVoiceId,
  demoError,
  onListenDemo,
  onSelectVoiceForStudio,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VoiceCategory>('all');

  const activeVoice = useMemo(() => getVoiceById(selectedVoiceId), [selectedVoiceId]);

  const visibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GALLERY_SECTIONS.filter(
      (sec) => categoryFilter === 'all' || sec.category === categoryFilter
    )
      .map((sec) => {
        const items = VOICES.filter((voice) => {
          if (voice.category !== sec.category) return false;
          if (!q) return true;
          return (
            voice.name.toLowerCase().includes(q) ||
            voice.summary.toLowerCase().includes(q) ||
            voice.accent.toLowerCase().includes(q) ||
            voice.register.toLowerCase().includes(q) ||
            voice.categoryLabel.toLowerCase().includes(q)
          );
        });
        return { ...sec, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [query, categoryFilter]);

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header + Active Studio Voice Banner */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-2">
            <span>HEY LABS Voice Gallery</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">27 Studio Voices</span>
            <span aria-hidden="true">·</span>
            <span>Instant Demo Audition</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            Voice Gallery
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Audition all 27 creator, narrator, specialist, and iconic character voices with pre-directed demos—no custom script synthesis required.
          </p>
        </div>

        <div className="flex items-center gap-3.5 pt-4 lg:pt-0 lg:pl-6 border-t lg:border-t-0 lg:border-l border-zinc-200 shrink-0">
          <VoiceAvatar voice={activeVoice} sizeClass="w-14 h-14" roundedClass="rounded-xl" />
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-zinc-500">Active Studio Voice</div>
            <div className="font-display text-base font-bold text-zinc-950 truncate">
              {activeVoice.name}
            </div>
            <div className="text-xs text-zinc-500 truncate">
              {activeVoice.accent} · {activeVoice.register}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Category Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 27 voices by name, character, accent, or register..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto">
          {VOICE_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {demoError && (
        <div
          role="alert"
          className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700"
        >
          {demoError}
        </div>
      )}

      {/* Voice Gallery Grid by Category */}
      {visibleSections.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center">
          <p className="text-sm text-zinc-600">No voices matched "{query}".</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategoryFilter('all');
            }}
            className="mt-3 text-xs font-medium text-blue-700 hover:underline"
          >
            Show all 27 voices
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {visibleSections.map((section) => (
            <div key={section.category} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-zinc-200 pb-2.5">
                <h2 className="font-display text-lg font-semibold text-zinc-950">
                  {section.title}
                </h2>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {section.items.length} {section.items.length === 1 ? 'voice' : 'voices'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {section.items.map((voice) => {
                  const isSelected = voice.id === selectedVoiceId;
                  const isLoadingDemo = loadingDemoVoiceId === voice.id;
                  const isPlayingDemo = playingDemoVoiceId === voice.id;

                  return (
                    <article
                      key={voice.id}
                      className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isSelected
                          ? 'border-zinc-950'
                          : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3.5">
                          <VoiceAvatar
                            voice={voice}
                            sizeClass="w-14 h-14"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-base font-bold text-zinc-950 truncate">
                              {voice.name}
                            </h3>
                            <div className="mt-0.5 text-xs text-zinc-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span>{voice.accent}</span>
                              <span aria-hidden="true">·</span>
                              <span>{voice.register}</span>
                              {voice.isLicensedIconic && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-blue-700">
                                    Iconic Marketplace
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <p className="text-sm text-zinc-700 leading-relaxed">
                          {voice.summary}
                        </p>

                        <p className="font-mono text-xs text-zinc-500 leading-relaxed line-clamp-2">
                          {voice.sampleLine}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={loadingDemoVoiceId !== null && !isLoadingDemo}
                          onClick={() => onListenDemo(voice)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            isPlayingDemo
                              ? 'bg-blue-600 text-white hover:bg-blue-700'
                              : 'bg-zinc-950 text-white hover:bg-zinc-800 disabled:opacity-50'
                          }`}
                        >
                          {isLoadingDemo ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Loading Demo...</span>
                            </>
                          ) : isPlayingDemo ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              <span>Stop Demo</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Listen to Demo</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectVoiceForStudio(voice)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-zinc-100 text-zinc-950 border-zinc-300'
                              : 'bg-white text-zinc-700 hover:text-zinc-950 border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                          <span>{isSelected ? 'Selected' : 'Use in Studio'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
