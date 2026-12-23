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

COPY --from=build /app/publish ./

# Bind explicitly to 0.0.0.0:8080 so Cloudflare's Worker proxy can reach the container
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_URLS=http://0.0.0.0:8080 \
    ConnectionStrings__DefaultConnection="Data Source=/app/data/alphaducation.db"

EXPOSE 8080

USER $APP_UID

ENTRYPOINT ["dotnet", "AlphaDucation.Api.dll"]
