package com.salamaaccess.backend.service.storage;

import com.salamaaccess.backend.config.FloorPlanStorageProperties;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.FloorPlanFileType;
import com.salamaaccess.backend.exception.FileTooLargeException;
import com.salamaaccess.backend.exception.FileValidationException;
import com.salamaaccess.backend.service.HashUtil;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Locale;
import java.util.UUID;

/**
 * Validates untrusted uploads and writes them under generated storage keys.
 * Original filenames are metadata only and never become filesystem paths.
 */
@Service
public class FloorPlanStorageService {

    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
    private static final int DEFAULT_WIDTH = 800;
    private static final int DEFAULT_HEIGHT = 590;

    public record StoredFile(
            String storageKey,
            FloorPlanFileType fileType,
            String contentType,
            String originalFilename,
            long fileSize,
            String sha256,
            int coordinateWidth,
            int coordinateHeight
    ) {
    }

    private final FloorPlanStorageProperties properties;

    public FloorPlanStorageService(FloorPlanStorageProperties properties) {
        this.properties = properties;
    }

    public StoredFile store(MultipartFile file, Integer requestedWidth, Integer requestedHeight) {
        if (file == null || file.isEmpty()) {
            throw new FileValidationException("A floor-plan file is required");
        }
        if (file.getSize() > properties.maxBytes()) {
            throw new FileTooLargeException("Floor-plan upload exceeds the maximum of "
                    + properties.maxBytes() + " bytes");
        }
        try (InputStream input = file.getInputStream()) {
            return storeStream(input, file.getOriginalFilename(), file.getContentType(), requestedWidth, requestedHeight);
        } catch (IOException ex) {
            throw new FileValidationException("The uploaded file could not be read");
        }
    }

    public StoredFile storeBytes(byte[] bytes, String filename, String contentType,
                                 Integer requestedWidth, Integer requestedHeight) {
        if (bytes == null || bytes.length == 0) {
            throw new FileValidationException("A floor-plan file is required");
        }
        if (bytes.length > properties.maxBytes()) {
            throw new FileTooLargeException("Floor-plan upload exceeds the maximum of "
                    + properties.maxBytes() + " bytes");
        }
        try (InputStream input = new java.io.ByteArrayInputStream(bytes)) {
            return storeStream(input, filename, contentType, requestedWidth, requestedHeight);
        } catch (IOException ex) {
            throw new FileValidationException("The uploaded file could not be read");
        }
    }

