package com.example.backend.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.backend.entity.FormData;
import com.example.backend.mapper.FormDataMapper;
import com.example.backend.mapper.FormMapper;
import com.example.backend.service.FormDataService;
import com.example.backend.service.FormService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

@ExtendWith(MockitoExtension.class)
class FormMcpToolsTest {

  @Mock private FormService formService;
  @Mock private FormMapper formMapper;
  @Mock private FormDataService formDataService;
  @Mock private FormDataMapper formDataMapper;

  private FormMcpTools tools;

  @BeforeEach
  void setUp() {
    tools = new FormMcpTools(formService, formMapper, formDataService, formDataMapper);
  }

  @AfterEach
  void clearSecurityContext() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void listFormsDelegatesToService() {
    when(formService.getAll()).thenReturn(List.of());

    assertThat(tools.listForms()).isEmpty();
  }

  @Test
  void submitFormDataStoresUnderSignedInUser() {
    Jwt jwt =
        Jwt.withTokenValue("t")
            .header("alg", "none")
            .claim("preferred_username", "alice")
            .build();
    SecurityContextHolder.getContext()
        .setAuthentication(new UsernamePasswordAuthenticationToken(jwt, null, List.of()));

    tools.submitFormData("contact", Map.of("name", "Bob"));

    ArgumentCaptor<FormData> captor = ArgumentCaptor.forClass(FormData.class);
    verify(formDataService).create(any(), captor.capture());
    assertThat(captor.getValue().getSubmittedBy()).isEqualTo("alice");
  }
}
