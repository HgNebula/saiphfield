using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SaiphField.Application.Dtos;
using SaiphField.Application.Servicios;

namespace SaiphField.Api.Controllers;

/// <summary>
/// Lo que consume la app móvil del técnico. Requiere un token JWT de un usuario con rol TECNICO.
/// Cada consulta usa el usuario DEL TOKEN: un técnico nunca puede pedir los datos de otro.
/// </summary>
[ApiController]
[Route("api/mobile")]
[Authorize(Roles = "TECNICO")]
public class MovilController(PlanServicio planes, MarcacionServicio marcaciones) : ControllerBase
{
    // El nombre sale del claim "sub" del token (ver NameClaimType en Program.cs)
    private string Tecnico => User.Identity?.Name ?? throw new InvalidOperationException("El token no tiene usuario.");

    /// <summary>Los puntos que le tocan hoy (fecha de Ecuador), con los datos del domicilio.</summary>
    [HttpGet("plan-semanal/hoy")]
    public Task<IReadOnlyList<PlanConDomicilioDto>> PlanDeHoy(CancellationToken ct) =>
        planes.HoyAsync(Tecnico, ct);

    /// <summary>Todos los puntos de la semana actual (lunes a domingo), para el mapa.</summary>
    [HttpGet("plan-semanal/semana")]
    public Task<IReadOnlyList<PlanConDomicilioDto>> PlanDeLaSemana(CancellationToken ct) =>
        planes.SemanaAsync(Tecnico, ct);

    /// <summary>Puntos de semanas anteriores (solo lectura).</summary>
    [HttpGet("plan-semanal/historial")]
    public Task<IReadOnlyList<PlanConDomicilioDto>> Historial(CancellationToken ct) =>
        planes.HistorialAsync(Tecnico, ct);

    /// <summary>Datos del formulario multipart de una marcación.</summary>
    public class MarcacionFormulario
    {
        public long DomicilioId { get; set; }
        public long? PlanId { get; set; }
        public string? Tipo { get; set; } = "ENTRADA";
        public double Latitud { get; set; }
        public double Longitud { get; set; }
        public string? Justificacion { get; set; }

        /// <summary>Identificador único de ESTA marcación, generado por la app. Permite reenviarla sin que se guarde dos veces.</summary>
        public Guid? ClienteId { get; set; }

        /// <summary>Hora en que se tomó la marcación (ISO 8601, p. ej. 2026-12-03T15:20:00Z). Solo hace falta si se envía tarde (sin conexión).</summary>
        public DateTimeOffset? CapturadoEn { get; set; }

        public IFormFile? Foto { get; set; }
    }

    /// <summary>
    /// Registra una entrada o salida. La distancia al domicilio se valida EN EL SERVIDOR (margen de 200 m).
    /// Máximo 10 MB por foto.
    /// </summary>
    [HttpPost("marcaciones")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    [ProducesResponseType<MarcacionRespuesta>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<MarcacionRespuesta> Marcar([FromForm] MarcacionFormulario formulario, CancellationToken ct)
    {
        var foto = formulario.Foto;
        await using var contenido = foto is { Length: > 0 } ? foto.OpenReadStream() : null;

        var solicitud = new SolicitudMarcacion(
            formulario.DomicilioId, formulario.PlanId, formulario.Tipo,
            formulario.Latitud, formulario.Longitud, formulario.Justificacion,
            formulario.ClienteId, formulario.CapturadoEn);

        return await marcaciones.RegistrarAsync(Tecnico, solicitud, contenido, foto?.ContentType, ct);
    }

    /// <summary>Historial de marcaciones del técnico, de la más reciente a la más antigua.</summary>
    [HttpGet("marcaciones")]
    public Task<IReadOnlyList<MarcacionDto>> MisMarcaciones(CancellationToken ct) =>
        marcaciones.DeTecnicoAsync(Tecnico, ct);
}
