import { Component, ElementRef, OnDestroy, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GeoJSONSource, LngLatBounds, Map as MapaGL, Marker, setWorkerUrl } from 'maplibre-gl';
import { Avisos } from '../../core/avisos';
import { Jornada, Visita } from '../../core/local/jornada';
import { MARGEN_METROS, Punto, distanciaMetros, textoDistancia, textoDuracion } from '../../shared/geo';
import { etiquetaEstado } from '../../shared/fechas';
import { Gps } from './gps';
import { RutaCalculada, Rutas, metrosRestantes } from './rutas';
import { formatoDistancia, hablado, horaDeLlegada, proyectarEnRuta, rumboEntre, siguientePaso, textoPaso, trayectoSimulado } from '../../shared/ruta';
import { DEMO } from '../../../entorno';

const COLORES: Record<string, string> = {
  PENDIENTE: '#d97706', EN_CURSO: '#504141', REALIZADA: '#16a34a', NO_REALIZADA: '#761f21', POR_REVISAR: '#ea580c',
};
/** Si la persona se aleja más de esto del camino calculado, se recalcula. */
const DESVIO_RECALCULAR_M = 80;
/** A qué distancia de cada maniobra se avisa por voz (de la más lejana a la más cercana). */
const AVISOS_VOZ_M = [350, 120, 30];
const CLAVE_VOZ = 'tec.voz';
const CLAVE_3D = 'tec.vista3d';
/**
 * Estilo vectorial «Liberty» de OpenFreeMap: gratuito y sin clave. Trae los edificios con altura, que es lo que da la vista 3D.
 * (Servicio comunitario sin garantías: en producción se usaría un proveedor de mosaicos propio o de pago.)
 */
const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
const INCLINACION_3D = 60;
const ROTACION_3D = -20;

type Par = [number, number];
type GeoLinea = { type: 'Feature'; properties: object; geometry: { type: 'LineString'; coordinates: Par[] } };
const vacia = (): GeoLinea => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
/** MapLibre usa [longitud, latitud]; el resto de la app, lat/lng. */
const ll = (lat: number, lng: number): Par => [lng, lat];

/** Polígono aproximado de un círculo (para dibujar la precisión del GPS). */
function circulo(lat: number, lng: number, radioM: number) {
  const coords: Par[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    coords.push([lng + (radioM * Math.cos(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (radioM * Math.sin(a)) / 110540]);
  }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [coords] } };
}

interface Seguimiento {
  planId: number;
  ruta: RutaCalculada | null;
  calculando: boolean;
}

/**
 * El mapa: la ruta del día (paradas numeradas unidas por una línea) y, al tocar una parada, el seguimiento hacia ella
 * «tipo Uber»: camino por calles con maniobras («gira a la derecha»), distancia y hora de llegada que se actualizan con el GPS,
 * aviso por voz, la cámara que te sigue y, al estar a ≤ 200 m, el panel cambia a «Llegaste» con el botón de marcar.
 * La vista puede ser plana o 3D (inclinada, con edificios y el mapa girando según hacia dónde avanzas).
 * La distancia que se muestra es solo guía: la que valida la marcación la calcula el servidor.
 */
