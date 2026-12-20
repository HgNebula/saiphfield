namespace SaiphField.Application.Excepciones;

/// <summary>
/// Errores "esperados" de los casos de uso (datos inválidos, sin permiso, no existe...).
/// La capa Api los traduce a un código HTTP; así Application no sabe nada de HTTP.
/// </summary>
public abstract class ErrorDeAplicacion(string mensaje) : Exception(mensaje);

/// <summary>Una regla del negocio no se cumple o el dato enviado no es válido. Se responde 400.</summary>
public sealed class ReglaDeNegocioException(string mensaje) : ErrorDeAplicacion(mensaje);

/// <summary>No hay una sesión válida (credenciales incorrectas). Se responde 401.</summary>
public sealed class NoAutenticadoException(string mensaje) : ErrorDeAplicacion(mensaje);

/// <summary>La persona está identificada pero no puede hacer esto. Se responde 403.</summary>
public sealed class AccesoDenegadoException(string mensaje) : ErrorDeAplicacion(mensaje);

/// <summary>Lo pedido no existe. Se responde 404.</summary>
public sealed class NoEncontradoException(string mensaje) : ErrorDeAplicacion(mensaje);

/// <summary>
/// El dato es válido pero choca con algo que ya existe (por ejemplo, ese punto ya está asignado ese día).
/// Se responde 409. Se distingue del 400: aquí no es que la petición esté mal escrita, es que el estado
/// actual de los datos no la permite.
/// </summary>
public sealed class ConflictoException(string mensaje) : ErrorDeAplicacion(mensaje);
