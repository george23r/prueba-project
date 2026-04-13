'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import {
  Brain, BarChart3, TrendingUp, DollarSign, ShoppingCart,
  AlertTriangle, Package, Settings, LogOut, Menu, X, Save, UserCircle, Building2
} from 'lucide-react';

export default function SettingsPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated: authHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);

  const {
    currentCompany,
    companies,
    setCompanies,
    setCurrentCompany,
    updateCompany,
    isHydrated: companyHydrated,
  } = useCompanyStore();

  const isHydrated = authHydrated && companyHydrated;

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [companyForm, setCompanyForm] = useState({
    name: '',
    industry: 'OTHER',
    size: 'SMALL',
    currency: 'USD',
    country: '',
  });

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    loadData();
  }, [isHydrated, isAuthenticated, router]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const { companies } = await api.getCompanies();
      setCompanies(companies);

      const selected = currentCompany || companies[0] || null;
      if (selected && !currentCompany) {
        setCurrentCompany(selected);
      }

      if (selected) {
        setCompanyForm({
          name: selected.name || '',
          industry: selected.industry || 'OTHER',
          size: selected.size || 'SMALL',
          currency: selected.currency || 'USD',
          country: selected.country || '',
        });
      }
    } catch (error: any) {
      setErrorMsg(error?.message || 'No se pudo cargar la configuración');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const handleCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCompany) return;

    setIsSavingCompany(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await api.updateCompany(currentCompany.id, companyForm);
      const updated = res.company;
      updateCompany(currentCompany.id, updated);
      setCurrentCompany(updated);
      setSuccessMsg('Configuración de empresa actualizada correctamente.');
    } catch (error: any) {
      setErrorMsg(error?.message || 'Error al actualizar la empresa');
    } finally {
      setIsSavingCompany(false);
    }
  };

  const navItems = [
    { id: 'admin', label: 'Admin', icon: Building2, href: '/admin/companies', roles: ['ADMIN'] },
    { id: 'overview', label: 'Resumen', icon: BarChart3, href: '/dashboard' },
    { id: 'products', label: 'Inventario', icon: Package, href: '/products' },
    { id: 'sales', label: 'Ventas', icon: ShoppingCart, href: '/sales' },
    { id: 'expenses', label: 'Gastos', icon: DollarSign, href: '/expenses' },
    { id: 'analytics', label: 'Analisis', icon: TrendingUp, href: '/analytics' },
    { id: 'predictions', label: 'Predicciones', icon: Brain, href: '/predictions' },
    { id: 'recommendations', label: 'Recomendaciones', icon: Brain, href: '/recommendations' },
    { id: 'risks', label: 'Riesgos', icon: AlertTriangle, href: '/risks' },
  ];

  const filteredNavItems = navItems.filter(item => {
    if (!(item as any).roles) return true;
    return (item as any).roles.includes(user?.role || '');
  });

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (!currentCompany && !isLoading) {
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
          <Link href="/companies/new" className="bg-primary text-white px-6 py-2 rounded-lg">
            Crear empresa
          </Link>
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
              className="flex items-center gap-3 px-4 py-3 rounded-lg text-gray-600 hover:bg-gray-100"
            >
              <item.icon size={20} />
              {sidebarOpen && <span>{item.label}</span>}
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 w-full p-4 border-t">
          <Link href="/settings" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary/10 text-primary">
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
            <h1 className="text-xl font-bold text-gray-900">Configuración</h1>
            <p className="text-sm text-gray-500">{currentCompany?.name || 'Empresa'}</p>
          </div>
          <Link href="/settings/profile" className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90">
            Ver Perfil
          </Link>
        </header>

        <div className="p-6 space-y-6">
          {successMsg && (
            <div className="p-4 rounded-lg border border-green-200 bg-green-50 text-green-700">
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center gap-3 mb-4">
                <UserCircle className="w-6 h-6 text-primary" />
                <h2 className="text-lg font-semibold">Usuario</h2>
              </div>
              <div className="space-y-2 text-sm">
                <p><span className="font-medium">Nombre:</span> {user?.name || '-'}</p>
                <p><span className="font-medium">Email:</span> {user?.email || '-'}</p>
                <p><span className="font-medium">Rol:</span> {user?.role || '-'}</p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center gap-3 mb-4">
                <Building2 className="w-6 h-6 text-primary" />
                <h2 className="text-lg font-semibold">Empresa actual</h2>
              </div>
              <div className="space-y-2 text-sm">
                <p><span className="font-medium">ID:</span> {currentCompany?.id || '-'}</p>
                <p><span className="font-medium">Nombre:</span> {currentCompany?.name || '-'}</p>
                <p><span className="font-medium">Industria:</span> {currentCompany?.industry || '-'}</p>
                <p><span className="font-medium">Tamaño:</span> {currentCompany?.size || '-'}</p>
                <p><span className="font-medium">Moneda:</span> {currentCompany?.currency || '-'}</p>
                <p><span className="font-medium">País:</span> {currentCompany?.country || '-'}</p>
                <p><span className="font-medium">Empresas en cuenta:</span> {companies.length}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleCompanySubmit} className="bg-white rounded-xl p-6 shadow-sm border space-y-4">
            <h2 className="text-lg font-semibold">Editar empresa</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nombre</label>
                <input
                  type="text"
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">País</label>
                <input
                  type="text"
                  value={companyForm.country}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, country: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Industria</label>
                <select
                  value={companyForm.industry}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, industry: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {['RETAIL','WHOLESALE','MANUFACTURING','SERVICES','FOOD_BEVERAGE','HEALTHCARE','TECHNOLOGY','EDUCATION','REAL_ESTATE','OTHER'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Tamaño</label>
                <select
                  value={companyForm.size}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, size: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {['MICRO','SMALL','MEDIUM','LARGE'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Moneda</label>
                <input
                  type="text"
                  maxLength={3}
                  value={companyForm.currency}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, currency: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingCompany}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-60"
            >
              <Save size={18} />
              {isSavingCompany ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
