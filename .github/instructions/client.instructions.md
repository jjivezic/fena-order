---
description: "Use when adding or changing a page, component, hook, query key or style under client/."
applyTo: 'client/**'
---
# Client rules — Fena Orders SPA

## Layout

```
src/features/<x>/   api.ts, hooks.ts, pages/, components/, types.ts
                    tests sit next to the code: <name>.test.ts(x)
src/shared/         api client, ui primitives, lib (money, date), types
src/test/           harness only: server.ts (MSW), fixtures.ts, render.tsx, setup.ts
src/app/            App, Layout, router, providers
```

## Rules

- Query keys live next to the hook (`orderKeys`, `productKeys`, `customerKeys`); a
  mutation invalidates the keys it changed.
- The only server rule the client repeats is `orderActions` in
  `features/orders/status.ts` (may this order be paid / refunded now).
- Format money with `shared/lib/money.ts`, never `toFixed`. Amounts are integers in
  minor units from the API.
- React Compiler is on: no `useMemo` / `useCallback`. If it needs a dependency, read
  a real value (e.g. `now` in `OrderDetailPage`), not a dummy counter.
- Styling is **Tailwind CSS 3** (utility classes in JSX), configured in
  `tailwind.config.js` with `content: ['./index.html', './src/**/*.{ts,tsx}']` - a class
  built by string concatenation is not in that glob's output, so write full class
  names. `src/index.css` is the only stylesheet: `@tailwind base/components/utilities`,
  a `@layer base` for `html`/`body`, and `@layer components` for the reusable pieces
  (`.card`, `.btn*`, `.input`, `.label`, `.table-base`, `.stack-table`, `.qty-btn`,
  `.section-title`). No CSS file per component, no inline `style` for what a utility
  can do.
- Style with the semantic classes in `src/index.css` (`.card`, `.btn-primary`,
  `.btn-secondary`, `.btn-success`, `.btn-warning`, `.btn-danger`, `.btn-add`,
  `.btn-remove`). A new colour needs a semantic reason. Colours come from the
  `brand-*` scale in `tailwind.config.js` plus Tailwind's
  `slate`/`emerald`/`amber`/`rose`/`sky` - no hex values in JSX.
- The API returns a code plus a message. Show the code only as `data-error-code`;
  write human copy where the user needs guidance (`HomePage`, `CUSTOMER_NOT_FOUND`).
- Cart and session live in `localStorage` (`fena.cart`, `fena.customer.email`);
  switching customer clears both.

## Gate

```bash
npm --prefix client run lint && npm --prefix client test && npm --prefix client run build
```
