# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore dependencies first for better layer caching
COPY AlphaDucation.Api.csproj ./
RUN dotnet restore AlphaDucation.Api.csproj -r linux-x64 -p:PublishReadyToRun=true

# Copy source and publish release build
COPY . ./
# ReadyToRun compiles the code here. Otherwise the small server does it while people wait, each time it wakes up.
RUN dotnet publish AlphaDucation.Api.csproj -c Release -o /app/publish --no-restore \
    -r linux-x64 --self-contained false -p:PublishReadyToRun=true -p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish ./

# Bind explicitly to 0.0.0.0:8080 so Cloudflare's Worker proxy can reach the container
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_URLS=http://0.0.0.0:8080

EXPOSE 8080

USER $APP_UID

ENTRYPOINT ["dotnet", "AlphaDucation.Api.dll"]
