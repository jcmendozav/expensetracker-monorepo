# Frontend Guidelines: Expense Tracker (`/frontend`)

> Angular SPA (v22+) & Angular Material 3 client application.
> For generic Angular v22+ patterns (Signals, `input()`/`output()`, `inject()`, `host` metadata, native control flow, selective imports), follow [`.agents/skills/angular-developer/SKILL.md`](../.agents/skills/angular-developer/SKILL.md).

---

## 1. Design & Architecture Principles

- **Design Philosophy:** Adhere strictly to [docs/DESIGN_PHILOSOPHY.md](../docs/DESIGN_PHILOSOPHY.md).
  - Build **deep stateful Angular services** that encapsulate HTTP communication, reactive state, and data transformations.
  - Keep UI components **presentational**—focused on template rendering, user event emission, and view concerns.
- **Naming Conventions:** Preserve existing role suffixes (`*.component.ts`, `*.service.ts`) rather than refactoring to suffixless filenames.
- **API Contracts & Designs:** TypeScript interfaces must match the Spring Boot backend REST DTO contracts. Map framework-agnostic UI wireframes in design docs to Angular Material 3 components (`mat-card`, `mat-table`, `mat-dialog`, `mat-bottom-sheet`).
- **Forms:** Prefer **Signal Forms** for new Angular v22+ forms; match **Reactive Forms** when modifying existing forms.

---

## 2. Project Standards & Invariants

- **Monetary Minor Units:** Store and transmit monetary values in integer minor units (`cents`). Format into localized currency strings only at the presentation boundary.
  - Always use nullish coalescing (`??`) instead of `||` for fallbacks so `0` cents is never treated as falsy.
- **Authentication:** All outgoing `/api/v1/*` HTTP requests must include the Firebase ID token in `Authorization: Bearer <token>` via the HTTP interceptor.
- **Unidirectional Data Flow & Change Detection Safety:**
  - Data flows down via `input()` signals and read-only service signals/observables; events flow up via `output()` or explicit service calls.
  - Keep template expressions, `computed()`, and `ngAfterViewInit`/`ngAfterContentInit` free of state mutations and side effects.
  - Never use `setTimeout(...)` or `ChangeDetectorRef.detectChanges()` as workarounds for `ExpressionChangedAfterItHasBeenCheckedError`.
- **TypeScript Reliability:**
  - Never use `any`; use `unknown` at uncertain boundaries and in `catch (err: unknown)` blocks, narrowing with type guards.
  - Handle all Promises (`await`, `.catch()`, or explicit `void`).
  - Mark injected services and exposed signal fields `readonly`, and use `import type` for type-only imports.
- **Accessibility:** Meet WCAG AA standards (keyboard navigation, ARIA attributes, color contrast).

---

## 3. Testing & Verification

- **Test Stack:** This repository uses **Vitest** (`@angular/build:unit-test` via `ng test`) with zoneless change detection and `jsdom`, aligned with [`.agents/skills/angular-developer/SKILL.md`](../.agents/skills/angular-developer/SKILL.md).
- **Unit & Component Tests:**
  - Colocate `[name].spec.ts` next to its source file and organize with nested BDD `describe` / `it` blocks (one behavior per `it()`, visually separated into Arrange, Act, Assert).
  - Use centralized test data factories (`createMockBudget(...)`) and `@angular/cdk/testing` Material Harnesses instead of brittle CSS selectors.
- **Visual Regression (Future / Optional):** When Playwright is introduced, capture snapshots for critical Material 3 components across default vs. alert states, light vs. dark themes, and mobile (`375px`) vs. desktop (`1280px`) viewports.

### Deterministic Verification Commands

Execute from `/frontend`:

```bash
# Run headless unit tests
npm test -- --watch=false

# Start local Angular development server (port 4200)
npm start

# Production build check
npm run build
```