@Component({
  selector: 'app-mapa',
  template: `
    <div class="mapa-pantalla"><div #lienzo class="lienzo"></div></div>

    <!-- Seguimiento activo: la próxima maniobra arriba -->
    @if (destino(); as d) {
      <section class="liquido hud" aria-live="polite">
        @if (llegaste()) {
          <span class="distancia" style="color: var(--ok)">¡Llegaste!</span>
        } @else if (maniobra(); as m) {
          <span class="distancia"><span class="icono-giro" aria-hidden="true">{{ m.icono }}</span>{{ m.distancia }}</span>
        } @else {
          <span class="distancia">{{ restanteTexto() }}</span>
        }
        <p class="detalle">
          @if (llegaste()) { {{ d.plan.nombre }} }
          @else if (maniobra(); as m) { <strong class="instruccion">{{ m.texto }}</strong> }
          @else if (seguimiento()?.calculando && !seguimiento()?.ruta) { Calculando ruta… }
          @else if (!gps.posicion() && gps.estado() === 'denegado') { <strong class="instruccion">Sin permiso de ubicación.</strong> Actívalo en los ajustes del navegador o de la app y vuelve a intentar. }
          @else if (!gps.posicion() && gps.estado() === 'error') { <strong class="instruccion">No se pudo obtener tu ubicación.</strong> Revisa que el GPS esté encendido. }
          @else if (!gps.posicion()) { Buscando tu ubicación… }
          @else { {{ duracionTexto() }} · {{ d.plan.nombre }} }
        </p>
        @if (voz() && !vozActiva()) {
          <p class="detalle resumen">🔈 Toca la pantalla para activar la voz</p>
        }
        @if (maniobra() && !llegaste()) {
          <p class="detalle resumen">{{ restanteTexto() }} · {{ duracionTexto() }}@if (horaLlegada(); as h) { · llegas {{ h }} }</p>
        }
        <div class="acciones-hud">
          <button class="liquido boton-redondo" (click)="cambiarVoz()" [attr.aria-pressed]="voz()" [attr.aria-label]="voz() ? 'Silenciar la voz' : 'Activar la voz'">
            <svg viewBox="0 0 24 24">
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              @if (voz()) { <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> } @else { <path d="M17 9l5 6M22 9l-5 6" /> }
            </svg>
          </button>
          <button class="liquido boton-redondo cerrar" (click)="terminar()" aria-label="Cancelar ruta">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </section>
    }

    <!-- Sin permiso de ubicación / sin GPS: ventana que explica qué hacer -->
    @if (problemaUbicacion(); as problema) {
      <div class="velo-aviso" role="alertdialog" aria-labelledby="titulo-ubic">
        <section class="liquido aviso-permiso">
          <h2 id="titulo-ubic">{{ problema === 'denegado' ? 'Falta el permiso de ubicación' : 'No se pudo obtener tu ubicación' }}</h2>
          @if (problema === 'denegado') {
            <p>Para guiarte hasta la parada la app necesita saber dónde estás. {{ pasosPermiso }}</p>
          } @else {
            <p>Revisa que el GPS del teléfono esté encendido y que tengas señal. Si estás dentro de un edificio, acércate a una ventana.</p>
          }
          <div class="botones">
            <button class="btn btn-primario" (click)="reintentarUbicacion()">Ya lo activé, reintentar</button>
            <button class="btn" (click)="ocultarAviso()">Ahora no</button>
          </div>
        </section>
      </div>
    }

    <!-- Panel inferior -->
    @if (elegida(); as v) {
      <section class="liquido hoja" [class.llegada]="llegaste() && destino() === v">
        <span class="etiqueta">{{ v.plan.codigo }} · {{ etiqueta(v.estado) }}</span>
        <h2>{{ v.plan.nombre }}</h2>
        <p>{{ v.plan.direccion }}</p>
        @if (!seguimiento() && distanciaDirecta(v) !== null) {
          <p style="font-weight:700; color: var(--texto)">A {{ textoDistancia(distanciaDirecta(v)!) }} de ti</p>
        }
        <div class="botones">
          @if (v.accion && (llegaste() && destino() === v)) {
            <button class="btn btn-primario" (click)="marcar(v)">Marcar {{ v.accion === 'SALIDA' ? 'salida' : 'entrada' }}</button>
          } @else if (v.accion && !seguimiento()) {
            <button class="btn btn-primario" (click)="iniciar(v)">Iniciar ruta</button>
          } @else if (v.accion && seguimiento()) {
            <button class="btn" (click)="marcar(v)">Marcar {{ v.accion === 'SALIDA' ? 'salida' : 'entrada' }}</button>
          }
          @if (!seguimiento()) {
            <button class="btn" (click)="elegir(null)">Cerrar</button>
          }
          <button class="btn" (click)="abrirEnGoogleMaps(v)">Google Maps</button>
        </div>
        @if (seguimiento() && seguimiento()!.ruta && !seguimiento()!.ruta!.porCalles) {
          <p style="font-size:12px">Sin servicio de rutas: la línea es recta. La distancia sigue siendo válida.</p>
        }
      </section>
    } @else if (jornada.total() > 0) {
      <section class="liquido chip-estado" style="top:auto; bottom: calc(env(safe-area-inset-bottom) + 108px)">
        Toca una parada para ver la ruta
      </section>
    }

    <button class="liquido boton-redondo vista3d" [class.con-hoja]="!!elegida()" [class.activo]="vista3d()" (click)="alternar3d()"
      [attr.aria-pressed]="vista3d()" [attr.aria-label]="vista3d() ? 'Cambiar a vista plana' : 'Cambiar a vista 3D'">
      {{ vista3d() ? '2D' : '3D' }}
    </button>
    <button class="liquido boton-redondo centrar" [class.con-hoja]="!!elegida()" (click)="centrarEnMi()" aria-label="Centrar en mi ubicación">
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></svg>
    </button>
  `,
  styles: `:host { display: block; }`,
})
export class Mapa implements OnDestroy {
  protected readonly jornada = inject(Jornada);
  protected readonly gps = inject(Gps);
  private readonly rutas = inject(Rutas);
  private readonly router = inject(Router);
  private readonly consulta = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly avisos = inject(Avisos);

