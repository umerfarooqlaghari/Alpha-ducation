# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore dependencies first for better layer caching
COPY AlphaDucation.Api.csproj ./
RUN dotnet restore AlphaDucation.Api.csproj

# Copy source and publish release build
COPY . ./
RUN dotnet publish AlphaDucation.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

# Create writable data directory for optional SQLite fallback when running as non-root
RUN mkdir -p /app/data && chown -R $APP_UID:$APP_UID /app/data

COPY --from=build /app/publish ./

ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080

EXPOSE 8080

USER $APP_UID

ENTRYPOINT ["dotnet", "AlphaDucation.Api.dll"]
