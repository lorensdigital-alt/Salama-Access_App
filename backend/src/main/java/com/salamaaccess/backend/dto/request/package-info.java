/**
 * Request DTOs for write operations.
 *
 * Controllers validate these records with Bean Validation and pass them to services.
 * Request DTOs never reference JPA entities, so clients cannot bind persistence state directly.
 */
package com.salamaaccess.backend.dto.request;