  private readonly lienzo = viewChild.required<ElementRef<HTMLDivElement>>('lienzo');
  protected readonly textoDistancia = textoDistancia;
  protected readonly etiqueta = etiquetaEstado;

  protected readonly seleccion = signal<number | null>(null);
  protected readonly seguimiento = signal<Seguimiento | null>(null);
  protected readonly restante = signal<number | null>(null);
  protected readonly llegaste = signal(false);
  /** La próxima maniobra («Gira a la derecha por…») y a cuántos metros. null si no hay guía por calles. */
  protected readonly maniobra = signal<{ icono: string; texto: string; distancia: string } | null>(null);
  protected readonly segundosRestantes = signal<number | null>(null);
  protected readonly voz = signal(localStorage.getItem(CLAVE_VOZ) !== 'no');
  /** Vista inclinada con edificios en 3D (true) o mapa plano visto desde arriba (false). */
  protected readonly vista3d = signal(localStorage.getItem(CLAVE_3D) === 'si');
  /** Chrome no deja hablar a una página hasta que la persona la toque: false = la voz todavía está «dormida». */
  protected readonly vozActiva = signal(navigator.userActivation?.hasBeenActive ?? false);
  private readonly despertarVoz = () => {
    this.vozActiva.set(true);
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  };
  private readonly avisoOculto = signal(false);
  /** Por qué no hay ubicación, solo mientras hay una ruta en curso y el aviso no se haya descartado. */
  protected readonly problemaUbicacion = computed<'denegado' | 'error' | null>(() => {
    const e = this.gps.estado();
    if (!this.seguimiento() || this.gps.posicion() || this.avisoOculto()) return null;
    return e === 'denegado' || e === 'error' ? e : null;
  });
  /** Una web no puede abrir los ajustes del sistema: se explica el camino, según el teléfono. */
  protected readonly pasosPermiso = /iPhone|iPad/.test(navigator.userAgent)
    ? 'Ve a Ajustes → Privacidad → Localización → Safari (o esta app) y elige «Al usar la app».'
    : 'Toca el candado junto a la dirección del navegador → Permisos → Ubicación → Permitir. Si no aparece, ve a Ajustes → Aplicaciones → tu navegador → Permisos → Ubicación.';
  protected readonly horaLlegada = computed(() => {
    const s = this.segundosRestantes();
    return s === null ? '' : horaDeLlegada(s);
  });

