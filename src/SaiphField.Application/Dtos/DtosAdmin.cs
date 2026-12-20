namespace SaiphField.Application.Dtos;

// DTOs del panel de administración (coordinadores y administradores). Lo que entra se llama "Solicitud...",
// lo que sale "...Dto". Las fechas de entrada usan DateOnly: System.Text.Json las lee como "2026-12-01".

/// <summary>Una página de resultados: así el panel nunca descarga miles de filas de golpe.</summary>
public record PaginaDto<T>(IReadOnlyList<T> Items, int Pagina, int TotalPaginas, long TotalRegistros);

public record TecnicoDto(long Id, string Username, string Nombre);

// ---- Domicilios ----

public record DomicilioDto(long Id, string Codigo, string Nombre, string Ciudad, string Direccion, double Latitud, double Longitud);

public record SolicitudDomicilio(string? Codigo, string? Nombre, string? Ciudad, string? Direccion, double Latitud, double Longitud);

// ---- Planes (asignación de rutas) ----

/// <summary>Una fila de la pantalla «Asignación de rutas»: plan + nombres ya resueltos (técnico y domicilio).</summary>
public record PlanAdminDto(
    long PlanId,
    string Tecnico,
    string TecnicoNombre,
    long DomicilioId,
    string DomicilioCodigo,
    string DomicilioNombre,
    string FechaPlaneada,
    string Estado,
    bool SalidaPendiente,
    bool TieneMarcaciones);

public record SolicitudPlan(string? Tecnico, long DomicilioId, DateOnly FechaPlaneada);

/// <summary>Cambios sobre un plan existente. Lo que venga nulo no se modifica.</summary>
public record SolicitudPlanCambio(string? Tecnico, long? DomicilioId, DateOnly? FechaPlaneada);

/// <summary>
/// Asigna el mismo punto al mismo técnico todos los días de un rango. Con <c>Confirmar = false</c> solo
/// se calcula qué pasaría (vista previa) sin tocar la base; con <c>true</c> se crean los días libres.
/// </summary>
public record SolicitudRango(string? Tecnico, long DomicilioId, DateOnly FechaInicio, DateOnly FechaFin, bool Confirmar);

public record ConflictoDeRango(string Fecha, string Tecnico);

public record ResultadoRango(IReadOnlyList<string> FechasACrear, IReadOnlyList<ConflictoDeRango> FechasConflicto, int Creados);

// ---- Marcaciones (bandeja de revisión) ----

public record MarcacionAdminDto(
    long Id,
    long? PlanId,
    string Tipo,
    string Tecnico,
    string TecnicoNombre,
    long DomicilioId,
    string DomicilioNombre,
    double DistanciaMetros,
    bool Validada,
    string? Justificacion,
    bool TieneFoto,
    string CreadoEn,
    string? CapturadoEn,
    bool RelojSospechoso,
    string? Revision,
    string? RevisadoPor);

/// <summary>El coordinador decide sobre una marcación fuera de rango: "OK" (aprobada) o "SOSPECHOSA" (rechazada).</summary>
public record SolicitudRevision(string? Resultado);

/// <summary>Qué quedó tras revisar: la revisión y el estado en que quedó la visita (si la marcación tenía plan).</summary>
public record ResultadoRevision(long MarcacionId, string Revision, string? EstadoDelPlan);
