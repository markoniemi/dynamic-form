---
id: webmcp
status: in_review
priority: high
kind: feature
branch: feature/webmcp
pr: https://github.com/markoniemi/dynamic-form/pull/5
---

- add webmcp support

# Implementation Plan

## What WebMCP adds

WebMCP lets a web page offer tools to an AI agent in the user's browser. The existing `/mcp` endpoint is for agents outside the browser, which sign in on their own. With WebMCP the agent works in the page the user has open, with the login the page already has. So this is a frontend change only.

It is still a draft and not a W3C standard (checked 2026-12-31):

- Chrome has it as an origin trial since version 149, Edge since 150. Locally it is turned on with `chrome://flags/#enable-webmcp-testing`. Firefox and Safari have no implementation.
- Two ways to offer a tool, both in Chrome:
  - **Imperative:** `document.modelContext.registerTool(...)` from JavaScript. Suits tools that are not tied to one element, such as "list forms".
  - **Declarative:** HTML attributes on the page's own elements. `toolname` and `tooldescription` on a `<form>` register the form as a tool; removing either unregisters it. Optional `toolparamdescription` on each control describes that input; without it the browser uses the label or `aria-description`. `toolautosubmit` lets the agent submit, which this plan does not use. The browser fills the fields itself and leaves the form visible to the user. (Source: [Chrome declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api); [Vercel write-up](https://vercel.com/blog/making-the-web-agent-native-with-webmcp).)
- The declarative API is experimental and not in the spec draft. Both APIs may change.

The attributes go on the form fields, as the request asked. React 19 passes lowercase custom attributes with string values through to the DOM, so no wrapper is needed.

## Proposed tools

| Tool | How offered | Available | What it does | Hints |
| :- | :- | :- | :- | :- |
| `list_forms` | imperative | when signed in | returns form keys and titles | read-only, untrusted content |
| `open_form(formKey)` | imperative | when signed in | opens the form page and returns the form definition | untrusted content |
| fill the form | declarative, on the `<form>` | on a form page, new or edit | the browser puts values into the visible fields; does not submit | untrusted content |

The user checks the filled form and presses Submit. This way the browser's required-field checks run, which matters because the server does not validate submitted data (`RequirementsSpecification.md`, known limitation 8). It also means a misled agent cannot send anything by itself.

"Untrusted content" is set because form titles, labels and options are written by users and could contain instructions aimed at the agent. The attribute text is built from the same labels, so it is untrusted too. It is plain text from the form definition; nothing is added to it.

## Attribute mapping

| Where | Attribute | Value |
| :- | :- | :- |
| `<form>` in `FormSubmission` | `toolname` | a name for the form's purpose, made unique per form key (e.g. `fill-form-<formKey>`; final name chosen in step 1) |
| `<form>` | `tooldescription` | "Fill in the form \"<title>\". Values are only put in the fields; the user presses Submit." |
| each field control | `toolparamdescription` | the field label, plus the allowed options for select, radio and checkbox fields (e.g. "Country. One of: Finland, Sweden.") |

Attributes are set only in the rendered page, so they exist only while the form is on screen. That also covers the "signed in" condition of the other tools.

## Steps (frontend only)

1. **Verify in Chrome first** with the flag on, on a throwaway form page. Record the answers under `## How to review`; if an answer is no, stop and go back to planning.
   - Does a declarative form tool work next to the imperative `list_forms` and `open_form`?
   - Does the browser's fill reach the form state? The value must arrive through React's change handling, so the form's own state and validation see it. Check text, select, radio and checkbox.
   - What happens with a value that is not an option, and with an unknown field? The browser decides; we record what it does.
   - Does the tool disappear when the form unmounts or the attributes are removed?
   - Does a name registered twice (React StrictMode mounts twice in development) break anything?
2. **`src/hooks/useWebMcpTool.ts`** (new). Registers one imperative tool in an effect and unregisters it on unmount through an `AbortSignal`. Does nothing when `document.modelContext` is missing. A failed registration is logged and does not break the page. The few TypeScript types needed are declared here, with no new dependency: `webmcp-types` is at 0.2.1 and the API is still moving.
3. **`list_forms` and `open_form`**, registered in `RequireAuth` in `components/Content.tsx`, so they disappear at logout. They use `formClient` and the current token. `open_form` loads the form before navigating, so an unknown key returns an error to the agent and the user stays where they are.
4. **Attributes on the form page.**
   - `FormSubmission` puts `toolname` and `tooldescription` on its `<form>`, using the form's title.
   - Each field component (`TextField`, `TextAreaField`, `SelectField`, `RadioField`, `CheckboxField`) gets `toolparamdescription` from one helper, `src/services/webMcpAttributes.ts`, so the text is built in one place. The helper is a plain function over the field definition.
   - Fields without a label fall back to their name.
