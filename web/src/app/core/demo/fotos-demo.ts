// Fotos de EJEMPLO para la demo: la fachada de una casa con la furgoneta del técnico, dibujada con canvas (no hay fotos reales de ningún domicilio).
// Se usan en las marcaciones sembradas y en el botón «Usar foto de ejemplo» de la pantalla de marcar, para que se pueda
// probar el flujo completo desde un computador sin cámara.

const PAREDES = ['#efe2c8', '#d7e6d2', '#d9e2ef', '#f0d6c8'];

export async function fotoDeEjemplo(nombreDomicilio: string): Promise<Blob> {
  const W = 640, H = 480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  let semilla = [...nombreDomicilio].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const azar = () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pared = PAREDES[semilla % PAREDES.length];

  // cielo, césped y vereda
  const cielo = g.createLinearGradient(0, 0, 0, H * 0.6);
  cielo.addColorStop(0, '#9fd3f5');
  cielo.addColorStop(1, '#e6f4fb');
  g.fillStyle = cielo;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#7fae5a';
  g.fillRect(0, H * 0.74, W, H * 0.1);
  g.fillStyle = '#b9b2a6';
  g.fillRect(0, H * 0.84, W, H * 0.16);

  // casa: techo a dos aguas y fachada
  const x0 = 120, x1 = W - 120, yBase = H * 0.8, yTecho = 150;
  g.fillStyle = pared;
  g.fillRect(x0, yTecho, x1 - x0, yBase - yTecho);
  g.fillStyle = '#a4473a';
  g.beginPath();
  g.moveTo(x0 - 30, yTecho + 6);
  g.lineTo(W / 2, 60);
  g.lineTo(x1 + 30, yTecho + 6);
  g.closePath();
  g.fill();

  // ventanas con cortina y puerta
  for (const xv of [x0 + 30, x1 - 130]) {
    g.fillStyle = '#5b7f93';
    g.fillRect(xv, 200, 100, 80);
    g.fillStyle = '#fff';
    g.fillRect(xv + 47, 200, 6, 80);
    g.fillRect(xv, 237, 100, 6);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(xv + 6, 206, 18, 68);
  }
  g.fillStyle = '#6b4a32';
  g.fillRect(W / 2 - 38, 230, 76, yBase - 230);
  g.fillStyle = '#d9c38a';
  g.fillRect(W / 2 + 22, 300, 8, 8);

  // número de casa con el nombre del cliente
  g.fillStyle = '#2e2a26';
  g.fillRect(W / 2 - 150, 156, 300, 34);
  g.fillStyle = '#fff6df';
  g.font = 'bold 18px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(nombreDomicilio.split(' · ')[0].toUpperCase().slice(0, 30), W / 2, 174, 290);

  // la furgoneta del técnico y una caja de herramientas en la vereda
  const xf = 20 + azar() * 40;
  g.fillStyle = '#f4f4f4';
  g.fillRect(xf, yBase + 10, 150, 50);
  g.fillRect(xf + 110, yBase - 8, 40, 30);
  g.fillStyle = '#2d5fa8';
  g.fillRect(xf, yBase + 28, 150, 8);
  g.fillStyle = '#26323a';
  g.beginPath(); g.arc(xf + 32, yBase + 62, 12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(xf + 120, yBase + 62, 12, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c0392b';
  g.fillRect(W - 150, yBase + 24, 56, 30);
  g.fillStyle = '#7a1f16';
  g.fillRect(W - 134, yBase + 16, 24, 8);

  // marca de agua: que nadie la confunda con una foto real
  g.fillStyle = 'rgba(0,0,0,.55)';
  g.fillRect(0, H - 34, W, 34);
  g.fillStyle = '#fff';
  g.font = '600 16px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('Foto de ejemplo · Demo de SaiphField', 14, H - 17);
  g.textAlign = 'right';
  g.fillText(new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }), W - 14, H - 17);

  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('canvas'))), 'image/jpeg', 0.82));
}
