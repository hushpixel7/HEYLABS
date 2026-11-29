import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const UNLIMITED_FREE_EMAIL = 'hushpixel7@gmail.com';
export const NAYAPAY_NUMBER = '03035265794';

export type AccountPlan = 'unlimited_free' | 'none' | 'starter' | 'pro';
export type AuthProviderKind = 'google.com' | 'password';

export interface UserAccountDoc {
  uid: string;
  email: string;
  displayName: string;
  authProvider: AuthProviderKind;
  plan: AccountPlan;
  creditsRemaining: number;
  creditsLimit: number;
  wordsUsed: number;
  lastIp: string;
  isBanned: boolean;
  lastPaymentId: string;
  billingCycleEnd: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BannedIpDoc {
  ipKey: string;
  ipAddress: string;
  reason: string;
  bannedBy: string;
  createdAt?: Timestamp;
}

export interface PaymentReceiptDoc {
  id: string;
  userId: string;
  plan: 'starter' | 'pro';
  amountUsd: number;
  creditsGranted: number;
  method: 'stripe' | 'nayapay';
  reference: string;
  cardLast4: string;
  status: 'active';
  createdAt?: Timestamp;
}

export interface PaymentRequestDoc {
  requestId: string;
  userId: string;
  userEmail: string;
  plan: 'starter' | 'pro';
  amountUsd: number;
  creditsGranted: number;
  method: 'nayapay';
  targetNumber: string;
  senderNumber: string;
  tid: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const PLAN_CATALOG = {
  starter: {
    id: 'starter' as const,
    name: 'Starter',
    priceUsd: 1,
    priceLabel: '$1.00',
    credits: 30000,
    creditsLabel: '30,000 monthly credits',
    unitLabel: '1 credit per spoken character',
    audience: 'For regular scripts & testing',
  },
  pro: {
    id: 'pro' as const,
    name: 'Pro',
    priceUsd: 11.99,
    priceLabel: '$11.99',
    credits: 90,
    creditsLabel: '90 monthly credits',
    unitLabel: '1 credit per take (up to 4,000 chars each)',
    audience: 'For studio & long-form production',
  },
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isUnlimitedFreeEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === UNLIMITED_FREE_EMAIL);
}

export function computeCreditCost(plan: AccountPlan, spokenCharCount: number): number {
  if (plan === 'unlimited_free') return 0;
  if (plan === 'pro') return 1;
  if (plan === 'starter') return Math.max(1, spokenCharCount);
  return 0;
}

export function resolveAuthProvider(user: User): AuthProviderKind {
  const hasGoogle = user.providerData?.some((p) => p.providerId === 'google.com');
  return hasGoogle ? 'google.com' : 'password';
}

export function toIpKey(ip: string): string {
  const cleaned = ip.trim().replace(/[^a-zA-Z0-9]/g, '_');
  return (cleaned || 'unknown').slice(0, 128);
}

function nextMonthIso(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function createAccountWithEmailPassword(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName.trim();
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) });
  }
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-blocking if verification email throttled
  }
  return cred.user;
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserAccount(
  user: User,
  clientIp = 'unknown'
): Promise<UserAccountDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const isOwnerFree = isUnlimitedFreeEmail(user.email) && user.emailVerified;
  const authProvider = resolveAuthProvider(user);
  const safeIp = (clientIp || 'unknown').slice(0, 64);
  const safeName = (user.displayName || user.email?.split('@')[0] || 'Studio User').slice(
    0,
    120
  );

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const initialDoc = {
        uid: user.uid,
        email: (user.email || '').slice(0, 254),
        displayName: safeName,
        authProvider,
        plan: isOwnerFree ? ('unlimited_free' as const) : ('none' as const),
        creditsRemaining: isOwnerFree ? 1000000 : 0,
        creditsLimit: isOwnerFree ? 1000000 : 0,
        wordsUsed: 0,
        lastIp: safeIp,
        isBanned: false,
        lastPaymentId: '',
        billingCycleEnd: nextMonthIso(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, initialDoc);
      const createdSnap = await getDoc(ref);
      return createdSnap.data() as UserAccountDoc;
    }

    const rawExisting = snap.data() as Record<string, unknown>;
    const requiredKeys = [
      'uid',
      'email',
      'displayName',
      'authProvider',
      'plan',
      'creditsRemaining',
      'creditsLimit',
      'wordsUsed',
      'lastIp',
      'isBanned',
      'lastPaymentId',
      'billingCycleEnd',
      'createdAt',
      'updatedAt',
    ];
    const existingKeys = Object.keys(rawExisting);
    const hasExactKeys =
      requiredKeys.every((k) => existingKeys.includes(k)) &&
      existingKeys.every((k) => requiredKeys.includes(k));
    const hasTimestampCreatedAt = Boolean(
      rawExisting.createdAt &&
        typeof (rawExisting.createdAt as Timestamp).toMillis === 'function'
    );
    const hasValidSchema =
      hasExactKeys &&
      hasTimestampCreatedAt &&
      rawExisting.uid === user.uid &&
      typeof rawExisting.email === 'string' &&
      typeof rawExisting.displayName === 'string' &&
      (rawExisting.authProvider === 'google.com' ||
        rawExisting.authProvider === 'password') &&
      (rawExisting.plan === 'unlimited_free' ||
        rawExisting.plan === 'none' ||
        rawExisting.plan === 'starter' ||
        rawExisting.plan === 'pro') &&
      typeof rawExisting.creditsRemaining === 'number' &&
      typeof rawExisting.creditsLimit === 'number' &&
      typeof rawExisting.wordsUsed === 'number' &&
      typeof rawExisting.lastIp === 'string' &&
      typeof rawExisting.isBanned === 'boolean' &&
      typeof rawExisting.lastPaymentId === 'string' &&
      typeof rawExisting.billingCycleEnd === 'string' &&
      rawExisting.billingCycleEnd.length <= 40;

    if (!hasValidSchema) {
      const existingPlan = rawExisting.plan;
      const safePlan: AccountPlan = isOwnerFree
        ? 'unlimited_free'
        : existingPlan === 'starter' || existingPlan === 'pro' || existingPlan === 'none'
          ? existingPlan
          : 'none';
      const safeCreditsRemaining = isOwnerFree
        ? 1000000
        : typeof rawExisting.creditsRemaining === 'number' &&
            Number.isInteger(rawExisting.creditsRemaining) &&
            rawExisting.creditsRemaining >= 0
          ? Math.min(1000000, rawExisting.creditsRemaining)
          : 0;
      const safeCreditsLimit = isOwnerFree
        ? 1000000
        : typeof rawExisting.creditsLimit === 'number' &&
            Number.isInteger(rawExisting.creditsLimit) &&
            rawExisting.creditsLimit >= safeCreditsRemaining
          ? Math.min(1000000, rawExisting.creditsLimit)
          : safeCreditsRemaining;
      const safeWordsUsed =
        typeof rawExisting.wordsUsed === 'number' &&
        Number.isInteger(rawExisting.wordsUsed) &&
        rawExisting.wordsUsed >= 0
          ? Math.min(100000000, rawExisting.wordsUsed)
          : 0;
      const safePaymentId =
        typeof rawExisting.lastPaymentId === 'string'
          ? rawExisting.lastPaymentId.slice(0, 128)
          : '';
      const safeCycleEnd =
        typeof rawExisting.billingCycleEnd === 'string' &&
        rawExisting.billingCycleEnd.length > 0 &&
        rawExisting.billingCycleEnd.length <= 40
          ? rawExisting.billingCycleEnd
          : nextMonthIso();
      const safeEmail =
        typeof rawExisting.email === 'string' && rawExisting.email.length >= 3
          ? rawExisting.email.slice(0, 254)
          : (user.email || '').slice(0, 254);

      await setDoc(ref, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        authProvider,
        plan: safePlan,
        creditsRemaining: safeCreditsRemaining,
        creditsLimit: safeCreditsLimit,
        wordsUsed: safeWordsUsed,
        lastIp: safeIp,
        isBanned: isOwnerFree ? false : Boolean(rawExisting.isBanned),
        lastPaymentId: safePaymentId,
        billingCycleEnd: safeCycleEnd,
        createdAt: hasTimestampCreatedAt ? rawExisting.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const migratedSnap = await getDoc(ref);
      return migratedSnap.data() as UserAccountDoc;
    }

    const existing = snap.data() as UserAccountDoc;
    if (
      isOwnerFree &&
      (existing.plan !== 'unlimited_free' ||
        existing.creditsRemaining !== 1000000 ||
        existing.creditsLimit !== 1000000 ||
        existing.isBanned !== false ||
        existing.lastIp !== safeIp ||
        existing.authProvider !== authProvider ||
        existing.displayName !== safeName)
    ) {
      await updateDoc(ref, {
        displayName: safeName,
        authProvider,
        plan: 'unlimited_free',
        creditsRemaining: 1000000,
        creditsLimit: 1000000,
        lastIp: safeIp,
        billingCycleEnd: nextMonthIso(),
        updatedAt: serverTimestamp(),
      });
      const updatedSnap = await getDoc(ref);
      return updatedSnap.data() as UserAccountDoc;
    }

    if (
      existing.lastIp !== safeIp ||
      existing.authProvider !== authProvider ||
      existing.displayName !== safeName
    ) {
      await updateDoc(ref, {
        displayName: safeName,
        authProvider,
        lastIp: safeIp,
        updatedAt: serverTimestamp(),
      });
      const updatedSnap = await getDoc(ref);
      return updatedSnap.data() as UserAccountDoc;
    }

    return existing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function activateSubscriptionPlan(
  user: User,
  plan: 'starter' | 'pro',
  cardLast4: string,
  stripeSessionId: string
): Promise<UserAccountDoc> {
  const spec = PLAN_CATALOG[plan];
  const paymentId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const userPath = `users/${user.uid}`;
  const paymentRef = doc(db, 'users', user.uid, 'payments', paymentId);
  const userRef = doc(db, 'users', user.uid);
  const cycleEnd = nextMonthIso();

  try {
    const batch = writeBatch(db);
    batch.set(paymentRef, {
      userId: user.uid,
      plan,
      amountUsd: spec.priceUsd,
      creditsGranted: spec.credits,
      method: 'stripe',
      reference: stripeSessionId.slice(0, 128),
      cardLast4: cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '0'),
      status: 'active',
      createdAt: serverTimestamp(),
    });
    batch.update(userRef, {
      plan,
      creditsRemaining: spec.credits,
      creditsLimit: spec.credits,
      lastPaymentId: paymentId,
      billingCycleEnd: cycleEnd,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const updated = await getDoc(userRef);
    return updated.data() as UserAccountDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function submitNayaPayRequest(
  user: User,
  plan: 'starter' | 'pro',
  senderNumber: string,
  tid: string
): Promise<PaymentRequestDoc> {
  const spec = PLAN_CATALOG[plan];
  const requestId = `np_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `paymentRequests/${requestId}`;
  const cleanSender = senderNumber.trim().slice(0, 24);
  const cleanTid = tid.trim().slice(0, 80);

  try {
    await setDoc(doc(db, 'paymentRequests', requestId), {
      requestId,
      userId: user.uid,
      userEmail: (user.email || '').slice(0, 254),
      plan,
      amountUsd: spec.priceUsd,
      creditsGranted: spec.credits,
      method: 'nayapay',
      targetNumber: NAYAPAY_NUMBER,
      senderNumber: cleanSender,
      tid: cleanTid,
      status: 'pending',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const snap = await getDoc(doc(db, 'paymentRequests', requestId));
    return snap.data() as PaymentRequestDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listMyPaymentRequests(uid: string): Promise<PaymentRequestDoc[]> {
  const path = 'paymentRequests';
  try {
    const q = query(
      collection(db, 'paymentRequests'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PaymentRequestDoc)
      .sort((a, b) => {
        const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllPaymentRequestsForAdmin(): Promise<PaymentRequestDoc[]> {
  const path = 'paymentRequests';
  try {
    const q = query(
      collection(db, 'paymentRequests'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentRequestDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveNayaPayRequestAsAdmin(
  reqDoc: PaymentRequestDoc
): Promise<void> {
  const spec = PLAN_CATALOG[reqDoc.plan];
  const paymentId = `pay_np_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const reqRef = doc(db, 'paymentRequests', reqDoc.requestId);
  const paymentRef = doc(db, 'users', reqDoc.userId, 'payments', paymentId);
  const userRef = doc(db, 'users', reqDoc.userId);
  const cycleEnd = nextMonthIso();
  const digits = reqDoc.senderNumber.replace(/\D/g, '');
  const last4 = (digits.slice(-4) || '0000').padStart(4, '0');

  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'approved',
      reviewedBy: UNLIMITED_FREE_EMAIL,
      updatedAt: serverTimestamp(),
    });
    batch.set(paymentRef, {
      userId: reqDoc.userId,
      plan: reqDoc.plan,
      amountUsd: spec.priceUsd,
      creditsGranted: spec.credits,
      method: 'nayapay',
      reference: reqDoc.tid.slice(0, 128),
      cardLast4: last4,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    batch.update(userRef, {
      plan: reqDoc.plan,
      creditsRemaining: spec.credits,
      creditsLimit: spec.credits,
      lastPaymentId: paymentId,
      billingCycleEnd: cycleEnd,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `paymentRequests/${reqDoc.requestId}`);
  }
}

export async function rejectNayaPayRequestAsAdmin(requestId: string): Promise<void> {
  const path = `paymentRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'paymentRequests', requestId), {
      status: 'rejected',
      reviewedBy: UNLIMITED_FREE_EMAIL,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deductUserCreditsAndWords(
  user: User,
  currentCredits: number,
  cost: number,
  currentWordsUsed: number,
  addedWords: number
): Promise<{ creditsRemaining: number; wordsUsed: number }> {
  const nextBalance = cost > 0 ? Math.max(0, currentCredits - cost) : currentCredits;
  const nextWords = Math.max(currentWordsUsed, currentWordsUsed + Math.max(0, addedWords));
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      creditsRemaining: nextBalance,
      wordsUsed: nextWords,
      updatedAt: serverTimestamp(),
    });
    return { creditsRemaining: nextBalance, wordsUsed: nextWords };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserPayments(uid: string): Promise<PaymentReceiptDoc[]> {
  const path = `users/${uid}/payments`;
  try {
    const q = query(
      collection(db, 'users', uid, 'payments'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PaymentReceiptDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllUsersForAdmin(): Promise<UserAccountDoc[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserAccountDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listBannedIpsForAdmin(): Promise<BannedIpDoc[]> {
  const path = 'bannedIps';
  try {
    const q = query(collection(db, 'bannedIps'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BannedIpDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function banIpInFirestore(
  ipAddress: string,
  reason: string,
  targetUid?: string
): Promise<BannedIpDoc> {
  const cleanIp = ipAddress.trim().slice(0, 64);
  const ipKey = toIpKey(cleanIp);
  const path = `bannedIps/${ipKey}`;
  try {
    const docData = {
      ipKey,
      ipAddress: cleanIp,
      reason: (reason.trim() || 'Blocked for phishing / suspicious activity').slice(0, 200),
      bannedBy: UNLIMITED_FREE_EMAIL,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'bannedIps', ipKey), docData);
    if (targetUid && targetUid !== auth.currentUser?.uid) {
      await updateDoc(doc(db, 'users', targetUid), {
        isBanned: true,
        updatedAt: serverTimestamp(),
      });
    }
    const created = await getDoc(doc(db, 'bannedIps', ipKey));
    return created.data() as BannedIpDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unbanIpInFirestore(
  ipKey: string,
  targetUid?: string
): Promise<void> {
  const path = `bannedIps/${ipKey}`;
  try {
    await deleteDoc(doc(db, 'bannedIps', ipKey));
    if (targetUid && targetUid !== auth.currentUser?.uid) {
      await updateDoc(doc(db, 'users', targetUid), {
        isBanned: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
