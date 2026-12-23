# Multi-Household Support, Active Household Switcher & Invitation Resend

> **Status:** Active
> **Issue:** [jcmendozav/expensetracker-monorepo#8](https://github.com/jcmendozav/expensetracker-monorepo/issues/8)

## 1. Root Cause Analysis

Budgets are scoped to a `Household` (`budget.householdId`), and sharing is modeled by inviting a partner as `CO_OWNER` into `household.memberIds`. `BudgetService.listBudgets` does not filter by `ownerId`.

Three gaps caused shared budgets to be hidden or invitations to silently vanish:

1. **Non-deterministic single-household lookup:** `HouseholdService.getCurrentHousehold` queried `whereArrayContains("memberIds", callerUid)` with no user preference or ordering and returned the first non-archived household document. A user belonging to multiple households could be trapped viewing an empty personal household.
2. **Accepted household discarded on frontend:** `DashboardComponent.acceptInvitation` and `ActivityDrawerComponent.acceptInvite` ignored the `HouseholdDto` returned by `POST /api/v1/invitations/{id}/accept` and re-queried `/api/v1/households/current`.
3. **Silent invitation expiration:** `getPendingInvitationsForEmail` marked invitations older than 7 days `EXPIRED` and omitted them, while `getInvitationsForHousehold` did not check `isExpired`, leaving stale `PENDING` rows for the owner with no **Resend** action.

## 2. API Contract

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/api/v1/households` | — | `200 OK` -> `HouseholdDto[]` (non-archived, ordered by `updatedAt` desc) |
| `GET` | `/api/v1/households/current` | — | `200 OK` -> `HouseholdDto` (resolves `users/{uid}.activeHouseholdId`, falling back to first from `listHouseholds`) |
| `PUT` | `/api/v1/households/current` | `{ "householdId": "hh_123" }` | `200 OK` -> `HouseholdDto` (validates membership and non-archived status; persists `users/{uid}.activeHouseholdId`) |
| `POST` | `/api/v1/households/{id}/invitations/{invitationId}/resend` | — | `200 OK` -> `HouseholdInvitationDto` (owner-only; resets `status = "PENDING"`, `createdAt = now`, `updatedAt = now`) |

### Firestore Preference Schema

```text
users/{uid}
  activeHouseholdId: string
  updatedAt: Timestamp
```

- `createHousehold` and `acceptInvitation` atomically write `users/{uid}.activeHouseholdId` in the same `WriteBatch`.
- `createInvitation` rejects duplicate non-expired `PENDING` invitations for the same normalized email in the same household.
- `getInvitationsForHousehold` lazily marks expired `PENDING` invitations as `EXPIRED`.

## 3. UI Wireframes (Framework-Agnostic)

### Dashboard Header (Unified, Count-Independent)

```text
+-------------------------------------------------------------------------+
| 🏡 Mendoza Family ▾  [⚙️]                                               |
| Members: 2 Active • Shared by Carlos (Co-Owner)                         |
|                              [ ⇄ Transfer funds ]  [ + New budget ] [🔔]|
+-------------------------------------------------------------------------+
         |
         v (Select "🏡 Mendoza Family ▾")
+----------------------------------------------------+
| YOUR HOUSEHOLDS                (if owned > 0)      |
|   🏡 My Personal Space    Owner • 1 member • USD   |
| -------------------------------------------------- |
| SHARED WITH YOU                (if shared > 0)     |
| ✓ 🏡 Mendoza Family       Shared by Carlos • PEN   |
| -------------------------------------------------- |
| + Create new household                             |
+----------------------------------------------------+
```

### Household Settings — Ownership & Invitations

```text
+-------------------------------------------------------------------------+
| Household settings                                                      |
| Mendoza Family • Shared by Carlos (Co-Owner)                            |
| ----------------------------------------------------------------------- |
| Household Members & Invitations                                         |
| partner@example.com   [ Pending ]              [ Resend ]   [ Cancel ]  |
| old@example.com       [ Expired ]              [ Resend ]   [ Cancel ]  |
+-------------------------------------------------------------------------+
```
