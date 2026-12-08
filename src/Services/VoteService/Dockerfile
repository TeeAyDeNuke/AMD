FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/Services/VoteService/VoteService.csproj src/Services/VoteService/
RUN dotnet restore src/Services/VoteService/VoteService.csproj
COPY src/Services/VoteService/ src/Services/VoteService/
RUN dotnet publish src/Services/VoteService/VoteService.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "VoteService.dll"]
