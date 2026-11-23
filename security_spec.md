# Security Specification — El Pina d'Or FC

## 1. Data Invariants
1. **Matches (`/matches/{matchId}`)**: Publicly readable for the Match Center schedule and live scores. Only verified club admins (`rodrigo2006RODRIGO2006@gmail.com` or `/admins/{uid}`) may create, update, or delete match documents. Scores must be non-negative integers (`0..99`).
2. **MVP Votes (`/mvpVotes/{voteId}`)**: A vote cannot exist without an existing parent match (`exists(/databases/$(database)/documents/matches/$(incoming().matchId))`). Document ID MUST equal `<matchId>_<request.auth.uid>` to guarantee one vote per verified user per match. Users may only read their own votes (`resource.data.voterUid == request.auth.uid`) or all votes if admin.
3. **Merch Reservations (`/merchReservations/{reservationId}`)**: Contains fan contact PII (`fanName`, `fanContact`). Strict PII isolation: only the owning user (`resource.data.ownerUid == request.auth.uid`) or verified admin may read/list. New reservations MUST start with `status == 'pending'`. Only admins may update status (`pending` -> `confirmed` -> `picked_up`).
4. **Sponsor Inquiries (`/sponsorInquiries/{inquiryId}`)**: Contains business contact PII (`email`, `phone`). Strict PII isolation: only the submitting user (`resource.data.ownerUid == request.auth.uid`) or verified admin may read/list.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Match Update**: Anonymous user writes `{ homeScore: 9 }` to `/matches/m1`.
2. **Non-Admin Match Score Tampering**: Verified fan (non-admin) updates `awayScore` on `/matches/m1`.
3. **Shadow Field Injection on Match**: Admin sends `{ ...validMatch, isFeaturedHack: true }`.
4. **Oversized ID Poisoning**: User creates `/merchReservations/` with 300-character ID.
5. **Duplicate Vote Spoofing**: Authenticated user creates `/mvpVotes/custom_id` where `voteId != matchId + '_' + uid`.
6. **Orphaned Vote Creation**: Authenticated user votes for non-existent `matchId: "fake_match_999"`.
7. **Identity Spoofing on Vote**: User sets `voterUid` to another user's UID.
8. **PII Blanket Read on Reservations**: Non-admin authenticated user attempts `list` on `/merchReservations` without `where('ownerUid', '==', uid)`.
9. **Reservation Status Bypass**: Fan creates a merch reservation with `status: 'picked_up'` instead of `'pending'`.
10. **PII Blanket Read on Sponsor Inquiries**: Non-admin user attempts `get` on another user's `/sponsorInquiries/{id}`.
11. **Unverified Email Spoofing**: Token with `email: 'rodrigo2006RODRIGO2006@gmail.com'` and `email_verified: false` attempts admin write.
12. **Immutable Field Mutation**: Admin or user attempts to alter `ownerUid` or `createdAt` on an existing reservation.
