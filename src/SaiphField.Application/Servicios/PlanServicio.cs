using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;

namespace SaiphField.Application.Servicios;

/// <summary>Consultas del plan de un técnico. "Hoy" siempre es la fecha de Ecuador.</summary>
public class PlanServicio(IPlanRepositorio planes, TimeProvider reloj)
{
    /// <summary>Los puntos que le tocan hoy.</summary>
    public Task<IReadOnlyList<PlanConDomicilioDto>> HoyAsync(string tecnico, CancellationToken ct)
    {
        var hoy = HoraEcuador.Hoy(reloj);
        return planes.PorRangoAsync(tecnico, hoy, hoy, ct);
    }

    /// <summary>Todos los puntos de la semana actual (lunes a domingo), para el mapa.</summary>
    public Task<IReadOnlyList<PlanConDomicilioDto>> SemanaAsync(string tecnico, CancellationToken ct)
    {
        var lunes = HoraEcuador.LunesDeLaSemana(HoraEcuador.Hoy(reloj));
        return planes.PorRangoAsync(tecnico, lunes, lunes.AddDays(6), ct);
    }

    /// <summary>Puntos de semanas anteriores (pantalla Historial, solo lectura).</summary>
    public Task<IReadOnlyList<PlanConDomicilioDto>> HistorialAsync(string tecnico, CancellationToken ct)
    {
        var lunes = HoraEcuador.LunesDeLaSemana(HoraEcuador.Hoy(reloj));
        return planes.HistorialAsync(tecnico, lunes, ct);
    }
}
