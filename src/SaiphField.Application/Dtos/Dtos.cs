namespace SaiphField.Application.Dtos;

// DTO = "objeto de transferencia de datos": la forma exacta de lo que entra y sale por la API.
// Son registros inmutables. Los nombres son el contrato con el frontend.

/// <summary>Lo que se envía para iniciar sesión (lo usan el login de la app móvil y el del panel).</summary>
public record SolicitudLogin(string? Username, string? Password);

public record LoginRespuesta(bool Exito, string Token, string Username, string Nombre);

/// <summary>Un punto del plan de un técnico, ya con los datos del domicilio (para que la app pueda guardarlo sin conexión).</summary>
public record PlanConDomicilioDto(
    long PlanId,
    string Estado,
    bool SalidaPendiente,
    string FechaPlaneada,
    long DomicilioId,
    string Codigo,
    string Nombre,
    string Ciudad,
    string Direccion,
    double Latitud,
    double Longitud);

/// <summary>Lo que envía la app al marcar (la foto va aparte, como archivo).</summary>
public record SolicitudMarcacion(
    long DomicilioId,
    long? PlanId,
    string? Tipo,
    double Latitud,
    double Longitud,
    string? Justificacion,
    Guid? ClienteId = null,
    DateTimeOffset? CapturadoEn = null);

/// <summary>
/// <c>Duplicada</c>: la app ya había enviado esta misma marcación (mismo ClienteId); no se guardó otra vez y se devuelve el resultado de la primera.
/// <c>RelojSospechoso</c>: la hora del teléfono no es creíble; la marcación queda pendiente de revisión.
/// </summary>
public record MarcacionRespuesta(bool Exito, string Tipo, bool Validada, double DistanciaMetros, string Mensaje, bool RelojSospechoso = false, bool Duplicada = false);

public record MarcacionDto(
    long Id,
    long? PlanId,
    string Tipo,
    long DomicilioId,
    double LatitudReal,
    double LongitudReal,
    double DistanciaMetros,
    bool Validada,
    string? Justificacion,
    bool TieneFoto,
    string CreadoEn,
    string? Revision,
    string? CapturadoEn = null);
