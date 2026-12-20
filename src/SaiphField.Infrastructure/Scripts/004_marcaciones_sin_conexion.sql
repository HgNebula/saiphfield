-- 004: soporte para marcaciones hechas SIN conexión (la app las guarda en el teléfono y las envía después).
--
-- Dos problemas nuevos aparecen cuando una marcación puede llegar tarde y más de una vez:
--   1. DUPLICADOS: si la marcación llega al servidor pero la respuesta se pierde, la app no sabe si llegó y la reenvía.
--      Solución: la app genera un identificador (ClienteId) al marcar; el servidor lo reconoce y no guarda dos veces.
--   2. LA HORA: una marcación enviada 3 horas después de tomarse trae dos horas distintas. CreadoEn (la del servidor) no
--      se toca; CapturadoEn guarda la que decía el teléfono y RelojSospechoso marca si esa hora no es creíble.

ALTER TABLE dbo.Marcaciones ADD
    ClienteId       UNIQUEIDENTIFIER NULL,         -- generado por la app; NULL en marcaciones antiguas o hechas desde otros clientes
    CapturadoEn     DATETIME2(0)     NULL,         -- hora (UTC) del teléfono al tomarla
    RelojSospechoso BIT              NOT NULL CONSTRAINT DF_Marcaciones_RelojSospechoso DEFAULT 0;
GO

-- Único POR técnico (y no global): así nadie puede «ocupar» el identificador de otra persona, y un reintento
-- siempre se compara solo con las marcaciones del propio usuario. El índice es FILTRADO (WHERE ... IS NOT NULL):
-- las filas sin ClienteId no entran, así que no chocan entre sí.
CREATE UNIQUE INDEX UX_Marcaciones_Tecnico_ClienteId
    ON dbo.Marcaciones (Tecnico, ClienteId)
    WHERE ClienteId IS NOT NULL;
GO

-- Antes la bandeja del coordinador era «fuera de rango y sin revisar». Ahora también entra la hora sospechosa, o sea
-- «Validada = 0 OR RelojSospechoso = 1». Un OR así impide usar bien un índice. Solución: una COLUMNA CALCULADA PERSISTIDA
-- que ya trae esa respuesta guardada (SQL Server la mantiene sola) y un índice sobre ella.
ALTER TABLE dbo.Marcaciones ADD
    RequiereRevision AS (CAST(CASE WHEN Validada = 0 OR RelojSospechoso = 1 THEN 1 ELSE 0 END AS BIT)) PERSISTED;
GO

DROP INDEX IX_Marcaciones_PorRevisar ON dbo.Marcaciones;
GO

CREATE INDEX IX_Marcaciones_PorRevisar ON dbo.Marcaciones (RequiereRevision, Revision, CreadoEn DESC);
GO

-- La bandeja: ahora filtra por la columna calculada y trae también la hora de captura y el aviso de reloj.
CREATE OR ALTER PROCEDURE dbo.usp_MarcacionesPorRevisar
    @Salto  INT,
    @Tamano INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT COUNT_BIG(*) AS Total
    FROM dbo.Marcaciones
    WHERE RequiereRevision = 1 AND Revision IS NULL;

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
        CONVERT(CHAR(19), m.CreadoEn, 126) + 'Z' AS CreadoEn,
        CONVERT(CHAR(19), m.CapturadoEn, 126) + 'Z' AS CapturadoEn,   -- NULL + 'Z' sigue siendo NULL
        m.RelojSospechoso                     AS RelojSospechoso,
        m.Revision                            AS Revision,
        m.RevisadoPor                         AS RevisadoPor
    FROM dbo.Marcaciones AS m
    INNER JOIN dbo.Domicilios  AS l ON l.Id = m.DomicilioId
    LEFT  JOIN dbo.Usuarios AS u ON u.Username = m.Tecnico
    WHERE m.RequiereRevision = 1 AND m.Revision IS NULL
    ORDER BY m.CreadoEn DESC, m.Id DESC
    OFFSET @Salto ROWS FETCH NEXT @Tamano ROWS ONLY;
END;
GO
