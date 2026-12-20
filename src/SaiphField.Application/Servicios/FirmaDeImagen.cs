namespace SaiphField.Application.Servicios;

/// <summary>
/// Comprueba que un archivo es realmente una imagen mirando sus primeros bytes ("firma" o magic number).
/// El tipo que declara el cliente (Content-Type) lo puede escribir cualquiera, así que no basta para confiar:
/// alguien podría subir un ejecutable diciendo que es "image/jpeg".
/// </summary>
public static class FirmaDeImagen
{
    /// <summary>
    /// Lee el comienzo del archivo y lo deja de nuevo al inicio. Si el flujo no permite volver atrás,
    /// no se puede comprobar sin perder datos, por lo que se rechaza.
    /// </summary>
    public static async Task<bool> CoincideAsync(Stream contenido, string contentType, CancellationToken ct)
    {
        if (!contenido.CanSeek) return false;

        var inicio = new byte[12];
        contenido.Position = 0;
        var leidos = await contenido.ReadAsync(inicio.AsMemory(), ct);
        contenido.Position = 0;
        if (leidos < 4) return false;

        return contentType.ToLowerInvariant() switch
        {
            "image/jpeg" => inicio[0] == 0xFF && inicio[1] == 0xD8 && inicio[2] == 0xFF,
            "image/png" => leidos >= 8 && inicio[0] == 0x89 && inicio[1] == 0x50 && inicio[2] == 0x4E && inicio[3] == 0x47
                           && inicio[4] == 0x0D && inicio[5] == 0x0A && inicio[6] == 0x1A && inicio[7] == 0x0A,
            // WebP: "RIFF" + 4 bytes de tamaño + "WEBP"
            "image/webp" => leidos >= 12 && inicio[0] == 'R' && inicio[1] == 'I' && inicio[2] == 'F' && inicio[3] == 'F'
                            && inicio[8] == 'W' && inicio[9] == 'E' && inicio[10] == 'B' && inicio[11] == 'P',
            _ => false
        };
    }
}
