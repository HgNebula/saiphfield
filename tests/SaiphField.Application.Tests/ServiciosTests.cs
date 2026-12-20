using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using SaiphField.Application;
using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;
using SaiphField.Application.Servicios;
using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;

namespace SaiphField.Application.Tests;

// Estas pruebas usan implementaciones FALSAS (NSubstitute) de la base de datos, el JWT y los archivos:
// comprueban solo las reglas de los casos de uso, sin levantar nada.

public class AutenticacionServicioTests
{
    private readonly IUsuarioRepositorio _usuarios = Substitute.For<IUsuarioRepositorio>();
    private readonly IHasherContrasena _hasher = Substitute.For<IHasherContrasena>();
    private readonly IGeneradorToken _tokens = Substitute.For<IGeneradorToken>();
    private readonly AutenticacionServicio _servicio;

    public AutenticacionServicioTests()
    {
        _hasher.HashDeRelleno.Returns("hash-de-relleno");
        _tokens.Generar(Arg.Any<Usuario>()).Returns("token-falso");
        _servicio = new AutenticacionServicio(_usuarios, _hasher, _tokens);
    }

    private static Usuario Usuario(Rol rol = Rol.Tecnico, bool activo = true) =>
        new() { Id = 1, Username = "tecnico_test", PasswordHash = "hash-real", Nombre = "Técnico Prueba", Rol = rol, Activo = activo };

    [Fact]
    public async Task Credenciales_correctas_devuelven_un_token()
    {
        _usuarios.ObtenerPorUsernameAsync("tecnico_test", default).Returns(Usuario());
        _hasher.Verificar("test1234", "hash-real").Returns(true);

        var r = await _servicio.IniciarSesionMovilAsync("tecnico_test", "test1234", default);

        Assert.True(r.Exito);
        Assert.Equal("token-falso", r.Token);
        Assert.Equal("Técnico Prueba", r.Nombre);
    }

    [Theory]
    [InlineData(null, "x")]
    [InlineData("", "x")]
    [InlineData("   ", "x")]
    [InlineData("tecnico_test", null)]
    [InlineData("tecnico_test", "")]
    public async Task Faltan_datos_es_un_error_de_regla(string? usuario, string? clave)
    {
        await Assert.ThrowsAsync<ReglaDeNegocioException>(() => _servicio.IniciarSesionMovilAsync(usuario, clave, default));
    }

    [Fact]
    public async Task Clave_incorrecta_no_autentica()
    {
        _usuarios.ObtenerPorUsernameAsync("tecnico_test", default).Returns(Usuario());
        _hasher.Verificar("mala", "hash-real").Returns(false);

        await Assert.ThrowsAsync<NoAutenticadoException>(() => _servicio.IniciarSesionMovilAsync("tecnico_test", "mala", default));
    }

    [Fact]
    public async Task Usuario_inexistente_da_el_mismo_error_y_verifica_contra_el_hash_de_relleno()
    {
        _usuarios.ObtenerPorUsernameAsync("fantasma", default).Returns((Usuario?)null);

        await Assert.ThrowsAsync<NoAutenticadoException>(() => _servicio.IniciarSesionMovilAsync("fantasma", "x", default));

        // Se gastó el mismo tiempo de verificación que con un usuario real
        _hasher.Received(1).Verificar("x", "hash-de-relleno");
    }

    [Fact]
    public async Task Usuario_inactivo_no_autentica_aunque_la_clave_sea_correcta()
    {
        _usuarios.ObtenerPorUsernameAsync("tecnico_test", default).Returns(Usuario(activo: false));
        _hasher.Verificar("test1234", "hash-real").Returns(true);

        await Assert.ThrowsAsync<NoAutenticadoException>(() => _servicio.IniciarSesionMovilAsync("tecnico_test", "test1234", default));
    }

    [Theory]
    [InlineData(Rol.Admin)]
    [InlineData(Rol.Coordinador)]
    public async Task La_app_movil_es_solo_para_tecnicos(Rol rol)
    {
        _usuarios.ObtenerPorUsernameAsync("jefe", default).Returns(Usuario(rol));
        _hasher.Verificar("ok", "hash-real").Returns(true);

        await Assert.ThrowsAsync<AccesoDenegadoException>(() => _servicio.IniciarSesionMovilAsync("jefe", "ok", default));
    }
}

public class HoraEcuadorTests
{
    [Fact]
    public void A_las_02_UTC_en_Ecuador_todavia_es_el_dia_anterior()
    {
        // 2026-12-01 02:00 UTC = 2026-11-30 21:00 en Ecuador (UTC-5)
        var reloj = new FakeTimeProvider(new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero));

