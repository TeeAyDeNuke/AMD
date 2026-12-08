FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/Services/IdentityService/IdentityService.csproj src/Services/IdentityService/
RUN dotnet restore src/Services/IdentityService/IdentityService.csproj
COPY src/Services/IdentityService/ src/Services/IdentityService/
RUN dotnet publish src/Services/IdentityService/IdentityService.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "IdentityService.dll"]
