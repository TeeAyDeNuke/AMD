# Build Ocelot Gateway (.NET 8). Frontend Vue nằm sẵn trong wwwroot/app (không cần bước build Node).
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/Gateway/OcelotGateway/OcelotGateway.csproj src/Gateway/OcelotGateway/
RUN dotnet restore src/Gateway/OcelotGateway/OcelotGateway.csproj
COPY src/Gateway/OcelotGateway/ src/Gateway/OcelotGateway/
RUN dotnet publish src/Gateway/OcelotGateway/OcelotGateway.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
EXPOSE 8080
COPY --from=build /app/publish .
# Commit SHA do CI truyen vao, hien o /health (dat cuoi de khong pha cache cac layer tren)
ARG GIT_SHA=dev
ENV APP_VERSION=$GIT_SHA
ENTRYPOINT ["dotnet", "OcelotGateway.dll"]
