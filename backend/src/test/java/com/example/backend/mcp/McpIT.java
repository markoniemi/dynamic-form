package com.example.backend.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.IntegrationTestBase;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/** The /mcp endpoint end to end: real auth server, real JWT, real MCP session. */
class McpIT extends IntegrationTestBase {

  private static final String AUTH = "http://localhost:9000";
  private static final String REDIRECT = "http://localhost:8080";
  private static final String MCP = "http://localhost:8080/mcp";

  private final HttpClient http =
      HttpClient.newBuilder()
          .followRedirects(HttpClient.Redirect.NEVER)
          .cookieHandler(new java.net.CookieManager())
          .build();

  @Test
  void mcpRejectsRequestWithoutToken() throws Exception {
    HttpResponse<String> response =
        http.send(
            mcpPost("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}", null, null),
            HttpResponse.BodyHandlers.ofString());

    assertThat(response.statusCode()).isEqualTo(401);
  }

  @Test
  void protectedResourceMetadataNamesAuthServer() throws Exception {
    HttpResponse<String> response =
        http.send(
            HttpRequest.newBuilder(URI.create("http://localhost:8080/.well-known/oauth-protected-resource/mcp"))
                .GET()
                .build(),
            HttpResponse.BodyHandlers.ofString());

    assertThat(response.body()).contains("\"authorization_servers\":[\"http://localhost:9000\"]");
  }

  @Test
  void mcpListsFormToolsForSignedInUser() throws Exception {
    String token = loginAndGetAccessToken("admin", "admin");

    HttpResponse<String> init =
        http.send(
            mcpPost(
                "{\"jsonrpc\":\"2.0\",\"id\":0,\"method\":\"initialize\",\"params\":{"
                    + "\"protocolVersion\":\"2025-06-18\",\"capabilities\":{},"
                    + "\"clientInfo\":{\"name\":\"mcp-it\",\"version\":\"1\"}}}",
                token,
                null),
            HttpResponse.BodyHandlers.ofString());
    assertThat(init.statusCode()).as("initialize: %s", init.body()).isEqualTo(200);
    String session = init.headers().firstValue("Mcp-Session-Id").orElseThrow();

    HttpResponse<String> response =
        http.send(
            mcpPost("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}", token, session),
            HttpResponse.BodyHandlers.ofString());

    assertThat(response.statusCode()).as("tools/list: %s", response.body()).isEqualTo(200);
    assertThat(response.body())
        .contains("list_forms")
        .contains("get_form")
        .contains("submit_form_data");
  }

  private HttpRequest mcpPost(String json, String token, String session) {
    HttpRequest.Builder builder =
        HttpRequest.newBuilder(URI.create(MCP))
            .header("Content-Type", "application/json")
            .header("Accept", "application/json, text/event-stream")
            .POST(HttpRequest.BodyPublishers.ofString(json));
    if (token != null) {
      builder.header("Authorization", "Bearer " + token);
    }
    if (session != null) {
      builder.header("Mcp-Session-Id", session);
    }
    return builder.build();
  }

  /** Authorization code + PKCE against the auth server's form login, as a browser would. */
  private String loginAndGetAccessToken(String username, String password) throws Exception {
    String verifier = randomUrlSafe(32);
    String challenge =
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(
                MessageDigest.getInstance("SHA-256")
                    .digest(verifier.getBytes(StandardCharsets.US_ASCII)));

    String authorize =
        AUTH
            + "/oauth2/authorize?response_type=code&client_id=frontend-client"
            + "&redirect_uri="
            + REDIRECT
            + "&scope=openid&state=s1&code_challenge="
            + challenge
            + "&code_challenge_method=S256";

    // Unauthenticated: redirected to the login page, which carries the CSRF token.
    String loginUrl = get(authorize).headers().firstValue("Location").orElseThrow();
    HttpResponse<String> loginForm = get(loginUrl);
    Matcher csrfInput = Pattern.compile("<input[^>]*name=\"_csrf\"[^>]*>").matcher(loginForm.body());
    assertThat(csrfInput.find()).as("login form has a _csrf input").isTrue();
    Matcher csrf = Pattern.compile("value=\"([^\"]+)\"").matcher(csrfInput.group());
    assertThat(csrf.find()).as("_csrf input has a value").isTrue();

    HttpResponse<String> submit =
        http.send(
            HttpRequest.newBuilder(URI.create(AUTH + "/login"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(
                    HttpRequest.BodyPublishers.ofString(
                        "username=" + username + "&password=" + password + "&_csrf=" + csrf.group(1)))
                .build(),
            HttpResponse.BodyHandlers.ofString());
    String continueUrl = submit.headers().firstValue("Location").orElseThrow();

    HttpResponse<String> consent = get(absolute(continueUrl));
    String redirect = consent.headers().firstValue("Location").orElseThrow();
    Matcher code = Pattern.compile("[?&]code=([^&]+)").matcher(redirect);
    assertThat(code.find()).as("authorization code in " + redirect).isTrue();

    HttpResponse<String> token =
        http.send(
            HttpRequest.newBuilder(URI.create(AUTH + "/oauth2/token"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(
                    HttpRequest.BodyPublishers.ofString(
                        "grant_type=authorization_code&client_id=frontend-client&code="
                            + code.group(1)
                            + "&redirect_uri="
                            + REDIRECT
                            + "&code_verifier="
                            + verifier))
                .build(),
            HttpResponse.BodyHandlers.ofString());
    Matcher access = Pattern.compile("\"access_token\":\"([^\"]+)\"").matcher(token.body());
    assertThat(access.find()).as("access token in " + token.body()).isTrue();
    return access.group(1);
  }

  private HttpResponse<String> get(String url) throws Exception {
    return http.send(
        HttpRequest.newBuilder(URI.create(absolute(url))).GET().build(),
        HttpResponse.BodyHandlers.ofString());
  }

  private static String absolute(String location) {
    return location.startsWith("http") ? location : AUTH + location;
  }

  private static String randomUrlSafe(int bytes) {
    byte[] buffer = new byte[bytes];
    new SecureRandom().nextBytes(buffer);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(buffer);
  }
}
