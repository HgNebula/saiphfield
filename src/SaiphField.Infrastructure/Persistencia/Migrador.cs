using DbUp;

namespace SaiphField.Infrastructure.Persistencia;

/// <summary>
/// Aplica los scripts SQL de la carpeta Scripts (incluidos dentro del ensamblado) en orden de nombre.
/// DbUp anota en la tabla dbo.SchemaVersions cuáles ya corrieron, así cada script se ejecuta una sola vez.
/// Si la base no existe, la crea.
/// </summary>
public static class Migrador
{
    public static void Ejecutar(string cadenaDeConexion)
    {
        EnsureDatabase.For.SqlDatabase(cadenaDeConexion);

        var resultado = DeployChanges.To
            .SqlDatabase(cadenaDeConexion)
            .WithScriptsEmbeddedInAssembly(typeof(Migrador).Assembly, nombre => nombre.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
            .WithTransactionPerScript()   // si un script falla, se deshace solo ese script
            .LogToConsole()
            .Build()
            .PerformUpgrade();

        if (!resultado.Successful)
            throw new InvalidOperationException("Falló la migración de la base de datos: " + resultado.Error.Message, resultado.Error);
    }
}
