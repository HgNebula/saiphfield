using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>Inicio de sesión del panel web (el futuro frontend de Angular).</summary>
[ApiController]
[Route("api/auth")]
public class AutenticacionController(AutenticacionServicio autenticacion) : ControllerBase
{
    /// <summary>Devuelve un token JWT. Solo para usuarios con rol ADMIN o COORDINADOR.</summary>
    /// <remarks>Mismo límite que el login móvil: 10 intentos por minuto y por dirección IP.</remarks>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [ProducesResponseType<LoginRespuesta>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<LoginRespuesta> Login([FromBody] SolicitudLogin solicitud, CancellationToken ct) =>
        autenticacion.IniciarSesionPanelAsync(solicitud.Username, solicitud.Password, ct);
}