  protected readonly elegida = computed(() => {
    const id = this.seleccion();
    return id === null ? null : (this.jornada.visita(id) ?? null);
  });
  protected readonly destino = computed(() => {
    const s = this.seguimiento();
    return s ? (this.jornada.visita(s.planId) ?? null) : null;
  });
  protected readonly restanteTexto = computed(() => {
    const r = this.restante();
    return r === null ? '—' : textoDistancia(r);
  });
  protected readonly duracionTexto = computed(() => {
    const ruta = this.seguimiento()?.ruta;
    const r = this.restante();
    if (!ruta || r === null || ruta.metros <= 0) return 'Llegas pronto';
    return `Llegas en ${textoDuracion(ruta.segundos * Math.min(1, r / ruta.metros))}`;
  });

  // ---- MapLibre (imperativo: el mapa vive fuera de la plantilla de Angular) ----
  private mapa: MapaGL | null = null;
  private estiloListo = false;
  private readonly pines = new Map<number, { marcador: Marker; el: HTMLElement }>();
  private trazoDia: Par[] = [];
  private trazoGuia: Par[] = [];
  private guiaPorCalles = true;
  private pinYo: Marker | null = null;
  private seguir = true;
  private ultimoCalculo = 0;
  /** Último tramo de la ruta en el que se vio a la persona (para buscar cerca de ahí primero). */
  private indiceRuta = 0;
  /** Hacia dónde apunta el camino (grados): en 3D el mapa gira para que «arriba» sea hacia donde vas. */
  private rumbo = ROTACION_3D;
  private anunciados = new Set<string>();
  private temporizadorDemo: ReturnType<typeof setInterval> | null = null;
  private readonly demo = DEMO || this.consulta.has('simular'); // en la demo pública el recorrido siempre es simulado
  private liberarGps: (() => void) | null = null;
  private parametrosPendientes = true;
  private ajustadoInicial = false;

