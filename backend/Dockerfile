# ==========================================
# Stage 1: Build JAR using Maven
# ==========================================
FROM maven:3.9-eclipse-temurin-17-alpine AS builder
WORKDIR /app

# Copy pom.xml and download dependencies for efficient caching
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source code and build production jar
COPY src ./src
RUN mvn clean package -DskipTests -B

# ==========================================
# Stage 2: Minimal Lightweight JRE Runtime
# ==========================================
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Ensure directories for uploaded files exist
RUN mkdir -p /app/uploads && mkdir -p /frontend/public/uploads

# Copy built jar from builder stage
COPY --from=builder /app/target/*.jar app.jar

# Expose backend port
EXPOSE 8081

# Run Spring Boot application
ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]
