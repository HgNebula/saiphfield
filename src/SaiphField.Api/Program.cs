using System.Globalization;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Localization;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Serilog;
using SaiphField.Api;
using SaiphField.Application;
using SaiphField.Application.Abstracciones;
using SaiphField.Infrastructure;
using SaiphField.Infrastructure.Persistencia;
using SaiphField.Infrastructure.Seguridad;

Log.Logger = new LoggerConfiguration().WriteTo.Console().CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    // ---- Registros (logs): consola + archivo diario en la carpeta logs/ ----
    builder.Host.UseSerilog((contexto, servicios, config) => config
        .ReadFrom.Configuration(contexto.Configuration)
        .Enrich.FromLogContext()
        .WriteTo.Console()
        .WriteTo.File("logs/api-.log", rollingInterval: RollingInterval.Day, retainedFileCountLimit: 14));

    // ---- Capas de la aplicación ----
    builder.Services.AddApplication();
    builder.Services.AddInfrastructure(builder.Configuration);

    // ---- Autenticación con JWT ----
    var jwt = builder.Configuration.GetSection(JwtOpciones.Seccion).Get<JwtOpciones>() ?? new JwtOpciones();
    if (jwt.Clave.Length < 32)
        throw new InvalidOperationException(
            "Falta Jwt:Clave o es demasiado corta (mínimo 32 caracteres). En desarrollo: " +
            "dotnet user-secrets set \"Jwt:Clave\" \"<texto aleatorio largo>\" --project src/SaiphField.Api");

    builder.Services
        .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(opciones =>
        {
            opciones.MapInboundClaims = false;   // dejar los nombres de claim tal cual ("sub", "role")
            opciones.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = jwt.Emisor,
                ValidateAudience = true,
                ValidAudience = jwt.Audiencia,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Clave)),
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(1),
                NameClaimType = "sub",
                RoleClaimType = "role"
            };
        });
    // Política «Panel»: solo ADMIN o COORDINADOR. Los controladores del panel la piden con [Authorize(Policy = "Panel")];
    // así la lista de roles permitidos vive en un solo lugar y no repetida en cada controlador.
    builder.Services.AddAuthorizationBuilder()
        .AddPolicy("Panel", politica => politica.RequireRole("ADMIN", "COORDINADOR"));

    // ---- Límite de intentos de login (contra fuerza bruta) ----
    builder.Services.AddRateLimiter(opciones =>
    {
        opciones.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        opciones.AddPolicy("login", contexto => RateLimitPartition.GetFixedWindowLimiter(
            contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    });

    // ---- CORS: qué páginas web pueden llamar a esta API desde el navegador (el frontend de Angular) ----
    var origenesPermitidos = builder.Configuration.GetSection("Cors:Origenes").Get<string[]>() ?? ["http://localhost:4200"];
    builder.Services.AddCors(o => o.AddPolicy("Frontend", p => p
        .WithOrigins(origenesPermitidos)
        .AllowAnyHeader()
        .AllowAnyMethod()));

    // ---- Detrás de un proxy ----
    // En Railway, Azure, Coolify o Caddy el HTTPS lo termina el proxy y a la API llega HTTP plano. Con estas cabeceras la API
    // sabe que el cliente usó HTTPS y cuál es su IP real (el límite de intentos del login es por IP).
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Clear();
    });

    // ---- Cultura invariante ----
    // Sin esto, ASP.NET lee los números con la cultura del SERVIDOR: en un Windows en español "-2.1553" se
    // interpretaría como -21553 (el punto como separador de miles) y las coordenadas serían inválidas.
    // El contrato de la API es siempre con punto decimal, sin importar el idioma del servidor ni del cliente.
    builder.Services.Configure<RequestLocalizationOptions>(opciones =>
    {
        opciones.DefaultRequestCulture = new RequestCulture(CultureInfo.InvariantCulture);
        opciones.SupportedCultures = [CultureInfo.InvariantCulture];
        opciones.SupportedUICultures = [CultureInfo.InvariantCulture];
        opciones.RequestCultureProviders.Clear();   // ignora Accept-Language y cookies: siempre invariante
    });

    builder.Services.AddExceptionHandler<ManejadorDeErrores>();
    builder.Services.AddProblemDetails();
    builder.Services.AddControllers();

    // ---- Documentación interactiva (Swagger / OpenAPI) ----
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(opciones =>
    {
        opciones.SwaggerDoc("v1", new OpenApiInfo
        {
            Title = "SaiphField API",
            Version = "v1",
            Description = "API del sistema de saiphfield: login, plan semanal y marcaciones con validación de ubicación."
        });
        opciones.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            Description = "Pega aquí el token que devuelve /api/mobile/auth/login (sin la palabra Bearer)."
        });
        opciones.AddSecurityRequirement(documento => new OpenApiSecurityRequirement
        {
            [new OpenApiSecuritySchemeReference("Bearer", documento)] = []
        });
    });

    var app = builder.Build();

    // ---- Base de datos: en desarrollo se migra sola y se siembran datos de ejemplo ----
    if (app.Configuration.GetValue<bool>("Base:MigrarAlIniciar"))
    {
        Migrador.Ejecutar(app.Configuration.GetConnectionString(SaiphField.Infrastructure.DependencyInjection.NombreCadenaDeConexion)!);

        // Los datos de ejemplo (usuarios con clave conocida) solo en desarrollo, o si se pide a propósito (demo pública con datos inventados).
        if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Base:SembrarDatosDemo"))
        {
            using var alcance = app.Services.CreateScope();
            await DatosDemo.SembrarAsync(
                alcance.ServiceProvider.GetRequiredService<AppDbContext>(),
                alcance.ServiceProvider.GetRequiredService<IHasherContrasena>(),
                alcance.ServiceProvider.GetRequiredService<TimeProvider>());
        }
    }

    // ---- Canalización de cada petición (el orden importa) ----
    app.UseForwardedHeaders();
    app.UseRequestLocalization();
    app.UseExceptionHandler();
    app.UseSerilogRequestLogging();

    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI();
    }
    else
    {
        app.UseHsts();
        app.UseHttpsRedirection();
    }


    // ---- La web (Angular compilada) ----
    // En Docker la web compilada vive en wwwroot y la API la sirve: un solo contenedor, un solo dominio, sin CORS.
    // En desarrollo no hay wwwroot (Angular corre aparte con `ng serve`) y esto no hace nada.
    app.UseDefaultFiles();
    app.UseStaticFiles(new StaticFileOptions
    {
        // El service worker, su lista de archivos, el manifiesto y el index NUNCA se guardan en el caché del navegador:
        // así cada teléfono detecta de inmediato lo último que se publicó (es lo que hace funcionar las actualizaciones).
        OnPrepareResponse = contexto =>
        {
            var nombre = contexto.File.Name;
            if (nombre is "sw-sync.js" or "ngsw-worker.js" or "ngsw.json" or "manifest.webmanifest" or "index.html")
                contexto.Context.Response.Headers.CacheControl = "no-cache";
        }
    });
    // UseRouting EXPLÍCITO y DESPUÉS de los archivos estáticos: si no, ASP.NET lo pone al principio, el fallback de Angular
    // (que coincide con casi todas las rutas) queda seleccionado antes y los estáticos se saltan, devolviendo index.html para todo.
    app.UseRouting();
    app.UseCors("Frontend");
    app.UseRateLimiter();
    app.UseAuthentication();
    app.UseAuthorization();
    app.MapControllers();
    // Las rutas de Angular (/panel, /app/hoy...) se resuelven en el navegador: se devuelve index.html. /api y /swagger NO.
    app.MapFallbackToFile("{*ruta:regex(^(?!api/|swagger).*$)}", "index.html");

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "La API no pudo iniciar");
    throw;
}
finally
{
    Log.CloseAndFlush();
}

/// <summary>Necesario para que los proyectos de pruebas puedan arrancar la API en memoria.</summary>
public partial class Program;