        Assert.Equal(new DateOnly(2026, 11, 30), HoraEcuador.Hoy(reloj));
    }

    [Fact]
    public void A_las_12_UTC_ya_es_el_mismo_dia()
    {
        var reloj = new FakeTimeProvider(new DateTimeOffset(2026, 12, 1, 12, 0, 0, TimeSpan.Zero));

        Assert.Equal(new DateOnly(2026, 12, 1), HoraEcuador.Hoy(reloj));
    }

    [Theory]
    [InlineData(2026, 11, 30, 2026, 11, 30)] // lunes -> el mismo lunes
    [InlineData(2026, 12, 3, 2026, 11, 30)]  // jueves -> lunes anterior
    [InlineData(2026, 12, 6, 2026, 11, 30)]  // domingo -> lunes anterior (la semana va de lunes a domingo)
    [InlineData(2026, 12, 7, 2026, 12, 7)]   // el lunes siguiente empieza otra semana
    public void El_lunes_de_la_semana(int a, int m, int d, int ea, int em, int ed)
    {
        Assert.Equal(new DateOnly(ea, em, ed), HoraEcuador.LunesDeLaSemana(new DateOnly(a, m, d)));
    }
}

public class PlanServicioTests
{
    private readonly IPlanRepositorio _planes = Substitute.For<IPlanRepositorio>();

    // Jueves 3 de diciembre de 2026, 10:00 en Ecuador
    private readonly FakeTimeProvider _reloj = new(new DateTimeOffset(2026, 12, 3, 15, 0, 0, TimeSpan.Zero));

    [Fact]
    public async Task Hoy_consulta_solo_la_fecha_de_hoy()
    {
        await new PlanServicio(_planes, _reloj).HoyAsync("tecnico_test", default);

        await _planes.Received(1).PorRangoAsync("tecnico_test", new DateOnly(2026, 12, 3), new DateOnly(2026, 12, 3), default);
    }

    [Fact]
    public async Task Semana_va_del_lunes_al_domingo()
    {
        await new PlanServicio(_planes, _reloj).SemanaAsync("tecnico_test", default);

        await _planes.Received(1).PorRangoAsync("tecnico_test", new DateOnly(2026, 11, 30), new DateOnly(2026, 12, 6), default);
    }

    [Fact]
    public async Task Historial_son_las_semanas_anteriores_a_la_actual()
    {
        await new PlanServicio(_planes, _reloj).HistorialAsync("tecnico_test", default);

        await _planes.Received(1).HistorialAsync("tecnico_test", new DateOnly(2026, 11, 30), default);
    }
}

public class MarcacionServicioTests
{
    private readonly IDomicilioRepositorio _domicilios = Substitute.For<IDomicilioRepositorio>();
    private readonly IPlanRepositorio _planes = Substitute.For<IPlanRepositorio>();
    private readonly IMarcacionRepositorio _marcaciones = Substitute.For<IMarcacionRepositorio>();
    private readonly IAlmacenFotos _fotos = Substitute.For<IAlmacenFotos>();
    private readonly IUnidadDeTrabajo _uow = Substitute.For<IUnidadDeTrabajo>();
    private readonly FakeTimeProvider _reloj = new(new DateTimeOffset(2026, 12, 3, 15, 0, 0, TimeSpan.Zero));
    private readonly MarcacionServicio _servicio;

    private static readonly Domicilio DomicilioDePrueba = new() { Id = 7, Codigo = "CLI-007", Nombre = "Casa", Latitud = -2.1700, Longitud = -79.9200 };

    public MarcacionServicioTests()
    {
        _domicilios.ObtenerAsync(7, default).Returns(DomicilioDePrueba);
        _fotos.GuardarAsync(Arg.Any<Stream>(), Arg.Any<string>(), default).Returns("foto.jpg");
        _servicio = new MarcacionServicio(_domicilios, _planes, _marcaciones, _fotos, _uow, _reloj);
    }

    // Los primeros bytes de un JPEG real (FF D8 FF): es lo que comprueba FirmaDeImagen
    private static Stream Foto() => new MemoryStream([0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1]);

    private static SolicitudMarcacion Solicitud(double? lat = null, double? lon = null, long? planId = 1, string? tipo = "ENTRADA", string? justificacion = null) =>
        new(7, planId, tipo, lat ?? DomicilioDePrueba.Latitud, lon ?? DomicilioDePrueba.Longitud, justificacion);

    private PlanSemanal PlanDe(string tecnico, long domicilioId = 7)
    {
        var plan = new PlanSemanal { Id = 1, Tecnico = tecnico, DomicilioId = domicilioId, FechaPlaneada = new DateOnly(2026, 12, 3) };
        _planes.ObtenerAsync(1, default).Returns(plan);
        return plan;
    }

