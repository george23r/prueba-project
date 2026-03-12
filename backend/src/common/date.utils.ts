/**
 * Utilitarios para manejo de fechas
 * Resuelve el problema de desfase de timezone entre frontend y backend
 */

/**
 * Convierte una fecha en formato ISO (YYYY-MM-DD) a Date de JavaScript
 * interpretándola como fecha local y no UTC
 * @param dateString - Fecha en formato YYYY-MM-DD
 * @returns Date en hora local
 */
export function parseLocalDate(dateString: string | Date): Date {
  if (!dateString) return new Date();
  
  // Si ya es un objeto Date, retornarlo
  if (dateString instanceof Date) return dateString;
  
  // Si es un string ISO con hora (contiene T), parsear normalmente
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  // Si es formato YYYY-MM-DD, crear fecha en hora local
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Convierte un objeto Date a string en formato YYYY-MM-DD
 * usando la fecha local
 * @param date - Objeto Date
 * @returns String en formato YYYY-MM-DD
 */
export function toLocalDateString(date: Date): string {
  if (!date) return '';
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
}

/**
 * Crea un objeto Date para el inicio del día en hora local
 * @param dateString - Fecha en formato YYYY-MM-DD (opcional)
 * @returns Date representando el inicio del día en hora local
 */
export function startOfDay(dateString?: string): Date {
  if (dateString) {
    return parseLocalDate(dateString);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Crea un objeto Date para el fin del día en hora local
 * @param dateString - Fecha en formato YYYY-MM-DD (opcional)
 * @returns Date representando el fin del día en hora local
 */
export function endOfDay(dateString?: string): Date {
  if (dateString) {
    const date = parseLocalDate(dateString);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
}

