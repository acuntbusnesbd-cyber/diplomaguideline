# Security Specification — Pathshala Pro Firestore Rules

## 1. Data Invariants
1. **Default Deny:** Unmatched collections and operations are denied by default (`match /{document=**}`).
2. **Admin Sovereignty:** Only verified bootstrap admin (`request.auth.token.email == 'acuntbusnesbd@gmail.com' && request.auth.token.email_verified == true`) or users listed in `/admins/{uid}` may publish/edit courses, modify `config/siteSettings`, approve/reject enrollments, manage coupons, view audit logs, or manage the offline student PII roster.
3. **Owner-Only PII Isolation:** `/users/{userId}` and `/favorites/{userId}` and `/progress/{progressId}` are strictly scoped to `request.auth.uid == userId` (or admin). `/offlineStudents/{studentId}` contains phone & guardianPhone PII and is strictly restricted to admins; signed-in roll lookups use `/offlineLookup/{rollNo}` without phone PII.
4. **Anti-Privilege-Escalation:** Students creating `/users/{userId}` may only set `role == 'student'` and `id == request.auth.uid`, and may never modify `role` or create `/admins/{uid}`.
5. **Payment State Integrity:** Students creating `/enrollments/{enrollmentId}` or `/offlinePayments/{paymentId}` may only create records for their own `request.auth.uid` with `status == 'Pending'` (or `'Approved'` only for zero-price free courses on `/enrollments`) and cannot self-approve paid orders or forge another user's `userId`.
6. **Strict Schema & Size Bounds:** Every write validates document ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars), strict key allowlists (`hasAll` + `hasOnly`), type checks, and string length bounds.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/config/siteSettings` (hijacking logo/bKash number).
2. Unverified-email token spoofing admin email (`email_verified: false`).
3. Student updating their own `/users/{uid}` document with `role: 'admin'`.
4. Student creating an `/enrollments/{id}` with `status: 'Approved'` and `amountBdt: 4500`.
5. Student reading another student's `/enrollments/{id}` or `/users/{otherUid}`.
6. Student executing blanket `list` query on `/enrollments` without filtering by `userId == request.auth.uid`.
7. Student creating `/enrollments/{id}` with shadow field `isVerified: true`.
8. Student updating an already `'Approved'` enrollment back to `'Pending'` or altering `amountBdt`.
9. Non-admin reading `/offlineStudents` containing guardian phone numbers.
10. Student submitting `/offlinePayments/{id}` with `status: 'Verified'`.
11. Oversized (>1MB / 128-char ID) document ID injection on `/courses/{badId}`.
12. Student writing to `/auditLogs/{id}` or `/admins/{uid}` to escalate privileges.
