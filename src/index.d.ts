/** Datos del contribuyente devueltos por la API de TuRuc. */
export interface Contribuyente {
  doc: number;
  razonSocial: string;
  dv: number;
  ruc: string;
}

/** Busca contribuyentes. El offset representa la página de resultados (por defecto, 0). */
export function getContribuyenteBySearch(search: string, offset?: number): Promise<Contribuyente[]>;

/** Obtiene un contribuyente por su RUC completo o CI. */
export function getContribuyenteByRucOrCI(ruc: string): Promise<Contribuyente>;
