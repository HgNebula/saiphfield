using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;
using SaiphField.Domain.Entidades;

namespace SaiphField.Application.Servicios;

/// <summary>Administración de los domicilios de clientes (domicilios) por parte del coordinador.</summary>
public class DomicilioServicio(IDomicilioRepositorio domicilios, IUnidadDeTrabajo unidadDeTrabajo)
{
    public async Task<IReadOnlyList<DomicilioDto>> ListarAsync(CancellationToken ct) =>
        (await domicilios.ListarAsync(ct)).Select(ADto).ToList();

    public async Task<DomicilioDto> CrearAsync(SolicitudDomicilio solicitud, CancellationToken ct)
    {
        // El código se guarda siempre en mayúsculas y sin espacios en los bordes: "cli-01 " y "CLI-01" son el mismo.
        var codigo = solicitud.Codigo?.Trim().ToUpperInvariant();
        var nombre = solicitud.Nombre?.Trim();
        var ciudad = solicitud.Ciudad?.Trim();
        var direccion = solicitud.Direccion?.Trim() ?? string.Empty;

        if (string.IsNullOrEmpty(codigo) || codigo.Length > 30)
            throw new ReglaDeNegocioException("El código es obligatorio (máximo 30 caracteres)");
        if (string.IsNullOrEmpty(nombre) || nombre.Length > 150)
            throw new ReglaDeNegocioException("El nombre es obligatorio (máximo 150 caracteres)");
        if (string.IsNullOrEmpty(ciudad) || ciudad.Length > 80)
            throw new ReglaDeNegocioException("La ciudad es obligatoria (máximo 80 caracteres)");
        if (direccion.Length > 250)
            throw new ReglaDeNegocioException("La dirección no puede pasar de 250 caracteres");

        if (double.IsNaN(solicitud.Latitud) || double.IsNaN(solicitud.Longitud)
            || solicitud.Latitud is < -90 or > 90 || solicitud.Longitud is < -180 or > 180)
            throw new ReglaDeNegocioException("Las coordenadas no son válidas");

        // (0, 0) es un punto en pleno océano: casi seguro significa «no se llenó», y el geofence lo volvería
        // imposible de cumplir para cualquier técnico.
        if (solicitud.Latitud == 0 && solicitud.Longitud == 0)
            throw new ReglaDeNegocioException("Las coordenadas (0, 0) no son una ubicación real");

        if (await domicilios.ExisteCodigoAsync(codigo, ct))
            throw new ConflictoException($"Ya existe un domicilio con el código {codigo}");

        var domicilio = new Domicilio
        {
            Codigo = codigo, Nombre = nombre, Ciudad = ciudad, Direccion = direccion,
            Latitud = solicitud.Latitud, Longitud = solicitud.Longitud
        };
        domicilios.Agregar(domicilio);
        await unidadDeTrabajo.GuardarCambiosAsync(ct);   // aquí SQL Server asigna el Id
        return ADto(domicilio);
    }

    private static DomicilioDto ADto(Domicilio l) => new(l.Id, l.Codigo, l.Nombre, l.Ciudad, l.Direccion, l.Latitud, l.Longitud);
}
