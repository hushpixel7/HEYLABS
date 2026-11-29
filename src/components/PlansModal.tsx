import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Smartphone,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  NAYAPAY_NUMBER,
  PLAN_CATALOG,
  activateSubscriptionPlan,
  listMyPaymentRequests,
  submitNayaPayRequest,
  type PaymentRequestDoc,
  type UserAccountDoc,
} from '../lib/firebase';

interface PlansModalProps {
  user: User;
  account: UserAccountDoc;
  onClose: () => void;
  onAccountUpdated: (next: UserAccountDoc) => void;
}

interface PaymentConfigResponse {
  stripeConfigured: boolean;
  nayapayNumber: string;
  nayapayAccountTitle: string;
  pkrEstimates: {
    starter: number;
    pro: number;
  };
}

export const PlansModal: React.FC<PlansModalProps> = ({
  user,
  account,
  onClose,
  onAccountUpdated,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'starter' | 'pro' | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'nayapay'>('stripe');

  const [configLoading, setConfigLoading] = useState(true);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse>({
    stripeConfigured: false,
    nayapayNumber: NAYAPAY_NUMBER,
    nayapayAccountTitle: 'HEY LABS',
    pkrEstimates: { starter: 280, pro: 3350 },
  });

  // Stripe Checkout state
  const [creatingStripeSession, setCreatingStripeSession] = useState(false);
  const [verifyingStripeSession, setVerifyingStripeSession] = useState(false);
  const [stripeSessionId, setStripeSessionId] = useState<string | null>(null);
  const [stripeCheckoutUrl, setStripeCheckoutUrl] = useState<string | null>(null);

  // NayaPay state
  const [senderNumber, setSenderNumber] = useState('');
  const [tid, setTid] = useState('');
  const [submittingNayaPay, setSubmittingNayaPay] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [myRequests, setMyRequests] = useState<PaymentRequestDoc[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [cfgRes, reqList] = await Promise.all([
          fetch('/api/payments/config'),
          listMyPaymentRequests(user.uid).catch(() => [] as PaymentRequestDoc[]),
        ]);
        if (cfgRes.ok && active) {
          const cfg = (await cfgRes.json()) as PaymentConfigResponse;
          setPaymentConfig(cfg);
          if (!cfg.stripeConfigured) {
            setPaymentMethod('nayapay');
          }
        }
        if (active) {
          setMyRequests(reqList);
        }
      } catch {
        // Fallback defaults already set
      } finally {
        if (active) setConfigLoading(false);
      }
    };

    void loadInitial();
    return () => {
      active = false;
    };
  }, [user.uid]);

  const handleCopyNayaPay = async () => {
    try {
      await navigator.clipboard.writeText(paymentConfig.nayapayNumber);
      setCopiedNumber(true);
      window.setTimeout(() => setCopiedNumber(false), 1800);
    } catch {
      setError(`Copy this NayaPay number manually: ${paymentConfig.nayapayNumber}`);
    }
  };

  const handleStartStripeCheckout = async () => {
    if (!selectedPlan) return;
    setError(null);
    setSuccessMessage(null);
    setCreatingStripeSession(true);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ plan: selectedPlan }),
      });

      const data = (await res.json()) as {
        sessionId?: string;
        checkoutUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.sessionId || !data.checkoutUrl) {
        throw new Error(data.error || 'Unable to start Stripe Checkout.');
      }

      if (!data.checkoutUrl.startsWith('https://checkout.stripe.com/')) {
        throw new Error('Unexpected checkout destination returned by server.');
      }

      setStripeSessionId(data.sessionId);
      setStripeCheckoutUrl(data.checkoutUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to start Stripe Checkout.'
      );
    } finally {
      setCreatingStripeSession(false);
    }
  };

  const handleVerifyStripePayment = async () => {
    if (!stripeSessionId) return;
    setError(null);
    setSuccessMessage(null);
    setVerifyingStripeSession(true);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/stripe/verify-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ sessionId: stripeSessionId }),
      });

      const data = (await res.json()) as {
        verified?: boolean;
        sessionId?: string;
        plan?: 'starter' | 'pro';
        cardLast4?: string;
        error?: string;
      };

      if (!res.ok || !data.verified || !data.plan || !data.sessionId) {
        throw new Error(
          data.error || 'Stripe payment is not marked as paid yet.'
        );
      }

      const updated = await activateSubscriptionPlan(
        user,
        data.plan,
        data.cardLast4 || '0000',
        data.sessionId
      );
      onAccountUpdated(updated);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to verify Stripe payment.'
      );
    } finally {
      setVerifyingStripeSession(false);
    }
  };

  const handleSubmitNayaPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;

    const cleanSender = senderNumber.trim();
    const digitsOnly = cleanSender.replace(/\D/g, '');
    const cleanTid = tid.trim();

    if (digitsOnly.length < 7 || cleanSender.length > 24) {
      setError('Enter the mobile number you sent the NayaPay transfer from (e.g. 03XX-XXXXXXX).');
      return;
    }
    if (cleanTid.length < 4 || cleanTid.length > 80) {
      setError('Enter your valid NayaPay Transaction ID / Reference (at least 4 characters).');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setSubmittingNayaPay(true);

    try {
      const created = await submitNayaPayRequest(
        user,
        selectedPlan,
        cleanSender,
        cleanTid
      );
      setMyRequests((prev) => [created, ...prev]);
      setSenderNumber('');
      setTid('');
      setSuccessMessage(
        `NayaPay transfer submitted (TID: ${created.tid}). Once ${paymentConfig.nayapayNumber} is verified by the admin, your ${PLAN_CATALOG[selectedPlan].name} credits will activate automatically.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit NayaPay verification request.'
      );
    } finally {
      setSubmittingNayaPay(false);
    }
  };

  const selectedPkrEstimate = selectedPlan
    ? paymentConfig.pkrEstimates[selectedPlan]
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plans-modal-title"
        className="w-full max-w-2xl bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden my-auto"
      >
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h2
              id="plans-modal-title"
              className="font-display text-xl font-bold text-zinc-950"
            >
              Choose Your Monthly Plan
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Signed in as {account.email} · Free unlimited access is reserved exclusively for hushpixel7@gmail.com
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plans window"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-6">
          {/* Plan Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['starter', 'pro'] as const).map((planKey) => {
              const plan = PLAN_CATALOG[planKey];
              const isSelected = selectedPlan === planKey;
              const isCurrent = account.plan === planKey;
              return (
                <div
                  key={plan.id}
                  className={`border rounded-xl p-5 flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-zinc-950 bg-zinc-50/70'
                      : 'border-zinc-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-zinc-950">
                        {plan.name}
                      </span>
                      {isCurrent && (
                        <span className="text-xs font-medium text-emerald-700">
                          Current Plan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">{plan.audience}</p>

                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="font-display text-3xl font-bold tabular-nums text-zinc-950">
                        {plan.priceLabel}
                      </span>
                      <span className="text-xs text-zinc-500">
                        / mo · ~PKR {paymentConfig.pkrEstimates[planKey].toLocaleString()}
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs text-zinc-700 border-t border-zinc-100 pt-4">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                        <span className="font-medium tabular-nums">
                          {plan.creditsLabel}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                        <span>{plan.unitLabel}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                        <span>All 27 HEY LABS voices + AI Auto-Tagging + WAV export</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(planKey);
                      setError(null);
                      setSuccessMessage(null);
                      setStripeCheckoutUrl(null);
                      setStripeSessionId(null);
                    }}
                    className={`mt-5 w-full py-2 px-4 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-zinc-950 text-white'
                        : 'bg-white border border-zinc-300 text-zinc-900 hover:border-zinc-950'
                    }`}
                  >
                    {isSelected
                      ? `Selected ${plan.name}`
                      : isCurrent
                        ? `Renew ${plan.name} (${plan.priceLabel})`
                        : `Select ${plan.name} (${plan.priceLabel})`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Payment Method Section */}
          {selectedPlan && (
            <div className="pt-5 border-t border-zinc-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-950">
                  Pay for {PLAN_CATALOG[selectedPlan].name} —{' '}
                  {PLAN_CATALOG[selectedPlan].priceLabel}/mo (~PKR{' '}
                  {selectedPkrEstimate.toLocaleString()})
                </span>

                {/* Segmented Payment Method Selector */}
                <div className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('stripe');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      paymentMethod === 'stripe'
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Stripe (Card)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('nayapay');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      paymentMethod === 'nayapay'
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>NayaPay ({paymentConfig.nayapayNumber})</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'stripe' ? (
                <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                  {configLoading ? (
                    <div className="flex items-center gap-2 text-xs text-zinc-500 py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Checking Stripe Checkout configuration...</span>
                    </div>
                  ) : !paymentConfig.stripeConfigured ? (
                    <div className="space-y-2 text-xs text-zinc-600 leading-relaxed">
                      <p className="font-medium text-zinc-900">
                        Stripe Checkout is awaiting your <code className="font-mono">STRIPE_SECRET_KEY</code> in Settings → Secrets.
                      </p>
                      <p>
                        Stripe settles card payments into a Stripe-supported country bank account (not directly to Pakistani NayaPay mobile wallets). For direct local wallet transfers to{' '}
                        <span className="font-mono font-semibold text-zinc-900">
                          {paymentConfig.nayapayNumber}
                        </span>
                        , use the <strong className="text-zinc-900">NayaPay</strong> tab.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        Pay securely via Stripe Checkout (Visa, Mastercard, Apple Pay). Click below to open your hosted Stripe session, complete payment, and verify activation.
                      </p>

                      {!stripeCheckoutUrl ? (
                        <button
                          type="button"
                          disabled={creatingStripeSession}
                          onClick={() => void handleStartStripeCheckout()}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                        >
                          {creatingStripeSession ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Creating Stripe Session...</span>
                            </>
                          ) : (
                            <>
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>
                                Continue to Stripe Checkout ({PLAN_CATALOG[selectedPlan].priceLabel})
                              </span>
                            </>
                          )}
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <a
                            href={stripeCheckoutUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <span>Open Stripe Checkout</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            disabled={verifyingStripeSession}
                            onClick={() => void handleVerifyStripePayment()}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-zinc-900 bg-white hover:bg-zinc-100 border border-zinc-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                          >
                            {verifyingStripeSession ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Verifying with Stripe...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>I&apos;ve Completed Payment — Verify</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitNayaPay}
                  className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-200">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                        Send NayaPay Transfer To
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-mono text-lg font-bold tabular-nums text-zinc-950">
                          {paymentConfig.nayapayNumber}
                        </span>
                        <span className="text-xs text-zinc-500">
                          ({paymentConfig.nayapayAccountTitle})
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono tabular-nums text-zinc-700">
                        ~PKR {selectedPkrEstimate.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyNayaPay()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 bg-white border border-zinc-300 hover:border-zinc-950 rounded-md transition-colors whitespace-nowrap"
                      >
                        {copiedNumber ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Number</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Your NayaPay Mobile Number
                      </label>
                      <input
                        type="text"
                        required
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        placeholder="03XX-XXXXXXX"
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Transaction Reference / TID
                      </label>
                      <input
                        type="text"
                        required
                        value={tid}
                        onChange={(e) => setTid(e.target.value)}
                        placeholder="Enter NayaPay TID"
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-[11px] text-zinc-500">
                      Requests are verified by the HEY LABS administrator before credits are granted.
                    </p>
                    <button
                      type="submit"
                      disabled={submittingNayaPay}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {submittingNayaPay ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <span>Submit NayaPay TID</span>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}
            </div>
          )}

          {/* Submitted NayaPay Verification Status History */}
          {myRequests.length > 0 && (
            <div className="pt-4 border-t border-zinc-200">
              <h3 className="text-xs font-semibold text-zinc-900 mb-2">
                Your Recent NayaPay Transfer Submissions
              </h3>
              <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-100">
                {myRequests.map((reqItem) => (
                  <div
                    key={reqItem.requestId}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="font-mono tabular-nums text-zinc-700">
                      <span className="font-semibold text-zinc-950 capitalize">
                        {reqItem.plan}
                      </span>
                      <span aria-hidden="true" className="mx-1.5 text-zinc-300">
                        ·
                      </span>
                      <span>TID: {reqItem.tid}</span>
                      <span aria-hidden="true" className="mx-1.5 text-zinc-300">
                        ·
                      </span>
                      <span>From {reqItem.senderNumber}</span>
                    </div>
                    <span
                      className={`text-xs font-medium capitalize ${
                        reqItem.status === 'approved'
                          ? 'text-emerald-700'
                          : reqItem.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
