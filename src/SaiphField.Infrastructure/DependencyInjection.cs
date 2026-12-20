using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SaiphField.Application.Abstracciones;
using SaiphField.Infrastructure.Almacenamiento;
using SaiphField.Infrastructure.Persistencia;
using SaiphField.Infrastructure.Seguridad;

namespace SaiphField.Infrastructure;

public static class DependencyInjection
{
    public const string NombreCadenaDeConexion = "SaiphField";

    /// <summary>Registra todo lo técnico (base de datos, seguridad, archivos). Se llama una vez desde Program.cs.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection servicios, IConfiguration configuracion)
    {
        var cadena = configuracion.GetConnectionString(NombreCadenaDeConexion)
                     ?? throw new InvalidOperationException($"Falta la cadena de conexión '{NombreCadenaDeConexion}'.");

        servicios.AddDbContext<AppDbContext>(o => o.UseSqlServer(cadena));
        servicios.AddScoped<IUnidadDeTrabajo>(sp => sp.GetRequiredService<AppDbContext>());
        servicios.AddScoped<IUsuarioRepositorio, UsuarioRepositorio>();
        servicios.AddScoped<IDomicilioRepositorio, DomicilioRepositorio>();
        servicios.AddScoped<IPlanRepositorio, PlanRepositorio>();
        servicios.AddScoped<IMarcacionRepositorio, MarcacionRepositorio>();

        servicios.Configure<JwtOpciones>(configuracion.GetSection(JwtOpciones.Seccion));
        servicios.AddSingleton<IHasherContrasena, BCryptHasher>();
        servicios.AddSingleton<IGeneradorToken, GeneradorTokenJwt>();

        servicios.Configure<AlmacenamientoOpciones>(configuracion.GetSection(AlmacenamientoOpciones.Seccion));
        servicios.AddSingleton<IAlmacenFotos, AlmacenFotosLocal>();

        servicios.AddSingleton(TimeProvider.System);
        return servicios;
    }
}
