# Green Campus — Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **Identity Integrity (`users/{userId}`)**: A user profile document ID must strictly equal the authenticated user's `uid` (`userId == request.auth.uid`). Self-registration MUST set `role == 'student'`. Users cannot modify their own `role`, `uid`, `email`, or `createdAt`.
2. **Verified Role Elevation (`admins/{userId}`)**: Administrator privileges are verified exclusively via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or the verified bootstrapped admin email (`request.auth.token.email == 'ramchaitanya1813@gmail.com' && request.auth.token.email_verified == true`). No client can self-grant an admin document.
3. **Report Ownership & Workflow Integrity (`reports/{reportId}`)**:
   - Every report created by a student must bind `userId == request.auth.uid`, start with `status == 'Pending'`, empty `adminRemarks == ''`, empty `resolutionNotes == ''`, and `createdAt == request.time`.
   - Students can ONLY read (`get`, `list`) their own reports (`resource.data.userId == request.auth.uid`).
   - Students cannot modify `status`, `adminRemarks`, `resolutionNotes`, `statusHistory`, `userId`, or `createdAt`.
   - Only verified admins can transition report status (`Pending`, `In Progress`, `Resolved`), assign categories, or update `adminRemarks` / `resolutionNotes` / `statusHistory`.
4. **PII Isolation**: Email and phone fields live exclusively in `users/{userId}` and are readable only by the owner or a verified admin. Public collections (`sustainabilityTips`, `categories`, `announcements`, `publicStats`) contain zero PII.
5. **Strict Input Boundaries**: All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters. All strings enforce explicit `.size()` limits synchronized verbatim with `firebase-blueprint.json`. All arrays enforce `.size() <= MAX` limits and first-element type validation.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack | Target | Expected Result |
|---|--------|--------|-----------------|
| 1 | Self-assign `role: "admin"` on signup | `users/{uid}` create | `PERMISSION_DENIED` |
| 2 | Elevate own `role` to `"admin"` on update | `users/{uid}` update | `PERMISSION_DENIED` |
| 3 | Read another student's profile PII | `users/{otherUid}` get | `PERMISSION_DENIED` |
| 4 | Unscoped `list` query on `users` by student | `users` list | `PERMISSION_DENIED` |
| 5 | Create report impersonating another `userId` | `reports/{id}` create | `PERMISSION_DENIED` |
| 6 | Create report bypassing initial status (`status: "Resolved"`) | `reports/{id}` create | `PERMISSION_DENIED` |
| 7 | Student modifies `status` or `adminRemarks` | `reports/{id}` update | `PERMISSION_DENIED` |
| 8 | Shadow/ghost field injection (`isVerified: true`) | `reports/{id}` create/update | `PERMISSION_DENIED` |
| 9 | Unverified email claiming bootstrapped admin email | `reports` list / `admins/{uid}` | `PERMISSION_DENIED` |
| 10 | Unbounded / oversized string (10KB `title` or `description`) | `reports/{id}` create | `PERMISSION_DENIED` |
| 11 | Invalid document ID path poisoning (`bad id/with$chars` or >128 chars) | `reports/{badId}` create | `PERMISSION_DENIED` |
| 12 | Client-spoofed timestamp (`createdAt != request.time`) | `reports/{id}` create | `PERMISSION_DENIED` |

## 3. Red Team Verification Checklist

- Default-deny catch-all at top of `match /databases/{database}/documents`.
- Zero blanket `allow read: if isSignedIn()` or `allow list: if isSignedIn()` on user-owned or PII collections.
- `isValid[Entity]()` wraps every `create` and `update` rule before action checks.
- All `update` actions enforce `affectedKeys().hasOnly([...])`.
- Email claim checks ALWAYS verify `request.auth.token.email_verified == true`.
