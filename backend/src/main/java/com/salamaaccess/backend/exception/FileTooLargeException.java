package com.salamaaccess.backend.exception;

/** Uploaded file exceeds the configured maximum size. */
public class FileTooLargeException extends RuntimeException {

    public FileTooLargeException(String message) {
        super(message);
    }
}
