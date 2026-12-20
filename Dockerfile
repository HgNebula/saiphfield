# Imagen única: la API (ASP.NET Core) sirve también la web (Angular compilada). Un contenedor, un dominio, sin CORS.
#   docker build -t saiphfield .
# Se arma en tres etapas; la imagen final solo lleva el runtime y los archivos publicados (sin SDK, sin Node, sin código fuente).

# ---- 1) Web: compila Angular ----
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npx ng build

# ---- 2) API: publica ASP.NET Core ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
# Primero solo los .csproj: mientras no cambien las dependencias, el `restore` queda en caché entre builds.
COPY src/SaiphField.Domain/*.csproj src/SaiphField.Domain/
COPY src/SaiphField.Application/*.csproj src/SaiphField.Application/
COPY src/SaiphField.Infrastructure/*.csproj src/SaiphField.Infrastructure/
COPY src/SaiphField.Api/*.csproj src/SaiphField.Api/
RUN dotnet restore src/SaiphField.Api
COPY src/ src/
RUN dotnet publish src/SaiphField.Api -c Release --no-restore -o /out

# ---- 3) Imagen final ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /out ./
COPY --from=web /web/dist/web/browser ./wwwroot
# Carpetas donde la API escribe (fotos de las marcaciones y registros). Montar un volumen en /app/App_Data para no perder las fotos.
RUN mkdir -p App_Data/fotos logs && chown -R app:app App_Data logs
USER app
# Puerto interno. Si la plataforma asigna otro (Railway usa $PORT), definir ASPNETCORE_HTTP_PORTS con ese valor.
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "SaiphField.Api.dll"]
