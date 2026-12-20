using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;

namespace SaiphField.Application.Servicios;

/// <summary>
/// Bandeja del coordinador: las marcaciones que quedaron fuera del margen de 200 m esperan a que alguien las
/// revise. Aprobarla (OK) da la visita por hecha; rechazarla (SOSPECHOSA) la deja como no realizada.
/// </summary>
public class MarcacionAdminServicio(
    IMarcacionRepositorio marcaciones,
    IPlanRepositorio planes,
    IAlmacenFotos fotos,
    IUnidadDeTrabajo unidadDeTrabajo)
{
    public const int TamanoDePagina = 50;

    public Task<PaginaDto<MarcacionAdminDto>> PorRevisarAsync(int pagina, CancellationToken ct) =>
        marcaciones.PorRevisarAsync(Math.Max(pagina, 1), TamanoDePagina, ct);

    public async Task<ResultadoRevision> RevisarAsync(long id, string? resultado, string revisor, CancellationToken ct)
    {
        var decision = resultado?.Trim().ToUpperInvariant();
        if (decision is not ("OK" or "SOSPECHOSA"))
            throw new ReglaDeNegocioException("El resultado debe ser OK o SOSPECHOSA");

        var marcacion = await marcaciones.ObtenerAsync(id, ct) ?? throw new NoEncontradoException("Marcación no encontrada");

        // Una marcación dentro del margen y con hora creíble ya es válida: no hay nada que revisar.
        if (!marcacion.RequiereRevision)
            throw new ReglaDeNegocioException("Solo se revisan las marcaciones fuera de rango o con la hora del teléfono sospechosa");
        if (marcacion.Revision is not null)
            throw new ConflictoException("Esta marcación ya fue revisada");

        marcacion.Revisar(decision, revisor);

        // El cambio de la marcación y el del plan se guardan juntos (una sola transacción).
        string? estadoDelPlan = null;
        if (marcacion.PlanId is { } planId && await planes.ObtenerAsync(planId, ct) is { } plan)
        {
            if (decision == "OK") plan.CerrarComoRealizada();
            else plan.MarcarNoRealizada();
            estadoDelPlan = Codigos.DeEstado(plan.Estado);
        }

        await unidadDeTrabajo.GuardarCambiosAsync(ct);
        return new ResultadoRevision(marcacion.Id, decision, estadoDelPlan);
    }

    /// <summary>La foto de la marcación, para que el coordinador decida con evidencia.</summary>
    public async Task<FotoAbierta> FotoAsync(long id, CancellationToken ct)
    {
        var marcacion = await marcaciones.ObtenerAsync(id, ct) ?? throw new NoEncontradoException("Marcación no encontrada");
        if (marcacion.FotoArchivo is null)
            throw new NoEncontradoException("La marcación no tiene foto");

        return await fotos.AbrirAsync(marcacion.FotoArchivo, ct) ?? throw new NoEncontradoException("La foto ya no está disponible");
    }
}
