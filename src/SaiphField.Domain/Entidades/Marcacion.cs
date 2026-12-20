using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Domain.Entidades;

/// <summary>
/// Registro de que un técnico llegó (o salió) de un domicilio: ubicación real del GPS más una foto,
/// comparada contra la ubicación esperada del domicilio.
/// </summary>
public class Marcacion
{
    public long Id { get; private set; }
    public long? PlanId { get; private set; }
    public TipoMarcacion Tipo { get; private set; }
    public string Tecnico { get; private set; } = string.Empty;
    public long DomicilioId { get; private set; }
    public double LatitudReal { get; private set; }
    public double LongitudReal { get; private set; }
    public double DistanciaMetros { get; private set; }
    public bool Validada { get; private set; }
    public string? Justificacion { get; private set; }
    public string? FotoArchivo { get; private set; }
    /// <summary>Cuándo LLEGÓ la marcación al servidor (UTC). Es la hora del servidor: no se puede falsear desde el teléfono.</summary>
    public DateTime CreadoEn { get; private set; }

    /// <summary>
    /// Identificador que la app genera al marcar. Si la marcación se reenvía (porque la respuesta se perdió y la app no sabe
    /// si llegó), el servidor reconoce el mismo identificador y NO la guarda dos veces (idempotencia). Único por técnico.
    /// </summary>
    public Guid? ClienteId { get; private set; }

    /// <summary>La hora (UTC) que decía el teléfono al tomar la marcación; solo existe si la app la envía (marcaciones sin conexión).</summary>
    public DateTime? CapturadoEn { get; private set; }

    /// <summary>La hora de captura no es creíble (en el futuro o demasiado antigua): un coordinador debe revisarla.</summary>
    public bool RelojSospechoso { get; private set; }

    /// <summary>Necesita la mirada de un coordinador: quedó fuera de rango o la hora del teléfono es sospechosa.</summary>
    public bool RequiereRevision => !Validada || RelojSospechoso;

    /// <summary>Revisión de un coordinador cuando la marcación quedó fuera de rango ("OK" o "SOSPECHOSA").</summary>
    public string? Revision { get; private set; }

    public string? RevisadoPor { get; private set; }

    private Marcacion() { } // lo usa el ORM al leer de la base

    /// <summary>
    /// Crea una marcación calculando la distancia al domicilio y si es válida. La justificación solo se
    /// conserva si estaba fuera de rango: si se envió estando dentro, se descarta.
    /// </summary>
    public static Marcacion Registrar(
        string tecnico, TipoMarcacion tipo, long? planId, Domicilio domicilio,
        double latitudReal, double longitudReal, string? justificacion, string? fotoArchivo, DateTime ahoraUtc,
        Guid? clienteId = null, DateTime? capturadoEnUtc = null)
    {
        var distancia = Geolocalizacion.DistanciaMetros(latitudReal, longitudReal, domicilio.Latitud, domicilio.Longitud);
        var validada = Geolocalizacion.EstaDentroDelMargen(distancia);

        return new Marcacion
        {
            Tecnico = tecnico,
            Tipo = tipo,
            PlanId = planId,
            DomicilioId = domicilio.Id,
            LatitudReal = latitudReal,
            LongitudReal = longitudReal,
            DistanciaMetros = Math.Round(distancia, 1),
            Validada = validada,
            Justificacion = validada ? null : justificacion,
            FotoArchivo = fotoArchivo,
            CreadoEn = ahoraUtc,
            ClienteId = clienteId,
            CapturadoEn = capturadoEnUtc,
            RelojSospechoso = capturadoEnUtc is { } capturado && RelojDelDispositivo.EsSospechosa(capturado, ahoraUtc)
        };
    }

    /// <summary>Un coordinador revisa una marcación dudosa.</summary>
    public void Revisar(string resultado, string revisadoPor)
    {
        if (resultado is not ("OK" or "SOSPECHOSA"))
            throw new ArgumentException("La revisión debe ser OK o SOSPECHOSA.", nameof(resultado));

        Revision = resultado;
        RevisadoPor = revisadoPor;
    }
}
