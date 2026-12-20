using SaiphField.Domain.Enumeraciones;

namespace SaiphField.Domain.Entidades;

public class Usuario
{
    public long Id { get; set; }
    public string Username { get; set; } = string.Empty;

    /// <summary>Nunca la contraseña en texto: solo su hash (BCrypt).</summary>
    public string PasswordHash { get; set; } = string.Empty;

    public string Nombre { get; set; } = string.Empty;
    public Rol Rol { get; set; }
    public bool Activo { get; set; } = true;
}
