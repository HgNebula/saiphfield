using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SaiphField.Api.Controllers;

/// <summary>
/// Versión mínima de la app web que el servidor acepta. Es el equivalente al «force update» de la app Android
/// (Firebase Remote Config): si la versión instalada en el teléfono es menor que <c>VersionMinima</c>, la app
/// muestra una pantalla que obliga a actualizar. El valor vive en la configuración (<c>App:VersionMinima</c>, o la
/// variable de entorno <c>App__VersionMinima</c> en Azure), así que se sube SIN volver a publicar la web.
/// Es público (sin token) porque la app lo consulta antes de que la persona inicie sesión.
/// </summary>
[ApiController]
[Route("api/version")]
[AllowAnonymous]
public class VersionController(IConfiguration configuracion) : ControllerBase
{
    public record VersionRespuesta(int VersionMinima, string? Mensaje);

    [HttpGet]
    public VersionRespuesta Obtener() => new(
        Math.Max(1, configuracion.GetValue("App:VersionMinima", 1)),
        configuracion["App:MensajeActualizacion"]);
}
