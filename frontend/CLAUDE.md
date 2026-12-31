# frontend

React 19 + TypeScript + Vite 8 SPA. Maven (`frontend-maven-plugin`, Node v24.13.0) builds it and the `backend` module serves it from `classpath:/static/`.

## Commands (from this directory)
- Dev server: `npm run dev` (port 5173; proxies `/api` and `/login/oauth2` to :8080, `/oauth2` to :9000)
- Type check: `npm run compile`; lint: `npm run lint` (`lint:fix` to fix)
- Tests: `npm test` (Vitest run with coverage, jsdom); one file: `npx vitest run test/pages/EditForm.test.tsx`
- Full CI sequence: `npm run ci` (install, compile, build, test)

## Layout
- `src/pages/` routed screens; `src/components/` form fields (`DynamicForm`, `*Field`, `FieldEditor`) and layout
- `src/services/` API clients on top of `http.ts` (`/api` base, bearer token option, throws `ApiValidationError` from `ProblemDetail.errors`)
- `src/types/` shared types; `oidcConfig.ts` OIDC setup via `react-oidc-context`; `configClient.ts` fetches the issuer from `/api/config`
- `src/i18n.ts` i18next; user-visible strings go through translation keys
- WebMCP: `src/hooks/useWebMcpTool.ts` offers a tool to the browser while mounted (no-op without support); `src/services/fillFormTool.ts`, `formTools.ts`, `webMcpAttributes.ts` hold the tools and the field attributes. Spec 5.6
- Tests live in `test/` (not next to sources): `renderWithProviders.tsx` wraps components, `testdata/` holds fixtures, `setup.ts` is the Vitest setup

## Pitfalls
- Backend validation errors (`{ field, message, code }`) are wired into react-hook-form field errors; keep that mapping when changing forms or `http.ts`
- Test files must match `test/**/*.{test,spec}.*` (see `vitest.config.ts`) or they are not picked up
- `dist/` and `node_modules/` are generated and read-denied; do not edit
- TypeScript stays on 6.x: 7.0 compiles this project fine but `typescript-eslint` rejects it (upstream issue 10940), and moving that to a pre-release is out. Retry when it ships TS 7 support
- ESLint is type-aware (`parserOptions.projectService`); `strictTypeChecked` was measured and rejected (106 findings, ~100 test idioms), and `no-misused-promises` needs `checksVoidReturn: { attributes: false }` or every async `onClick` reports
- Elements the e2e ITs drive carry an `id` (`login-button`, `submissions-table`, `open-${formKey}`, `view-${id}`, …). The page objects address them by id because button and heading text comes from i18n — keep the ids when editing these components
