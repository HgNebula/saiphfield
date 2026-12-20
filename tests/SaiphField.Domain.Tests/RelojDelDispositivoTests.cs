using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Domain.Tests;

public class RelojDelDispositivoTests
{
    private static readonly DateTime Ahora = new(2026, 12, 3, 15, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Una_marcacion_tomada_hace_unas_horas_sin_conexion_es_creible()
    {
        Assert.False(RelojDelDispositivo.EsSospechosa(Ahora.AddHours(-3), Ahora));
    }

    [Fact]
    public void Un_poco_de_adelanto_se_tolera_pero_no_mas_de_cinco_minutos()
    {
        Assert.False(RelojDelDispositivo.EsSospechosa(Ahora.AddMinutes(4), Ahora));
        Assert.False(RelojDelDispositivo.EsSospechosa(Ahora.AddMinutes(5), Ahora));   // el límite exacto todavía vale
        Assert.True(RelojDelDispositivo.EsSospechosa(Ahora.AddMinutes(5).AddSeconds(1), Ahora));
        Assert.True(RelojDelDispositivo.EsSospechosa(Ahora.AddDays(1), Ahora));       // «marcó mañana»
    }

    [Fact]
    public void Hasta_72_horas_es_creible_y_un_segundo_mas_no()
    {
        Assert.False(RelojDelDispositivo.EsSospechosa(Ahora.AddHours(-72), Ahora));
        Assert.True(RelojDelDispositivo.EsSospechosa(Ahora.AddHours(-72).AddSeconds(-1), Ahora));
        Assert.True(RelojDelDispositivo.EsSospechosa(Ahora.AddDays(-30), Ahora));
    }
}

public class MarcacionSinConexionTests
{
    private static readonly Domicilio Casa = new() { Id = 1, Latitud = -2.17, Longitud = -79.9 };
    private static readonly DateTime Ahora = new(2026, 12, 3, 15, 0, 0, DateTimeKind.Utc);

    private static Marcacion Marcar(double latitud = -2.17, Guid? clienteId = null, DateTime? capturadoEn = null) =>
        Marcacion.Registrar("tecnico_test", TipoMarcacion.Entrada, 5, Casa, latitud, -79.9, null, "f.jpg", Ahora, clienteId, capturadoEn);

    [Fact]
    public void Sin_hora_de_captura_todo_funciona_como_antes()
    {
        var m = Marcar();

        Assert.Null(m.ClienteId);
        Assert.Null(m.CapturadoEn);
        Assert.False(m.RelojSospechoso);
        Assert.False(m.RequiereRevision);
        Assert.Equal(Ahora, m.CreadoEn);   // CreadoEn sigue siendo la hora del servidor
    }

    [Fact]
    public void Guarda_el_identificador_y_las_dos_horas_por_separado()
    {
        var id = Guid.NewGuid();
        var capturada = Ahora.AddHours(-2);

        var m = Marcar(clienteId: id, capturadoEn: capturada);

        Assert.Equal(id, m.ClienteId);
        Assert.Equal(capturada, m.CapturadoEn);
        Assert.Equal(Ahora, m.CreadoEn);
        Assert.False(m.RelojSospechoso);
    }

    [Fact]
    public void Una_hora_en_el_futuro_marca_el_reloj_como_sospechoso_aunque_este_en_el_domicilio()
    {
        var m = Marcar(capturadoEn: Ahora.AddDays(1));

        Assert.True(m.Validada);               // estaba dentro de los 200 m
        Assert.True(m.RelojSospechoso);
        Assert.True(m.RequiereRevision);       // y aun así un coordinador debe mirarla
    }

    [Fact]
    public void Fuera_de_rango_requiere_revision_sin_importar_el_reloj()
    {
        var m = Marcar(latitud: -2.18, capturadoEn: Ahora.AddMinutes(-10));

        Assert.False(m.Validada);
        Assert.False(m.RelojSospechoso);
        Assert.True(m.RequiereRevision);
    }
}
