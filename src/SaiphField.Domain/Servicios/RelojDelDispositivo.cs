namespace SaiphField.Domain.Servicios;

/// <summary>
/// Cuando una marcación se hace SIN conexión, la app la envía horas (o días) después. Entonces la hora que importa es la
/// que tenía el teléfono al tomarla («hora de captura»), no la del momento en que llega al servidor.
/// Problema: el reloj de un teléfono lo puede cambiar cualquiera. Por eso el servidor NO confía a ciegas: guarda las dos
/// horas y marca como «hora sospechosa» (para que un coordinador la revise) la que no es creíble.
/// </summary>
public static class RelojDelDispositivo
{
    /// <summary>Un poco de adelanto se tolera: los relojes no están perfectamente sincronizados.</summary>
    public static readonly TimeSpan ToleranciaDeAdelanto = TimeSpan.FromMinutes(5);

    /// <summary>
    /// Una marcación hecha sin señal puede tardar en llegar, pero más de 3 días es raro (¿teléfono apagado?, ¿reloj atrasado a propósito?).
    /// No se rechaza (se perdería un dato real): se marca para revisión.
    /// </summary>
    public static readonly TimeSpan AntiguedadMaxima = TimeSpan.FromHours(72);

    /// <summary>¿La hora de captura no es creíble? Las dos horas deben venir en UTC.</summary>
    public static bool EsSospechosa(DateTime capturadoEnUtc, DateTime ahoraUtc) =>
        capturadoEnUtc > ahoraUtc + ToleranciaDeAdelanto        // dice haber marcado en el futuro
        || ahoraUtc - capturadoEnUtc > AntiguedadMaxima;        // o hace demasiado tiempo
}
