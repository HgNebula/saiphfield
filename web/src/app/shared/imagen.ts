// Riesgo 2: una foto de cámara pesa varios MB y una cola de fotos llena el almacenamiento (y dispara el riesgo 1).
// Se reduce a un lado máximo de 1280 px y JPEG calidad 0,72: ~150-300 KB, de sobra para que el coordinador decida.

const LADO_MAXIMO = 1280;
const CALIDAD = 0.72;

/** Calcula el tamaño final conservando la proporción y SIN agrandar. */
export function tamanoReducido(ancho: number, alto: number, maximo = LADO_MAXIMO): { ancho: number; alto: number } {
  const escala = Math.min(1, maximo / Math.max(ancho, alto));
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
}

export async function comprimirFoto(archivo: Blob): Promise<Blob> {
  // `imageOrientation: 'from-image'` respeta la rotación EXIF (fotos de celular tomadas en vertical).
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  try {
    const { ancho, alto } = tamanoReducido(imagen.width, imagen.height);
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    lienzo.getContext('2d')!.drawImage(imagen, 0, 0, ancho, alto);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', CALIDAD));
    if (!blob) throw new Error('No se pudo procesar la foto');
    return blob;
  } finally {
    imagen.close();
  }
}
