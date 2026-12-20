using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SaiphField.Application;
using SaiphField.Application.Abstracciones;
using SaiphField.Domain.Entidades;

namespace SaiphField.Infrastructure.Seguridad;

/// <summary>Configuración del JWT (sección "Jwt" de la configuración). La clave NUNCA va en el repositorio.</summary>
public class JwtOpciones
{
    public const string Seccion = "Jwt";

    /// <summary>Clave secreta con la que se firman los tokens. Mínimo 32 caracteres.</summary>
    public string Clave { get; set; } = string.Empty;

    public string Emisor { get; set; } = "SaiphField.Api";
    public string Audiencia { get; set; } = "SaiphField.Clientes";
    public int MinutosExpiracion { get; set; } = 720;
}

/// <summary>
/// Contraseñas con BCrypt: lento a propósito y con "sal" aleatoria, así aunque se filtre la base
/// no se pueden recuperar las claves. Es el mismo formato que usa Spring Security.
/// </summary>
public class BCryptHasher : IHasherContrasena
{
    private const int Costo = 11;

    public string HashDeRelleno { get; } = BCrypt.Net.BCrypt.HashPassword("relleno-sin-uso", Costo);

    public string Hashear(string contrasena) => BCrypt.Net.BCrypt.HashPassword(contrasena, Costo);

    public bool Verificar(string contrasena, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(contrasena, hash);
        }
        catch (BCrypt.Net.SaltParseException)
        {
            return false; // hash mal formado: simplemente no coincide
        }
    }
}

/// <summary>
/// Crea el JWT: un texto firmado que dice quién es el usuario y su rol. Cualquiera puede LEER su contenido,
/// pero nadie puede modificarlo sin la clave secreta (la firma dejaría de coincidir).
/// </summary>
public class GeneradorTokenJwt(IOptions<JwtOpciones> opciones, TimeProvider reloj) : IGeneradorToken
{
    private readonly JwtOpciones _config = opciones.Value;

    public string Generar(Usuario usuario)
    {
        var clave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config.Clave));
        var ahora = reloj.GetUtcNow().UtcDateTime;

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _config.Emisor,
            Audience = _config.Audiencia,
            IssuedAt = ahora,
            NotBefore = ahora,
            Expires = ahora.AddMinutes(_config.MinutosExpiracion),
            Claims = new Dictionary<string, object>
            {
                [JwtRegisteredClaimNames.Sub] = usuario.Username,
                ["nombre"] = usuario.Nombre,
                ["role"] = Codigos.DeRol(usuario.Rol)
            },
            SigningCredentials = new SigningCredentials(clave, SecurityAlgorithms.HmacSha256)
        };

        return new JsonWebTokenHandler().CreateToken(descriptor);
    }
}
