# Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document lives beneath `/users/{userId}`. Only the authenticated, email-verified user where `request.auth.uid == userId` may read, list, create, update, or delete their own account, profiles, custom exercises, and daily logs.
2. **PII Isolation**: User `email` and `photoURL` exist exclusively in `/users/{userId}` with owner-only `get` and no cross-user `list` access.
3. **Master Gate Relational Sync**: Subcollections (`exercises`, `logs`) verify the parent `/users/{userId}/profiles/{profileId}` exists and has `ownerId == request.auth.uid`.
4. **Immutable Identity & Temporal Integrity**: `uid`, `ownerId`, `dateKey`, and `createdAt` cannot change on update. `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
5. **Strict Key Allowlists & Boundaries**: No shadow/ghost fields allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly`). Every string, array, and map is strictly size-bounded.
6. **Valid Document IDs**: Single-document operations validate `isValidId()` (`^[a-zA-Z0-9_-]+$`, length 1–128) and `dateKey` matches `^\d{4}-\d{2}-\d{2}$`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-User Profile Read**: User B attempts `get /users/userA/profiles/p1`.
2. **Cross-User Account Enumeration**: User B attempts `list /users`.
3. **Identity Spoofing on Profile Create**: User A creates `/users/userA/profiles/p1` with `ownerId: "userB"`.
4. **Shadow/Ghost Field Injection**: User A creates a profile with extra field `isAdmin: true`.
5. **Unverified Email Write**: User with `email_verified: false` attempts to write a profile or log.
6. **Oversized Note Poisoning**: User A writes a `DayLog` with `notes` of 1,500 chars (> 1,200).
7. **Invalid Enum Injection**: User A writes `goal: "hacked"` or `status: "verified"`.
8. **Immutable Field Mutation**: User A updates `ownerId` or `createdAt` on an existing profile.
9. **Client Timestamp Forgery**: User A creates a log with `updatedAt: new Date("2020-01-01")`.
10. **ID Poisoning**: User A attempts to create `/users/userA/profiles/bad$id!@#` or a 200-char ID.
11. **Array Explosion**: User A creates a profile with 20 `habits` (> 6 allowed) or non-string first element.
12. **Orphaned Subcollection Write**: User A writes `/users/userA/profiles/missing/logs/2027-01-01` when parent profile does not exist.
