using SaiphField.Application.Abstracciones;
using SaiphField.Application.Dtos;
using SaiphField.Application.Excepciones;
using SaiphField.Domain.Enumeraciones;

namespace SaiphField.Application.Servicios;

public class AutenticacionServicio(
    IUsuarioRepositorio usuarios,
    IHasherContrasena hasher,
    IGeneradorToken tokens)
{
    /// <summary>Login de la app móvil: solo para usuarios con rol Tecnico.</summary>
    public Task<LoginRespuesta> IniciarSesionMovilAsync(string? username, string? password, CancellationToken ct) =>
        IniciarSesionAsync(username, password, rol => rol == Rol.Tecnico,
            "Esta app es solo para usuarios con rol TECNICO", ct);

    /// <summary>Login del panel web: solo para usuarios con rol Admin o Coordinador.</summary>
    public Task<LoginRespuesta> IniciarSesionPanelAsync(string? username, string? password, CancellationToken ct) =>
        IniciarSesionAsync(username, password, rol => rol is Rol.Admin or Rol.Coordinador,
            "El panel es solo para usuarios con rol ADMIN o COORDINADOR", ct);

    // Las dos entradas comparten TODO el proceso (incluida la defensa contra medir tiempos); solo cambia qué roles pasan.
    private async Task<LoginRespuesta> IniciarSesionAsync(
        string? username, string? password, Func<Rol, bool> rolPermitido, string mensajeRolNoPermitido, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
            throw new ReglaDeNegocioException("username y password son requeridos");

        var usuario = await usuarios.ObtenerPorUsernameAsync(username.Trim(), ct);

        // Si el usuario no existe se verifica igual contra un hash de relleno: así tarda lo mismo y
        // no se puede descubrir qué usuarios existen midiendo el tiempo de respuesta.
        var hash = usuario?.PasswordHash ?? hasher.HashDeRelleno;
        var claveCorrecta = hasher.Verificar(password, hash);

        // Mismo mensaje para "no existe", "inactivo" y "clave mala": no se revela cuál fue.
        if (usuario is null || !usuario.Activo || !claveCorrecta)
            throw new NoAutenticadoException("Credenciales inválidas");

        if (!rolPermitido(usuario.Rol))
            throw new AccesoDenegadoException(mensajeRolNoPermitido);

        return new LoginRespuesta(true, tokens.Generar(usuario), usuario.Username, usuario.Nombre);
    }
}
