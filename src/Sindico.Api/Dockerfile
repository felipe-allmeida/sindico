# Production image of the API. Build from the repository root:
#   docker build -f src/Sindico.Api/Dockerfile -t sindico-api .
# The same image serves the API (default), migrates the database (--migrate) and runs the worker (--worker).
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /repo
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY src ./src
RUN dotnet publish src/Sindico.Api/Sindico.Api.csproj -c Release -o /out /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0
# curl answers the health check; tzdata gives the Brasília time zone the deadlines are counted in.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl tzdata \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /out ./
# Uploaded files live outside the image. The folder belongs to the unprivileged user, and so does a volume mounted on it.
RUN mkdir -p /data/files && chown -R $APP_UID /data
# The base image already listens on port 8080.
# The API is always reached through a proxy (the front end of Azure App Service, or nginx), so the address of the
# client is the last one the proxy appends to X-Forwarded-For. Without it every sign-in would count against the
# address of the proxy.
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_FORWARDEDHEADERS_ENABLED=true \
    Files__Root=/data/files
# The commit the image was built from, which /up answers. At the end, so a new commit does not redo the steps above.
ARG VERSION=
ENV App__Version=$VERSION
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
    CMD curl -sf http://localhost:8080/up || exit 1
ENTRYPOINT ["dotnet", "Sindico.Api.dll"]
