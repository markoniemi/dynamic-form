---
id: mcp
status: done
priority: high
kind: task
branch: task/mcp
---

Add MCP to backend. It allows ai to post forms. Probably needs following:
- list forms,
- download form contents,
- post a form.

# Implementation Plan

Scope: backend only. Three MCP tools over the existing form and form-data services. No new DTOs, so `api/` stays untouched.

## Steps

1. **Dependency.** Parent `pom.xml`: add property `<spring-ai.version>2.1.0</spring-ai.version>` and, in `dependencyManagement` after the `testcontainers-bom` import, an import of `org.springframework.ai:spring-ai-bom:${spring-ai.version}` (`type` pom, `scope` import). Then add `org.springframework.ai:spring-ai-starter-mcp-server-webmvc` to `backend/pom.xml` with no version (BOM supplies it). Note: Spring AI 2.1.0 is built against Spring Boot 4.2.0; this project uses 4.1.2. Verify the build resolves before going further.
2. **Transport.** `application.yaml`: `spring.ai.mcp.server.protocol=STREAMABLE`, endpoint `/mcp`.
3. **Security.** `config/SecurityConfig`: `/mcp` is not under `/api/**`, so it needs its own matcher. Keep every MCP request authenticated (JWT resource server, same issuer). Tool-level `@PreAuthorize` mirrors the REST controllers: list, get and post-data all need `isAuthenticated()`. No admin-only tools in this plan. Enable method security if not already on.
4. **Tools.** New class `mcp/FormMcpTools` with three `@McpTool` methods, each delegating, not reimplementing:
   - `listForms()` → `FormService.getAll()` (`List<FormListItemDto>`).
   - `getForm(key)` → `FormService.get(key)` mapped with `FormMapper` to `FormDto`.
   - `postFormData(formKey, FormDataDto)` → same path as `FormDataController.submitForm` (`POST /api/forms/{key}`): `FormDataMapper` to entity, `FormDataService.create(formKey, formData)`. Auth `isAuthenticated()`, as on the REST endpoint. Validation errors stay `ProblemDetail`-shaped as in the REST layer.
5. **Tests.** Unit test `FormMcpToolsTest` (mock `FormService`, check mapping and that a bad form is rejected). One IT `McpIT` extends `IntegrationTestBase`: unauthenticated `/mcp` → 401; authenticated `tools/list` shows the three tools.
6. **Docs.** `docs/TechnicalSpecification.md`: add the `/mcp` endpoint and its auth rule. Backend `CLAUDE.md`: one line on the MCP endpoint and the transport.

## Open questions (human)

1. **Spring AI version and parent pom.** Resolved: Spring AI BOM 2.1.0 imported in parent `pom.xml` (step 1). Parent-pom change still needs an explicit go-ahead before editing.
2. **"Post a form" meaning.** Resolved: submit form *data* via `FormDataService.create`, `isAuthenticated()` (step 4).
3. **Auth server.** Resolved: the AI acts with the logged-in person's own token (authorization code + PKCE, user identity kept on submissions). The backend stays a resource server only; it validates the bearer token and does not log users in. Still to check against `../../oauth2-server` (repo rule): a public client for the AI host with its redirect URI, and whether an MCP-capable scope is needed. Client registration in `TestcontainersConfig` and docker-compose follows from that. Not changed in this plan.
4. **Audience.** Enforce `aud` for `/mcp` (`validateAudienceClaim`)? Off by default, plan leaves it off unless told otherwise.

## Not in scope

No delete or update tools. Only the three asked for.

### answers

1. update parent pom
2. post form data
3. 
