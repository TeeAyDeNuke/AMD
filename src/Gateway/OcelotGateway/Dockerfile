FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/Gateway/OcelotGateway/OcelotGateway.csproj src/Gateway/OcelotGateway/
RUN dotnet restore src/Gateway/OcelotGateway/OcelotGateway.csproj
COPY src/Gateway/OcelotGateway/ src/Gateway/OcelotGateway/
RUN dotnet publish src/Gateway/OcelotGateway/OcelotGateway.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "OcelotGateway.dll"]
