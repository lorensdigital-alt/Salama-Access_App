package com.salamaaccess.backend.exception;

/** Uploaded file content does not match the declared type or expected signature. */
public class FileValidationException extends IllegalArgumentException {

    public FileValidationException(String message) {
        super(message);
    }
}
