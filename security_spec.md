# Firestore Security Specification

## 1. Data Invariants
1. Every document in `/lostItems/{itemId}` MUST belong to a verified authenticated user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`).
2. Newly created `LostItem` documents MUST start with `status == "보관중"`.
3. `createdAt` and `updatedAt` MUST match `request.time` on creation; `createdAt` and `ownerId` are immutable after creation.
4. State transitions on update are strictly one-way: `"보관중"` -> `"반환 완료"`, and ONLY `status` and `updatedAt` may change. Once `status == "반환 완료"`, no subsequent updates are permitted.
5. All string fields enforce explicit min/max lengths and `itemId` enforces `^[a-zA-Z0-9_\-]+$` up to 128 chars. No shadow/extra fields are allowed.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Create**: Create `/lostItems/item1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: Create `/lostItems/item1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Create `/lostItems/item1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **State Shortcutting on Create**: Create `/lostItems/item1` with `status: "반환 완료"` instead of `"보관중"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Create `/lostItems/item1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Create `/lostItems/item1` with `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
7. **Oversized String Poisoning**: Create `/lostItems/item1` with `itemName` of length 500 chars (> 120) -> `PERMISSION_DENIED`.
8. **Malformed Path ID**: Create `/lostItems/bad$id!` with invalid characters in document ID -> `PERMISSION_DENIED`.
9. **Cross-Tenant Read/List**: `get` or `list` `/lostItems` where `resource.data.ownerId != request.auth.uid` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Update `/lostItems/item1` changing `itemName` or `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Terminal State Reversal**: Update `/lostItems/item1` when `existing().status == "반환 완료"` back to `"보관중"` -> `PERMISSION_DENIED`.
12. **Blanket List Without Owner Filter**: Query `/lostItems` without `where("ownerId", "==", request.auth.uid)` -> `PERMISSION_DENIED`.
