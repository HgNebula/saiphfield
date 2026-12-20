using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using SaiphField.Application;
using SaiphField.Application.Abstracciones;
using SaiphField.Application.Excepciones;
using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;

namespace SaiphField.Infrastructure.Persistencia;

/// <summary>
/// Puente entre las entidades del dominio y las tablas de SQL Server (Entity Framework Core).
/// Las tablas NO las crea EF: las crean los scripts de la carpeta Scripts (ver <see cref="Migrador"/>).
/// Aquí solo se describe cómo se corresponde cada entidad con su tabla.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> opciones) : DbContext(opciones), IUnidadDeTrabajo
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Domicilio> Domicilios => Set<Domicilio>();
    public DbSet<PlanSemanal> Planes => Set<PlanSemanal>();
    public DbSet<Marcacion> Marcaciones => Set<Marcacion>();

    /// <summary>
    /// Guarda todo de forma atómica. Si dos personas crean lo mismo a la vez, la comprobación previa de la
    /// aplicación pasa en ambos casos y es la restricción UNIQUE de SQL Server la que frena al segundo:
    /// ese error de la base (2627 / 2601) se traduce aquí a un <see cref="ConflictoException"/> (409) en lugar
    /// de dejarlo salir como un 500 «error interno».
    /// </summary>
    public async Task GuardarCambiosAsync(CancellationToken ct)
    {
        try
        {
            await SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2627 or 2601 } sql)
        {
            // Mensajes propios: el texto de SQL Server (con nombres de tablas e índices) no debe llegar al cliente.
            throw new ConflictoException(
                sql.Message.Contains("UQ_Planes_Domicilio_Fecha") ? "Ese punto ya tiene una visita asignada en esa fecha"
                : sql.Message.Contains("UQ_Domicilios_Codigo") ? "Ya existe un domicilio con ese código"
                : sql.Message.Contains("UX_Marcaciones_Tecnico_ClienteId") ? "Esta marcación ya fue recibida"
                : "Ya existe un registro con esos datos");
        }
    }

    // Aparte porque un árbol de expresión de EF no admite "out var" ni "throw" dentro del convertidor.
    private static TipoMarcacion ATipo(string codigo) =>
        Codigos.TryATipo(codigo, out var tipo) ? tipo : throw new InvalidOperationException($"Tipo inválido en la base: {codigo}");

    protected override void OnModelCreating(ModelBuilder modelo)
    {
        // Las enumeraciones se guardan como texto legible (PENDIENTE, EN_CURSO...), no como números.
        var rol = new ValueConverter<Rol, string>(v => Codigos.DeRol(v), v => Codigos.ARol(v));
        var estado = new ValueConverter<EstadoVisita, string>(v => Codigos.DeEstado(v), v => Codigos.AEstado(v));
        var tipo = new ValueConverter<TipoMarcacion, string>(v => Codigos.DeTipo(v), v => ATipo(v));

        modelo.Entity<Usuario>(e =>
        {
            e.ToTable("Usuarios");
            e.Property(x => x.Username).HasMaxLength(50);
            e.Property(x => x.PasswordHash).HasMaxLength(100);
            e.Property(x => x.Nombre).HasMaxLength(100);
            e.Property(x => x.Rol).HasConversion(rol).HasMaxLength(20);
        });

        modelo.Entity<Domicilio>(e =>
        {
            e.ToTable("Domicilios");
            e.Property(x => x.Codigo).HasMaxLength(30);
            e.Property(x => x.Nombre).HasMaxLength(150);
            e.Property(x => x.Ciudad).HasMaxLength(80);
            e.Property(x => x.Direccion).HasMaxLength(250);
        });

        modelo.Entity<PlanSemanal>(e =>
        {
            e.ToTable("PlanesSemanales");
            e.Property(x => x.Tecnico).HasMaxLength(50);
            e.Property(x => x.FechaPlaneada).HasColumnType("date");
            e.Property(x => x.Estado).HasConversion(estado).HasMaxLength(20);
            e.Property(x => x.CreadoPor).HasMaxLength(50);
        });

        modelo.Entity<Marcacion>(e =>
        {
            e.ToTable("Marcaciones");
            e.Property(x => x.Tipo).HasConversion(tipo).HasMaxLength(10);
            e.Property(x => x.Tecnico).HasMaxLength(50);
            e.Property(x => x.Justificacion).HasMaxLength(500);
            e.Property(x => x.FotoArchivo).HasMaxLength(200);
            e.Property(x => x.CreadoEn).HasColumnType("datetime2(0)");
            e.Property(x => x.CapturadoEn).HasColumnType("datetime2(0)");
            e.Property(x => x.Revision).HasMaxLength(12);
            e.Property(x => x.RevisadoPor).HasMaxLength(50);
        });
    }
}
