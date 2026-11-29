import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Loader2,
  LogOut,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { TopBar, type StudioView } from './components/TopBar';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { TakeHistoryView } from './components/TakeHistoryView';
import { AutoTagGuideView } from './components/AutoTagGuideView';
import { VoiceGalleryView } from './components/VoiceGalleryView';
import { VoiceAvatar } from './components/VoiceAvatar';
import { VoicePickerModal } from './components/VoicePickerModal';
import { SignInWindow } from './components/SignInWindow';
import { PlansModal } from './components/PlansModal';
import { AdminConsoleModal } from './components/AdminConsoleModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  DEFAULT_VOICE_ID,
  VOICES,
  getVoiceById,
  type VoiceDefinition,
} from './lib/voices';
import {
  AUDIO_TAGS,
  SCRIPT_STARTERS,
  TONE_PRESETS,
  countScriptMetrics,
  stripAudioTags,
  tokenizeTaggedScript,
  type PacingMode,
  type TagIntensity,
  type TonePreset,
} from './lib/tags';
import {
  clearAllTakes,
  deleteTake,
  listTakes,
  saveTake,
  type StoredTake,
} from './lib/storage';
import {
  OperationType,
  activateSubscriptionPlan,
  auth,
  computeCreditCost,
  db,
  deductUserCreditsAndWords,
  ensureUserAccount,
  handleFirestoreError,
  isUnlimitedFreeEmail,
  listBannedIpsForAdmin,
  signOutAccount,
  type UserAccountDoc,
} from './lib/firebase';

const MAX_CHARS = 4000;

const QUICK_PALETTE_TAGS = AUDIO_TAGS.filter((t) =>
  [
    '[calm]',
    '[warmly]',
    '[serious]',
    '[whispers]',
    '[excited]',
    '[dramatic]',
    '[breath]',
    '[laugh]',
    '[gasp]',
    '[pause]',
  ].includes(t.tag)
);