5. **Fill path, depends on step 1.**
   - If the browser fill works with React's state: no imperative `fill_form`. The attributes do the work.
   - If it does not, or it skips checks we need: an imperative `fill_form` in `pages/FormSubmission.tsx`, as in the earlier plan. Its schema is built from the fields (options become `enum`, checkboxes an array of `enum`), it checks unknown fields, types and options before anything is filled, and sets values with react-hook-form's `setValue`. The check goes in `src/services/fillFormTool.ts`. Both paths keep the attributes, so the page reads the same either way.
6. **Tests** (Vitest, with a fake `document.modelContext`).
   - Hook: registers, unregisters on unmount, does nothing without browser support.
   - `webMcpAttributes`: label, options for each choice field type, fallback to the field name.
   - `FormSubmission`: the form has `toolname` and `tooldescription`, and each field has `toolparamdescription`; Submit still sends the values. If step 5 chose imperative fill: `fill_form` fills the inputs, `submitForm` is not called, and pressing Submit sends the filled values.
   - `Content`: `list_forms` and `open_form` exist only when signed in; `open_form` navigates, and an unknown key does not.
7. **Manual check** in Chrome with the flag on: list, open, fill and submit one form, and confirm the agent sees the field descriptions. Goes into `## How to review`.
8. **Docs.** `TechnicalSpecification.md`: new 5.6 WebMCP Tools, with browser support, how to turn it on, and the attribute mapping. `frontend/CLAUDE.md`: one line on the attribute helper and the hook.

No changes to `api/`, `backend/`, `pom.xml`, the database or the auth server.

## Open questions (human)

1. **Fill by the browser (declarative) or by us (imperative `fill_form`)?** Proposal: the browser's fill if step 1 shows it reaches React's state and keeps the required-field behaviour. That drops our value check, so unknown options are only handled as Chrome handles them. If step 1 shows a gap, the imperative tool comes back with its check.
2. **Should the agent be able to submit too?** Proposal: no, the user presses Submit. If yes, add `toolautosubmit` (declarative) or a `submit_form` tool marked `consequentialHint`; the confirmation the browser shows is not guaranteed.
3. **Should it work for real users now, or only behind the Chrome flag?** Proposal: flag only. Turning it on for users needs an origin trial token registered by you for the production address, and it has to be renewed or removed when the trial ends. Adding the token would be a small follow-up.
4. **Are these tools enough?** Proposal: yes. Reading submissions is left out because it hands personal data to the agent; `mcp-missing-features` asks the same question for `/mcp`. Creating forms is left out as well.

### Answers

1. browser
2. both can be enabled? if user asks ai to submit, its fine.
3. flag only
4. yes


## To verify first when implementing

- The declarative API section was read from Chrome's pages and a write-up, not run. Step 1 must run before any code. Chrome's pages do not say what happens when a tool throws, a name is registered twice, or a value is not an option.
- React StrictMode registers, unregisters and registers again in development; check the declarative tool survives that.

## AI review

- test: passed. Frontend 76 of 76, run before and after the review fixes. Backend not run: no backend change.
- simplify: one fix, the two branches of `fieldSchema` merged into one. The four review agents were not started; the review was done inline.
- code-review (medium): four findings. Fixed: the form title is no longer in the `fill_form` description, since another user's title could carry instructions to the agent; `fill_form` now validates the fields it fills, so an old error goes away. Left out: the same attribute on every radio and checkbox option (harmless, nothing reads it); a checkbox with no options rejects every value (such a checkbox renders no inputs).
- ponytail-review: ship. One decision for the human: the `toolparamdescription` attributes have no effect while the declarative form tool is off. Kept because the plan asked for them; remove them if they stay unused. The repeated-attribute nit is left out, as above.

## How to review

Read the branch diff in PR #5 (`git diff master...feature/webmcp`). Checks run:

1. Frontend tests: `cd frontend; npm test` gives 76 of 76.
2. Local stack: auth server on 9000, backend on 8080, `npm run dev` in `frontend/` on 5173. The WebMCP flag is on in the browser used.
3. Sign in at `http://localhost:5173` as the demo user. Signed-in pages offer `list_forms` and `open_form`. The forms list shows three forms: contact, feedback, survey.
4. Checked in Playwright Chromium (version 159) with the flag on, not in your own Chrome, which the extension could not reach:
   - `list_forms` returns the three forms; `open_form("contact")` opens `/forms/contact`.
   - `fill_form({notAField: ...})` is rejected and fills nothing; `fill_form({name: "Jane Doe"})` fills the name and lists the required fields still empty.
   - All three forms were filled through the tool and submitted with the Submit button. The submissions were deleted afterwards.
5. Declarative check, step 1 of the plan: the form tool with `toolname` is registered by Chrome and gets a schema with the field descriptions and options. Calling it with `executeTool` fails with `Tool execution failed.`, and nothing is filled. The app therefore does not use the declarative form tool.

Not run: the flag in your own Chrome, and Firefox or Safari, which have no WebMCP.
