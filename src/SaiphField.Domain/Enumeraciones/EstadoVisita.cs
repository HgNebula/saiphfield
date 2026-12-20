namespace SaiphField.Domain.Enumeraciones;

/// <summary>
/// Estado de una visita planificada. Flujo normal: Pendiente -> EnCurso -> Realizada.
/// PorRevisar: se marcó fuera del margen permitido y un coordinador debe revisarlo.
/// </summary>
public enum EstadoVisita
{
    Pendiente = 1,
    EnCurso = 2,
    Realizada = 3,
    NoRealizada = 4,
    PorRevisar = 5
}
