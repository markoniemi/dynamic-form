---
id: mcp-missing-features
status: plan_review
priority: low
kind: feature
branch: feature/mcp-missing-features
---

- what other feature could be included in mcp?

# Implementation Plan

## Answer: what is missing

MCP has `list_forms`, `get_form` and `submit_form_data`. Compared with the REST API and with what the MCP library offers:

| # | Feature | REST equivalent | Who | Proposal |
| :- | :- | :- | :- | :- |
| 1 | `list_submissions` | `GET /api/form-data` | own; admin sees all | **Include** |
| 2 | `get_submission` | `GET /api/form-data/submission/{id}` | owner or admin | **Include** |
| 3 | `update_submission` | `PUT /api/form-data/submission/{id}` | owner | **Include** |
| 4 | Tool hints (read-only, destructive) | - | - | **Include** |
| 5 | Check submitted data against the form | none | - | Own task, see question 1 |
| 6 | `create_form`, `update_form` | `POST`, `PUT /api/forms` | admin | Later, see question 2 |
| 7 | `delete_form`, `delete_submission` | `DELETE` | admin | Leave out |
| 8 | MCP resources and prompts | - | - | Leave out |

- **1-3** close the loop: today an AI can submit a form but cannot read back or correct what it submitted.
- **4** is a flaw in the existing tools. No hints are set, and the library defaults are `readOnlyHint=false`, `destructiveHint=true`, so `list_forms` is advertised as possibly destructive. Clients may use the hints to decide when to ask the user.
- **5** matters more with MCP than with the UI. The browser validates before posting; an AI has no such step, so missing required fields and unknown options are stored as they are. `RequirementsSpecification.md` lists this as a known limitation (item 8).
- **7**: a mistaken delete cannot be undone, and the UI already covers it.
- **8**: the tools already give the same data, so these would be a second way to do one thing.

## Steps (features 1-4, backend only)

1. **Share the visibility rules.** "Admin sees all, others see their own" and "owner or admin may read" live in `FormDataController`. Move them into `FormDataService` as `getVisible(username, admin)` and `getVisible(id, username, admin)`, and call them from the controller and the tools. A copy in the MCP class could drift and leak submissions. REST behaviour stays the same.
2. **Tools** in `mcp/FormMcpTools`, all `isAuthenticated()`:
   - `list_submissions()`
   - `get_submission(id)`
   - `update_submission(id, data)`: calls the existing `FormDataService.update`, which checks the owner. Its description must say that `data` replaces all values, so the AI reads the submission first.
3. **Hints** on all six tools: read-only for the four list and get tools; `destructiveHint=false` for `submit_form_data`; destructive and idempotent for `update_submission`; `openWorldHint=false` everywhere.
4. **Tests.**
   - `FormDataServiceTest`: owner, other user and admin, for both the list and the single read.
   - `FormDataControllerTest`: adapt the mocks to the new service methods; expected responses do not change.
   - `FormMcpToolsTest`: the new tools pass on the signed-in user and the admin flag.
   - `McpIT`: the new names are in `tools/list`; submit, read back and update one submission through `tools/call`; a second user gets an error reading it.
5. **Docs.** `TechnicalSpecification.md` 5.5: the three new tools.

No changes to `api/`, `pom.xml`, the frontend, the database or the auth server.

## Open questions (human)

1. **Validate submitted data on the server?** Proposal: yes, as its own task done before or right after this one. It belongs in `FormDataService`, so it would also change REST: calls that succeed today could return 400.
2. **Should an AI be able to create and edit forms?** Proposal: not now. If yes, it is admin only, and needs explicit validation: the REST checks come from `@Valid` in the controller, which MCP calls do not pass through. Editing a form can also leave old submissions not matching it.
3. **Should an admin's `list_submissions` return everyone's submissions?** Proposal: yes, same as REST. The consequence is that other people's personal data goes to the AI client. The alternative is own submissions only through MCP, even for admins.
4. **Is an unlimited list acceptable?** REST has no paging, and a long list fills the AI's context. Proposal: accept it now and add a form key filter or a limit when the list becomes a problem.