    private StoredFile storeStream(InputStream source, String filename, String contentType,
                                   Integer requestedWidth, Integer requestedHeight) throws IOException {
        FloorPlanFileType type = validateType(filename, contentType);
        String key = UUID.randomUUID() + extensionFor(type);
        Path root = root();
        Files.createDirectories(root);
        Path target = resolve(key);
        MessageDigest digest = messageDigest();
        long size = 0;
        try (DigestInputStream hashed = new DigestInputStream(source, digest);
             java.io.OutputStream output = Files.newOutputStream(target, StandardOpenOption.CREATE_NEW)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = hashed.read(buffer)) != -1) {
                output.write(buffer, 0, read);
                size += read;
            }
        } catch (IOException ex) {
            Files.deleteIfExists(target);
            throw ex;
        }
        if (size == 0) {
            Files.deleteIfExists(target);
            throw new FileValidationException("The uploaded file is empty");
        }
        if (size > properties.maxBytes()) {
            Files.deleteIfExists(target);
            throw new FileTooLargeException("Floor-plan upload exceeds the maximum of "
                    + properties.maxBytes() + " bytes");
        }
        if (!hasValidSignature(target, type)) {
            Files.deleteIfExists(target);
            throw new FileValidationException("File signature does not match the declared "
                    + type.name() + " format");
        }
        int[] dimensions = dimensions(target, type, requestedWidth, requestedHeight);
        return new StoredFile(key, type, contentType.trim().toLowerCase(Locale.ROOT),
                filename.trim(), size, hex(digest.digest()), dimensions[0], dimensions[1]);
    }

    private FloorPlanFileType validateType(String filename, String contentType) {
        if (filename == null || filename.isBlank() || !filename.contains(".")) {
            throw new FileValidationException("The uploaded file has no extension");
        }
        String extension = filename.substring(filename.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        FloorPlanFileType type = switch (extension) {
            case "pdf" -> FloorPlanFileType.PDF;
            case "png" -> FloorPlanFileType.PNG;
            case "jpg", "jpeg" -> FloorPlanFileType.JPG;
            default -> throw new FileValidationException("Only PDF, PNG and JPG floor plans are supported");
        };
        String expected = switch (type) {
            case PDF -> "application/pdf";
            case PNG -> "image/png";
            case JPG -> "image/jpeg";
        };
        if (contentType == null || !expected.equalsIgnoreCase(contentType.trim())) {
            throw new FileValidationException("Content type does not match the " + type.name() + " file extension");
        }
        return type;
    }

    private boolean hasValidSignature(Path path, FloorPlanFileType type) throws IOException {
        try (InputStream input = Files.newInputStream(path)) {
            byte[] head = input.readNBytes(8);
            return switch (type) {
                case PDF -> head.length >= 5 && head[0] == '%' && head[1] == 'P' && head[2] == 'D'
                        && head[3] == 'F' && head[4] == '-';
                case PNG -> Arrays.equals(head, PNG_SIGNATURE);
                case JPG -> head.length >= 3 && (head[0] & 0xff) == 0xff && (head[1] & 0xff) == 0xd8
                        && (head[2] & 0xff) == 0xff;
            };
        }
    }

    private int[] dimensions(Path path, FloorPlanFileType type, Integer requestedWidth, Integer requestedHeight) {
        int fallbackWidth = requestedWidth != null && requestedWidth > 0 ? requestedWidth : DEFAULT_WIDTH;
        int fallbackHeight = requestedHeight != null && requestedHeight > 0 ? requestedHeight : DEFAULT_HEIGHT;
        try {
            if (type == FloorPlanFileType.PNG) {
                try (InputStream input = Files.newInputStream(path)) {
                    byte[] head = input.readNBytes(24);
                    if (head.length == 24) {
                        return new int[]{beInt(head, 16), beInt(head, 20)};
                    }
                }
            } else if (type == FloorPlanFileType.JPG) {
                byte[] bytes = Files.readAllBytes(path);
                for (int i = 0; i < bytes.length - 9; i++) {
                    if ((bytes[i] & 0xff) == 0xff && isJpegSizeMarker(bytes[i + 1] & 0xff)) {
                        return new int[]{((bytes[i + 5] & 0xff) << 8) | (bytes[i + 6] & 0xff),
                                ((bytes[i + 7] & 0xff) << 8) | (bytes[i + 8] & 0xff)};
                    }
                    if ((bytes[i] & 0xff) == 0xff && (bytes[i + 1] & 0xff) == 0xda) {
                        break;
                    }
                }
            }
        } catch (IOException ex) {
            // Intrinsic dimensions are a rendering hint only; fall back to the supplied viewBox.
        }
        return new int[]{fallbackWidth, fallbackHeight};
    }

    private boolean isJpegSizeMarker(int marker) {
        return (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7)
                || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
    }

    private int beInt(byte[] bytes, int offset) {
        return ((bytes[offset] & 0xff) << 24) | ((bytes[offset + 1] & 0xff) << 16)
                | ((bytes[offset + 2] & 0xff) << 8) | (bytes[offset + 3] & 0xff);
    }

    /** Opens a stored file through an authenticated endpoint only. */
    public InputStream open(String storageKey) throws IOException {
        return Files.newInputStream(resolve(storageKey));
    }

    public long size(String storageKey) {
        try {
            return Files.size(resolve(storageKey));
        } catch (IOException ex) {
            throw new FileValidationException("Stored floor plan is unavailable");
        }
    }

    public void delete(String storageKey) {
        try {
            Files.deleteIfExists(resolve(storageKey));
        } catch (IOException ex) {
            throw new FileValidationException("Stored floor plan could not be removed");
        }
    }

    private Path resolve(String storageKey) {
        if (storageKey == null || !storageKey.matches("[A-Za-z0-9._-]{1,100}") || storageKey.contains("..")) {
            throw new FileValidationException("Invalid storage key");
        }
        return root().resolve(storageKey).normalize();
    }

    private Path root() {
        return Path.of(properties.dir()).toAbsolutePath().normalize();
    }

    private MessageDigest messageDigest() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }

    private String hex(byte[] bytes) {
        StringBuilder builder = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            builder.append(Character.forDigit((b >> 4) & 0xf, 16));
            builder.append(Character.forDigit(b & 0xf, 16));
        }
        return builder.toString();
    }

    private String extensionFor(FloorPlanFileType type) {
        return switch (type) {
            case PDF -> ".pdf";
            case PNG -> ".png";
            case JPG -> ".jpg";
        };
    }
}
