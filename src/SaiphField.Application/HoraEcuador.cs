namespace SaiphField.Application;

/// <summary>
/// "Hoy" para el negocio es la fecha de Ecuador, sin importar en qué zona horaria esté el servidor
/// (un servidor en la nube suele estar en UTC, y de noche ya sería "mañana"). Ecuador continental
/// no usa horario de verano: siempre es UTC-5.
/// </summary>
public static class HoraEcuador
{
    private static readonly TimeSpan Desfase = TimeSpan.FromHours(-5);

    public static DateOnly Hoy(TimeProvider reloj) =>
        DateOnly.FromDateTime(reloj.GetUtcNow().UtcDateTime + Desfase);

    /// <summary>El lunes de la semana de la fecha dada (la semana va de lunes a domingo).</summary>
    public static DateOnly LunesDeLaSemana(DateOnly fecha)
    {
        var diasDesdeElLunes = ((int)fecha.DayOfWeek + 6) % 7; // lunes = 0 ... domingo = 6
        return fecha.AddDays(-diasDesdeElLunes);
    }
}
