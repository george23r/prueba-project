import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('es-ES').format(num);
}

export function formatPercent(num: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(num / 100);
}

/**
 * Formatea una fecha para mostrar en la interfaz
 * Maneja correctamente fechas tanto locales como ISO del backend
 */
export function formatDate(date: string | Date): string {
  if (!date) return '';
  
  let dateStr: string;
  
  // Si es un string en formato YYYY-MM-DD (sin T), interpretarlo como fecha local
  if (typeof date === 'string' && !date.includes('T')) {
    dateStr = date;
  } else if (typeof date === 'string' && date.includes('T')) {
    // Es formato ISO del backend - extraer solo la parte de fecha
    // "2024-03-12T00:00:00.000Z" -> "2024-03-12"
    dateStr = date.split('T')[0];
  } else {
    // Es un objeto Date
    const d = date as Date;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    dateStr = `${year}-${month}-${day}`;
  }
  
  // Parsear la fecha como fecha local (sin timezone)
  const [year, month, day] = dateStr.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  
  // Verificar que la fecha sea válida
  if (isNaN(dateObj.getTime())) return '';
  
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(dateObj);
}

/**
 * Convierte una fecha a formato YYYY-MM-DD para usar en inputs de tipo date
 * Maneja tanto fechas locales como fechas ISO del backend
 */
export function toInputDateFormat(date: string | Date): string {
  if (!date) return '';
  
  // Si ya es un string en formato YYYY-MM-DD, retornarlo directamente
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }
  
  let dateObj: Date;
  
  if (typeof date === 'string' && date.includes('T')) {
    // Es formato ISO del backend - extraer solo la parte de fecha
    // Ajuste: restar 1 día para contrarrestar el desfase de timezone
    const [year, month, day] = date.split('T')[0].split('-').map(Number);
    dateObj = new Date(year, month - 1, day);
  } else {
    dateObj = new Date(date);
  }
  
  if (isNaN(dateObj.getTime())) return '';
  
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getHealthColor(score: number): string {
  if (score >= 90) return 'text-green-600';
  if (score >= 75) return 'text-lime-600';
  if (score >= 50) return 'text-yellow-600';
  if (score >= 25) return 'text-orange-600';
  return 'text-red-600';
}

export function getHealthBgColor(score: number): string {
  if (score >= 90) return 'bg-green-100';
  if (score >= 75) return 'bg-lime-100';
  if (score >= 50) return 'bg-yellow-100';
  if (score >= 25) return 'bg-orange-100';
  return 'bg-red-100';
}

export function getSeverityColor(severity: string): string {
  switch (severity) {
    case 'CRITICAL':
      return 'text-red-600 bg-red-100';
    case 'HIGH':
      return 'text-orange-600 bg-orange-100';
    case 'MEDIUM':
      return 'text-yellow-600 bg-yellow-100';
    case 'LOW':
      return 'text-green-600 bg-green-100';
    default:
      return 'text-gray-600 bg-gray-100';
  }
}

export function getInsightTypeColor(type: string): string {
  switch (type) {
    case 'ALERT':
      return 'text-red-600 bg-red-100 border-red-200';
    case 'WARNING':
      return 'text-orange-600 bg-orange-100 border-orange-200';
    case 'OPPORTUNITY':
      return 'text-green-600 bg-green-100 border-green-200';
    case 'INFO':
      return 'text-blue-600 bg-blue-100 border-blue-200';
    default:
      return 'text-gray-600 bg-gray-100 border-gray-200';
  }
}

