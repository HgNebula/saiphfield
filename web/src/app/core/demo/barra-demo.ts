import { Component, signal } from '@angular/core';
import { borrarDemo } from './base-demo';

/** Etiqueta fija de la DEMO: avisa que los datos son simulados y permite empezar de cero. */
@Component({
  selector: 'app-barra-demo',
  template: `
    <aside class="barra-demo" [class.abierta]="abierta()" aria-label="Demo">
      <button class="etiqueta" type="button" (click)="abierta.set(!abierta())" [attr.aria-expanded]="abierta()">DEMO</button>
      @if (abierta()) {
        <div class="detalle">
          <p>
            Todo corre en tu navegador: la API es un servidor simulado con <b>SQLite compilado a WebAssembly</b>.
            Tus cambios se guardan solo aquí.
          </p>
          <p class="usuarios">Panel: <code>coordinador</code> / <code>coordinador1234</code> · App: <code>tecnico_test</code> / <code>test1234</code></p>
          <div class="acciones">
            <button type="button" (click)="restablecer()">Restablecer demo</button>
            <a href="https://github.com/HgNebula/saiphfield" target="_blank" rel="noopener">Ver código</a>
          </div>
        </div>
      }
    </aside>
  `,
  styles: `
    .barra-demo { position: fixed; top: 10px; right: 10px; z-index: 2000; display: grid; justify-items: end; gap: 6px;
                  font: 600 12px/1.4 system-ui, sans-serif; }
    .etiqueta { border: 0; border-radius: 999px; padding: 4px 12px; cursor: pointer; letter-spacing: .08em;
                color: #fff; background: linear-gradient(135deg, #7b5cff, #e0569a); box-shadow: 0 4px 14px rgba(80, 40, 140, .35); }
    .detalle { width: min(320px, calc(100vw - 20px)); padding: 12px 14px; border-radius: 16px; color: #2b2233;
               background: rgba(255, 255, 255, .92); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
               box-shadow: 0 10px 30px rgba(30, 20, 50, .25); font-weight: 500; }
    .detalle p { margin: 0 0 8px; }
    .usuarios { font-size: 11px; color: #5c5266; }
    code { font-size: 11px; background: #f1ecf7; padding: 1px 4px; border-radius: 4px; }
    .acciones { display: flex; gap: 10px; align-items: center; }
    .acciones button { border: 0; border-radius: 10px; padding: 6px 10px; cursor: pointer; font: inherit; font-weight: 600;
                       color: #fff; background: #7b5cff; }
    .acciones a { color: #7b5cff; }
  `,
})
export class BarraDemo {
  protected readonly abierta = signal(false);

  constructor() {
    // ORI, la mascota guía (tutorial + preguntas frecuentes). Archivo aparte que se carga después: no retrasa la app.
    import('./ori-saiphfield').then((m) => m.iniciarOri()).catch((e) => console.warn('ORI no disponible', e));
  }

  protected async restablecer(): Promise<void> {
    await borrarDemo();
    localStorage.removeItem('saiphfield:ori'); // ORI vuelve a ofrecer el tutorial
    location.href = new URL('index.html', document.baseURI).href; // vuelve al inicio de la demo (respeta el base href de la subcarpeta)
  }
}
