import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AUDIO_TAGS, type AudioTagDefinition } from '../lib/tags';

interface AutoTagGuideViewProps {
  onTryTagExample: (exampleText: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | AudioTagDefinition['category']; label: string }> = [
  { id: 'all', label: 'All Tags' },
  { id: 'delivery', label: 'Delivery & Emotion' },
  { id: 'vocal', label: 'Vocal Bursts' },
  { id: 'pacing', label: 'Pacing Beats' },
];

export const AutoTagGuideView: React.FC<AutoTagGuideViewProps> = ({
  onTryTagExample,
}) => {
  const [category, setCategory] = useState<'all' | AudioTagDefinition['category']>('all');

  const visibleTags =
    category === 'all'
      ? AUDIO_TAGS
      : AUDIO_TAGS.filter((item) => item.category === category);

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
            Expressive Auto-Tag Guide
          </h1>
          <p className="mt-1 text-sm text-zinc-600 max-w-2xl">
            HEY LABS voices read inline direction markers to shift vocal delivery, breathe naturally, or add quiet tension without changing a single word of your script.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg self-start sm:self-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100">
        {visibleTags.map((tag) => (
          <div
            key={tag.tag}
            className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <code className="font-mono text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded">
                  {tag.tag}
                </code>
                <span className="text-sm font-semibold text-zinc-900">
                  {tag.label}
                </span>
                <span aria-hidden="true" className="text-zinc-300">
                  ·
                </span>
                <span className="text-xs text-zinc-500 capitalize">
                  {tag.category}
                </span>
              </div>
              <p className="mt-2 text-sm text-zinc-600">{tag.description}</p>
              <p className="mt-1.5 font-mono text-xs text-zinc-500 bg-zinc-50 border border-zinc-200/70 rounded px-2.5 py-1.5 inline-block max-w-full overflow-x-auto">
                {tag.example}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onTryTagExample(tag.example)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-900 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
            >
              <span>Load in Studio</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
