---
id: webmcp
status: plan_review
priority: high
kind: feature
branch: feature/webmcp
---

- add webmcp support

# Implementation Plan

## What WebMCP adds

WebMCP lets a web page offer tools to an AI agent in the user's browser. The existing `/mcp` endpoint is for agents outside the browser, which sign in on their own. With WebMCP the agent works in the page the user has open, with the login the page already has. So this is a frontend change only.

It is still a draft and not a W3C standard (checked 2026-12-27):

- Chrome has it as an origin trial since version 149, Edge since 150. Locally it is turned on with `chrome://flags/#enable-webmcp-testing`. Firefox and Safari have no implementation.
- The API name is not settled. Chrome documents `document.modelContext.registerTool(...)`; the spec draft (24 December 2026) appears to use `window.toolManager`, with a different tool shape. The plan follows Chrome, since that is what can be run, and keeps the browser call in one file.

## Proposed tools

| Tool | Available | What it does | Hints |
| :- | :- | :- | :- |
| `list_forms` | when signed in | returns form keys and titles | read-only, untrusted content |
| `open_form(formKey)` | when signed in | opens the form page and returns the form definition | untrusted content |
| `fill_form(values)` | on a form page, new or edit | puts values into the visible form; does not submit | untrusted content |

The user checks the filled form and presses Submit. This way the browser's required-field checks run, which matters because the server does not validate submitted data (`RequirementsSpecification.md`, known limitation 8). It also means a misled agent cannot send anything by itself.

"Untrusted content" is set because form titles, labels and options are written by users and could contain instructions aimed at the agent.

## Steps (frontend only)

1. **`src/hooks/useWebMcpTool.ts`** (new). Registers one tool in an effect and unregisters it on unmount through an `AbortSignal`. Does nothing when `document.modelContext` is missing. A failed registration is logged and does not break the page. The few TypeScript types needed are declared here, with no new dependency: `webmcp-types` is at 0.2.1 and the API is still moving.
2. **`list_forms` and `open_form`**, registered in `RequireAuth` in `components/Content.tsx`, so they disappear at logout. They use `formClient` and the current token. `open_form` loads the form before navigating, so an unknown key returns an error to the agent and the user stays where they are.
3. **`fill_form`**, registered in `pages/FormSubmission.tsx` once the form (and, in edit mode, the submission) is loaded.
   - The input schema is built from the form's fields: options become `enum`, checkboxes an array of `enum`, everything else a string. No field is marked required, so the agent can fill part of the form.
   - The values are checked in our code as well: an unknown field, a wrong type or an unknown option gives an error naming the field, and nothing is filled.
   - Values are set with react-hook-form's `setValue`. The result says which required fields are still empty and that the user must submit.
   - The schema and check go in `src/services/fillFormTool.ts` as plain functions.
4. **Tests** (Vitest, with a fake `document.modelContext`).
   - Hook: registers, unregisters on unmount, does nothing without browser support.
   - Schema and check: every field type, unknown field, wrong type, unknown option.
   - `FormSubmission`: `fill_form` fills the inputs, `submitForm` is not called, and pressing Submit sends the filled values.
   - `Content`: tools exist only when signed in; `open_form` navigates, and an unknown key does not.
5. **Manual check** in Chrome with the flag on: list, open, fill and submit one form. Goes into `## How to review`.
6. **Docs.** `TechnicalSpecification.md`: new 5.6 WebMCP Tools, with browser support and how to turn it on. `frontend/CLAUDE.md`: one line on the hook.

No changes to `api/`, `backend/`, `pom.xml`, the database or the auth server.

## Open questions (human)

1. **Should the agent be able to submit too?** Proposal: no, the user presses Submit. If yes, add a `submit_form` tool marked `consequentialHint`, which only asks the browser or agent to confirm with the user; that confirmation is not guaranteed.
2. **Should it work for real users now, or only behind the Chrome flag?** Proposal: flag only. Turning it on for users needs an origin trial token registered by you for the production address, and it has to be renewed or removed when the trial ends. Adding the token would be a small follow-up.
3. **Are these three tools enough?** Proposal: yes. Reading submissions is left out because it hands personal data to the agent; `mcp-missing-features` asks the same question for `/mcp`. Creating forms is left out as well.

## To verify first when implementing

- The spec's API section was read only as a summary, and Chrome's pages do not say what happens when a tool throws or a name is registered twice. Test both in Chrome before building on them; React StrictMode registers, unregisters and registers again in development.
