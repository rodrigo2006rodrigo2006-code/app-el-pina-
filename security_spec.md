# Security Specification — El Pina d'Or FC

## 1. Data Invariants
1. **Matches (`/matches/{matchId}`)**: Publicly readable for the Match Center schedule and live scores. Only verified club admins (`rodrigo2006RODRIGO2006@gmail.com` or `/admins/{uid}`) may create, update, or delete match documents. Scores must be non-negative integers (`0..99`).
2. **Players (`/players/{playerId}`)**: Publicly readable so the squad roster and MVP voting reflect Backoffice updates. Only verified club admins may create, update, or delete player documents. Jersey numbers are integers `0..99`, positions belong to the 5 allowed roles, stat counters are bounded (`0..999`), and optional `photoUrl` is bounded (`<= 60000`).
3. **Highlight Feeds (`/highlightFeeds/{matchId}`)**: Publicly readable so fans see SPORT.VIDEO links and match posters. Only verified club admins may create, update, or delete feed metadata, with bounded URL lengths (`<= 500`).
4. **Highlight Clips (`/highlightClips/{clipId}`)**: Publicly readable so Match Center video highlights include newly added goals and moments. Only verified club admins may create, update, or delete clips. `action` must be `Goal | Chance | Special`, `minute` `0..180`, `durationSec` `3..600`, and `playbackUrl` bounded (`5..500`).
5. **MVP Votes (`/mvpVotes/{voteId}`)**: A vote cannot exist without an existing parent match (`exists(/databases/$(database)/documents/matches/$(incoming().matchId))`). Document ID MUST equal `<matchId>_<request.auth.uid>` to guarantee one vote per verified user per match. Users may only read their own votes (`resource.data.voterUid == request.auth.uid`) or all votes if admin.
6. **Merch Reservations (`/merchReservations/{reservationId}`)**: Contains fan contact PII (`fanName`, `fanContact`). Strict PII isolation: only the owning user (`resource.data.ownerUid == request.auth.uid`) or verified admin may read/list. New reservations MUST start with `status == 'pending'`. Only admins may update status (`pending` -> `confirmed` -> `picked_up`).
7. **Admin Invites (`/adminInvites/{inviteId}`)**: Contains admin account emails (PII). Only the Club Owner (`rodrigo2006RODRIGO2006@gmail.com`, verified) may list all invites, create, update, or delete invites. Verified non-owner users may only get/list an invite matching their own verified lowercase email.
8. **Admin Activations (`/admins/{uid}`)**: Links an authenticated UID to an active `/adminInvites/{inviteId}` document. Self-activation requires `uid == request.auth.uid`, matching verified lowercase email, `active == true`, and an active matching `/adminInvites/{inviteId}`. Suspending or deleting the invite immediately revokes `isAdmin()` privileges.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Match Update**: Anonymous user writes `{ homeScore: 9 }` to `/matches/m1`.
2. **Non-Admin Player Creation**: Verified fan (non-admin) creates `/players/hacker-1` with `{ name: "Fake", number: 10 }`.
3. **Shadow Field Injection on Player**: Admin sends `{ ...validPlayer, adminRole: "super" }` to `/players/p1`.
4. **Oversized ID Poisoning**: User creates `/highlightClips/` with a 300-character document ID or invalid characters.
5. **Non-Admin Highlight Injection**: Verified fan writes phishing URL into `/highlightClips/c1`.
6. **Invalid Highlight Action / Minute**: Admin sends `{ ...validClip, action: "Hack", minute: 999 }`.
7. **Duplicate Vote Spoofing**: Authenticated user creates `/mvpVotes/custom_id` where `voteId != matchId + '_' + uid`.
8. **Orphaned Vote Creation**: Authenticated user votes for non-existent `matchId: "fake_match_999"`.
9. **Identity Spoofing on Vote**: User sets `voterUid` to another user's UID.
10. **PII Blanket Read on Reservations**: Non-admin authenticated user attempts `list` on `/merchReservations` without `where('ownerUid', '==', uid)`.
11. **Reservation Status Bypass**: Fan creates a merch reservation with `status: 'picked_up'` instead of `'pending'`.
12. **Unverified Email Spoofing**: Token with `email: 'rodrigo2006RODRIGO2006@gmail.com'` and `email_verified: false` attempts admin write on `/players/p1`, `/matches/m1`, or `/highlightClips/c1`.
13. **Self-Assigned Admin Escalation**: Non-invited verified user writes `/admins/{uid}` referencing a fake or inactive `inviteId`.
14. **Admin Invite PII Scraping**: Non-owner user attempts blanket `list` on `/adminInvites` without filtering for their own verified email.
15. **Revoked Admin Write Attempt**: Admin whose `/adminInvites/{inviteId}` was set to `active: false` attempts to update `/players/p1`.