export default function App() {
  const [activeView, setActiveView] = useState<StudioView>('studio');
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [inspectorTab, setInspectorTab] = useState<'settings' | 'recent'>('settings');

  // Firebase Auth, IP & Billing state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccountDoc | null>(null);
  const [currentIp, setCurrentIp] = useState<string>('unknown');
  const [ipBannedMessage, setIpBannedMessage] = useState<string | null>(null);
  const [showSignInModal, setShowSignInModal] = useState<boolean>(false);
  const [showPlansModal, setShowPlansModal] = useState<boolean>(false);
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [showVoicePickerModal, setShowVoicePickerModal] = useState<boolean>(false);

  // Script & Auto-tag state
  const [scriptText, setScriptText] = useState<string>(SCRIPT_STARTERS[0].rawText);
  const [lastUntaggedText, setLastUntaggedText] = useState<string | null>(null);
  const [tagSummary, setTagSummary] = useState<string | null>(null);
  const [autoTagOnGenerate, setAutoTagOnGenerate] = useState<boolean>(true);
  const [tagIntensity, setTagIntensity] = useState<TagIntensity>('balanced');

  // Active Voice & Delivery Settings
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(DEFAULT_VOICE_ID);
  const [tonePreset, setTonePreset] = useState<TonePreset>('cinematic');
  const [pacing, setPacing] = useState<PacingMode>('natural');
  const [expressiveness, setExpressiveness] = useState<number>(70);
  const [clarity, setClarity] = useState<number>(85);

  const selectedVoice = useMemo(
    () => getVoiceById(selectedVoiceId),
    [selectedVoiceId]
  );

  // Generation & Network state
  const [isAutoTagging, setIsAutoTagging] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const handledStripeSessionRef = useRef<string | null>(null);

  // Voice Gallery Demo Audition state
  const [loadingDemoVoiceId, setLoadingDemoVoiceId] = useState<string | null>(null);
  const [playingDemoVoiceId, setPlayingDemoVoiceId] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const demoCacheRef = useRef<
    Record<string, { audioBase64: string; mimeType: string; durationSeconds: number }>
  >({});

  // Takes & Player state
  const [takes, setTakes] = useState<StoredTake[]>([]);
  const [activeTake, setActiveTake] = useState<StoredTake | null>(null);
  const [autoPlaySignal, setAutoPlaySignal] = useState<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setAccount(null);
        setIpBannedMessage(null);
        setShowAdminModal(false);
      }
    });
    return () => unsub();
  }, []);

  // Session IP check + Firestore user account subscription
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    let unsubDoc: (() => void) | undefined;

    const bootstrapSession = async () => {
      try {
        const idToken = await user.getIdToken();
        let detectedIp = 'unknown';

        const sessionRes = await fetch('/api/session/check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
        });
        const sessionData = (await sessionRes.json()) as {
          ip?: string;
          isAdmin?: boolean;
          error?: string;
        };

        if (sessionRes.status === 403 && sessionData.error) {
          if (active) setIpBannedMessage(sessionData.error);
          return;
        }
        if (sessionData.ip) {
          detectedIp = sessionData.ip;
          if (active) setCurrentIp(detectedIp);
        }

        const initialAcc = await ensureUserAccount(user, detectedIp);
        if (!active) return;
        setAccount(initialAcc);

        // If admin (hushpixel7@gmail.com), sync persisted banned IPs into server memory
        if (isUnlimitedFreeEmail(user.email) && user.emailVerified) {
          try {
            const bans = await listBannedIpsForAdmin();
            if (bans.length > 0 && active) {
              await fetch('/api/admin/sync-bans', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({ ips: bans.map((b) => b.ipAddress) }),
              });
            }
          } catch {
            // Non-blocking sync
          }
        }

        const userRef = doc(db, 'users', user.uid);
        unsubDoc = onSnapshot(
          userRef,
          (snap) => {
            if (snap.exists() && active) {
              const nextDoc = snap.data() as UserAccountDoc;
              setAccount(nextDoc);
              if (nextDoc.isBanned && !isUnlimitedFreeEmail(user.email)) {
                setIpBannedMessage(
                  'Your account or IP address has been restricted by the administrator.'
                );
              } else {
                setIpBannedMessage(null);
              }
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
          }
        );
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load account profile.'
          );
        }
      }
    };

    void bootstrapSession();

    return () => {
      active = false;
      unsubDoc?.();
    };
  }, [authReady, user]);

  useEffect(() => {
    let active = true;
    void listTakes().then((items) => {
      if (active) {
        setTakes(items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Verify Stripe Checkout session when returning via success_url or cancel_url
  useEffect(() => {
    if (!authReady || !user) return;
    const params = new URLSearchParams(window.location.search);
    const cancelled = params.get('stripe_cancelled');
    const sessionId = (params.get('stripe_session_id') || '').trim();

    if (cancelled === '1') {
      setPaymentBanner({
        type: 'info',
        text: 'Stripe Checkout was cancelled. You can pay via Stripe or NayaPay (03035265794) anytime.',
      });
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (!/^cs_[a-zA-Z0-9_]{8,128}$/.test(sessionId)) {
      return;
    }
    if (handledStripeSessionRef.current === sessionId) {
      return;
    }
    handledStripeSessionRef.current = sessionId;

    let active = true;
    const verifyReturn = async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/payments/stripe/verify-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          sessionId?: string;
          plan?: 'starter' | 'pro';
          cardLast4?: string;
          error?: string;
        };

        if (!active) return;

        if (!res.ok || !data.verified || !data.plan || !data.sessionId) {
          setPaymentBanner({
            type: 'error',
            text: data.error || 'Unable to verify Stripe payment session.',
          });
          return;
        }

        const updated = await activateSubscriptionPlan(
          user,
          data.plan,
          data.cardLast4 || '0000',
          data.sessionId
        );
        if (active) {
          setAccount(updated);
          setPaymentBanner({
            type: 'success',
            text: `Payment confirmed — your HEY LABS ${data.plan === 'pro' ? 'Pro (90 credits)' : 'Starter (30,000 credits)'} plan is now active.`,
          });
        }
      } catch (err) {
        if (active) {
          setPaymentBanner({
            type: 'error',
            text:
              err instanceof Error ? err.message : 'Unable to verify Stripe payment.',
          });
        }
      } finally {
        window.history.replaceState({}, '', window.location.pathname);
      }
    };

    void verifyReturn();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const metrics = useMemo(() => countScriptMetrics(scriptText), [scriptText]);
  const tokens = useMemo(() => tokenizeTaggedScript(scriptText), [scriptText]);
  const hasTags = metrics.tagCount > 0;

  const isUnlimitedOwner =
    Boolean(user && isUnlimitedFreeEmail(user.email) && user.emailVerified) ||
    account?.plan === 'unlimited_free';

  const insertTagAtCursor = useCallback(
    (tag: string) => {
      setErrorMessage(null);
      const textarea = textareaRef.current;
      if (editorMode === 'edit' && textarea) {
        const start = textarea.selectionStart ?? scriptText.length;
        const end = textarea.selectionEnd ?? scriptText.length;
        const before = scriptText.slice(0, start);
        const after = scriptText.slice(end);
        const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
        const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
        const insertion = `${needsLeadingSpace ? ' ' : ''}${tag}${needsTrailingSpace ? ' ' : ' '}`;
        const updated = (before + insertion + after).slice(0, MAX_CHARS);
        setScriptText(updated);

        requestAnimationFrame(() => {
          textarea.focus();
          const nextPos = Math.min(updated.length, start + insertion.length);
          textarea.setSelectionRange(nextPos, nextPos);
        });
      } else {
        const prefix = scriptText.trim().length > 0 ? `${scriptText.trimEnd()} ` : '';
        setScriptText(`${prefix}${tag} `.slice(0, MAX_CHARS));
      }
    },
    [editorMode, scriptText]
  );

  const handleRemoveTagToken = (tokenIndex: number) => {
    const next = tokens
      .filter((_, idx) => idx !== tokenIndex)
      .map((t) => t.value)
      .join('')
      .replace(/\s{2,}/g, ' ')
      .trim();
    setScriptText(next);
  };

  const handleAutoTag = async () => {
    if (!user) {
      setShowSignInModal(true);
      return;
    }
    if (ipBannedMessage || account?.isBanned) {
      setErrorMessage(
        ipBannedMessage || 'Access restricted by the administrator.'
      );
      return;
    }
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setErrorMessage('Enter a script first so Auto-Tag can add delivery cues.');
      return;
    }
    setErrorMessage(null);
    setIsAutoTagging(true);
    try {
      const idToken = await user.getIdToken();
      const cleanSource = stripAudioTags(trimmed);
      setLastUntaggedText(cleanSource);

      const res = await fetch('/api/auto-tag', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          text: trimmed,
          intensity: tagIntensity,
          voiceId: selectedVoice.id,
        }),
      });
      const data = (await res.json()) as {
        taggedText?: string;
        recommendedTone?: TonePreset;
        summary?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Auto-tagging failed.');
      }
      if (data.taggedText) {
        setScriptText(data.taggedText.slice(0, MAX_CHARS));
      }
      if (data.recommendedTone) {
        setTonePreset(data.recommendedTone);
      }
      if (data.summary) {
        setTagSummary(data.summary);
      }
      setEditorMode('preview');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to auto-tag script.'
      );
    } finally {
      setIsAutoTagging(false);
    }
  };

  const synthesizeScript = async (options?: {
    overrideText?: string;
    overrideTone?: TonePreset;
    overrideVoice?: VoiceDefinition;
    forceNoAutoTag?: boolean;
  }) => {
    if (!user) {
      setShowSignInModal(true);
      return;
    }
    if (ipBannedMessage || account?.isBanned) {
      setErrorMessage(
        ipBannedMessage || 'Access restricted by the administrator.'
      );
      return;
    }

    const activeVoice = options?.overrideVoice ?? selectedVoice;
    const inputText = (options?.overrideText ?? scriptText).trim();
    if (!inputText) {
      setErrorMessage(`Enter a script before generating ${activeVoice.name}’s voice.`);
      return;
    }

    const activeAccount = account ?? (await ensureUserAccount(user, currentIp));
    const spokenMetrics = countScriptMetrics(inputText);
    const spokenChars = Math.max(1, stripAudioTags(inputText).length);
    const creditCost = computeCreditCost(activeAccount.plan, spokenChars);

    if (!isUnlimitedOwner) {
      if (activeAccount.plan !== 'starter' && activeAccount.plan !== 'pro') {
        setShowPlansModal(true);
        setErrorMessage(
          'Please activate a Starter ($1/mo · 30k credits) or Pro ($11.99/mo · 90 credits) plan to synthesize speech.'
        );
        return;
      }
      if (activeAccount.creditsRemaining < creditCost) {
        setShowPlansModal(true);
        setErrorMessage(
          `Not enough monthly credits (${activeAccount.creditsRemaining.toLocaleString()} left, ${creditCost.toLocaleString()} needed). Please renew or switch plans.`
        );
        return;
      }
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const idToken = await user.getIdToken();
      const targetTone = options?.overrideTone ?? tonePreset;
      const shouldAutoTag =
        !options?.forceNoAutoTag &&
        autoTagOnGenerate &&
        !/\[[a-zA-Z][a-zA-Z\s_-]{1,24}\]/.test(inputText);

      if (shouldAutoTag && !options?.overrideText) {
        setLastUntaggedText(stripAudioTags(inputText));
      }

      const res = await fetch('/api/synthesize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          text: inputText,
          voiceId: activeVoice.id,
          tonePreset: targetTone,
          pacing,
          expressiveness,
          clarity,
          autoTagFirst: shouldAutoTag,
          intensity: tagIntensity,
          accountPlan: activeAccount.plan,
          creditsRemaining: activeAccount.creditsRemaining,
        }),
      });

      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        durationSeconds?: number;
        taggedText?: string;
        tonePreset?: TonePreset;
        autoTagged?: boolean;
        tagSummary?: string;
        voiceId?: string;
        voiceName?: string;
        error?: string;
      };

      if (!res.ok || !data.audioBase64) {
        if (res.status === 402) {
          setShowPlansModal(true);
        }
        throw new Error(data.error || 'Speech generation failed.');
      }

      // Deduct credits & record words spoken for paid accounts
      if (!isUnlimitedOwner) {
        const updatedStats = await deductUserCreditsAndWords(
          user,
          activeAccount.creditsRemaining,
          creditCost,
          activeAccount.wordsUsed ?? 0,
          spokenMetrics.spokenWords
        );
        setAccount((prev) =>
          prev
            ? {
                ...prev,
                creditsRemaining: updatedStats.creditsRemaining,
                wordsUsed: updatedStats.wordsUsed,
              }
            : prev
        );
      }

      const finalTaggedText = data.taggedText || inputText;
      if (data.autoTagged && !options?.overrideText) {
        setScriptText(finalTaggedText.slice(0, MAX_CHARS));
        if (data.tagSummary) {
          setTagSummary(data.tagSummary);
        }
        setEditorMode('preview');
      }

      const take: StoredTake = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: Date.now(),
        voiceId: data.voiceId || activeVoice.id,
        voiceName: data.voiceName || activeVoice.name,
        rawText: stripAudioTags(finalTaggedText),
        taggedText: finalTaggedText,
        tonePreset: data.tonePreset || targetTone,
        pacing,
        expressiveness,
        clarity,
        durationSeconds: data.durationSeconds || 0,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        autoTagged: Boolean(data.autoTagged) || /\[[a-zA-Z]/.test(finalTaggedText),
        tagSummary: data.tagSummary || tagSummary || undefined,
      };

      await saveTake(take);
      setTakes((prev) => [take, ...prev]);
      setActiveTake(take);
      setAutoPlaySignal((s) => s + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate speech.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStripTags = () => {
    setErrorMessage(null);
    setScriptText(stripAudioTags(scriptText));
    setTagSummary(null);
    setEditorMode('edit');
  };

  const handleRestoreUntagged = () => {
    if (!lastUntaggedText) return;
    setScriptText(lastUntaggedText);
    setTagSummary(null);
    setLastUntaggedText(null);
    setEditorMode('edit');
  };

  const handleNewScript = () => {
    setScriptText('');
    setLastUntaggedText(null);
    setTagSummary(null);
    setErrorMessage(null);
    setEditorMode('edit');
    setActiveView('studio');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleResetSettings = () => {
    setTonePreset('narration');
    setPacing('natural');
    setExpressiveness(65);
    setClarity(80);
  };

  const handleDeleteTake = async (id: string) => {
    await deleteTake(id);
    setTakes((prev) => prev.filter((t) => t.id !== id));
    if (activeTake?.id === id) {
      setActiveTake(null);
    }
  };

  const handleClearAllTakes = async () => {
    await clearAllTakes();
    setTakes([]);
    setActiveTake(null);
  };

  const handlePlayTake = (take: StoredTake) => {
    setPlayingDemoVoiceId(null);
    setActiveTake(take);
    setAutoPlaySignal((s) => s + 1);
  };

  const handleListenDemo = async (voice: VoiceDefinition) => {
    if (playingDemoVoiceId === voice.id) {
      setPlayingDemoVoiceId(null);
      setActiveTake(null);
      return;
    }

    setDemoError(null);
    setLoadingDemoVoiceId(voice.id);
    try {
      let cached = demoCacheRef.current[voice.id];
      if (!cached) {
        const res = await fetch('/api/voice-demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voiceId: voice.id }),
        });
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          durationSeconds?: number;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || `Unable to load demo for ${voice.name}.`);
        }
        cached = {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          durationSeconds: data.durationSeconds || 0,
        };
        demoCacheRef.current[voice.id] = cached;
      }

      const demoTake: StoredTake = {
        id: `demo-${voice.id}`,
        createdAt: Date.now(),
        voiceId: voice.id,
        voiceName: voice.name,
        rawText: stripAudioTags(voice.sampleLine),
        taggedText: voice.sampleLine,
        tonePreset: 'narration',
        pacing: 'natural',
        expressiveness: 72,
        clarity: 84,
        durationSeconds: cached.durationSeconds,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        autoTagged: true,
        tagSummary: 'Pre-directed gallery demo',
      };

      setActiveTake(demoTake);
      setPlayingDemoVoiceId(voice.id);
      setAutoPlaySignal((s) => s + 1);
    } catch (err) {
      setDemoError(
        err instanceof Error ? err.message : `Unable to play demo for ${voice.name}.`
      );
      setPlayingDemoVoiceId(null);
    } finally {
      setLoadingDemoVoiceId(null);
    }
  };

  const handleLoadIntoEditor = (take: StoredTake) => {
    if (take.voiceId) {
      setSelectedVoiceId(take.voiceId);
    }
    setScriptText(take.taggedText);
    setTonePreset(take.tonePreset);
    setPacing(take.pacing);
    setExpressiveness(take.expressiveness);
    setClarity(take.clarity);
    setTagSummary(take.tagSummary || null);
    setLastUntaggedText(take.rawText);
    setEditorMode(/\[[a-zA-Z]/.test(take.taggedText) ? 'preview' : 'edit');
    setActiveView('studio');
  };

  const bottomPaddingClass = activeTake ? 'pb-28' : 'pb-12';

  const renderPlanSummaryText = () => {
    if (!user || !account) return null;
    if (isUnlimitedOwner) {
      return 'Unlimited Free Tier · $0/mo';
    }
    if (account.plan === 'starter') {
      return `Starter Plan · ${account.creditsRemaining.toLocaleString()} / 30,000 credits left`;
    }
    if (account.plan === 'pro') {
      return `Pro Plan · ${account.creditsRemaining.toLocaleString()} / 90 credits left`;
    }
    return 'No Active Plan · Subscription Required';
  };

  const estimatedCostLabel = useMemo(() => {
    if (!account || isUnlimitedOwner) return 'Free';
    if (account.plan === 'pro') return '1 credit';
    if (account.plan === 'starter') {
      const chars = Math.max(1, stripAudioTags(scriptText).length);
      return `${chars.toLocaleString()} credits`;
    }
    return 'Plan required';
  }, [account, isUnlimitedOwner, scriptText]);

  return (
    <div className={`min-h-screen bg-[#FAFAFA] text-zinc-900 ${bottomPaddingClass}`}>
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        isSignedIn={Boolean(user)}
        isAdmin={isUnlimitedOwner}
        onOpenAdmin={() => setShowAdminModal(true)}
        onOpenSignIn={() => setShowSignInModal(true)}
        onNewScript={handleNewScript}
        takesCount={takes.length}
      />

      {/* Account Status Strip when Signed In */}
      {authReady && user && (
        <div className="bg-white border-b border-zinc-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-600">
              <span className="font-medium text-zinc-950">{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-700">
                {renderPlanSummaryText()}
              </span>
              {!isUnlimitedOwner && account && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-800 font-medium">
                    Words: {metrics.spokenWords.toLocaleString()} in script /{' '}
                    {(account.wordsUsed ?? 0).toLocaleString()} generated
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isUnlimitedOwner && (
                <button
                  type="button"
                  onClick={handleNewScript}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Script</span>
                </button>
              )}
              {!isUnlimitedOwner && (
                <button
                  type="button"
                  onClick={() => setShowPlansModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>
                    {account?.plan === 'none' ? 'Choose Plan ($1 or $11.99)' : 'Manage Plan'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 rounded-md transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Verification Banner */}
      {paymentBanner && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role={paymentBanner.type === 'error' ? 'alert' : 'status'}
            className={`px-4 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs ${
              paymentBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : paymentBanner.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {paymentBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{paymentBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setPaymentBanner(null)}
              aria-label="Dismiss payment notification"
              className="p-1 rounded hover:bg-black/5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Banned IP / Account Screen */}
      {authReady && user && ipBannedMessage ? (
        <main className="max-w-lg mx-auto px-4 py-16">
          <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
            <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Ban className="w-5 h-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold text-zinc-950">
              Access Restricted
            </h1>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              {ipBannedMessage}
            </p>
            <button
              type="button"
              onClick={() => void signOutAccount()}
              className="mt-6 px-4 py-2 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              Sign Out
            </button>
          </div>
        </main>
      ) : authReady && !user && activeView === 'studio' ? (
        /* Signed-out Front-Door Sign-In Window */
        <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col items-center justify-center">
          <SignInWindow isModal={false} />
        </main>
      ) : (
        <>
          {activeView === 'studio' && (
            <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              {/* Voice Identity & Starter Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-200">
                <div className="flex items-center gap-3.5 min-w-0">
                  <VoiceAvatar
                    voice={selectedVoice}
                    sizeClass="w-12 h-12"
                    roundedClass="rounded-lg"
                  />

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-xl font-bold tracking-tight text-zinc-950 truncate">
                        {selectedVoice.name}
                      </h1>
                      <span aria-hidden="true" className="text-zinc-300">
                        ·
                      </span>
                      <span className="text-xs font-medium text-zinc-600 truncate">
                        {selectedVoice.categoryLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowVoicePickerModal(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:text-zinc-950 bg-white border border-zinc-200 hover:border-zinc-400 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Switch Voice ({VOICES.length})</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5 truncate">
                      {selectedVoice.accent} · {selectedVoice.register} · Auto-Tag Enabled
                      {isUnlimitedOwner ? ' · Free Unlimited Studio' : ''}
                    </p>
                  </div>
                </div>

                {/* Starter Scripts */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                  <span className="text-xs text-zinc-400 shrink-0 mr-1">Try sample:</span>
                  {SCRIPT_STARTERS.map((starter) => (
                    <button
                      key={starter.id}
                      type="button"
                      onClick={() => {
                        setScriptText(starter.rawText);
                        setTonePreset(starter.tonePreset);
                        setLastUntaggedText(null);
                        setTagSummary(null);
                        setErrorMessage(null);
                        setEditorMode('edit');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-950 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {starter.category}
                    </button>
                  ))}
                </div>
              </div>

              {/* Paywall Banner for non-free signed-in accounts without an active paid plan */}
              {user && account && !isUnlimitedOwner && account.plan === 'none' && (
                <div className="mt-5 p-4 bg-white border border-zinc-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-950">
                      Choose a monthly plan for {user.email}
                    </h2>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      Select Starter ($1.00/mo · 30,000 monthly credits) or Pro ($11.99/mo · 90 monthly credits) to synthesize speech across all 27 studio voices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPlansModal(true)}
                    className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Select a Plan
                  </button>
                </div>
              )}

              {/* Main 2-Column Workstation */}
              <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left/Center: Script Composer */}
                <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl overflow-hidden">
                  {/* Composer Toolbar */}
                  <div className="px-4 sm:px-5 py-3 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                    {/* Edit vs Tagged View */}
                    <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setEditorMode('edit')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          editorMode === 'edit'
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Edit Script
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorMode('preview')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          editorMode === 'preview'
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Tagged View{hasTags ? ` (${metrics.tagCount})` : ''}
                      </button>
                    </div>

                    {/* Auto-Tag Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        role="group"
                        aria-label="Auto-tag intensity"
                        className="flex items-center gap-0.5 p-1 bg-zinc-100 rounded-lg"
                      >
                        {(['subtle', 'balanced', 'cinematic'] as const).map((level) => (
                          <button
                            key={level}
                            type="button"
                            onClick={() => setTagIntensity(level)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                              tagIntensity === level
                                ? 'bg-white text-zinc-950 shadow-sm'
                                : 'text-zinc-500 hover:text-zinc-900'
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={isAutoTagging || isGenerating || !scriptText.trim()}
                        onClick={handleAutoTag}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        {isAutoTagging ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isAutoTagging ? 'Tagging...' : 'Auto-Tag Script'}</span>
                      </button>

                      {hasTags && (
                        <button
                          type="button"
                          onClick={handleStripTags}
                          className="px-2.5 py-2 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors whitespace-nowrap"
                        >
                          Strip Tags
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Insert Tag Strip */}
                  <div className="px-4 sm:px-5 py-2.5 border-b border-zinc-100 bg-zinc-50/70 flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-xs text-zinc-500 shrink-0 mr-1">Insert tag:</span>
                    {QUICK_PALETTE_TAGS.map((tag) => (
                      <button
                        key={tag.tag}
                        type="button"
                        title={tag.description}
                        onClick={() => insertTagAtCursor(tag.tag)}
                        className="px-2 py-1 font-mono text-xs text-zinc-700 hover:text-blue-700 bg-white border border-zinc-200 hover:border-blue-300 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        {tag.tag}
                      </button>
                    ))}
                  </div>

                  {/* Editor Body */}
                  <div className="p-4 sm:p-5">
                    {editorMode === 'edit' ? (
                      <textarea
                        ref={textareaRef}
                        value={scriptText}
                        onChange={(e) => {
                          setScriptText(e.target.value.slice(0, MAX_CHARS));
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder={`Type or paste any plain script here. Click 'Auto-Tag Script' to let ${selectedVoice.name}'s director automatically insert expressive cues like [calm], [breath], [whispers], or [laugh]...`}
                        rows={10}
                        className="w-full min-h-[260px] resize-y text-base leading-relaxed text-zinc-900 placeholder:text-zinc-400 bg-transparent focus:outline-none"
                      />
                    ) : (
                      <div className="min-h-[260px] text-base leading-relaxed text-zinc-900 whitespace-pre-wrap">
                        {scriptText.trim().length === 0 ? (
                          <p className="text-zinc-400">
                            Your script is empty. Switch to Edit Script to type, or load a sample above.
                          </p>
                        ) : (
                          tokens.map((token, idx) => {
                            if (token.type === 'text') {
                              return <React.Fragment key={idx}>{token.value}</React.Fragment>;
                            }
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleRemoveTagToken(idx)}
                                title={
                                  token.known
                                    ? `${token.known.description} (Click to remove)`
                                    : 'Custom delivery tag (Click to remove)'
                                }
                                className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 align-baseline font-mono text-[13px] font-medium text-blue-700 bg-blue-50 hover:bg-red-50 hover:text-red-700 border border-blue-200/80 hover:border-red-200 rounded transition-colors group"
                              >
                                <span>{token.value}</span>
                                <X className="w-3 h-3 opacity-50 group-hover:opacity-100" />
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* Directing Note after Auto-Tag */}
                    {tagSummary && (
                      <div className="mt-4 pt-3 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-600">
                        <div className="flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{tagSummary}</span>
                        </div>
                        {lastUntaggedText && (
                          <button
                            type="button"
                            onClick={handleRestoreUntagged}
                            className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore plain text</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Validation / API Error Banner */}
                    {errorMessage && (
                      <div
                        role="alert"
                        className="mt-4 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 text-xs text-red-700"
                      >
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{errorMessage}</span>
                        </div>
                        {user && !isUnlimitedOwner && account?.plan === 'none' && (
                          <button
                            type="button"
                            onClick={() => setShowPlansModal(true)}
                            className="font-semibold underline whitespace-nowrap shrink-0"
                          >
                            View Plans
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Composer Action Footer */}
                  <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-100 bg-zinc-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 font-mono tabular-nums">
                      {!isUnlimitedOwner && (
                        <>
                          <span className="font-semibold text-zinc-900">
                            Word Counter: {metrics.spokenWords.toLocaleString()} words
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>
                        {metrics.characters.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{metrics.tagCount} tags</span>
                      <span aria-hidden="true">·</span>
                      <span>~{metrics.estimatedSeconds}s read</span>
                      {!isUnlimitedOwner && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-700">Cost: {estimatedCostLabel}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <label className="inline-flex items-center gap-2 text-xs text-zinc-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoTagOnGenerate}
                          onChange={(e) => setAutoTagOnGenerate(e.target.checked)}
                          className="w-3.5 h-3.5 accent-zinc-950 rounded"
                        />
                        <span className="whitespace-nowrap">Auto-tag if untagged</span>
                      </label>

                      <button
                        type="button"
                        disabled={isGenerating || isAutoTagging || !scriptText.trim()}
                        onClick={() => synthesizeScript()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Generating Audio...</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4" />
                            <span>Generate Speech</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Inspector Sidebar */}
                <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg w-full">
                      <button
                        type="button"
                        onClick={() => setInspectorTab('settings')}
                        className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          inspectorTab === 'settings'
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Voice Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectorTab('recent')}
                        className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          inspectorTab === 'recent'
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Recent Takes ({takes.length})
                      </button>
                    </div>
                  </div>

                  {inspectorTab === 'settings' ? (
                    <div className="p-5 space-y-6">
                      {/* Tone Preset */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-zinc-900">
                            {selectedVoice.name} Delivery Tone
                          </span>
                          <button
                            type="button"
                            onClick={handleResetSettings}
                            className="text-xs text-zinc-500 hover:text-zinc-900 transition-colors"
                          >
                            Reset defaults
                          </button>
                        </div>
                        <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden">
                          {TONE_PRESETS.map((preset) => {
                            const selected = tonePreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setTonePreset(preset.id)}
                                className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                                  selected
                                    ? 'bg-zinc-950 text-white'
                                    : 'bg-white text-zinc-900 hover:bg-zinc-50'
                                }`}
                              >
                                <div className="text-xs font-medium">{preset.label}</div>
                                <div
                                  className={`text-[11px] mt-0.5 ${
                                    selected ? 'text-zinc-300' : 'text-zinc-500'
                                  }`}
                                >
                                  {preset.summary}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Pacing Mode */}
                      <div>
                        <span className="block text-xs font-semibold text-zinc-900 mb-2">
                          Cadence & Pacing
                        </span>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-lg">
                          {(['measured', 'natural', 'brisk'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPacing(mode)}
                              className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                                pacing === mode
                                  ? 'bg-white text-zinc-950 shadow-sm'
                                  : 'text-zinc-600 hover:text-zinc-950'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Expressiveness Slider */}
                      <div>
                        <div className="flex items-center justify-between text-xs mb-2">
                          <label htmlFor="expr-slider" className="font-semibold text-zinc-900">
                            Expressive Range
                          </label>
                          <span className="font-mono tabular-nums text-zinc-500">
                            {expressiveness}%
                          </span>
                        </div>
                        <input
                          id="expr-slider"
                          type="range"
                          min={0}
                          max={100}
                          value={expressiveness}
                          onChange={(e) => setExpressiveness(Number(e.target.value))}
                          className="w-full studio-slider"
                        />
                        <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                          <span>Steady</span>
                          <span>Dynamic</span>
                        </div>
                      </div>

                      {/* Clarity Slider */}
                      <div>
                        <div className="flex items-center justify-between text-xs mb-2">
                          <label htmlFor="clarity-slider" className="font-semibold text-zinc-900">
                            Mic Proximity & Clarity
                          </label>
                          <span className="font-mono tabular-nums text-zinc-500">
                            {clarity}%
                          </span>
                        </div>
                        <input
                          id="clarity-slider"
                          type="range"
                          min={0}
                          max={100}
                          value={clarity}
                          onChange={(e) => setClarity(Number(e.target.value))}
                          className="w-full studio-slider"
                        />
                        <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                          <span>Ambient Room</span>
                          <span>Close Studio Mic</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4">
                      {takes.length === 0 ? (
                        <div className="py-10 text-center">
                          <p className="text-xs font-medium text-zinc-700">No takes recorded yet</p>
                          <p className="text-xs text-zinc-500 mt-1">
                            Click Generate Speech to create your first Adam take.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="divide-y divide-zinc-100">
                            {takes.slice(0, 5).map((take) => {
                              const isCurrent = activeTake?.id === take.id;
                              return (
                                <div key={take.id} className="py-3 flex items-start gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => handlePlayTake(take)}
                                    aria-label="Play take"
                                    className={`mt-0.5 w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                                      isCurrent
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-zinc-950 text-white hover:bg-zinc-800'
                                    }`}
                                  >
                                    <Play className="w-3 h-3 fill-current ml-0.5" />
                                  </button>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                                      <span className="font-semibold text-zinc-950">
                                        {take.voiceName || 'Adam'}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-medium text-zinc-700 capitalize">
                                        {take.tonePreset}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums">
                                        {take.durationSeconds.toFixed(1)}s
                                      </span>
                                    </div>
                                    <p className="text-xs text-zinc-700 line-clamp-2 mt-0.5">
                                      {stripAudioTags(take.taggedText)}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {takes.length > 5 && (
                            <button
                              type="button"
                              onClick={() => setActiveView('history')}
                              className="mt-3 w-full py-2 text-xs font-medium text-zinc-700 hover:text-zinc-950 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors"
                            >
                              View all {takes.length} takes
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </aside>
              </div>
            </main>
          )}

          {activeView === 'history' && (
            <TakeHistoryView
              takes={takes}
              activeTakeId={activeTake?.id ?? null}
              onPlayTake={handlePlayTake}
              onLoadIntoEditor={handleLoadIntoEditor}
              onDeleteTake={handleDeleteTake}
              onClearAll={handleClearAllTakes}
              onGoToStudio={() => setActiveView('studio')}
            />
          )}

          {activeView === 'guide' && (
            <AutoTagGuideView
              onTryTagExample={(exampleText) => {
                setScriptText(exampleText);
                setEditorMode('preview');
                setTagSummary(null);
                setErrorMessage(null);
                setActiveView('studio');
              }}
            />
          )}

          {activeView === 'gallery' && (
            <VoiceGalleryView
              selectedVoiceId={selectedVoice.id}
              loadingDemoVoiceId={loadingDemoVoiceId}
              playingDemoVoiceId={playingDemoVoiceId}
              demoError={demoError}
              onListenDemo={(voice) => void handleListenDemo(voice)}
              onSelectVoiceForStudio={(voice) => {
                setSelectedVoiceId(voice.id);
                setErrorMessage(null);
                setActiveView('studio');
              }}
            />
          )}
        </>
      )}

      {showVoicePickerModal && (
        <VoicePickerModal
          selectedVoiceId={selectedVoice.id}
          loadingDemoVoiceId={loadingDemoVoiceId}
          playingDemoVoiceId={playingDemoVoiceId}
          onSelectVoice={(voice) => {
            setSelectedVoiceId(voice.id);
            setErrorMessage(null);
          }}
          onQuickAuditionVoice={(voice) => void handleListenDemo(voice)}
          onClose={() => setShowVoicePickerModal(false)}
        />
      )}

      {showSignInModal && (
        <SignInWindow
          isModal={true}
          onClose={() => setShowSignInModal(false)}
          onSignedIn={() => setErrorMessage(null)}
        />
      )}

      {showPlansModal && user && account && (
        <PlansModal
          user={user}
          account={account}
          onClose={() => setShowPlansModal(false)}
          onAccountUpdated={(next) => {
            setAccount(next);
            setErrorMessage(null);
          }}
        />
      )}

      {showAdminModal && user && isUnlimitedOwner && (
        <AdminConsoleModal
          adminUser={user}
          currentAdminIp={currentIp}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      <OfflineIndicator />

      <AudioPlayerBar
        take={activeTake}
        autoPlaySignal={autoPlaySignal}
        onPlaybackEnded={() => setPlayingDemoVoiceId(null)}
        onClose={() => {
          setPlayingDemoVoiceId(null);
          setActiveTake(null);
        }}
      />
    </div>
  );
}
