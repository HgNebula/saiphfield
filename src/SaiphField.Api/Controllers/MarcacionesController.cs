using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>Bandeja de revisión de marcaciones fuera de rango. Solo ADMIN o COORDINADOR.</summary>
[ApiController]
[Route("api/marcaciones")]
[Authorize(Policy = "Panel")]
public class MarcacionesController(MarcacionAdminServicio marcaciones) : ControllerBase
{
    private string Usuario => User.Identity?.Name ?? throw new InvalidOperationException("El token no tiene usuario.");

    /// <summary>Marcaciones fuera de rango que nadie revisó, de la más reciente a la más antigua (50 por página).</summary>
    [HttpGet("por-revisar")]
    public Task<PaginaDto<MarcacionAdminDto>> PorRevisar([FromQuery] int pagina = 1, CancellationToken ct = default) =>
        marcaciones.PorRevisarAsync(pagina, ct);

    /// <summary>La foto de la marcación, para decidir con evidencia.</summary>
    [HttpGet("{id:long}/foto")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Foto(long id, CancellationToken ct)
    {
        var foto = await marcaciones.FotoAsync(id, ct);
        return File(foto.Contenido, foto.ContentType);   // ASP.NET cierra el archivo al terminar de enviarlo
    }

    /// <summary>
    /// Aprueba (<c>OK</c>) o rechaza (<c>SOSPECHOSA</c>) una marcación fuera de rango.
    /// OK: la visita queda REALIZADA. SOSPECHOSA: queda NO_REALIZADA.
    /// </summary>
    [HttpPut("{id:long}/revisar")]
    [ProducesResponseType<ResultadoRevision>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<ResultadoRevision> Revisar(long id, [FromBody] SolicitudRevision solicitud, CancellationToken ct) =>
        marcaciones.RevisarAsync(id, solicitud.Resultado, Usuario, ct);
}
