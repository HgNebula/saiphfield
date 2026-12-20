/*! ori-guia 1.2.0 · ORI, mascota guía (tutorial + preguntas frecuentes) · Darlan Garcés · MIT
 *  Archivo generado: no se edita aquí. Fuente y documentación en el proyecto ori-guia. */
/** Elemento de un paso: selector CSS, el primer elemento visible con ese texto, o una función que lo devuelve. */
export type RefElemento = string | { texto: string | RegExp; en?: string } | (() => Element | null)

export interface Paso {
  /** Lo que dice ORI. Admite **negrita**. */
  texto: string
  /** Parte de la pantalla que se resalta (ORI salta a su lado y la señala). */
  elemento?: RefElemento
  /** Ruta a la que se va antes de mostrar el paso (por defecto, un hash como '#/panel'). */
  ruta?: string
  /** Si devuelve false, el paso se salta (p. ej. «inicia sesión» cuando ya hay sesión). */
  cuando?: () => boolean
  /** Algo que hacer antes de mostrar el paso (abrir un menú, esperar datos...). */
  antes?: () => void | Promise<void>
  /** El paso sigue solo cuando la persona hace clic en el elemento resaltado. */
  clic?: boolean
  pista?: string
  esperaTrasClic?: number
  /** El paso espera una condición: «Siguiente» queda deshabilitado hasta que hasta() sea true y entonces avanza solo. */
  esperar?: { hasta?: () => boolean; pista?: string; hazlo?: (el: Element | null) => void; hazloTexto?: string }
}

export interface EntradaFaq {
  /** Formas de preguntar lo mismo; la primera se usa como sugerencia. */
  preguntas: string[]
  respuesta: string
  /** Palabras que, si aparecen, apuntan fuerte a esta respuesta. */
  claves?: string[]
  /** Índice del paso del tutorial que lo muestra (agrega el botón «Muéstramelo»). */
  paso?: number
}

export interface OpcionesOri {
  proyecto?: string
  /** Prefijo para recordar en localStorage si ya vio el tutorial, si lo escondió, etc. */
  clave?: string
  lado?: 'izq' | 'der'
  /** Espacio libre abajo (px), p. ej. para no tapar una barra de navegación. */
  abajo?: number | (() => number)
  retraso?: number
  escala?: number
  saludo?: string
  pregunta?: string
  siNo?: [string, string]
  alRechazar?: string
  /** Lo que dice ORI cuando alguien vuelve (ya vio la oferta antes); una vez por sesión del navegador. '' = no decir nada. */
  vuelta?: string
  /** Botones de la vuelta: [sí, no]. */
  vueltaSiNo?: [string, string]
  fin?: string
  noSe?: string[]
  tutorial?: Paso[]
  faq?: EntradaFaq[]
  sugerencias?: string[]
  irA?: (ruta: string) => void
  rutaActual?: () => string
  /** URL de la fuente Pixelify (opcional). */
  fuente?: string | null
  /** Clave de localStorage: si vale 'sencilla', ORI usa una letra del sistema (por defecto 'portafolio:tipografia'). */
  claveTipografia?: string
}

export declare class OriGuia {
  constructor(opciones?: OpcionesOri)
  montar(): this
  tutorial(desde?: number): void
  chat(primerMensaje?: string): void
  menu(): void
  cerrar(): void
  destruir(): void
}
export declare function crearOri(opciones?: OpcionesOri): OriGuia
export declare function buscaElemento(ref: RefElemento): Element | null
