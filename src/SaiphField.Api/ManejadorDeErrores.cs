using Microsoft.AspNetCore.Diagnostics;
using SaiphField.Application.Excepciones;

namespace SaiphField.Api;

/// <summary>
/// Un solo lugar donde se traduce cualquier excepción a una respuesta HTTP con la forma
/// { "exito": false, "mensaje": "..." } (la que entiende la app del técnico).
/// Los controladores no tienen try/catch: lanzan la excepción y este manejador decide el código.
/// </summary>
public class ManejadorDeErrores(ILogger<ManejadorDeErrores> log) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext contexto, Exception excepcion, CancellationToken ct)
    {
        var (codigo, mensaje) = excepcion switch
        {
            ReglaDeNegocioException => (StatusCodes.Status400BadRequest, excepcion.Message),
            NoAutenticadoException => (StatusCodes.Status401Unauthorized, excepcion.Message),
            AccesoDenegadoException => (StatusCodes.Status403Forbidden, excepcion.Message),
            NoEncontradoException => (StatusCodes.Status404NotFound, excepcion.Message),
            ConflictoException => (StatusCodes.Status409Conflict, excepcion.Message),
            BadHttpRequestException malo => (malo.StatusCode, "La solicitud no es válida"),
            // Cualquier otra cosa es un fallo nuestro: se registra completo, pero al cliente NO se le
            // muestra el detalle (podría revelar rutas, consultas o datos internos).
            _ => (StatusCodes.Status500InternalServerError, "Error interno del servidor")
        };

        if (codigo >= 500)
            log.LogError(excepcion, "Error no controlado en {Metodo} {Ruta}", contexto.Request.Method, contexto.Request.Path);
        else
            log.LogInformation("{Metodo} {Ruta} -> {Codigo}: {Mensaje}", contexto.Request.Method, contexto.Request.Path, codigo, mensaje);

        contexto.Response.StatusCode = codigo;
        await contexto.Response.WriteAsJsonAsync(new { exito = false, mensaje }, ct);
        return true;
    }
}
