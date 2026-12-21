# Frontend Alignment with `frontend/AGENTS.md` (Issue #15)

- **GitHub Issue:** [#15 — `chore(frontend): align codebase with frontend/AGENTS.md standards`](https://github.com/jampiermendoza/expensetracker-monorepo/issues/15)
- **Status:** Planned (no code changes started)
- **Selected Strategy:** **Option A** — Phased execution with checkpoint gates, migrating all 10 `FormsModule` components to Angular v22+ Signal Forms.
- **Related Standards:** [frontend/AGENTS.md](../../frontend/AGENTS.md), [.agents/skills/angular-developer/SKILL.md](../../.agents/skills/angular-developer/SKILL.md)

---

## 1. Objective & Scope

Bring the `/frontend` Angular v22+ codebase into full compliance with `frontend/AGENTS.md` across four workstreams:

1. **TypeScript Reliability & Type-Only Imports** — eliminate `any`, handle unhandled Promises, add `readonly` to `inject(...)` fields, and enforce `import type` for model interfaces.
2. **Modern Angular v22+ Component Patterns** — replace `@HostListener` with `host` metadata, remove redundant `standalone: true`, and migrate all `ChangeDetectionStrategy.Eager` components to `ChangeDetectionStrategy.OnPush`.
3. **Signal Forms Migration** — migrate all 10 components currently using `FormsModule` (`[(ngModel)]` / `[ngModel]`) to Angular Signal Forms.
4. **Testing Coverage & Modernization** — add the 4 missing `*.spec.ts` files, create centralized test data factories, replace `fixture.detectChanges()` with `await fixture.whenStable()`, and adopt `@angular/cdk/testing` Material Harnesses so template bindings and `OnPush` reactivity are verified through the DOM.

> [!NOTE]
> `frontend/package.json` already uses Vitest (`@angular/build:unit-test`) with `jsdom` rather than Karma. Verification uses `cd frontend && npm test -- --watch=false` and `cd frontend && npm run build`.

---

## 2. Safety & Regression Prevention Rules

To ensure these refactors do not break the application:

1. **Test Before Refactoring Behavior:** Add missing specs and strengthen shallow/property-mutating specs (using Material Harnesses and `await fixture.whenStable()`) before migrating forms or `OnPush` where bindings could silently break.
2. **Signal Audit for `OnPush`:** When switching a component from `ChangeDetectionStrategy.Eager` to `ChangeDetectionStrategy.OnPush`, audit all mutable component properties updated asynchronously (HTTP/Promise callbacks) and convert them to `signal()` so zoneless/`OnPush` change detection reliably re-renders.
3. **Checkpoint Gates:** Run `cd frontend && npm run build && npm test -- --watch=false` at the end of every phase (and after each sub-batch in Phases 3–4) before moving on.
4. **Manual Browser Smoke Check:** After all phases complete, run `cd frontend && npm start` and manually verify: sign-in + reload persistence, window resize/sidenav, household/budget creation, expense entry/edit, and budget transfer.

---

## 3. Phased Implementation Plan (Resumable Checkpoints)

Each phase is self-contained. If a session approaches token/context limits, stop at a phase or sub-item boundary, update the checkboxes and **Progress Log** below, and commit/verify at the last green checkpoint.

### Phase 1 — TypeScript Reliability & Angular v22+ Component Patterns

- [x] **1.1 TypeScript reliability & Promise handling**
  - `frontend/src/app/features/login/login.component.ts`: replace both `catch (error: any)` blocks with `catch (error: unknown)` and narrow safely; add `readonly` to `inject(...)` fields; remove redundant `standalone: true`.
  - `frontend/src/app/features/household-settings/household-settings.component.spec.ts`: replace any `any` typing on `mockAuthService` with a strict type.
  - `frontend/src/app/core/services/auth.service.ts`: handle the `setPersistence(this.auth, browserSessionPersistence)` Promise (`void ...catch(...)` or error logging).
  - `frontend/src/app/core/services/budget.service.ts` & `frontend/src/app/core/services/household.service.ts`: convert model imports to `import type`.
- [x] **1.2 Component metadata cleanup**
  - `frontend/src/app/app.component.ts`: replace `@HostListener('window:resize')` with `host: { '(window:resize)': 'onResize()' }` (matching existing handler name); add `readonly` to `inject(...)` fields; remove `standalone: true`.
  - `frontend/src/app/core/components/navbar/navbar.component.ts`: add `readonly` to `inject(...)` fields; remove `standalone: true`.
- [x] **1.3 `ChangeDetectionStrategy.Eager` → `ChangeDetectionStrategy.OnPush` (11 components)**
  - Audit async-mutated properties in each component (convert to `signal()` where needed for `OnPush` safety):
    - [x] `frontend/src/app/features/activity-drawer/activity-drawer.component.ts`
    - [x] `frontend/src/app/features/budget-create/budget-create.component.ts`
    - [x] `frontend/src/app/features/budget-detail/budget-detail.component.ts`
    - [x] `frontend/src/app/features/budget-dialog/budget-create-dialog.component.ts`
    - [x] `frontend/src/app/features/budget-settings/budget-settings.component.ts`
    - [x] `frontend/src/app/features/expense-entry-sheet/expense-entry-sheet.component.ts`
    - [x] `frontend/src/app/features/household-create/household-create.component.ts`
    - [x] `frontend/src/app/features/household-dialog/household-create-dialog.component.ts`
    - [x] `frontend/src/app/features/household-settings/household-settings.component.ts`
    - [x] `frontend/src/app/features/transaction-edit-sheet/transaction-edit-sheet.component.ts`
    - [x] `frontend/src/app/features/transfer-modal/transfer-modal.component.ts`
- [x] **Phase 1 Checkpoint Gate:** `cd frontend && npm run build && npm test -- --watch=false`

---

### Phase 2 — Test Foundations: Centralized Factories & Missing Specs

- [x] **2.1 Centralized test data factories**
  - Create `frontend/src/app/testing/factories.ts` with `Partial<T>` override helpers:
    - `createMockHousehold(...)`
    - `createMockHouseholdInvitation(...)`
    - `createMockBudget(...)`
    - `createMockTransaction(...)`
    - `createMockNotification(...)`
- [x] **2.2 Add 4 missing `*.spec.ts` files** (using `await fixture.whenStable()`, BDD `describe`/`it`, and `@angular/cdk/testing` Material Harnesses):
  - [x] `frontend/src/app/app.component.spec.ts` (including `window:resize` host behavior & sidenav state)
  - [x] `frontend/src/app/core/interceptors/auth.interceptor.spec.ts` (attaches `Bearer <token>` for `/api/v1/*`, handles missing token)
  - [x] `frontend/src/app/features/budget-dialog/budget-create-dialog.component.spec.ts`
  - [x] `frontend/src/app/features/household-dialog/household-create-dialog.component.spec.ts`
- [x] **2.3 Strengthen shallow smoke tests before Phase 3**
  - Expand `frontend/src/app/features/login/login.component.spec.ts` to cover form submission, Google sign-in, and error display via Material Harnesses.
- [x] **Phase 2 Checkpoint Gate:** `cd frontend && npm run build && npm test -- --watch=false`

---

### Phase 3 — Signal Forms Migration (All 10 `FormsModule` Components)

Migrate each component from `FormsModule` (`[(ngModel)]` / `[ngModel]`) to Angular Signal Forms, removing `FormsModule` imports and updating its corresponding `*.spec.ts` to interact with form controls via Material Harnesses and `await fixture.whenStable()`.

- [x] **3.1 Batch A — Auth & Dialogs/Sheets (5 components)**
  - [x] `frontend/src/app/features/login/login.component.ts` (+ `.html` / `.spec.ts`)
  - [x] `frontend/src/app/features/budget-dialog/budget-create-dialog.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/household-dialog/household-create-dialog.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/expense-entry-sheet/expense-entry-sheet.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/transaction-edit-sheet/transaction-edit-sheet.component.ts` (+ `.spec.ts`)
  - [x] **Batch A Gate:** `cd frontend && npm run build && npm test -- --watch=false`
- [x] **3.2 Batch B — Feature Pages & Transfer Modal (5 components)**
  - [x] `frontend/src/app/features/budget-create/budget-create.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/budget-settings/budget-settings.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/household-create/household-create.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/household-settings/household-settings.component.ts` (+ `.spec.ts`)
  - [x] `frontend/src/app/features/transfer-modal/transfer-modal.component.ts` (+ `.spec.ts`)
  - [x] **Phase 3 Checkpoint Gate:** `cd frontend && npm run build && npm test -- --watch=false`

---

### Phase 4 — Existing Spec Modernization (`whenStable()`, Factories & Harnesses)

Update all remaining existing component specs (13 `fixture.detectChanges()` occurrences across 12 files) to:
1. Replace `fixture.detectChanges()` with `await fixture.whenStable()`.
2. Adopt centralized factories from `frontend/src/app/testing/factories.ts`.
3. Replace brittle CSS DOM queries with `@angular/cdk/testing` Material Harnesses.

- [x] `frontend/src/app/core/components/navbar/navbar.component.spec.ts`
- [x] `frontend/src/app/features/activity-drawer/activity-drawer.component.spec.ts`
- [x] `frontend/src/app/features/budget-create/budget-create.component.spec.ts`
- [x] `frontend/src/app/features/budget-detail/budget-detail.component.spec.ts`
- [x] `frontend/src/app/features/budget-settings/budget-settings.component.spec.ts`
- [x] `frontend/src/app/features/dashboard/dashboard.component.spec.ts` (2 `detectChanges()` calls)
- [x] `frontend/src/app/features/expense-entry-sheet/expense-entry-sheet.component.spec.ts`
- [x] `frontend/src/app/features/household-create/household-create.component.spec.ts`
- [x] `frontend/src/app/features/household-settings/household-settings.component.spec.ts`
- [x] `frontend/src/app/features/login/login.component.spec.ts`
- [x] `frontend/src/app/features/transaction-edit-sheet/transaction-edit-sheet.component.spec.ts`
- [x] `frontend/src/app/features/transfer-modal/transfer-modal.component.spec.ts`
- [x] **Phase 4 Final Verification Gate:**
  - [x] `cd frontend && npm run build`
  - [x] `cd frontend && npm test -- --watch=false`
  - [x] Manual browser smoke check (`cd frontend && npm start`)
  - [x] Move this design doc to `docs/archive/` once all acceptance criteria in issue #15 are verified.

---

## 4. Session Handoff & Progress Log

- **2026-12-14:** Drafted design plan from GitHub issue #15 and verified baseline (`16` test files, `50` passing tests, `0` code changes made).
- **2026-12-14:** Completed **Phase 1** (TypeScript reliability, unhandled Promise in `auth.service.ts`, `host` metadata + `isMobile` signal in `app.component.ts`, removed `standalone: true`, and migrated all 11 `Eager` components to `OnPush`). `npm run build` and `npm test -- --watch=false` (16 files, 50/50 tests) passed. Ready for **Phase 2**.
- **2026-12-15:** Completed **Phase 2** (centralized factories in `frontend/src/app/testing/factories.ts`, 4 missing specs for `app.component`, `auth.interceptor`, `budget-create-dialog`, and `household-create-dialog`, plus expanded `login.component.spec.ts` with Material Harnesses & `whenStable()`). `npm run build` and `npm test -- --watch=false` (20 files, 65/65 tests) passed. Ready for **Phase 3**.
- **2026-12-15:** Completed **Phase 3** (migrated all 10 `FormsModule` components across Batches A & B to Angular Signal Forms `form()` + `[formField]` and modernized all 7 form specs to `whenStable()`, factories, and Material Harnesses; 0 `FormsModule` references remain). `npm run build` and `npm test -- --watch=false` (20 files, 65/65 tests) passed. Only 4 non-form specs remain for **Phase 4** (`navbar`, `activity-drawer`, `budget-detail`, `dashboard`).
- **2026-12-21:** Completed **Phase 4** automated work (modernized remaining 4 specs: `navbar`, `activity-drawer`, `budget-detail`, `dashboard` to `await fixture.whenStable()`, centralized factories, and `MatButtonHarness`). Full legacy-pattern audit returned 0 matches (`detectChanges(`, `FormsModule`, `standalone: true`, `ChangeDetectionStrategy.Eager`, `@HostListener`, `: any`). `npm run build` and `npm test -- --watch=false` (20 files, 66/66 tests) passed. Manual browser smoke check passed; archived design doc to `docs/archive/frontend_agents_alignment.md`.
