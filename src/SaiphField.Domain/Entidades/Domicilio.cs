namespace SaiphField.Domain.Entidades;

/// <summary>Domicilio del cliente que un técnico debe visitar.</summary>
public class Domicilio
{
    public long Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string Ciudad { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public double Latitud { get; set; }
    public double Longitud { get; set; }
}
