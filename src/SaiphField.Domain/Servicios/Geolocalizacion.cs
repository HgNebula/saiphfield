namespace SaiphField.Domain.Servicios;

/// <summary>
/// Cálculos de ubicación. La distancia SIEMPRE se calcula en el servidor: la app solo envía
/// sus coordenadas, nunca decide si está "dentro" del domicilio (para evitar fraude).
/// </summary>
public static class Geolocalizacion
{
    /// <summary>Margen de tolerancia para considerar válida una marcación, en metros.</summary>
    public const double MargenGeofenceMetros = 200;

    private const double RadioTierraMetros = 6_371_000;

    /// <summary>
    /// Distancia en línea recta sobre la superficie terrestre entre dos coordenadas (fórmula de Haversine).
    /// Es una aproximación esférica; para decenas o cientos de metros el error es despreciable.
    /// </summary>
    public static double DistanciaMetros(double latitud1, double longitud1, double latitud2, double longitud2)
    {
        var dLat = ARadianes(latitud2 - latitud1);
        var dLon = ARadianes(longitud2 - longitud1);
        var a = Math.Pow(Math.Sin(dLat / 2), 2)
                + Math.Cos(ARadianes(latitud1)) * Math.Cos(ARadianes(latitud2)) * Math.Pow(Math.Sin(dLon / 2), 2);
        return 2 * RadioTierraMetros * Math.Asin(Math.Sqrt(a));
    }

    public static bool EstaDentroDelMargen(double distanciaMetros) => distanciaMetros <= MargenGeofenceMetros;

    private static double ARadianes(double grados) => grados * Math.PI / 180;
}
