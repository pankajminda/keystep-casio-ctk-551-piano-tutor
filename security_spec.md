# KeyStep Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation**: Every `/learnerSync/{userId}` document belongs exclusively to `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's sync document.
2. **Verified Account Gate**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **No List Exposure**: `allow list` is explicitly denied on `/learnerSync/{userId}` to eliminate collection enumeration or scraping.
4. **Immutable Ownership & Timestamps**: `ownerId` must equal `userId` and `request.auth.uid` on create and remain unchanged on update. `createdAt == request.time` on create and is immutable on update; `updatedAt == request.time` on both create and update.
5. **Bounded Payload & Strict Schema**: Every field is type-checked, bounded in size (`displayName <= 100`, `lastPracticeDate <= 20`, `dailyGoalMinutes` in `5..120`, `schemaVersion == 1`, map key counts bounded), and shadow/ghost fields are blocked via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /learnerSync/userA` with `auth == null`.
2. **Cross-User Read**: `GET /learnerSync/userB` authenticated as `userA`.
3. **Collection Scrape**: `LIST /learnerSync` authenticated as `userA`.
4. **Unverified Email Write**: `CREATE /learnerSync/userA` with `email_verified: false`.
5. **Identity Spoofing on Create**: `CREATE /learnerSync/userA` with `ownerId: "userB"`.
6. **Shadow Field Injection on Create**: `CREATE /learnerSync/userA` adding ghost field `"isAdmin": true`.
7. **ID Poisoning**: `CREATE /learnerSync/../../../admin$bad` violating `isValidId(userId)`.
8. **Client-Forged Timestamp**: `CREATE /learnerSync/userA` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Immutable Field Tampering on Update**: `UPDATE /learnerSync/userA` changing `createdAt` or `ownerId`.
10. **Shadow Update Injection**: `UPDATE /learnerSync/userA` adding `"role": "superadmin"`.
11. **Value Poisoning**: `UPDATE /learnerSync/userA` setting `dailyGoalMinutes: 999999` or `displayName` to a 5KB string.
12. **Cross-User Delete**: `DELETE /learnerSync/userB` authenticated as `userA`.
