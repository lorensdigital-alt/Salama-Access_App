# syntax=docker/dockerfile:1

# ---- Build stage: pin Java 25 (Railway's default JDK is older than 25) ----
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace

# Maven is not bundled in the Temurin image; install it for the build.
RUN apt-get update \
    && apt-get install -y --no-install-recommends maven \
    && rm -rf /var/lib/apt/lists/*

# Copy the Maven descriptor first for better layer caching.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline || true

# Copy the backend sources and build the executable jar.
COPY src ./src
RUN mvn -B -DskipTests package

# ---- Runtime stage: slim JRE 25 ----
FROM eclipse-temurin:25-jre
WORKDIR /app

# Copy the exact artifact produced by Maven (see backend/target/*.jar).
COPY --from=build /workspace/target/salama-access-backend-0.1.0-SNAPSHOT.jar salama-access-backend-0.1.0-SNAPSHOT.jar

# The application reads the PORT environment variable (server.port: ${PORT:${SERVER_PORT:8080}}).
# Do not hard-code the port here; Railway supplies PORT at runtime.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "salama-access-backend-0.1.0-SNAPSHOT.jar"]