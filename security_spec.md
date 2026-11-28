# Security Specification — ONE MORE TURN Global Leaderboard

## 1. Data Invariants

1. **Identity Integrity**: Every document in `/global_scores/{scoreId}` MUST be created by a signed-in user with a verified email (`request.auth.token.email_verified == true`), and `uid` MUST match `request.auth.uid`.
2. **Zero PII Exposure**: `/global_scores` stores only public gameplay metrics and a 1–8 character arcade tag (`name`). Emails, display names, phone numbers, and private metadata are forbidden via `hasOnly()`.
3. **Immutability**: Submitted scores cannot be modified (`allow update: if false`). Players may only delete their own submitted score (`existing().uid == request.auth.uid`).
4. **Temporal Integrity**: `createdAt` MUST equal `request.time` (server timestamp). Client-forged timestamps are rejected.
5. **Bounded Queries & Anti-Poisoning**: Document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), `list` queries require `resource.data.score > 0` and `request.query.limit <= 25`, and all numeric and string fields enforce explicit min/max bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Create**: Creating `/global_scores/run-1` with `auth: null`.
2. **Unverified Email Create**: Creating a score when `email_verified` is `false`.
3. **Identity Spoofing**: Creating a score with `uid: "victim-uid"` while authenticated as `"attacker-uid"`.
4. **Shadow Field Injection**: Including an extra field (`"isAdmin": true` or `"email": "leak@example.com"`).
5. **Missing Required Field**: Omitting `timeSurvived` or `difficulty`.
6. **Client-Forged Timestamp**: Setting `createdAt` to a client-chosen past/future timestamp instead of `request.time`.
7. **Invalid Arcade Tag Pattern / Length**: Setting `name: "LONG_MALICIOUS_TAG"` (> 8 chars) or lowercase/HTML `name: "<script>"`.
8. **Out-of-Range / Non-Integer Score**: Setting `score: 0`, `score: -500`, `score: 999999999`, or `score: "9999"`.
9. **Invalid Difficulty Enum**: Setting `difficulty: "godmode"`.
10. **Score Tampering (Update)**: Attempting to update `score` on an existing document, even by its own `uid`.
11. **Cross-User Deletion**: Attempting to delete another player's `/global_scores/{scoreId}` document.
12. **Unbounded Scraping / ID Poisoning**: Listing `/global_scores` without `limit <= 25` or writing a 200-char invalid document ID.
