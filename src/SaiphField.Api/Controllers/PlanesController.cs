using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>«Asignación de rutas»: qué técnico visita qué domicilio qué día. Solo ADMIN o COORDINADOR.</summary>
[ApiController]
[Route("api/planes-semanales")]
[Authorize(Policy = "Panel")]
public class PlanesController(PlanAdminServicio planes) : ControllerBase
{
    // Quién hace el cambio sale del token, nunca de un dato que mande el cliente.
    private string Usuario => User.Identity?.Name ?? throw new InvalidOperationException("El token no tiene usuario.");

    /// <summary>Lista paginada (50 por página). Sin fechas: últimos 7 días y próximos 14.</summary>
    [HttpGet]
    public Task<PaginaDto<PlanAdminDto>> Listar(
        [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, [FromQuery] int pagina = 1, CancellationToken ct = default) =>
        planes.ListarAsync(desde, hasta, pagina, ct);

    /// <summary>Técnicos activos (para el selector del formulario).</summary>
    [HttpGet("tecnicos")]
    public Task<IReadOnlyList<TecnicoDto>> Tecnicos(CancellationToken ct) => planes.TecnicosAsync(ct);

    /// <summary>Asigna un punto a un técnico un día. 409 si ese punto ya tiene visita ese día.</summary>
    [HttpPost]
    [ProducesResponseType<PlanAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Crear([FromBody] SolicitudPlan solicitud, CancellationToken ct)
    {
        var plan = await planes.CrearAsync(solicitud, Usuario, ct);
        return Created($"/api/planes-semanales/{plan.PlanId}", plan);
    }

    /// <summary>
    /// Asigna el mismo punto al mismo técnico cada día de un rango (máximo 366 días).
    /// Con <c>confirmar: false</c> solo devuelve la vista previa (qué días se crearían y cuáles chocan);
    /// con <c>confirmar: true</c> crea los días libres y omite los que chocan.
    /// </summary>
    [HttpPost("rango")]
    [ProducesResponseType<ResultadoRango>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ResultadoRango> CrearRango([FromBody] SolicitudRango solicitud, CancellationToken ct) =>
        planes.CrearRangoAsync(solicitud, Usuario, ct);

    /// <summary>Cambia técnico, domicilio o fecha. 409 si ya tiene una marcación o el nuevo día choca.</summary>
    [HttpPut("{id:long}")]
    [ProducesResponseType<PlanAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<PlanAdminDto> Actualizar(long id, [FromBody] SolicitudPlanCambio cambio, CancellationToken ct) =>
        planes.ActualizarAsync(id, cambio, ct);

    /// <summary>Elimina una asignación. 409 si ya tiene una marcación registrada.</summary>
    [HttpDelete("{id:long}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Eliminar(long id, CancellationToken ct)
    {
        await planes.EliminarAsync(id, ct);
        return NoContent();
    }
}
