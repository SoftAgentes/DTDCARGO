import { notFound } from "next/navigation";

/** Ruta desconocida: mantiene 404 de Next y los guards del layout autenticado. */
export default function RutaNoDisponible() {
  notFound();
}
