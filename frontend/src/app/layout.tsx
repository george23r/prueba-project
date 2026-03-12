import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SmartBiz - Tu Cerebro Financiero',
  description: 'Plataforma SaaS de inteligencia empresarial con IA para análisis de ventas, predicción de demanda y optimización de inventario.',
  keywords: ['business intelligence', 'sales analytics', 'AI', 'SaaS', 'predictive analytics'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

