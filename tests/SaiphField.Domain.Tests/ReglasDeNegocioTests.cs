using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Domain.Tests;

public class GeolocalizacionTests
{
    [Fact]
    public void Mismo_punto_tiene_distancia_cero()
    {
        var d = Geolocalizacion.DistanciaMetros(-2.1709, -79.9224, -2.1709, -79.9224);
        Assert.Equal(0, d, precision: 6);
    }

    [Fact]
    public void Un_grado_de_latitud_son_unos_111_kilometros()
    {
        // Referencia conocida: un grado de arco sobre un meridiano mide ~111,19 km con radio de 6371 km.
        var d = Geolocalizacion.DistanciaMetros(0, 0, 1, 0);
        Assert.InRange(d, 111_000, 111_400);
    }

    [Fact]
    public void La_distancia_es_simetrica()
    {
        var ida = Geolocalizacion.DistanciaMetros(-2.17, -79.92, -0.18, -78.47);
        var vuelta = Geolocalizacion.DistanciaMetros(-0.18, -78.47, -2.17, -79.92);
        Assert.Equal(ida, vuelta, precision: 6);
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(199.9, true)]
    [InlineData(200, true)]   // el límite exacto todavía es válido
    [InlineData(200.1, false)]
    [InlineData(5000, false)]
    public void El_margen_de_200_metros_se_respeta(double distancia, bool esperado)
    {
        Assert.Equal(esperado, Geolocalizacion.EstaDentroDelMargen(distancia));
    }
}

public class MarcacionTests
{
    private static readonly Domicilio DomicilioDePrueba = new()
    {
        Id = 7, Codigo = "CLI-007", Nombre = "Casa de prueba", Latitud = -2.1700, Longitud = -79.9200
    };

    private static Marcacion Marcar(double lat, double lon, string? justificacion = null) =>
        Marcacion.Registrar("tecnico_test", TipoMarcacion.Entrada, planId: 1, DomicilioDePrueba, lat, lon,
            justificacion, fotoArchivo: null, ahoraUtc: new DateTime(2026, 11, 30, 15, 0, 0, DateTimeKind.Utc));

    [Fact]
    public void Marcar_en_el_domicilio_es_valido()
    {
        var m = Marcar(DomicilioDePrueba.Latitud, DomicilioDePrueba.Longitud);

        Assert.True(m.Validada);
        Assert.Equal(0, m.DistanciaMetros);
    }

    [Fact]
    public void Marcar_a_unos_100_metros_es_valido()
    {
        // 0,0009 grados de latitud son ~100 m
        var m = Marcar(DomicilioDePrueba.Latitud + 0.0009, DomicilioDePrueba.Longitud);

        Assert.True(m.Validada);
        Assert.InRange(m.DistanciaMetros, 95, 105);
    }

    [Fact]
    public void Marcar_a_unos_500_metros_no_es_valido()
    {
        var m = Marcar(DomicilioDePrueba.Latitud + 0.0045, DomicilioDePrueba.Longitud);

        Assert.False(m.Validada);
        Assert.InRange(m.DistanciaMetros, 490, 510);
    }

    [Fact]
    public void La_justificacion_se_conserva_solo_si_esta_fuera_de_rango()
    {
        var fuera = Marcar(DomicilioDePrueba.Latitud + 0.0045, DomicilioDePrueba.Longitud, "El GPS marcaba mal");
        var dentro = Marcar(DomicilioDePrueba.Latitud, DomicilioDePrueba.Longitud, "Esto se ignora");

        Assert.Equal("El GPS marcaba mal", fuera.Justificacion);
        Assert.Null(dentro.Justificacion);
    }

    [Theory]
    [InlineData("OK")]
    [InlineData("SOSPECHOSA")]
    public void Un_coordinador_puede_revisar_una_marcacion(string resultado)
    {
        var m = Marcar(DomicilioDePrueba.Latitud + 0.0045, DomicilioDePrueba.Longitud);

        m.Revisar(resultado, "coordinador1");

        Assert.Equal(resultado, m.Revision);
        Assert.Equal("coordinador1", m.RevisadoPor);
    }

    [Fact]
    public void Una_revision_invalida_se_rechaza()
    {
        var m = Marcar(DomicilioDePrueba.Latitud, DomicilioDePrueba.Longitud);

        Assert.Throws<ArgumentException>(() => m.Revisar("TAL_VEZ", "coordinador1"));
    }
}

public class PlanSemanalTests
{
    private static PlanSemanal NuevoPlan() => new() { Tecnico = "tecnico_test", DomicilioId = 7 };

    [Fact]
    public void Un_plan_nuevo_esta_pendiente_y_sin_salida_pendiente()
    {
        var plan = NuevoPlan();

        Assert.Equal(EstadoVisita.Pendiente, plan.Estado);
        Assert.False(plan.SalidaPendiente);
    }

    [Fact]
    public void Entrada_valida_deja_la_visita_en_curso_y_pide_salida()
    {
        var plan = NuevoPlan();

        plan.AplicarMarcacion(TipoMarcacion.Entrada, validada: true);

        Assert.Equal(EstadoVisita.EnCurso, plan.Estado);
        Assert.True(plan.SalidaPendiente);
    }

    [Fact]
    public void Salida_valida_completa_la_visita()
    {
        var plan = NuevoPlan();
        plan.AplicarMarcacion(TipoMarcacion.Entrada, validada: true);

        plan.AplicarMarcacion(TipoMarcacion.Salida, validada: true);

        Assert.Equal(EstadoVisita.Realizada, plan.Estado);
        Assert.False(plan.SalidaPendiente);
    }

    [Theory]
    [InlineData(TipoMarcacion.Entrada, true)]   // entrada fuera de rango: sigue faltando la salida
    [InlineData(TipoMarcacion.Salida, false)]   // salida fuera de rango: ya no falta
    public void Marcar_fuera_de_rango_deja_la_visita_por_revisar(TipoMarcacion tipo, bool salidaPendienteEsperada)
    {
        var plan = NuevoPlan();

        plan.AplicarMarcacion(tipo, validada: false);

        Assert.Equal(EstadoVisita.PorRevisar, plan.Estado);
        Assert.Equal(salidaPendienteEsperada, plan.SalidaPendiente);
    }
}
