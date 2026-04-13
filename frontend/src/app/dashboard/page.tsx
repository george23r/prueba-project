'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore, useDashboardStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency, getHealthColor, getHealthBgColor, getInsightTypeColor } from '@/lib/utils';
import { 
  Brain, BarChart3, TrendingUp, DollarSign, ShoppingCart, 
  AlertTriangle, Package, Settings, LogOut, Menu, X, RefreshCw,
  ArrowUpRight, ArrowDownRight, ChevronRight, Building2
} from 'lucide-react';
import { 
  AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts';

export default function DashboardPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);
  const { currentCompany, setCurrentCompany, companies, setCompanies } = useCompanyStore();
  const { summary, charts, alerts, setSummary, setCharts, setAlerts, isLoading, setLoading } = useDashboardStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    loadData();
  }, [isAuthenticated, router, isHydrated]);

  // Redirect admin without company to admin panel
  useEffect(() => {
    if (isHydrated && isAuthenticated && !currentCompany && user?.role === 'ADMIN') {
      router.push('/admin/companies');
    }
  }, [isHydrated, isAuthenticated, currentCompany, user?.role, router]);

  useEffect(() => {
    if (currentCompany) {
      loadDashboardData();
    }
  }, [currentCompany]);

  const loadData = async () => {
    try {
      const { companies } = await api.getCompanies();
      setCompanies(companies);
      if (companies.length > 0 && !currentCompany) {
        setCurrentCompany(companies[0]);
      }
    } catch (error) {
      console.error('Error loading companies:', error);
    }
  };

  const loadDashboardData = async () => {
    if (!currentCompany) return;
    setLoading(true);
    try {
      // Solo cargamos datos existentes - NO generamos alertas automáticamente
      // Las alertas se generan manualmente desde "Ejecutar Análisis" en analytics
      const [summaryData, chartsData, alertsData] = await Promise.all([
        api.getDashboardSummary(currentCompany.id),
        api.getDashboardCharts(currentCompany.id, 'month'),
        api.getDashboardAlerts(currentCompany.id),
      ]);
      setSummary(summaryData);
      setCharts(chartsData);
      setAlerts(alertsData);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  // Mostrar spinner mientras se hidrata el store
  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Si no está autenticado después de hydration, redirigir
  if (!isAuthenticated) {
    if (typeof window !== 'undefined') {
      router.push('/login');
    }
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!currentCompany) {
    if (user?.role === 'ADMIN') {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-4">No tienes empresas registradas</h2>
          <p className="text-gray-600 mb-4">Crea tu empresa para comenzar</p>
          <Link href="/companies/new" className="bg-primary text-white px-6 py-2 rounded-lg">
            Crear empresa
          </Link>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'admin', label: 'Admin', icon: Building2, href: '/admin/companies', roles: ['ADMIN'] },
    { id: 'overview', label: 'Resumen', icon: BarChart3, href: '/dashboard' },
    { id: 'products', label: 'Inventario', icon: Package, href: '/products' },
    { id: 'sales', label: 'Ventas', icon: ShoppingCart, href: '/sales' },
    { id: 'expenses', label: 'Gastos', icon: DollarSign, href: '/expenses' },
    { id: 'analytics', label: 'Analisis', icon: TrendingUp, href: '/analytics' },
    { id: 'predictions', label: 'Predicciones', icon: Brain, href: '/predictions' },
    { id: 'risks', label: 'Riesgos', icon: AlertTriangle, href: '/risks' },
  ];

  // Filter nav items based on user role
  const filteredNavItems = navItems.filter(item => {
    if (!item.roles) return true;
    return item.roles.includes(user?.role || '');
  });

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white border-r border-gray-200 transition-all duration-300 fixed h-full z-40`}>
        <div className="p-4 flex items-center justify-between border-b">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            {sidebarOpen && <span className="font-bold text-gray-900">SmartBiz</span>}
          </div>
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-gray-100 rounded-lg">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="p-4 space-y-2">
          {filteredNavItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg ${
                item.id === 'overview' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <item.icon size={20} />
              {sidebarOpen && <span>{item.label}</span>}
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 w-full p-4 border-t">
          <Link href="/settings" className="flex items-center gap-3 px-4 py-3 rounded-lg text-gray-600 hover:bg-gray-100">
            <Settings size={20} />
            {sidebarOpen && <span>Configuracion</span>}
          </Link>
          <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 w-full">
            <LogOut size={20} />
            {sidebarOpen && <span>Cerrar sesion</span>}
          </button>
        </div>
      </aside>

      <main className={`flex-1 ${sidebarOpen ? 'ml-64' : 'ml-20'} transition-all duration-300`}>
        <header className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-500">{currentCompany.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={loadDashboardData} disabled={isLoading} className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50">
              <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-primary font-semibold">{user?.name?.charAt(0).toUpperCase()}</span>
            </div>
          </div>
        </header>

        <div className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-green-100 rounded-lg"><DollarSign className="w-6 h-6 text-green-600" /></div>
                    <span className={`flex items-center text-sm ${summary?.sales?.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary?.sales?.growth >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                      {Math.abs(summary?.sales?.growth || 0)}%
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">Ventas del mes</p>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(summary?.sales?.currentMonthRevenue || 0, currentCompany.currency)}</p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-red-100 rounded-lg"><AlertTriangle className="w-6 h-6 text-red-600" /></div>
                  </div>
                  <p className="text-sm text-gray-500">Gastos del mes</p>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(summary?.expenses?.currentMonthExpenses || 0, currentCompany.currency)}</p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-blue-100 rounded-lg"><TrendingUp className="w-6 h-6 text-blue-600" /></div>
                  </div>
                  <p className="text-sm text-gray-500">Ganancia del mes</p>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(summary?.profit?.currentMonthProfit || 0, currentCompany.currency)}</p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-lg ${getHealthBgColor(summary?.healthScore || 0)}`}><Package className={`w-6 h-6 ${getHealthColor(summary?.healthScore || 0)}`} /></div>
                  </div>
                  <p className="text-sm text-gray-500">Salud del negocio</p>
                  <p className={`text-2xl font-bold ${getHealthColor(summary?.healthScore || 0)}`}>{summary?.healthScore || 0}%</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Ventas y Gastos</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={charts}>
                      <defs>
                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
                      <YAxis stroke="#9ca3af" fontSize={12} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }} formatter={(value: number) => formatCurrency(value, currentCompany.currency)} />
                      <Area type="monotone" dataKey="sales" stroke="#3b82f6" fillOpacity={1} fill="url(#colorSales)" name="Ventas" />
                      <Area type="monotone" dataKey="expenses" stroke="#ef4444" fillOpacity={1} fill="url(#colorExpenses)" name="Gastos" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Alertas</h3>
                  <div className="space-y-3">
                    {alerts && alerts.length > 0 ? (
                      alerts.slice(0, 5).map((alert: any, index: number) => (
                        <div key={index} className={`p-4 rounded-lg border ${
                          alert.severity === 'CRITICAL' ? 'bg-red-100 text-red-700 border-red-200' :
                          alert.severity === 'HIGH' ? 'bg-orange-100 text-orange-700 border-orange-200' :
                          alert.severity === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                          'bg-green-100 text-green-700 border-green-200'
                        }`}>
                          <p className="font-medium text-sm">{alert.title}</p>
                          <p className="text-xs mt-1 opacity-80">{alert.message}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 text-sm">No hay alertas activas</p>
                    )}
                  </div>
                  <Link href="/analytics?tab=alerts" className="block mt-4 text-primary text-sm font-medium">
                    Ver todas las alertas <ChevronRight className="inline" size={16} />
                  </Link>
                </div>
              </div>

              {summary?.recentInsights && summary.recentInsights.length > 0 && (
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Insights Recientes</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {summary.recentInsights.map((insight: any, index: number) => (
                      <div key={index} className={`p-4 rounded-lg border ${getInsightTypeColor(insight.type)}`}>
                        <div className="flex items-start gap-3">
                          {insight.type === 'WARNING' && <AlertTriangle className="w-5 h-5 text-orange-600" />}
                          {insight.type === 'OPPORTUNITY' && <TrendingUp className="w-5 h-5 text-green-600" />}
                          {insight.type === 'ALERT' && <AlertTriangle className="w-5 h-5 text-red-600" />}
                          {insight.type === 'INFO' && <BarChart3 className="w-5 h-5 text-blue-600" />}
                          <div>
                            <p className="font-medium text-sm">{insight.title}</p>
                            <p className="text-xs mt-1 opacity-80">{insight.message}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

