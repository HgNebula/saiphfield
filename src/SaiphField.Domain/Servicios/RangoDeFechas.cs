namespace SaiphField.Domain.Servicios;

/// <summary>
/// Los días de un rango de fechas. Se usa para asignar un mismo punto a un técnico durante varios días
/// (por ejemplo, todo diciembre). Es lógica pura: no toca la base de datos, por eso se prueba sin nada más.
/// </summary>
public static class RangoDeFechas
{
    /// <summary>Un año basta para planificar; más que eso casi seguro es un error de tecleo (2026 vs 2062).</summary>
    public const int MaximoDeDias = 366;

    /// <summary>Todos los días entre <paramref name="desde"/> y <paramref name="hasta"/>, ambos incluidos.</summary>
    public static IReadOnlyList<DateOnly> Dias(DateOnly desde, DateOnly hasta)
    {
        if (hasta < desde)
            throw new ArgumentException("La fecha fin no puede ser anterior a la fecha inicio.");

        var cantidad = hasta.DayNumber - desde.DayNumber + 1;
        if (cantidad > MaximoDeDias)
            throw new ArgumentException($"El rango no puede pasar de {MaximoDeDias} días.");

        var dias = new List<DateOnly>(cantidad);
        for (var dia = desde; dia <= hasta; dia = dia.AddDays(1))
            dias.Add(dia);
        return dias;
    }
}
