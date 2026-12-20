-- 003: soporte del panel de administración (coordinadores).
--  - Un índice para listar planes por fecha (la lista de «Asignación de rutas» filtra por rango de fechas).
--  - Dos procedimientos almacenados con PAGINACIÓN: devuelven dos resultados, primero el total de filas y
--    luego solo la página pedida. Así el panel nunca descarga miles de filas ni cuenta en la aplicación.

-- Hasta ahora las consultas filtraban por técnico; el panel ve a TODOS, por fecha. El INCLUDE agrega las
-- columnas que la lista necesita para que SQL Server no tenga que ir a buscarlas a la tabla (índice «cubriente»).
CREATE INDEX IX_Planes_Fecha ON dbo.PlanesSemanales (FechaPlaneada) INCLUDE (Tecnico, DomicilioId, Estado);
GO

CREATE OR ALTER PROCEDURE dbo.usp_PlanesAdmin
    @Desde  DATE,
    @Hasta  DATE,
    @Salto  INT,        -- cuántas filas saltar (página anterior * tamaño)
    @Tamano INT
AS
BEGIN
    SET NOCOUNT ON;

    -- Resultado 1: cuántas filas hay en total en ese rango
    SELECT COUNT_BIG(*) AS Total
    FROM dbo.PlanesSemanales
    WHERE FechaPlaneada BETWEEN @Desde AND @Hasta;

    -- Resultado 2: solo la página pedida, con los nombres ya resueltos
    SELECT
        p.Id                                   AS PlanId,
        p.Tecnico                         AS Tecnico,
        ISNULL(u.Nombre, p.Tecnico)       AS TecnicoNombre,
        l.Id                                   AS DomicilioId,
        l.Codigo                               AS DomicilioCodigo,
        l.Nombre                               AS DomicilioNombre,
        CONVERT(CHAR(10), p.FechaPlaneada, 23) AS FechaPlaneada,
        p.Estado                               AS Estado,
        p.SalidaPendiente                      AS SalidaPendiente,
        CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.Marcaciones AS m WHERE m.PlanId = p.Id) THEN 1 ELSE 0 END AS BIT) AS TieneMarcaciones
    FROM dbo.PlanesSemanales AS p
    INNER JOIN dbo.Domicilios  AS l ON l.Id = p.DomicilioId
    LEFT  JOIN dbo.Usuarios AS u ON u.Username = p.Tecnico
    WHERE p.FechaPlaneada BETWEEN @Desde AND @Hasta
    ORDER BY p.FechaPlaneada, l.Nombre, p.Id          -- el Id desempata: sin él la paginación podría repetir o saltar filas
    OFFSET @Salto ROWS FETCH NEXT @Tamano ROWS ONLY;
END;
GO

-- La bandeja del coordinador: marcaciones fuera de rango que nadie ha revisado todavía.
-- Usa el índice IX_Marcaciones_PorRevisar (Validada, Revision, CreadoEn DESC) creado en el script 001.
CREATE OR ALTER PROCEDURE dbo.usp_MarcacionesPorRevisar
    @Salto  INT,
    @Tamano INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT COUNT_BIG(*) AS Total
    FROM dbo.Marcaciones
    WHERE Validada = 0 AND Revision IS NULL;

    SELECT
        m.Id                                  AS Id,
        m.PlanId                              AS PlanId,
        m.Tipo                                AS Tipo,
        m.Tecnico                        AS Tecnico,
        ISNULL(u.Nombre, m.Tecnico)      AS TecnicoNombre,
        m.DomicilioId                             AS DomicilioId,
        l.Nombre                              AS DomicilioNombre,
        m.DistanciaMetros                     AS DistanciaMetros,
        m.Validada                            AS Validada,
        m.Justificacion                       AS Justificacion,
        CAST(CASE WHEN m.FotoArchivo IS NULL THEN 0 ELSE 1 END AS BIT) AS TieneFoto,
        CONVERT(CHAR(19), m.CreadoEn, 126) + 'Z' AS CreadoEn,    -- ISO 8601 en UTC, como el resto de la API
        m.Revision                            AS Revision,
        m.RevisadoPor                         AS RevisadoPor
    FROM dbo.Marcaciones AS m
    INNER JOIN dbo.Domicilios  AS l ON l.Id = m.DomicilioId
    LEFT  JOIN dbo.Usuarios AS u ON u.Username = m.Tecnico
    WHERE m.Validada = 0 AND m.Revision IS NULL
    ORDER BY m.CreadoEn DESC, m.Id DESC
    OFFSET @Salto ROWS FETCH NEXT @Tamano ROWS ONLY;
END;
GO
