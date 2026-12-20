import { Injectable, signal } from '@angular/core';

export interface Aviso {
  id: number;
  tipo: 'ok' | 'error';
  texto: string;
}

/** Mensajes breves («Guardado», «Ese punto ya está asignado…») que se muestran un momento y desaparecen. */
@Injectable({ providedIn: 'root' })
export class Avisos {
  private contador = 0;
  readonly lista = signal<Aviso[]>([]);

  ok = (texto: string) => this.mostrar('ok', texto);
  error = (texto: string) => this.mostrar('error', texto);

  private mostrar(tipo: Aviso['tipo'], texto: string): void {
    const aviso = { id: ++this.contador, tipo, texto };
    this.lista.update((lista) => [...lista, aviso]);
    setTimeout(() => this.lista.update((lista) => lista.filter((a) => a.id !== aviso.id)), 4500);
  }
}
