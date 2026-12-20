using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Domain.Tests;

public class RangoDeFechasTests
{
    [Fact]
    public void Un_solo_dia_es_un_rango_de_un_dia()
    {
        var dias = RangoDeFechas.Dias(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 1));

        Assert.Single(dias);
    }

    [Fact]
    public void Diciembre_completo_tiene_31_dias_y_ambos_extremos_incluidos()
    {
        var dias = RangoDeFechas.Dias(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31));

        Assert.Equal(31, dias.Count);
        Assert.Equal(new DateOnly(2026, 12, 1), dias[0]);
        Assert.Equal(new DateOnly(2026, 12, 31), dias[^1]);
    }

    [Fact]
    public void Cruza_el_cambio_de_mes_y_de_anio_sin_saltarse_dias()
    {
        var dias = RangoDeFechas.Dias(new DateOnly(2026, 12, 30), new DateOnly(2027, 1, 2));

        Assert.Equal(
            [new DateOnly(2026, 12, 30), new DateOnly(2026, 12, 31), new DateOnly(2027, 1, 1), new DateOnly(2027, 1, 2)],
            dias);
    }

    [Fact]
    public void Fecha_fin_anterior_a_la_de_inicio_es_un_error()
    {
        Assert.Throws<ArgumentException>(() => RangoDeFechas.Dias(new DateOnly(2026, 12, 2), new DateOnly(2026, 12, 1)));
    }

    [Fact]
    public void Un_anio_exacto_se_permite_pero_un_dia_mas_no()
    {
        var inicio = new DateOnly(2026, 1, 1);

        Assert.Equal(RangoDeFechas.MaximoDeDias, RangoDeFechas.Dias(inicio, inicio.AddDays(RangoDeFechas.MaximoDeDias - 1)).Count);
        Assert.Throws<ArgumentException>(() => RangoDeFechas.Dias(inicio, inicio.AddDays(RangoDeFechas.MaximoDeDias)));
    }
}

public class PlanSemanalAdminTests
{
    [Fact]
    public void Un_plan_nuevo_empieza_pendiente_y_sin_salida_pendiente()
    {
        var plan = PlanSemanal.Crear("tecnico_test", 7, new DateOnly(2026, 12, 3), "coordinador");

        Assert.Equal(EstadoVisita.Pendiente, plan.Estado);
        Assert.False(plan.SalidaPendiente);
        Assert.Equal("tecnico_test", plan.Tecnico);
        Assert.Equal(7, plan.DomicilioId);
        Assert.Equal("coordinador", plan.CreadoPor);
    }

    [Fact]
    public void Aprobar_una_marcacion_dudosa_cierra_la_visita_y_ya_no_pide_salida()
    {
        var plan = PlanSemanal.Crear("tecnico_test", 1, new DateOnly(2026, 12, 3), "coordinador");
        plan.AplicarMarcacion(TipoMarcacion.Entrada, validada: false);   // fuera de rango -> POR_REVISAR, falta la salida
        Assert.Equal(EstadoVisita.PorRevisar, plan.Estado);
        Assert.True(plan.SalidaPendiente);

        plan.CerrarComoRealizada();

        Assert.Equal(EstadoVisita.Realizada, plan.Estado);
        Assert.False(plan.SalidaPendiente);
    }

    [Fact]
    public void Rechazar_una_marcacion_sospechosa_deja_la_visita_como_no_realizada()
    {
        var plan = PlanSemanal.Crear("tecnico_test", 1, new DateOnly(2026, 12, 3), "coordinador");
        plan.AplicarMarcacion(TipoMarcacion.Entrada, validada: false);

        plan.MarcarNoRealizada();

        Assert.Equal(EstadoVisita.NoRealizada, plan.Estado);
        Assert.False(plan.SalidaPendiente);
    }
}