  constructor() {
    this.liberarGps = this.gps.usar();
    if (!this.vozActiva()) document.addEventListener('pointerdown', this.despertarVoz, { once: true });

    afterNextRender(() => this.crearMapa());

    // Paradas y línea del día: se redibujan cuando cambia el plan o su estado
    effect(() => {
      const visitas = this.jornada.visitas();
      const elegida = this.seleccion();
      untracked(() => this.dibujarParadas(visitas, elegida));
    });

    // Cada lectura del GPS: punto azul + seguimiento
    effect(() => {
      const p = this.gps.posicion();
      if (p) untracked(() => this.alMoverme(p));
    });

    // Parámetros de la URL (?plan=3&ir=1), cuando ya hay visitas cargadas desde IndexedDB
    effect(() => {
      const hay = this.jornada.total() > 0;
      if (hay && this.parametrosPendientes) {
        this.parametrosPendientes = false;
        untracked(() => this.aplicarParametros());
      }
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('pointerdown', this.despertarVoz);
    this.pararDemo();
    this.gps.dejarDeSimular();
    speechSynthesis?.cancel();
    this.liberarGps?.();
    this.mapa?.remove();
    this.mapa = null;
  }

  // ---------------------------------------------------------------- creación
  private crearMapa(): void {
    // El trabajador que decodifica los mosaicos es un archivo aparte: angular.json lo copia a /maplibre/
    setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href); // relativa al base href: sirve también si la app vive en una subcarpeta (demo)
    const mapa = new MapaGL({
      container: this.lienzo().nativeElement,
      style: ESTILO,
      center: ll(-2.17, -79.92),
      zoom: 11,
      maxPitch: 70,
      attributionControl: { compact: true },
    });
    // Si la persona mueve el mapa con el dedo, la cámara deja de seguirla hasta que toque «centrar»
    mapa.on('dragstart', () => (this.seguir = false));
    mapa.on('click', () => {
      if (!this.seguimiento()) this.elegir(null);
    });
    mapa.on('load', () => {
      // Capas propias encima del estilo: ruta del día (punteada), guía (borde blanco + línea rubí) y precisión del GPS.
      mapa.addSource('dia', { type: 'geojson', data: vacia() });
      mapa.addLayer({ id: 'dia', type: 'line', source: 'dia', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#141012', 'line-width': 3, 'line-opacity': 0.45, 'line-dasharray': [0.3, 3] } });
      mapa.addSource('guia', { type: 'geojson', data: vacia() });
      mapa.addLayer({ id: 'guia-borde', type: 'line', source: 'guia', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 11, 'line-opacity': 0.95 } });
      mapa.addLayer({ id: 'guia', type: 'line', source: 'guia', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#d91b24', 'line-width': 6 } });
      mapa.addSource('precision', { type: 'geojson', data: circulo(0, 0, 0) });
      mapa.addLayer({ id: 'precision', type: 'fill', source: 'precision', paint: { 'fill-color': '#2563eb', 'fill-opacity': 0.1 } });
      this.estiloListo = true;
      this.pintarLineas();
      const p = this.gps.posicion();
      if (p) this.alMoverme(p);
    });
    if (this.vista3d()) mapa.jumpTo({ pitch: INCLINACION_3D, bearing: ROTACION_3D });
    this.mapa = mapa;
    this.dibujarParadas(this.jornada.visitas(), this.seleccion());
  }

  private pintarLineas(): void {
    const m = this.mapa;
    if (!m || !this.estiloListo) return;
    const linea = (coords: Par[]): GeoLinea => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
    (m.getSource('dia') as GeoJSONSource).setData(linea(this.trazoDia));
    (m.getSource('guia') as GeoJSONSource).setData(linea(this.trazoGuia));
    // Si no hubo servicio de rutas la línea es recta y se dibuja punteada
    m.setPaintProperty('guia', 'line-dasharray', this.guiaPorCalles ? [1, 0] : [0.2, 2.2]);
  }

  /** Encuadra la cámara en un conjunto de puntos (lat, lng). */
  private encuadrar(puntos: Par[], padding: number | { top: number; bottom: number; left: number; right: number }, maxZoom: number): void {
    if (!this.mapa || !puntos.length) return;
    const b = new LngLatBounds(puntos[0], puntos[0]);
    for (const p of puntos) b.extend(p);
    this.mapa.fitBounds(b, { padding, maxZoom, duration: 700 });
  }

  private aplicarParametros(): void {
    const id = Number(this.consulta.get('plan'));
    const visita = id ? this.jornada.visita(id) : undefined;
    if (!visita) return;
    this.elegir(visita);
    if (this.consulta.get('ir') && visita.accion) this.iniciar(visita);
  }

  // ---------------------------------------------------------------- paradas
  private dibujarParadas(visitas: Visita[], elegida: number | null): void {
    const mapa = this.mapa;
    if (!mapa) return;
    const vivos = new Set(visitas.map((v) => v.plan.planId));
    for (const [id, pin] of this.pines) {
      if (!vivos.has(id)) {
        pin.marcador.remove();
        this.pines.delete(id);
      }
    }
    visitas.forEach((v, i) => {
      const html = `<div class="pin ${elegida === v.plan.planId ? 'elegido' : ''}" style="--c:${COLORES[v.estado] ?? '#504141'}"><span>${v.estado === 'REALIZADA' ? '✓' : i + 1}</span></div>`;
      const existente = this.pines.get(v.plan.planId);
      if (existente) {
        existente.el.innerHTML = html;
      } else {
        const el = document.createElement('div');
        el.className = 'pin-marcador';
        el.title = v.plan.nombre;
        el.innerHTML = html;
        el.addEventListener('click', (e) => {
          e.stopPropagation(); // que no llegue al mapa (donde un clic vacío deselecciona)
          const actual = this.jornada.visita(v.plan.planId);
          if (actual && !this.seguimiento()) this.elegir(actual);
        });
        const marcador = new Marker({ element: el, anchor: 'bottom' }).setLngLat(ll(v.plan.latitud, v.plan.longitud)).addTo(mapa);
        this.pines.set(v.plan.planId, { marcador, el });
      }
    });

    // La «ruta del día»: línea punteada que une las paradas en orden
    this.trazoDia = visitas.length > 1 ? visitas.map((v) => ll(v.plan.latitud, v.plan.longitud)) : [];
    this.pintarLineas();
    if (!this.ajustadoInicial && visitas.length) {
      this.ajustadoInicial = true;
      this.encuadrar(visitas.map((v) => ll(v.plan.latitud, v.plan.longitud)), 60, 16);
    }
  }

  protected elegir(v: Visita | null): void {
    this.seleccion.set(v?.plan.planId ?? null);
    if (v && this.mapa && !this.seguimiento()) {
      this.mapa.flyTo({ center: ll(v.plan.latitud, v.plan.longitud), zoom: Math.max(this.mapa.getZoom(), 15), duration: 600 });
    }
  }

  // ---------------------------------------------------------------- vista 3D
  protected alternar3d(): void {
    const activa = !this.vista3d();
    this.vista3d.set(activa);
    localStorage.setItem(CLAVE_3D, activa ? 'si' : 'no');
    const m = this.mapa;
    if (!m) return;
    if (activa) {
      m.easeTo({ pitch: INCLINACION_3D, bearing: this.seguimiento() ? this.rumbo : ROTACION_3D, zoom: Math.max(m.getZoom(), 16), duration: 800 });
    } else {
      m.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    }
  }

  // ---------------------------------------------------------------- seguimiento (tipo Uber)
  protected iniciar(v: Visita): void {
    this.seleccion.set(v.plan.planId);
    this.llegaste.set(false);
    this.restante.set(null);
    this.seguir = true;
    this.maniobra.set(null);
    this.segundosRestantes.set(null);
    this.anunciados.clear();
    this.avisoOculto.set(false);
    this.indiceRuta = 0;
    this.seguimiento.set({ planId: v.plan.planId, ruta: null, calculando: false });
    if (this.demo) {
      // Demo: la persona «está» a ~1,5 km al suroeste de la parada y el recorrido se simula siguiendo la ruta calculada.
      this.gps.inyectar(v.plan.latitud - 0.0095, v.plan.longitud - 0.0095);
    } else {
      this.gps.reintentar();
    }
    const yo = this.gps.posicion();
    if (yo) void this.calcularRuta(yo);
    else this.avisos.ok('Buscando tu ubicación…');
  }

  protected terminar(): void {
    // Cancelar a mitad de camino es un toque fácil de hacer sin querer: se confirma (salvo que ya llegó).
    if (!this.llegaste() && this.restante() !== null && !confirm('¿Cancelar la ruta?')) return;
    this.pararDemo();
    this.gps.dejarDeSimular();
    speechSynthesis?.cancel();
    this.maniobra.set(null);
    this.segundosRestantes.set(null);
    this.seguimiento.set(null);
    this.llegaste.set(false);
    this.restante.set(null);
    this.trazoGuia = [];
    this.pintarLineas();
    const paradas = this.jornada.visitas().map((v) => ll(v.plan.latitud, v.plan.longitud));
    if (paradas.length && this.mapa) {
      this.encuadrar(paradas, 60, 16);
      if (this.vista3d()) this.mapa.easeTo({ bearing: ROTACION_3D, duration: 700 });
    }
  }

  private async calcularRuta(yo: Punto): Promise<void> {
    const s = this.seguimiento();
    const destino = s ? this.jornada.visita(s.planId) : undefined;
    if (!s || !destino || s.calculando) return;
    this.ultimoCalculo = Date.now();
    this.seguimiento.set({ ...s, calculando: true });
    const ruta = await this.rutas.calcular(yo, { lat: destino.plan.latitud, lng: destino.plan.longitud });
    const ahora = this.seguimiento();
    if (!ahora || ahora.planId !== s.planId) return; // se canceló o se cambió de destino mientras se calculaba
    this.seguimiento.set({ ...ahora, ruta, calculando: false });
    this.restante.set(ruta.metros);
    this.segundosRestantes.set(ruta.segundos);
    this.indiceRuta = 0;
    this.dibujarGuia(ruta);
    if (this.demo && ruta.guia && !this.temporizadorDemo) this.empezarDemo(ruta.guia.coords);
    // En 3D la cámara ya sigue a la persona (alMoverme); en plano se encuadra toda la ruta
    if (this.seguir && this.mapa && !this.vista3d()) {
      this.encuadrar(ruta.puntos.map((p) => ll(p.lat, p.lng)), { top: 220, bottom: 330, left: 50, right: 50 }, 17);
    }
  }

  private dibujarGuia(ruta: RutaCalculada): void {
    this.trazoGuia = ruta.puntos.map((p) => ll(p.lat, p.lng));
    this.guiaPorCalles = ruta.porCalles;
    this.pintarLineas();
  }

  /** Llega una lectura nueva del GPS. */
  private alMoverme(p: { lat: number; lng: number; precision: number }): void {
    const mapa = this.mapa;
    if (mapa) {
      const centro = ll(p.lat, p.lng);
      if (this.pinYo) {
        this.pinYo.setLngLat(centro);
      } else {
        const el = document.createElement('div');
        el.className = 'yo';
        this.pinYo = new Marker({ element: el, anchor: 'center' }).setLngLat(centro).addTo(mapa);
      }
      if (this.estiloListo) (mapa.getSource('precision') as GeoJSONSource).setData(circulo(p.lat, p.lng, p.precision));
    }

    const s = this.seguimiento();
    if (!s) return;
    const destino = this.jornada.visita(s.planId);
    if (!destino) return;
    const directa = distanciaMetros(p, { lat: destino.plan.latitud, lng: destino.plan.longitud });

    // Llegada: la distancia directa ya está dentro del margen. El panel pasa a «Llegaste» (el servidor la vuelve a medir al marcar).
    if (directa <= MARGEN_METROS && !this.llegaste()) {
      this.llegaste.set(true);
      navigator.vibrate?.([120, 60, 120]);
    } else if (directa > MARGEN_METROS + 40 && this.llegaste()) {
      this.llegaste.set(false); // histéresis de 40 m: el GPS «salta» y no queremos que el panel parpadee
    }

    if (s.ruta) {
      const guia = s.ruta.guia;
      let restante: number;
      let desvio: number;
      if (guia) {
        // Con maniobras: se proyecta sobre el tramo exacto (más preciso que el vértice más cercano) y se sabe qué viene.
        const pr = proyectarEnRuta(guia.coords, guia.acum, [p.lat, p.lng], this.indiceRuta);
        this.indiceRuta = pr.indice;
        this.rumbo = rumboEntre(guia.coords[pr.indice], guia.coords[Math.min(pr.indice + 4, guia.coords.length - 1)]);
        const avance = pr.avance * guia.escala;
        restante = Math.max(0, guia.distancia - avance);
        desvio = pr.desviacion;
        this.segundosRestantes.set(guia.duracion * (restante / (guia.distancia || 1)));
        const { paso, metros } = siguientePaso(guia, avance);
        const t = textoPaso(paso);
        this.maniobra.set({ icono: t.icono, texto: t.texto, distancia: formatoDistancia(metros) });
        if (!this.llegaste()) this.anunciar(paso.inicio, t.texto, metros);
      } else {
        ({ restante, desvio } = metrosRestantes(s.ruta.puntos, p));
        this.maniobra.set(null);
        this.segundosRestantes.set(s.ruta.segundos * Math.min(1, restante / (s.ruta.metros || 1)));
      }
      this.restante.set(Math.max(restante, directa)); // por calles nunca es menos que la línea recta
      const ahora = Date.now();
      const seSalio = desvio > DESVIO_RECALCULAR_M && ahora - this.ultimoCalculo > 15_000;
      const reintentarCalles = !s.ruta.porCalles && ahora - this.ultimoCalculo > 30_000; // volvió la red: se intenta de nuevo
      if ((seSalio || reintentarCalles) && !this.llegaste() && !this.demo) void this.calcularRuta(p);
    } else {
      this.restante.set(directa);
      if (!s.calculando) void this.calcularRuta(p);
    }

    if (this.seguir && mapa && !this.llegaste()) {
      if (this.vista3d()) {
        // Cámara de navegación: inclinada y girada hacia donde avanzas. La persona queda en el centro: más abajo la taparía el panel.
        mapa.easeTo({
          center: ll(p.lat, p.lng), bearing: this.rumbo, pitch: INCLINACION_3D, zoom: Math.max(mapa.getZoom(), 16.5),
          duration: 800, essential: true,
        });
      } else {
        mapa.easeTo({ center: ll(p.lat, p.lng), duration: 800 });
      }
    }
  }

  protected reintentarUbicacion(): void {
    this.avisoOculto.set(false);
    this.gps.reintentar(); // si el permiso ya se activó, responde; si no, el aviso vuelve a salir
  }

  protected ocultarAviso(): void {
    this.avisoOculto.set(true);
  }

  // ---------------------------------------------------------------- voz
  protected cambiarVoz(): void {
    const nueva = !this.voz();
    this.voz.set(nueva);
    localStorage.setItem(CLAVE_VOZ, nueva ? 'si' : 'no');
    if (!nueva) speechSynthesis?.cancel();
    else this.hablar('Voz activada');
  }

  private hablar(texto: string): void {
    if (!this.voz() || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'es-EC';
    speechSynthesis.speak(u);
  }

  /**
   * Avisa cada maniobra a 350, 120 y 30 m, una sola vez por aviso. Si la primera lectura llega ya a 100 m, se dice
   * solo el aviso que toca (el de 120) y los más lejanos se dan por hechos: no se repite uno detrás de otro.
   */
  private anunciar(inicioPaso: number, texto: string, metros: number): void {
    const umbral = [...AVISOS_VOZ_M].reverse().find((u) => metros <= u); // el menor umbral que ya se cruzó
    if (umbral === undefined) return;
    const clave = `${Math.round(inicioPaso)}:${umbral}`;
    if (this.anunciados.has(clave)) return;
    for (const u of AVISOS_VOZ_M) if (u >= umbral) this.anunciados.add(`${Math.round(inicioPaso)}:${u}`);
    this.hablar(umbral <= 30 ? texto : `En ${hablado(formatoDistancia(metros))}, ${texto.charAt(0).toLowerCase()}${texto.slice(1)}`);
  }

  protected abrirEnGoogleMaps(v: Visita): void {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${v.plan.latitud},${v.plan.longitud}&travelmode=driving`;
    window.open(url, '_blank', 'noopener');
  }

  // ---------------------------------------------------------------- demo (?simular)
  /** Recorre la ruta calculada, un punto cada 0,7 s (~25 m por punto), como si el GPS lo estuviera dando. */
  private empezarDemo(coords: [number, number][]): void {
    const trayecto = trayectoSimulado(coords, 25);
    let i = 0;
    this.temporizadorDemo = setInterval(() => {
      if (i >= trayecto.length) return this.pararDemo();
      const [lat, lng] = trayecto[i++];
      this.gps.inyectar(lat, lng);
    }, 700);
  }

  private pararDemo(): void {
    if (this.temporizadorDemo) clearInterval(this.temporizadorDemo);
    this.temporizadorDemo = null;
  }

  protected centrarEnMi(): void {
    const p = this.gps.posicion();
    if (!p || !this.mapa) {
      this.gps.reintentar();
      this.avisos.error(this.gps.estado() === 'denegado' ? 'Activa el permiso de ubicación del navegador' : 'Buscando tu ubicación…');
      return;
    }
    this.seguir = true;
    this.mapa.flyTo({ center: ll(p.lat, p.lng), zoom: Math.max(this.mapa.getZoom(), 16), duration: 600 });
  }

  protected distanciaDirecta(v: Visita): number | null {
    const p = this.gps.posicion();
    return p ? distanciaMetros(p, { lat: v.plan.latitud, lng: v.plan.longitud }) : null;
  }

  protected marcar(v: Visita): void {
    void this.router.navigate(['/app/marcar', v.plan.planId]);
  }
}
