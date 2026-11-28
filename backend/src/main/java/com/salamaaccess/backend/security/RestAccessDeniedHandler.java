package com.salamaaccess.backend.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
public class RestAccessDeniedHandler implements AccessDeniedHandler {

    private final JsonErrorWriter jsonErrorWriter;

    public RestAccessDeniedHandler(JsonErrorWriter jsonErrorWriter) {
        this.jsonErrorWriter = jsonErrorWriter;
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException accessDeniedException)
            throws IOException {
        jsonErrorWriter.write(request, response, HttpStatus.FORBIDDEN, "You do not have access to this resource");
    }
}
