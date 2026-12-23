package com.example.backend.mcp;

import static com.example.backend.util.SecurityUtils.getUsername;

import com.example.backend.entity.FormData;
import com.example.backend.mapper.FormDataMapper;
import com.example.backend.mapper.FormMapper;
import com.example.backend.service.FormDataService;
import com.example.backend.service.FormService;
import com.example.dynamicform.api.FormDataDto;
import com.example.dynamicform.api.FormDto;
import com.example.dynamicform.api.FormListItemDto;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/** MCP tools over the same services the REST controllers use; no logic of its own. */
@Component
@RequiredArgsConstructor
public class FormMcpTools {

  private final FormService formService;
  private final FormMapper formMapper;
  private final FormDataService formDataService;
  private final FormDataMapper formDataMapper;

  @McpTool(name = "list_forms", description = "List all forms")
  @PreAuthorize("isAuthenticated()")
  public List<FormListItemDto> listForms() {
    return formService.getAll();
  }

  @McpTool(name = "get_form", description = "Download a form definition by its key")
  @PreAuthorize("isAuthenticated()")
  public FormDto getForm(@McpToolParam(description = "Form key", required = true) String key) {
    return formMapper.toDto(formService.get(key));
  }

  @McpTool(name = "submit_form_data", description = "Submit data for a form, as the signed-in user")
  @PreAuthorize("isAuthenticated()")
  public FormDataDto submitFormData(
      @McpToolParam(description = "Form key", required = true) String key,
      @McpToolParam(description = "Field values keyed by field name", required = true)
          Map<String, Object> data) {
    FormData formData = new FormData(key, data, getUsername(currentJwt()));
    return formDataMapper.toDto(formDataService.create(key, formData));
  }

  private static Jwt currentJwt() {
    Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
    return authentication != null && authentication.getPrincipal() instanceof Jwt jwt ? jwt : null;
  }
}
