using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using SaiphField.Application.Abstracciones;

namespace SaiphField.Infrastructure.Almacenamiento;

public class AlmacenamientoOpciones
{
    public const string Seccion = "Almacenamiento";

    /// <summary>Carpeta donde se guardan las fotos de las marcaciones.</summary>
    public string RutaFotos { get; set; } = "App_Data/fotos";
}

/// <summary>
/// Guarda las fotos en una carpeta del servidor. El nombre del archivo lo genera el servidor (nunca se usa
/// el que manda el cliente), para que nadie pueda escribir fuera de la carpeta ni pisar otro archivo.
/// Para producción se cambiaría por una implementación de IAlmacenFotos que suba a la nube (Azure Blob, S3...).
/// </summary>
public class AlmacenFotosLocal(IOptions<AlmacenamientoOpciones> opciones) : IAlmacenFotos
{
    private static readonly Dictionary<string, string> Extensiones = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = ".jpg",
        ["image/png"] = ".png",
        ["image/webp"] = ".webp"
    };

    private readonly string _carpeta = Path.GetFullPath(opciones.Value.RutaFotos);

    public async Task<string> GuardarAsync(Stream contenido, string contentType, CancellationToken ct)
    {
        if (!Extensiones.TryGetValue(contentType, out var extension))
            throw new ArgumentException($"Tipo de imagen no permitido: {contentType}", nameof(contentType));

        Directory.CreateDirectory(_carpeta);
        var nombre = Guid.NewGuid().ToString("N") + extension;

        await using var archivo = new FileStream(Path.Combine(_carpeta, nombre), FileMode.CreateNew, FileAccess.Write);
        await contenido.CopyToAsync(archivo, ct);
        return nombre;
    }

    // Los nombres los genera el servidor: 32 caracteres hexadecimales + extensión. Si lo que llega no tiene
    // exactamente esa forma, ni se intenta abrir (así un nombre como "..\..\appsettings.json" no sale de la carpeta).
    private static readonly Regex NombreGenerado = new(@"^[0-9a-f]{32}\.(jpg|png|webp)$", RegexOptions.Compiled);

    public Task<FotoAbierta?> AbrirAsync(string nombre, CancellationToken ct)
    {
        var ruta = Path.Combine(_carpeta, nombre);
        if (!NombreGenerado.IsMatch(nombre) || !File.Exists(ruta))
            return Task.FromResult<FotoAbierta?>(null);

        var tipo = Path.GetExtension(nombre).ToLowerInvariant() switch
        {
            ".jpg" => "image/jpeg",
            ".png" => "image/png",
            _ => "image/webp"
        };
        var flujo = new FileStream(ruta, FileMode.Open, FileAccess.Read, FileShare.Read, 4096, useAsync: true);
        return Task.FromResult<FotoAbierta?>(new FotoAbierta(flujo, tipo));
    }
}
