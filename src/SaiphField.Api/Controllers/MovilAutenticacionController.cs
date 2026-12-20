using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>Inicio de sesión de la app móvil del técnico.</summary>
[ApiController]
[Route("api/mobile/auth")]
public class MovilAutenticacionController(AutenticacionServicio autenticacion) : ControllerBase
{
    /// <summary>Devuelve un token JWT. Solo para usuarios con rol TECNICO.</summary>
    /// <remarks>Limitado a 10 intentos por minuto y por dirección IP, para frenar ataques de fuerza bruta.</remarks>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [ProducesResponseType<LoginRespuesta>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<LoginRespuesta> Login([FromBody] SolicitudLogin solicitud, CancellationToken ct) =>
        autenticacion.IniciarSesionMovilAsync(solicitud.Username, solicitud.Password, ct);
}
