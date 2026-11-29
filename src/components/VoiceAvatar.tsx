import React, { useState } from 'react';
import { getVoiceById, type VoiceDefinition } from '../lib/voices';

const ADAM_PORTRAIT_PATH = '/src/assets/images/adam_voice_portrait_1795943902831.jpg';

interface PortraitSpec {
  bgFrom: string;
  bgTo: string;
  skin: string;
  hair: string;
  shirt: string;
  accent: string;
  hairStyle:
    | 'short'
    | 'parted'
    | 'tousled'
    | 'fade'
    | 'long_wavy'
    | 'bob'
    | 'updo'
    | 'long_straight'
    | 'curls'
    | 'elder'
    | 'shakespeare';
  beard?: 'none' | 'short' | 'mustache' | 'goatee' | 'bushy';
  glasses?: 'none' | 'round' | 'rect' | 'thick' | 'tinted';
  headwear?: 'none' | 'headphones' | 'cap' | 'fedora' | 'mecha';
  collar?: 'crew' | 'turtle' | 'blazer' | 'trench' | 'ruff' | 'flannel';
}

const PORTRAIT_SPECS: Record<string, PortraitSpec> = {
  adam: {
    bgFrom: '#18181b',
    bgTo: '#27272a',
    skin: '#e0b08b',
    hair: '#292524',
    shirt: '#111827',
    accent: '#60a5fa',
    hairStyle: 'parted',
    beard: 'short',
    collar: 'turtle',
  },
  brian: {
    bgFrom: '#1e293b',
    bgTo: '#334155',
    skin: '#d9a47e',
    hair: '#451a03',
    shirt: '#1e3a8a',
    accent: '#93c5fd',
    hairStyle: 'short',
    beard: 'none',
    collar: 'crew',
  },
  liam: {
    bgFrom: '#172554',
    bgTo: '#1d4ed8',
    skin: '#f0c6a4',
    hair: '#b45309',
    shirt: '#27272a',
    accent: '#38bdf8',
    hairStyle: 'tousled',
    headwear: 'headphones',
    collar: 'crew',
  },
  josh: {
    bgFrom: '#1e1b4b',
    bgTo: '#312e81',
    skin: '#c68b59',
    hair: '#1c1917',
    shirt: '#3f3f46',
    accent: '#818cf8',
    hairStyle: 'fade',
    beard: 'short',
    collar: 'crew',
  },
  james: {
    bgFrom: '#064e3b',
    bgTo: '#0f766e',
    skin: '#e8bea0',
    hair: '#57534e',
    shirt: '#09090b',
    accent: '#5eead4',
    hairStyle: 'parted',
    collar: 'turtle',
  },
  daniel: {
    bgFrom: '#27272a',
    bgTo: '#3f3f46',
    skin: '#e2b494',
    hair: '#262626',
    shirt: '#1d4ed8',
    accent: '#e4e4e7',
    hairStyle: 'short',
    collar: 'blazer',
  },
  charlie: {
    bgFrom: '#78350f',
    bgTo: '#b45309',
    skin: '#ebbf9b',
    hair: '#92400e',
    shirt: '#14532d',
    accent: '#fcd34d',
    hairStyle: 'tousled',
    collar: 'crew',
  },
  jessica: {
    bgFrom: '#881337',
    bgTo: '#be123c',
    skin: '#eab996',
    hair: '#3f1d0b',
    shirt: '#18181b',
    accent: '#fda4af',
    hairStyle: 'long_wavy',
    collar: 'crew',
  },
  matilda: {
    bgFrom: '#14532d',
    bgTo: '#15803d',
    skin: '#f2c9aa',
    hair: '#9a3412',
    shirt: '#f4f4f5',
    accent: '#86efac',
    hairStyle: 'bob',
    collar: 'turtle',
  },
  sarah: {
    bgFrom: '#0c4a6e',
    bgTo: '#0369a1',
    skin: '#f3cfb3',
    hair: '#d97706',
    shirt: '#1e293b',
    accent: '#7dd3fc',
    hairStyle: 'updo',
    collar: 'crew',
  },
  rachel: {
    bgFrom: '#4c1d95',
    bgTo: '#6d28d9',
    skin: '#d29973',
    hair: '#18181b',
    shirt: '#0f172a',
    accent: '#c4b5fd',
    hairStyle: 'long_straight',
    collar: 'blazer',
  },
  bella: {
    bgFrom: '#3b0764',
    bgTo: '#581c87',
    skin: '#b87a56',
    hair: '#171717',
    shirt: '#27272a',
    accent: '#e9d5ff',
    hairStyle: 'curls',
    collar: 'turtle',
  },
  amelia: {
    bgFrom: '#312e81',
    bgTo: '#4338ca',
    skin: '#f5d0b5',
    hair: '#ca8a04',
    shirt: '#18181b',
    accent: '#a5b4fc',
    hairStyle: 'bob',
    glasses: 'round',
    collar: 'blazer',
  },
  grace: {
    bgFrom: '#7c2d12',
    bgTo: '#c2410c',
    skin: '#8d5524',
    hair: '#1c1917',
    shirt: '#fef3c7',
    accent: '#fdba74',
    hairStyle: 'long_wavy',
    collar: 'crew',
  },
  mark: {
    bgFrom: '#134e4a',
    bgTo: '#0f766e',
    skin: '#e0ae8b',
    hair: '#44403c',
    shirt: '#334155',
    accent: '#5eead4',
    hairStyle: 'short',
    glasses: 'rect',
    collar: 'blazer',
  },
  brittney: {
    bgFrom: '#9d174d',
    bgTo: '#db2777',
    skin: '#e8b998',
    hair: '#451a03',
    shirt: '#09090b',
    accent: '#f9a8d4',
    hairStyle: 'updo',
    collar: 'blazer',
  },
  allison: {
    bgFrom: '#1e3a8a',
    bgTo: '#2563eb',
    skin: '#efc2a0',
    hair: '#a16207',
    shirt: '#1e293b',
    accent: '#bfdbfe',
    hairStyle: 'bob',
    collar: 'blazer',
  },
  christopher: {
    bgFrom: '#451a03',
    bgTo: '#78350f',
    skin: '#e5b899',
    hair: '#a8a29e',
    shirt: '#292524',
    accent: '#fde68a',
    hairStyle: 'parted',
    beard: 'short',
    collar: 'blazer',
  },
  henry: {
    bgFrom: '#14532d',
    bgTo: '#166534',
    skin: '#e3b695',
    hair: '#78716c',
    shirt: '#1c1917',
    accent: '#bbf7d0',
    hairStyle: 'parted',
    glasses: 'round',
    collar: 'blazer',
  },
  archer: {
    bgFrom: '#09090b',
    bgTo: '#1e293b',
    skin: '#dbb08f',
    hair: '#18181b',
    shirt: '#0f172a',
    accent: '#60a5fa',
    hairStyle: 'fade',
    collar: 'trench',
  },
  'william-shanks': {
    bgFrom: '#450a0a',
    bgTo: '#7f1d1d',
    skin: '#ecd0b4',
    hair: '#713f12',
    shirt: '#1c1917',
    accent: '#fef08a',
    hairStyle: 'shakespeare',
    beard: 'goatee',
    collar: 'ruff',
  },
  'grandpa-spuds-oxley': {
    bgFrom: '#713f12',
    bgTo: '#a16207',
    skin: '#e6b898',
    hair: '#e7e5e4',
    shirt: '#991b1b',
    accent: '#fef3c7',
    hairStyle: 'elder',
    beard: 'bushy',
    glasses: 'round',
    headwear: 'cap',
    collar: 'flannel',
  },
  bunty: {
    bgFrom: '#0f766e',
    bgTo: '#0d9488',
    skin: '#f4cbb0',
    hair: '#ea580c',
    shirt: '#7e22ce',
    accent: '#fde047',
    hairStyle: 'curls',
    glasses: 'round',
    collar: 'turtle',
  },
  'michael-c-vincent': {
    bgFrom: '#18181b',
    bgTo: '#09090b',
    skin: '#d6cfc7',
    hair: '#27272a',
    shirt: '#3f3f46',
    accent: '#a1a1aa',
    hairStyle: 'short',
    headwear: 'fedora',
    collar: 'trench',
  },
  'sir-michael-caine': {
    bgFrom: '#1e293b',
    bgTo: '#0f172a',
    skin: '#e8bea0',
    hair: '#d4d4d8',
    shirt: '#18181b',
    accent: '#94a3b8',
    hairStyle: 'elder',
    glasses: 'thick',
    collar: 'blazer',
  },
  'stan-lee': {
    bgFrom: '#78350f',
    bgTo: '#b91c1c',
    skin: '#e8b996',
    hair: '#f4f4f5',
    shirt: '#047857',
    accent: '#fde047',
    hairStyle: 'elder',
    beard: 'mustache',
    glasses: 'tinted',
    collar: 'crew',
  },
  'optimus-prime': {
    bgFrom: '#0f172a',
    bgTo: '#1d4ed8',
    skin: '#94a3b8',
    hair: '#cbd5e1',
    shirt: '#b91c1c',
    accent: '#38bdf8',
    hairStyle: 'short',
    headwear: 'mecha',
    collar: 'blazer',
  },
};

