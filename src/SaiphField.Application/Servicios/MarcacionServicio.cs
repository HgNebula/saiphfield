using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;
using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Application.Servicios;

public class MarcacionServicio(
    IDomicilioRepositorio domicilios,
    IPlanRepositorio planes,
    IMarcacionRepositorio marcaciones,
    IAlmacenFotos fotos,
    IUnidadDeTrabajo unidadDeTrabajo,
    TimeProvider reloj)
{
    /// <summary>Tipos de imagen aceptados para la foto de la marcación.</summary>
    public static readonly IReadOnlySet<string> TiposDeFotoPermitidos =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "image/jpeg", "image/png", "image/webp" };

    /// <summary>
    /// Registra una entrada o salida. La distancia al domicilio se calcula aquí, en el servidor; la app solo
    /// envía sus coordenadas. El cambio de estado del plan y la marcación se guardan juntos.
    /// </summary>
    public async Task<MarcacionRespuesta> RegistrarAsync(
        string tecnico, SolicitudMarcacion solicitud, Stream? foto, string? tipoDeFoto, CancellationToken ct)
    {
        // ---- Reintento de una marcación que YA llegó (idempotencia) ----
        // Una marcación hecha sin conexión se reenvía hasta recibir respuesta. Si la primera llegó pero la respuesta se
        // perdió, el reintento traería una marcación repetida. La app manda un identificador (ClienteId) por marcación:
        // si ya existe, NO se guarda otra, y se responde como la primera vez («es seguro reintentar»).
        if (solicitud.ClienteId is { } clienteId
            && await marcaciones.ObtenerPorClienteAsync(tecnico, clienteId, ct) is { } previa)
            return RespuestaDeDuplicada(previa);

        if (!Codigos.TryATipo(solicitud.Tipo ?? "ENTRADA", out var tipo))
            throw new ReglaDeNegocioException("El tipo debe ser ENTRADA o SALIDA");

        if (solicitud.Latitud is < -90 or > 90 || solicitud.Longitud is < -180 or > 180
            || double.IsNaN(solicitud.Latitud) || double.IsNaN(solicitud.Longitud))
            throw new ReglaDeNegocioException("Las coordenadas no son válidas");

        if (foto is null || string.IsNullOrWhiteSpace(tipoDeFoto))
            throw new ReglaDeNegocioException("La foto es obligatoria");
        if (!TiposDeFotoPermitidos.Contains(tipoDeFoto))
            throw new ReglaDeNegocioException("La foto debe ser JPEG, PNG o WebP");
        if (!await FirmaDeImagen.CoincideAsync(foto, tipoDeFoto, ct))
            throw new ReglaDeNegocioException("El archivo no es una imagen válida");

        var domicilio = await domicilios.ObtenerAsync(solicitud.DomicilioId, ct)
                    ?? throw new NoEncontradoException("Domicilio no encontrado");

        PlanSemanal? plan = null;
        if (solicitud.PlanId is { } planId)
        {
            plan = await planes.ObtenerAsync(planId, ct)
                   ?? throw new NoEncontradoException("Plan no encontrado");

            // El plan tiene que ser del técnico de la sesión: si no, cualquiera podría marcar sobre el plan
            // de otro (broken access control).
            if (!string.Equals(plan.Tecnico, tecnico, StringComparison.Ordinal))
                throw new AccesoDenegadoException("Ese plan no te pertenece");
            if (plan.DomicilioId != domicilio.Id)
                throw new ReglaDeNegocioException("El plan no corresponde a ese domicilio");
        }

        var archivo = await fotos.GuardarAsync(foto, tipoDeFoto, ct);

        var marcacion = Marcacion.Registrar(
            tecnico, tipo, plan?.Id, domicilio,
            solicitud.Latitud, solicitud.Longitud, solicitud.Justificacion?.Trim(), archivo,
            reloj.GetUtcNow().UtcDateTime,
            solicitud.ClienteId, solicitud.CapturadoEn?.UtcDateTime);

        // La visita solo queda «en curso / realizada» si TODO es creíble: dentro del margen Y con la hora del teléfono creíble.
        plan?.AplicarMarcacion(tipo, marcacion.Validada && !marcacion.RelojSospechoso);
        marcaciones.Agregar(marcacion);

        try
        {
            await unidadDeTrabajo.GuardarCambiosAsync(ct);
        }
        catch (ConflictoException) when (solicitud.ClienteId is { } id)
        {
            // Carrera: otra petición con el MISMO identificador se guardó entre nuestra comprobación y nuestro guardado
            // (dos reintentos casi simultáneos). La restricción UNIQUE de la base frenó a la segunda: se responde con
            // la ganadora, igual que en el caso anterior. (Queda huérfana la foto de la perdedora: ver DOCUMENTACION.)
            var ganadora = await marcaciones.ObtenerPorClienteAsync(tecnico, id, ct);
            if (ganadora is not null) return RespuestaDeDuplicada(ganadora);
            throw;
        }

        var accion = tipo == TipoMarcacion.Salida ? "Salida" : "Entrada";
        var mensaje = marcacion.Validada
            ? $"{accion} registrada correctamente"
            : $"Estás a {marcacion.DistanciaMetros:0.#}m del punto (máximo permitido: {Geolocalizacion.MargenGeofenceMetros:0}m)";
        if (marcacion.RelojSospechoso)
            mensaje += marcacion.Validada
                ? ". Quedó pendiente de revisión: la hora de tu teléfono no coincide con la del servidor"
                : ". Además se revisará la hora de tu teléfono";

        return new MarcacionRespuesta(true, Codigos.DeTipo(marcacion.Tipo), marcacion.Validada, marcacion.DistanciaMetros, mensaje, marcacion.RelojSospechoso);
    }

    /// <summary>Lo que se responde a un reintento: el resultado de la marcación original, marcado como duplicado.</summary>
    private static MarcacionRespuesta RespuestaDeDuplicada(Marcacion original) => new(
        true, Codigos.DeTipo(original.Tipo), original.Validada, original.DistanciaMetros,
        "Marcación ya recibida anteriormente", original.RelojSospechoso, Duplicada: true);

    public async Task<IReadOnlyList<MarcacionDto>> DeTecnicoAsync(string tecnico, CancellationToken ct)
    {
        var lista = await marcaciones.DeTecnicoAsync(tecnico, ct);
        return lista.Select(m => new MarcacionDto(
            m.Id, m.PlanId, Codigos.DeTipo(m.Tipo), m.DomicilioId, m.LatitudReal, m.LongitudReal,
            m.DistanciaMetros, m.Validada, m.Justificacion, m.FotoArchivo is not null,
            DateTime.SpecifyKind(m.CreadoEn, DateTimeKind.Utc).ToString("O"), m.Revision,   // en la base se guarda en UTC
            m.CapturadoEn is { } capturado ? DateTime.SpecifyKind(capturado, DateTimeKind.Utc).ToString("O") : null)).ToList();
    }
}
