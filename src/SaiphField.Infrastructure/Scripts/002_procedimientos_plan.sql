-- 002: procedimientos almacenados para consultar el plan de un técnico.
-- La app los llama desde C# con Dapper. Un procedimiento almacenado vive en la base de datos: el SQL
-- queda en un solo lugar, se puede optimizar sin recompilar la API y se le puede dar permiso de
-- ejecución sin dar acceso directo a las tablas.

CREATE OR ALTER PROCEDURE dbo.usp_PlanPorRango
    @Tecnico NVARCHAR(50),
    @Desde        DATE,
    @Hasta        DATE
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        p.Id                                  AS PlanId,
        p.Estado                              AS Estado,
        p.SalidaPendiente                     AS SalidaPendiente,
        CONVERT(CHAR(10), p.FechaPlaneada, 23) AS FechaPlaneada,   -- yyyy-MM-dd
        l.Id                                  AS DomicilioId,
        l.Codigo                              AS Codigo,
        l.Nombre                              AS Nombre,
        l.Ciudad                              AS Ciudad,
        l.Direccion                           AS Direccion,
        l.Latitud                             AS Latitud,
        l.Longitud                            AS Longitud
    FROM dbo.PlanesSemanales AS p
    INNER JOIN dbo.Domicilios AS l ON l.Id = p.DomicilioId
    WHERE p.Tecnico = @Tecnico
      AND p.FechaPlaneada BETWEEN @Desde AND @Hasta
    ORDER BY p.FechaPlaneada, l.Nombre;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_PlanHistorial
    @Tecnico NVARCHAR(50),
    @AntesDe      DATE
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        p.Id                                  AS PlanId,
        p.Estado                              AS Estado,
        p.SalidaPendiente                     AS SalidaPendiente,
        CONVERT(CHAR(10), p.FechaPlaneada, 23) AS FechaPlaneada,
        l.Id                                  AS DomicilioId,
        l.Codigo                              AS Codigo,
        l.Nombre                              AS Nombre,
        l.Ciudad                              AS Ciudad,
        l.Direccion                           AS Direccion,
        l.Latitud                             AS Latitud,
        l.Longitud                            AS Longitud
    FROM dbo.PlanesSemanales AS p
    INNER JOIN dbo.Domicilios AS l ON l.Id = p.DomicilioId
    WHERE p.Tecnico = @Tecnico
      AND p.FechaPlaneada < @AntesDe
    ORDER BY p.FechaPlaneada DESC, l.Nombre;   -- del más reciente al más antiguo
END;
GO
