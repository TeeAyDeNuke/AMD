# Stage 1: build frontend Vue (src/Frontend) -> /fe/dist
FROM node:20-alpine AS frontend
WORKDIR /fe
COPY src/Frontend/package.json src/Frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src/Frontend/ ./
RUN npm run build

# Stage 2: build Ocelot Gateway (.NET 8)
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/Gateway/OcelotGateway/OcelotGateway.csproj src/Gateway/OcelotGateway/
RUN dotnet restore src/Gateway/OcelotGateway/OcelotGateway.csproj
COPY src/Gateway/OcelotGateway/ src/Gateway/OcelotGateway/
RUN dotnet publish src/Gateway/OcelotGateway/OcelotGateway.csproj -c Release -o /app/publish --no-restore

# Stage 3: runtime
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
EXPOSE 8080
COPY --from=build /app/publish .
# Giai doan chuyen doi: ban Vue phuc vu o /app/, giao dien cu van o /.
# Khi chuyen han: doi "./wwwroot/app" thanh "./wwwroot" (va base trong vite.config.js thanh "/").
COPY --from=frontend /fe/dist ./wwwroot/app
# Commit SHA do CI truyen vao, hien o /health (dat cuoi de khong pha cache cac layer tren)
ARG GIT_SHA=dev
ENV APP_VERSION=$GIT_SHA
ENTRYPOINT ["dotnet", "OcelotGateway.dll"]