interface VoiceAvatarProps {
  voice: VoiceDefinition | string;
  sizeClass?: string;
  roundedClass?: string;
  className?: string;
}

export const VoiceAvatar: React.FC<VoiceAvatarProps> = ({
  voice,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-lg',
  className = '',
}) => {
  const [adamImgFailed, setAdamImgFailed] = useState(false);
  const resolvedVoice = typeof voice === 'string' ? getVoiceById(voice) : voice;
  const spec = PORTRAIT_SPECS[resolvedVoice.id] ?? PORTRAIT_SPECS.adam;

  if (resolvedVoice.id === 'adam' && !adamImgFailed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0 ${className}`}
      >
        <img
          src={ADAM_PORTRAIT_PATH}
          alt={`${resolvedVoice.name} studio portrait`}
          referrerPolicy="no-referrer"
          onError={() => setAdamImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const gradId = `vg_${resolvedVoice.id}`;

  return (
    <div
      className={`${sizeClass} ${roundedClass} overflow-hidden border border-zinc-200 shrink-0 select-none ${className}`}
      aria-label={`${resolvedVoice.name} portrait`}
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full block"
        role="img"
        aria-label={`${resolvedVoice.name} illustrated studio portrait`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={spec.bgFrom} />
            <stop offset="100%" stopColor={spec.bgTo} />
          </linearGradient>
        </defs>

        <rect width="120" height="120" fill={`url(#${gradId})`} />
        <circle cx="96" cy="24" r="34" fill={spec.accent} opacity="0.14" />

        {spec.headwear === 'mecha' ? (
          <>
            {/* Optimus Prime heroic metallic crest & faceplate */}
            <path d="M18 120 L26 88 L94 88 L102 120 Z" fill="#b91c1c" />
            <path d="M40 88 L46 120 L74 120 L80 88 Z" fill="#1d4ed8" />
            <rect x="33" y="28" width="54" height="58" rx="10" fill="#1d4ed8" />
            <rect x="27" y="40" width="9" height="30" rx="3" fill="#64748b" />
            <rect x="84" y="40" width="9" height="30" rx="3" fill="#64748b" />
            <path d="M54 16 L66 16 L69 44 L51 44 Z" fill="#cbd5e1" />
            <rect x="38" y="45" width="44" height="15" rx="3" fill="#0f172a" />
            <rect x="42" y="49" width="14" height="6" rx="2" fill="#38bdf8" />
            <rect x="64" y="49" width="14" height="6" rx="2" fill="#38bdf8" />
            <path d="M36 62 L60 57 L84 62 L79 86 L41 86 Z" fill="#cbd5e1" />
            <path d="M44 74 L60 70 L76 74" stroke="#64748b" strokeWidth="2.5" fill="none" />
          </>
        ) : (
          <>
            {/* Back hair for longer styles */}
            {(spec.hairStyle === 'long_wavy' ||
              spec.hairStyle === 'long_straight' ||
              spec.hairStyle === 'bob' ||
              spec.hairStyle === 'curls' ||
              spec.hairStyle === 'shakespeare') && (
              <path
                d={
                  spec.hairStyle === 'bob'
                    ? 'M29 54 C27 32 42 22 60 22 C78 22 93 32 91 54 L93 78 L27 78 Z'
                    : spec.hairStyle === 'curls'
                      ? 'M24 58 C20 30 40 18 60 18 C80 18 100 30 96 58 C99 72 95 88 86 92 L34 92 C25 88 21 72 24 58 Z'
                      : 'M27 56 C27 28 42 20 60 20 C78 20 93 28 93 56 L96 102 L24 102 Z'
                }
                fill={spec.hair}
              />
            )}

            {/* Shoulders & wardrobe */}
            <path
              d="M16 120 C19 94 35 85 60 85 C85 85 101 94 104 120 Z"
              fill={spec.shirt}
            />
            {spec.collar === 'blazer' && (
              <path d="M44 86 L60 107 L76 86 L70 85 L60 98 L50 85 Z" fill="#f8fafc" />
            )}
            {spec.collar === 'trench' && (
              <path d="M38 87 L48 110 L60 95 L72 110 L82 87 Z" fill="#52525b" />
            )}
            {spec.collar === 'ruff' && (
              <ellipse cx="60" cy="89" rx="24" ry="8" fill="#fefce8" stroke="#e5e7eb" strokeWidth="2" />
            )}
            {spec.collar === 'flannel' && (
              <path d="M44 86 L60 104 L76 86" stroke="#450a0a" strokeWidth="3" fill="none" />
            )}

            {/* Neck */}
            <rect x="51" y="72" width="18" height="18" rx="7" fill={spec.skin} />

            {/* Headphones band behind/over head */}
            {spec.headwear === 'headphones' && (
              <path
                d="M27 56 C27 26 93 26 93 56"
                stroke="#09090b"
                strokeWidth="6"
                fill="none"
              />
            )}

            {/* Face */}
            <rect x="35" y="30" width="50" height="50" rx="24" fill={spec.skin} />

            {/* Ears */}
            <circle cx="35" cy="57" r="5" fill={spec.skin} />
            <circle cx="85" cy="57" r="5" fill={spec.skin} />

            {spec.headwear === 'headphones' && (
              <>
                <rect x="26" y="46" width="9" height="22" rx="4" fill="#18181b" />
                <rect x="85" y="46" width="9" height="22" rx="4" fill="#18181b" />
              </>
            )}

            {/* Eyes */}
            <circle cx="49" cy="54" r="2.7" fill="#18181b" />
            <circle cx="71" cy="54" r="2.7" fill="#18181b" />

            {/* Brows */}
            <path d="M43 47 Q49 45 54 47" stroke={spec.hair} strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M66 47 Q71 45 77 47" stroke={spec.hair} strokeWidth="2" strokeLinecap="round" fill="none" />

            {/* Facial hair */}
            {spec.beard === 'short' && (
              <path
                d="M37 62 C38 76 48 82 60 82 C72 82 82 76 83 62 C78 68 70 71 60 71 C50 71 42 68 37 62 Z"
                fill={spec.hair}
                opacity="0.88"
              />
            )}
            {spec.beard === 'goatee' && (
              <path d="M52 70 Q60 85 68 70 L64 78 Q60 82 56 78 Z" fill={spec.hair} />
            )}
            {spec.beard === 'mustache' && (
              <path d="M48 65 Q60 61 72 65 Q66 69 60 67 Q54 69 48 65 Z" fill={spec.hair} />
            )}
            {spec.beard === 'bushy' && (
              <path d="M44 65 Q60 59 76 65 Q73 73 60 71 Q47 73 44 65 Z" fill={spec.hair} />
            )}

            {/* Mouth */}
            <path
              d="M53 67 Q60 72 67 67"
              stroke="#7c2d12"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />

            {/* Top Hair */}
            {spec.hairStyle === 'short' && (
              <path d="M34 49 C34 28 47 22 60 22 C73 22 86 28 86 49 C80 38 71 35 60 35 C49 35 40 38 34 49 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'parted' && (
              <path d="M34 48 C34 26 48 21 62 21 C76 21 86 29 86 48 C79 39 67 34 52 38 C43 40 38 43 34 48 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'tousled' && (
              <path d="M33 49 C31 27 47 19 60 20 C75 21 88 27 87 48 C81 39 74 33 65 37 C58 32 45 36 33 49 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'fade' && (
              <path d="M35 44 C35 25 48 21 60 21 C72 21 85 25 85 44 C78 35 68 33 60 33 C52 33 42 35 35 44 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'updo' && (
              <>
                <circle cx="60" cy="18" r="12" fill={spec.hair} />
                <path d="M34 49 C34 28 47 22 60 22 C73 22 86 28 86 49 C78 38 69 36 60 36 C51 36 42 38 34 49 Z" fill={spec.hair} />
              </>
            )}
            {(spec.hairStyle === 'long_wavy' ||
              spec.hairStyle === 'long_straight' ||
              spec.hairStyle === 'bob' ||
              spec.hairStyle === 'curls') && (
              <path d="M34 50 C34 27 47 21 60 21 C73 21 86 27 86 50 C77 38 68 34 59 37 C48 40 40 42 34 50 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'elder' && (
              <path d="M34 48 C35 33 43 27 60 27 C77 27 85 33 86 48 C80 39 71 36 60 36 C49 36 40 39 34 48 Z" fill={spec.hair} />
            )}
            {spec.hairStyle === 'shakespeare' && (
              <path d="M34 47 C36 35 45 32 60 32 C75 32 84 35 86 47 C79 39 70 38 60 38 C50 38 41 39 34 47 Z" fill={spec.hair} />
            )}

            {/* Eyewear */}
            {spec.glasses === 'round' && (
              <g stroke="#18181b" strokeWidth="2" fill="none">
                <circle cx="48" cy="54" r="8" />
                <circle cx="72" cy="54" r="8" />
                <line x1="56" y1="54" x2="64" y2="54" />
              </g>
            )}
            {spec.glasses === 'rect' && (
              <g stroke="#18181b" strokeWidth="2" fill="none">
                <rect x="40" y="48" width="16" height="11" rx="2" />
                <rect x="64" y="48" width="16" height="11" rx="2" />
                <line x1="56" y1="53" x2="64" y2="53" />
              </g>
            )}
            {spec.glasses === 'thick' && (
              <g stroke="#09090b" strokeWidth="3.2" fill="none">
                <rect x="39" y="47" width="17" height="12" rx="3" />
                <rect x="64" y="47" width="17" height="12" rx="3" />
                <line x1="56" y1="52" x2="64" y2="52" />
              </g>
            )}
            {spec.glasses === 'tinted' && (
              <g>
                <rect x="39" y="48" width="18" height="12" rx="3" fill="#d97706" fillOpacity="0.55" stroke="#fde047" strokeWidth="1.8" />
                <rect x="63" y="48" width="18" height="12" rx="3" fill="#d97706" fillOpacity="0.55" stroke="#fde047" strokeWidth="1.8" />
                <line x1="57" y1="52" x2="63" y2="52" stroke="#fde047" strokeWidth="1.8" />
              </g>
            )}

            {/* Hats */}
            {spec.headwear === 'cap' && (
              <g>
                <path d="M31 40 C33 23 48 18 62 19 C76 20 86 28 87 40 Z" fill="#44403c" />
                <path d="M31 40 L92 42 L86 46 L31 43 Z" fill="#292524" />
              </g>
            )}
            {spec.headwear === 'fedora' && (
              <g>
                <path d="M38 35 L43 17 L60 20 L77 17 L82 35 Z" fill="#18181b" />
                <ellipse cx="60" cy="36" rx="35" ry="5" fill="#09090b" />
                <rect x="40" y="30" width="40" height="4" fill="#52525b" />
              </g>
            )}
          </>
        )}
      </svg>
    </div>
  );
};