    [Fact]
    public async Task Entrada_valida_se_registra_y_deja_la_visita_en_curso()
    {
        var plan = PlanDe("tecnico_test");

        var r = await _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), "image/jpeg", default);

        Assert.True(r.Validada);
        Assert.Equal("ENTRADA", r.Tipo);
        Assert.Equal("Entrada registrada correctamente", r.Mensaje);
        Assert.Equal(EstadoVisita.EnCurso, plan.Estado);
        _marcaciones.Received(1).Agregar(Arg.Is<Marcacion>(m => m.Validada && m.FotoArchivo == "foto.jpg"));
        await _uow.Received(1).GuardarCambiosAsync(default);
    }

    [Fact]
    public async Task Salida_valida_completa_la_visita()
    {
        var plan = PlanDe("tecnico_test");

        var r = await _servicio.RegistrarAsync("tecnico_test", Solicitud(tipo: "SALIDA"), Foto(), "image/jpeg", default);

        Assert.Equal("Salida registrada correctamente", r.Mensaje);
        Assert.Equal(EstadoVisita.Realizada, plan.Estado);
        Assert.False(plan.SalidaPendiente);
    }

    [Fact]
    public async Task Fuera_de_rango_se_guarda_pero_deja_la_visita_por_revisar_y_avisa_la_distancia()
    {
        var plan = PlanDe("tecnico_test");

        var r = await _servicio.RegistrarAsync(
            "tecnico_test", Solicitud(lat: DomicilioDePrueba.Latitud + 0.0045, justificacion: "GPS impreciso"), Foto(), "image/jpeg", default);

        Assert.False(r.Validada);
        Assert.Contains("máximo permitido: 200m", r.Mensaje);
        Assert.Equal(EstadoVisita.PorRevisar, plan.Estado);
        _marcaciones.Received(1).Agregar(Arg.Is<Marcacion>(m => !m.Validada && m.Justificacion == "GPS impreciso"));
    }

    [Fact]
    public async Task No_se_puede_marcar_sobre_el_plan_de_otro_tecnico()
    {
        var plan = PlanDe("otro_tecnico");

        await Assert.ThrowsAsync<AccesoDenegadoException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), "image/jpeg", default));

        Assert.Equal(EstadoVisita.Pendiente, plan.Estado);
        _marcaciones.DidNotReceive().Agregar(Arg.Any<Marcacion>());
        await _uow.DidNotReceive().GuardarCambiosAsync(default);
    }

    [Fact]
    public async Task El_plan_debe_corresponder_al_domicilio()
    {
        PlanDe("tecnico_test", domicilioId: 99);

        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), "image/jpeg", default));
    }

    [Fact]
    public async Task Un_plan_inexistente_es_404()
    {
        _planes.ObtenerAsync(1, default).Returns((PlanSemanal?)null);

        await Assert.ThrowsAsync<NoEncontradoException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), "image/jpeg", default));
    }

    [Fact]
    public async Task Un_domicilio_inexistente_es_404()
    {
        _domicilios.ObtenerAsync(7, default).Returns((Domicilio?)null);

        await Assert.ThrowsAsync<NoEncontradoException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), "image/jpeg", default));
    }

    [Fact]
    public async Task Se_puede_marcar_sin_plan()
    {
        var r = await _servicio.RegistrarAsync("tecnico_test", Solicitud(planId: null), Foto(), "image/jpeg", default);

        Assert.True(r.Validada);
        await _planes.DidNotReceive().ObtenerAsync(Arg.Any<long>(), default);
    }

    [Theory]
    [InlineData("ALMUERZO")]
    [InlineData("")]
    public async Task El_tipo_debe_ser_entrada_o_salida(string tipo)
    {
        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(tipo: tipo), Foto(), "image/jpeg", default));
    }

    [Theory]
    [InlineData(91, 0)]
    [InlineData(-91, 0)]
    [InlineData(0, 181)]
    [InlineData(0, -181)]
    [InlineData(double.NaN, 0)]
    public async Task Las_coordenadas_deben_ser_validas(double lat, double lon)
    {
        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(lat, lon), Foto(), "image/jpeg", default));
    }

    [Fact]
    public async Task La_foto_es_obligatoria()
    {
        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), null, null, default));
    }

    [Theory]
    [InlineData("application/pdf")]
    [InlineData("text/html")]
    [InlineData("application/x-msdownload")]
    public async Task La_foto_solo_puede_ser_una_imagen(string tipoDeFoto)
    {
        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), Foto(), tipoDeFoto, default));

        await _fotos.DidNotReceive().GuardarAsync(Arg.Any<Stream>(), Arg.Any<string>(), default);
    }

    [Fact]
    public async Task Un_ejecutable_disfrazado_de_jpeg_se_rechaza_por_sus_bytes()
    {
        // "MZ" es el comienzo de un .exe de Windows; el cliente declara que es image/jpeg
        var ejecutable = new MemoryStream([0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);

        var ex = await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), ejecutable, "image/jpeg", default));

        Assert.Equal("El archivo no es una imagen válida", ex.Message);
        await _fotos.DidNotReceive().GuardarAsync(Arg.Any<Stream>(), Arg.Any<string>(), default);
    }

    [Fact]
    public async Task Un_png_real_declarado_como_jpeg_tampoco_coincide()
    {
        var png = new MemoryStream([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0]);

        await Assert.ThrowsAsync<ReglaDeNegocioException>(
            () => _servicio.RegistrarAsync("tecnico_test", Solicitud(), png, "image/jpeg", default));
    }

    [Theory]
    [InlineData("image/png", new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 })]
    [InlineData("image/webp", new byte[] { 0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50 })]
    public async Task Png_y_webp_reales_se_aceptan(string tipo, byte[] bytes)
    {
        var r = await _servicio.RegistrarAsync("tecnico_test", Solicitud(planId: null), new MemoryStream(bytes), tipo, default);

        Assert.True(r.Exito);
    }
}
