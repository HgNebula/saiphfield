using Microsoft.EntityFrameworkCore;
using SaiphField.Application;
using SaiphField.Application.Abstracciones;
using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;

namespace SaiphField.Infrastructure.Persistencia;

/// <summary>
/// Datos de EJEMPLO para desarrollo (usuarios, domicilios y un plan semanal). Solo se siembran en el entorno
/// Development y únicamente si la base está vacía. Son datos inventados: no hay nada del sistema real.
/// Las coordenadas son aproximadas, de zonas de Guayaquil.
/// </summary>
public static class DatosDemo
{
    public static async Task SembrarAsync(AppDbContext db, IHasherContrasena hasher, TimeProvider reloj, CancellationToken ct = default)
    {
        if (await db.Usuarios.AnyAsync(ct)) return;

        db.Usuarios.AddRange(
            Usuario("admin", "admin1234", "Administrador Demo", Rol.Admin, hasher),
            Usuario("coordinador", "coordinador1234", "Coordinador Demo", Rol.Coordinador, hasher),
            Usuario("tecnico_test", "test1234", "Técnico Prueba", Rol.Tecnico, hasher));

        var domicilios = new[]
        {
            new Domicilio { Codigo = "CLI-001", Nombre = "Familia Andrade · Aire acondicionado", Ciudad = "Guayaquil", Direccion = "Av. Principal, zona norte", Latitud = -2.1553, Longitud = -79.8921 },
            new Domicilio { Codigo = "CLI-002", Nombre = "Sra. Mora · Lavadora", Ciudad = "Guayaquil", Direccion = "Centro de la ciudad", Latitud = -2.1900, Longitud = -79.8800 },
            new Domicilio { Codigo = "CLI-003", Nombre = "Familia Cedeño · Refrigeradora", Ciudad = "Guayaquil", Direccion = "Zona sur", Latitud = -2.2200, Longitud = -79.9050 },
            new Domicilio { Codigo = "CLI-004", Nombre = "Sr. Vera · Calefón", Ciudad = "Guayaquil", Direccion = "Vía a la costa", Latitud = -2.1700, Longitud = -79.9500 },
        };
        db.Domicilios.AddRange(domicilios);
        await db.SaveChangesAsync(ct);

        var hoy = HoraEcuador.Hoy(reloj);
        var lunes = HoraEcuador.LunesDeLaSemana(hoy);

        PlanSemanal Plan(Domicilio domicilio, DateOnly fecha, EstadoVisita estado = EstadoVisita.Pendiente) =>
            new() { Tecnico = "tecnico_test", DomicilioId = domicilio.Id, FechaPlaneada = fecha, Estado = estado, CreadoPor = "admin" };

        db.Planes.AddRange(
            Plan(domicilios[0], hoy),
            Plan(domicilios[1], hoy),
            Plan(domicilios[2], hoy.AddDays(1)),
            Plan(domicilios[3], lunes),                                   // un punto de esta semana
            Plan(domicilios[0], lunes.AddDays(-7), EstadoVisita.Realizada),   // historial: semana anterior
            Plan(domicilios[1], lunes.AddDays(-6), EstadoVisita.PorRevisar),
            Plan(domicilios[2], lunes.AddDays(-5), EstadoVisita.NoRealizada));
        await db.SaveChangesAsync(ct);
    }

    private static Usuario Usuario(string username, string clave, string nombre, Rol rol, IHasherContrasena hasher) =>
        new() { Username = username, PasswordHash = hasher.Hashear(clave), Nombre = nombre, Rol = rol, Activo = true };
}
