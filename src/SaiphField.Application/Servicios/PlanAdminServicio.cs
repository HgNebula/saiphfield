using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;
using SaiphField.Domain.Entidades;
using SaiphField.Domain.Enumeraciones;
using SaiphField.Domain.Servicios;

namespace SaiphField.Application.Servicios;

/// <summary>
/// «Asignación de rutas»: lo que hace el coordinador para decidir qué técnico visita qué domicilio qué día.
/// Regla central: un domicilio admite UNA sola visita planeada por día, sin importar el técnico.
/// Esa regla se comprueba aquí (para dar un mensaje claro) y además la garantiza la base de datos con una
/// restricción UNIQUE (por si dos coordinadores asignan lo mismo en el mismo instante).
/// </summary>
public class PlanAdminServicio(
    IPlanRepositorio planes,
    IDomicilioRepositorio domicilios,
    IUsuarioRepositorio usuarios,
    IMarcacionRepositorio marcaciones,
    IUnidadDeTrabajo unidadDeTrabajo,
    TimeProvider reloj)
{
    public const int TamanoDePagina = 50;

    /// <summary>Lista paginada. Si no se indica rango se muestran los últimos 7 días y los próximos 14.</summary>
    public Task<PaginaDto<PlanAdminDto>> ListarAsync(DateOnly? desde, DateOnly? hasta, int pagina, CancellationToken ct)
    {
        var hoy = HoraEcuador.Hoy(reloj);
        var d = desde ?? hoy.AddDays(-7);
        var h = hasta ?? hoy.AddDays(14);
        if (h < d) throw new ReglaDeNegocioException("La fecha fin no puede ser anterior a la fecha inicio");
        return planes.ListarAdminAsync(d, h, Math.Max(pagina, 1), TamanoDePagina, ct);
    }

    public async Task<IReadOnlyList<TecnicoDto>> TecnicosAsync(CancellationToken ct) =>
        (await usuarios.ListarTecnicosActivosAsync(ct)).Select(u => new TecnicoDto(u.Id, u.Username, u.Nombre)).ToList();

    public async Task<PlanAdminDto> CrearAsync(SolicitudPlan solicitud, string creadoPor, CancellationToken ct)
    {
        var tecnico = await ObtenerTecnicoAsync(solicitud.Tecnico, ct);
        var domicilio = await ObtenerDomicilioAsync(solicitud.DomicilioId, ct);

        var ocupados = await planes.DeDomicilioEnRangoAsync(domicilio.Id, solicitud.FechaPlaneada, solicitud.FechaPlaneada, ct);
        if (ocupados.Count > 0)
            throw await ConflictoDeDiaAsync(solicitud.FechaPlaneada, ocupados[0].Tecnico, ct);

        var plan = PlanSemanal.Crear(tecnico.Username, domicilio.Id, solicitud.FechaPlaneada, creadoPor);
        planes.Agregar(plan);
        await unidadDeTrabajo.GuardarCambiosAsync(ct);
        return ADto(plan, tecnico, domicilio, tieneMarcaciones: false);
    }

    /// <summary>
    /// Asigna el mismo domicilio al mismo técnico cada día de un rango. Patrón «vista previa y confirmar»:
    /// con <c>Confirmar = false</c> solo se informa qué días se crearían y cuáles chocan, sin escribir nada.
    /// Con <c>true</c> se crean los días libres (todos en una sola transacción) y se omiten los que chocan.
    /// </summary>
    public async Task<ResultadoRango> CrearRangoAsync(SolicitudRango solicitud, string creadoPor, CancellationToken ct)
    {
        IReadOnlyList<DateOnly> dias;
        try { dias = RangoDeFechas.Dias(solicitud.FechaInicio, solicitud.FechaFin); }
        catch (ArgumentException e) { throw new ReglaDeNegocioException(e.Message); }

        var tecnico = await ObtenerTecnicoAsync(solicitud.Tecnico, ct);
        var domicilio = await ObtenerDomicilioAsync(solicitud.DomicilioId, ct);

        var ocupadoPorDia = (await planes.DeDomicilioEnRangoAsync(domicilio.Id, solicitud.FechaInicio, solicitud.FechaFin, ct))
            .ToDictionary(p => p.FechaPlaneada);

        var libres = new List<DateOnly>();
        var conflictos = new List<ConflictoDeRango>();
        var nombres = new Dictionary<string, string>();    // para no consultar dos veces al mismo técnico
        foreach (var dia in dias)
        {
            if (!ocupadoPorDia.TryGetValue(dia, out var choque)) { libres.Add(dia); continue; }

            if (!nombres.TryGetValue(choque.Tecnico, out var nombre))
                nombres[choque.Tecnico] = nombre = await NombreDeAsync(choque.Tecnico, ct);
            conflictos.Add(new ConflictoDeRango(dia.ToString("yyyy-MM-dd"), nombre));
        }

        var fechasACrear = libres.Select(d => d.ToString("yyyy-MM-dd")).ToList();
        if (!solicitud.Confirmar)
            return new ResultadoRango(fechasACrear, conflictos, Creados: 0);

        foreach (var dia in libres)
            planes.Agregar(PlanSemanal.Crear(tecnico.Username, domicilio.Id, dia, creadoPor));
        await unidadDeTrabajo.GuardarCambiosAsync(ct);      // todo o nada: si falla un día, no se crea ninguno
        return new ResultadoRango(fechasACrear, conflictos, libres.Count);
    }

    public async Task<PlanAdminDto> ActualizarAsync(long id, SolicitudPlanCambio cambio, CancellationToken ct)
    {
        var plan = await planes.ObtenerAsync(id, ct) ?? throw new NoEncontradoException("Plan no encontrado");

        // Editar un plan con marcación dejaría la marcación apuntando a un domicilio/fecha que ya no corresponde.
        if (await marcaciones.ExistePorPlanAsync(id, ct))
            throw new ConflictoException("No se puede editar: esta ruta ya tiene una marcación registrada");

        var tecnico = await ObtenerTecnicoAsync(cambio.Tecnico ?? plan.Tecnico, ct);
        var domicilio = await ObtenerDomicilioAsync(cambio.DomicilioId ?? plan.DomicilioId, ct);
        var fecha = cambio.FechaPlaneada ?? plan.FechaPlaneada;

        if (domicilio.Id != plan.DomicilioId || fecha != plan.FechaPlaneada)
        {
            var choque = (await planes.DeDomicilioEnRangoAsync(domicilio.Id, fecha, fecha, ct)).FirstOrDefault(p => p.Id != plan.Id);
            if (choque is not null) throw await ConflictoDeDiaAsync(fecha, choque.Tecnico, ct);
        }

        plan.Tecnico = tecnico.Username;
        plan.DomicilioId = domicilio.Id;
        plan.FechaPlaneada = fecha;
        await unidadDeTrabajo.GuardarCambiosAsync(ct);
        return ADto(plan, tecnico, domicilio, tieneMarcaciones: false);
    }

    public async Task EliminarAsync(long id, CancellationToken ct)
    {
        var plan = await planes.ObtenerAsync(id, ct) ?? throw new NoEncontradoException("Plan no encontrado");
        if (await marcaciones.ExistePorPlanAsync(id, ct))
            throw new ConflictoException("No se puede eliminar: esta ruta ya tiene una marcación registrada");

        planes.Eliminar(plan);
        await unidadDeTrabajo.GuardarCambiosAsync(ct);
    }

    // ---------- ayudas ----------

    /// <summary>El técnico tiene que existir, estar activo y ser realmente técnico (no se asigna una ruta a un coordinador).</summary>
    private async Task<Usuario> ObtenerTecnicoAsync(string? username, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(username))
            throw new ReglaDeNegocioException("El técnico es obligatorio");

        var usuario = await usuarios.ObtenerPorUsernameAsync(username.Trim(), ct);
        if (usuario is null || !usuario.Activo || usuario.Rol != Rol.Tecnico)
            throw new ReglaDeNegocioException("El técnico no existe o no está activo");
        return usuario;
    }

    private async Task<Domicilio> ObtenerDomicilioAsync(long id, CancellationToken ct) =>
        await domicilios.ObtenerAsync(id, ct) ?? throw new NoEncontradoException("Domicilio no encontrado");

    private async Task<string> NombreDeAsync(string username, CancellationToken ct) =>
        (await usuarios.ObtenerPorUsernameAsync(username, ct))?.Nombre ?? username;

    private async Task<ConflictoException> ConflictoDeDiaAsync(DateOnly fecha, string usernameDelChoque, CancellationToken ct) =>
        new($"Este punto ya fue asignado para el {fecha:yyyy-MM-dd} (técnico: {await NombreDeAsync(usernameDelChoque, ct)})");

    private static PlanAdminDto ADto(PlanSemanal p, Usuario tecnico, Domicilio domicilio, bool tieneMarcaciones) => new(
        p.Id, tecnico.Username, tecnico.Nombre, domicilio.Id, domicilio.Codigo, domicilio.Nombre,
        p.FechaPlaneada.ToString("yyyy-MM-dd"), Codigos.DeEstado(p.Estado), p.SalidaPendiente, tieneMarcaciones);
}
