/**
 * El tope de peso de lo que se sube a Cloudinary (fondos y logo), decision del
 * hospital (oct. 2026): 8 MB.
 *
 * Aparte de `cloudinary.ts` porque lo leen tambien las pantallas del navegador
 * (para avisar antes de subir), y ese archivo es solo de servidor.
 */
export const MAXIMO_MB_SUBIDA = 8
export const MAXIMO_BYTES_SUBIDA = MAXIMO_MB_SUBIDA * 1024 * 1024
