'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import {
  Brain, BarChart3, TrendingUp, DollarSign, ShoppingCart,
  AlertTriangle, Package, Settings, LogOut, Menu, X, Lightbulb, Boxes, Receipt, Building2
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

function riskClasses(level: RiskLevel) {
  if (level === 'CRITICAL') return 'bg-red-100 text-red-700 border-red-200';
  if (level === 'HIGH') return 'bg-orange-100 text-orange-700 border-orange-200';
  if (level === 'MEDIUM') return 'bg-yellow-100 text-yellow-700 border-yellow-200';
  return 'bg-green-100 text-green-700 border-green-200';
}

export default function RecommendationsPage() {
  const router = useRouter();
  const { user, token, isHydrated, logout } = useAuthStore();
  const isAuthenticated = !!(user && token);

  const {
    currentCompany,
    companies,
    setCompanies,
    setCurrentCompany,
  } = useCompanyStore();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'inventory' | 'expenses'>('inventory');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [inventoryData, setInventoryData] = useState<any>(null);
  const [expenseData, setExpenseData] = useState<any>(null);

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    loadCompanies();
  }, [isHydrated, isAuthenticated, router]);

  useEffect(() => {
    if (currentCompany) {
      loadRecommendations(currentCompany.id);
    }
  }, [currentCompany]);

  const loadCompanies = async () => {
    try {
      const { companies } = await api.getCompanies();
      setCompanies(companies);
      if (companies.length > 0 && !currentCompany) {
        setCurrentCompany(companies[0]);
      }
    } catch (error: any) {
      setErrorMsg(error?.message || 'No se pudieron cargar las empresas');
    }
  };

  const loadRecommendations = async (companyId: string) => {
    try {
      setLoading(true);
      setErrorMsg('');

      const [inventory, expenses] = await Promise.all([
        api.getInventoryRecommendations(companyId),
        api.getExpenseRecommendations(companyId),
      ]);

      setInventoryData(inventory);
      setExpenseData(expenses);
    } catch (error: any) {
      setErrorMsg(error?.message || 'No se pudieron cargar las recomendaciones');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    { id: 'admin', label: 'Admin', icon: Building2, href: '/admin/companies', roles: ['ADMIN'] },
    { id: 'overview', label: 'Resumen', icon: BarChart3, href: '/dashboard' },
    { id: 'products', label: 'Inventario', icon: Package, href: '/products' },
    { id: 'sales', label: 'Ventas', icon: ShoppingCart, href: '/sales' },
    { id: 'expenses', label: 'Gastos', icon: DollarSign, href: '/expenses' },
    { id: 'analytics', label: 'Analisis', icon: TrendingUp, href: '/analytics' },
    { id: 'predictions', label: 'Predicciones', icon: Brain, href: '/predictions' },
    { id: 'recommendations', label: 'Recomendaciones', icon: Lightbulb, href: '/recommendations' },
    { id: 'risks', label: 'Riesgos', icon: AlertTriangle, href: '/risks' },
  ];

  const filteredNavItems = navItems.filter(item => {
    if (!(item as any).roles) return true;
    return (item as any).roles.includes(user?.role || '');
  });

  const inventorySummary = useMemo(() => inventoryData?.summary || { critical: 0, high: 0, medium: 0, low: 0 }, [inventoryData]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  if (!currentCompany && !loading) {
    if (user?.role === 'ADMIN') {
      if (typeof window !== 'undefined') {
        router.push('/admin/companies');
      }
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
          <Link href="/companies/new" className="bg-primary text-white px-6 py-2 rounded-lg">Crear empresa</Link>
        </div>
      </div>
    );
  }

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
                item.id === 'recommendations' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
        <header className="bg-white border-b border-gray-200 p-4">
          <h1 className="text-xl font-bold text-gray-900">Recomendaciones Inteligentes</h1>
          <p className="text-sm text-gray-500">{currentCompany?.name}</p>
        </header>

        <div className="p-6 space-y-6">
          {errorMsg && (
            <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-700">{errorMsg}</div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-4 py-2 rounded-lg font-medium ${activeTab === 'inventory' ? 'bg-primary text-white' : 'bg-white border'}`}
            >
              <span className="inline-flex items-center gap-2"><Boxes size={16} /> Inventario</span>
            </button>
            <button
              onClick={() => setActiveTab('expenses')}
              className={`px-4 py-2 rounded-lg font-medium ${activeTab === 'expenses' ? 'bg-primary text-white' : 'bg-white border'}`}
            >
              <span className="inline-flex items-center gap-2"><Receipt size={16} /> Gastos</span>
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-60">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              {activeTab === 'inventory' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {(['critical', 'high', 'medium', 'low'] as const).map((k) => (
                      <div key={k} className="bg-white rounded-xl p-4 shadow-sm border">
                        <p className="text-sm text-gray-500 uppercase">{k}</p>
                        <p className="text-2xl font-bold">{inventorySummary[k]}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(inventoryData?.recommendations || []).map((r: any, idx: number) => (
                      <div key={idx} className={`rounded-xl p-4 border ${riskClasses(r.riskLevel as RiskLevel)}`}>
                        <p className="font-semibold">{r.productName}</p>
                        <p className="text-sm mt-1">{r.message}</p>
                        <div className="mt-3 text-sm space-y-1">
                          <p>Stock actual: <span className="font-medium">{r.currentStock}</span></p>
                          <p>Días de stock: <span className="font-medium">{r.daysOfStock}</span></p>
                          <p>Pedido recomendado: <span className="font-medium">{r.recommendedOrderQty}</span></p>
                          <p>Cuándo ordenar: <span className="font-medium">{r.recommendedOrderDate}</span></p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {(inventoryData?.recommendations || []).length === 0 && (
                    <div className="bg-white rounded-xl p-8 border text-center text-gray-500">
                      No hay recomendaciones de inventario por ahora.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'expenses' && (
                <div className="space-y-4">
                  <div className="bg-white rounded-xl p-4 border">
                    <p className="text-sm text-gray-500">Ratio de gastos / ingresos</p>
                    <p className="text-2xl font-bold">{expenseData?.expenseRatio ?? 0}%</p>
                  </div>

                  {(expenseData?.recommendations || []).map((r: any, idx: number) => (
                    <div key={idx} className="bg-white rounded-xl p-4 border">
                      <p className="font-semibold">{r.title}</p>
                      <p className="text-sm text-gray-600 mt-1">{r.message}</p>
                      <div className="mt-2 text-sm text-gray-700">
                        {typeof r.currentRatio === 'number' && <p>Ratio actual: {r.currentRatio}%</p>}
                        {typeof r.targetRatio === 'number' && <p>Ratio objetivo: {r.targetRatio}%</p>}
                        {typeof r.currentValue === 'number' && <p>Valor actual: {formatCurrency(r.currentValue, currentCompany?.currency || 'USD')}</p>}
                        {typeof r.averageValue === 'number' && <p>Promedio: {formatCurrency(r.averageValue, currentCompany?.currency || 'USD')}</p>}
                      </div>
                    </div>
                  ))}

                  {(expenseData?.recommendations || []).length === 0 && (
                    <div className="bg-white rounded-xl p-8 border text-center text-gray-500">
                      No hay recomendaciones de gastos por ahora.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
