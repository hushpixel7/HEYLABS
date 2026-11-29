# Security Specification — Adam Studio Auth & Billing Rules

## 1. Data Invariants
1. **Exclusive Free Tier**: Only verified `hushpixel7@gmail.com` may hold `plan: "unlimited_free"`. All other authenticated accounts initialize with `plan: "none"` and `creditsRemaining: 0`.
2. **PII Isolation**: `/users/{userId}` documents contain `email` and may only be read (`get`) by the owning UID or the verified admin (`hushpixel7@gmail.com`). Blanket `list` access by non-admins is denied.
3. **Immutable Ownership & Timestamps**: `uid`, `email`, and `createdAt` cannot be modified after document creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Plan Integrity**: `starter` strictly enforces `creditsLimit == 30000` (`amountUsd == 1`), and `pro` strictly enforces `creditsLimit == 90` (`amountUsd == 11.99`). `creditsRemaining` can never exceed `creditsLimit` or drop below `0`.
5. **Atomic Subscription Receipts**: `/users/{userId}/payments/{paymentId}` documents can only be created atomically alongside a matching parent `/users/{userId}` plan update (`getAfter`), and are immutable once created.

## 2. Adversarial Test Matrix (Dirty Dozen)
1. Unauthenticated read or write to `/users/{userId}` -> `PERMISSION_DENIED`
2. Unverified email (`email_verified: false`) attempting to create `/users/{userId}` -> `PERMISSION_DENIED`
3. Non-admin user creating `/users/{uid}` with `plan: "unlimited_free"` -> `PERMISSION_DENIED`
4. Non-admin user creating `/users/{uid}` with `creditsRemaining: 30000` without paying -> `PERMISSION_DENIED`
5. User A reading or updating User B's `/users/{userB}` document -> `PERMISSION_DENIED`
6. Non-admin user querying `list` on `/users` collection -> `PERMISSION_DENIED`
7. Shadow field injection (`isAdmin: true`) during user create or update -> `PERMISSION_DENIED`
8. Spoofed timestamp (`createdAt` or `updatedAt` != `request.time`) -> `PERMISSION_DENIED`
9. Credit inflation attack (non-admin updating `creditsRemaining` higher than `existing().creditsRemaining` on a deduction) -> `PERMISSION_DENIED`
10. Mismatched plan/credits (`plan: "starter"` with `creditsLimit: 999999`) -> `PERMISSION_DENIED`
11. Forged payment receipt without atomic parent plan update -> `PERMISSION_DENIED`
12. Deleting or mutating an existing `/users/{userId}/payments/{paymentId}` receipt -> `PERMISSION_DENIED`
