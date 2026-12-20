using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>Domicilios de clientes (domicilios). Solo ADMIN o COORDINADOR.</summary>
[ApiController]
[Route("api/domicilios")]
[Authorize(Policy = "Panel")]
public class DomiciliosController(DomicilioServicio domicilios) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DomicilioDto>> Listar(CancellationToken ct) => domicilios.ListarAsync(ct);

    /// <summary>Crea un domicilio. 400 si faltan datos o las coordenadas no son válidas; 409 si el código ya existe.</summary>
    [HttpPost]
    [ProducesResponseType<DomicilioDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Crear([FromBody] SolicitudDomicilio solicitud, CancellationToken ct)
    {
        var domicilio = await domicilios.CrearAsync(solicitud, ct);
        return Created($"/api/domicilios/{domicilio.Id}", domicilio);
    }
}
