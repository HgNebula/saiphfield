using Microsoft.Extensions.DependencyInjection;
using SaiphField.Application.Servicios;

namespace SaiphField.Application;

public static class DependencyInjection
{
    /// <summary>Registra los casos de uso. Se llama una vez desde Program.cs.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection servicios)
    {
        servicios.AddScoped<AutenticacionServicio>();
        servicios.AddScoped<PlanServicio>();
        servicios.AddScoped<MarcacionServicio>();
        servicios.AddScoped<DomicilioServicio>();
        servicios.AddScoped<PlanAdminServicio>();
        servicios.AddScoped<MarcacionAdminServicio>();
        return servicios;
    }
}
