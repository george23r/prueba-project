'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { 
  Brain, BarChart3, TrendingUp, DollarSign, ShoppingCart, 
  AlertTriangle, Package, Settings, LogOut, Menu, X, RefreshCw,
  Building2, Users, Eye, Edit, Search, ChevronDown
} from 'lucide-react';

// Industry mapping from enum to Spanish
const industryLabels: Record<string, string> = {
  RETAIL: 'Comercio',
  WHOLESALE: 'Mayorista',
  MANUFACTURING: 'Manufactura',
  SERVICES: 'Servicios',
  FOOD_BEVERAGE: 'Alimentos y Bebidas',
  HEALTHCARE: 'Salud',
  TECHNOLOGY: 'Tecnología',
  EDUCATION: 'Educación',
  REAL_ESTATE: 'Bienes Raíces',
  OTHER: 'Otro',
};

const sizeLabels: Record<string, string> = {
  MICRO: 'Micro (1-10)',
  SMALL: 'Pequeña (11-50)',
  MEDIUM: 'Mediana (51-200)',
  LARGE: 'Grande (201-500)',
};

export default function AdminCompaniesPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const companyStore = useCompanyStore();
  const { user, token, isHydrated, logout } = authState;
  const { setCurrentCompany } = companyStore;
  const isAuthenticated = !!(user && token);
  const isAdmin = user?.role === 'ADMIN';
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<any>(null);
  const [companyStats, setCompanyStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'CRITICAL' | 'MEDIUM' | 'NORMAL'>('ALL');
  const [sizeFilter, setSizeFilter] = useState<'ALL' | 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE'>('ALL');

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!isAdmin) {
      router.push('/dashboard');
      return;
    }
    loadCompanies();
  }, [isAuthenticated, router, isHydrated, isAdmin]);

  const loadCompanies = async () => {
    setIsLoading(true);
    try {
      const { companies } = await api.getAllCompaniesAdmin();
      setCompanies(companies);
    } catch (error) {
      console.error('Error loading companies:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCompanyStats = async (companyId: string) => {
    try {
      const stats = await api.getCompanyStatsAdmin(companyId);
      setCompanyStats(stats);
    } catch (error) {
      console.error('Error loading company stats:', error);
    }
  };

  const handleViewCompany = async (company: any) => {
    setSelectedCompany(company);
    setIsEditing(false);
    await loadCompanyStats(company.id);
  };

  const handleEditCompany = () => {
    setEditForm({
      name: selectedCompany.name,
      industry: selectedCompany.industry,
      size: selectedCompany.size,
      currency: selectedCompany.currency,
      country: selectedCompany.country,
    });
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    try {
      const { company } = await api.updateCompanyAdmin(selectedCompany.id, editForm);
      setSelectedCompany(company);
      setIsEditing(false);
      await loadCompanies();
    } catch (error) {
      console.error('Error updating company:', error);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditForm({});
  };

  // Entrar como propietario de la empresa
  const handleEnterAsOwner = () => {
    if (selectedCompany) {
      setCurrentCompany(selectedCompany);
      router.push('/dashboard');
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const getPriority = (company: any): 'CRITICAL' | 'MEDIUM' | 'NORMAL' => {
    const health = Number(company?.businessHealthScore ?? 0);
    const alerts = Number(company?._count?.alerts ?? 0);

    if (health < 40 || alerts >= 5) return 'CRITICAL';
    if (health < 70 || alerts >= 2) return 'MEDIUM';
    return 'NORMAL';
  };

  const getPriorityStyles = (priority: 'CRITICAL' | 'MEDIUM' | 'NORMAL') => {
    if (priority === 'CRITICAL') return 'bg-red-100 text-red-700 border border-red-200';
    if (priority === 'MEDIUM') return 'bg-yellow-100 text-yellow-700 border border-yellow-200';
    return 'bg-green-100 text-green-700 border border-green-200';
  };

  const maintenanceMetrics = {
    total: companies.length,
    lowHealth: companies.filter((c) => Number(c?.businessHealthScore ?? 0) < 40).length,
    withActiveAlerts: companies.filter((c) => Number(c?._count?.alerts ?? 0) > 0).length,
    healthy: companies.filter((c) => Number(c?.businessHealthScore ?? 0) >= 70).length,
  };

  const companiesNeedingAttention = [...companies]
    .filter((c) => getPriority(c) !== 'NORMAL')
    .sort((a, b) => {
      const pa = getPriority(a);
      const pb = getPriority(b);
      const pRank = { CRITICAL: 0, MEDIUM: 1, NORMAL: 2 };
      if (pRank[pa] !== pRank[pb]) return pRank[pa] - pRank[pb];
      return Number(a?.businessHealthScore ?? 0) - Number(b?.businessHealthScore ?? 0);
    })
    .slice(0, 5);

  // Filter companies by search + maintenance filters
  const filteredCompanies = companies.filter(company => {
    const matchesSearch =
      company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      company.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      company.user?.email?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesPriority = priorityFilter === 'ALL' || getPriority(company) === priorityFilter;
    const matchesSize = sizeFilter === 'ALL' || company.size === sizeFilter;

    return matchesSearch && matchesPriority && matchesSize;
  });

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

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-4">Acceso denegado</h2>
          <p className="text-gray-600 mb-4">No tienes permisos de administrador</p>
          <Link href="/dashboard" className="bg-primary text-white px-6 py-2 rounded-lg">
            Volver al Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'admin', label: 'Empresas', icon: Building2, href: '/admin/companies' },
  ];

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
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg ${
                item.id === 'admin' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
            <h1 className="text-xl font-bold text-gray-900">Gestion de Empresas</h1>
            <p className="text-sm text-gray-500">Panel de Administrador</p>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={loadCompanies} disabled={isLoading} className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50">
              <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="text-primary font-semibold">{user?.name?.charAt(0).toUpperCase()}</span>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-gray-500">Admin</p>
              </div>
            </div>
          </div>
        </header>

        <div className="p-6">
          {!isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl shadow-sm border p-4">
                <p className="text-sm text-gray-500">Total empresas</p>
                <p className="text-2xl font-bold text-gray-900">{maintenanceMetrics.total}</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border p-4">
                <p className="text-sm text-gray-500">Salud baja ({'<' } 40%)</p>
                <p className="text-2xl font-bold text-red-600">{maintenanceMetrics.lowHealth}</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border p-4">
                <p className="text-sm text-gray-500">Con alertas activas</p>
                <p className="text-2xl font-bold text-orange-600">{maintenanceMetrics.withActiveAlerts}</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border p-4">
                <p className="text-sm text-gray-500">Saludables ({'>='}70%)</p>
                <p className="text-2xl font-bold text-green-600">{maintenanceMetrics.healthy}</p>
              </div>
            </div>
          )}

          {!isLoading && companiesNeedingAttention.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Empresas que requieren atención</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {companiesNeedingAttention.map((company) => {
                  const priority = getPriority(company);
                  return (
                    <button
                      key={company.id}
                      onClick={() => handleViewCompany(company)}
                      className="text-left p-3 rounded-lg border hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900 truncate pr-2">{company.name}</p>
                        <span className={`px-2 py-1 text-xs rounded-full ${getPriorityStyles(priority)}`}>
                          {priority === 'CRITICAL' ? 'Crítica' : priority === 'MEDIUM' ? 'Media' : 'Normal'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Salud: {Number(company?.businessHealthScore ?? 0)}% • Alertas: {Number(company?._count?.alerts ?? 0)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Companies List */}
              <div className="lg:col-span-1 bg-white rounded-xl shadow-sm border p-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Empresas ({companies.length})</h2>
                </div>
                
                {/* Search */}
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="text"
                    placeholder="Buscar empresas..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                {/* Maintenance Filters */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as any)}
                    className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="ALL">Prioridad: Todas</option>
                    <option value="CRITICAL">Crítica</option>
                    <option value="MEDIUM">Media</option>
                    <option value="NORMAL">Normal</option>
                  </select>
                  <select
                    value={sizeFilter}
                    onChange={(e) => setSizeFilter(e.target.value as any)}
                    className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="ALL">Tamaño: Todos</option>
                    <option value="MICRO">Micro</option>
                    <option value="SMALL">Pequeña</option>
                    <option value="MEDIUM">Mediana</option>
                    <option value="LARGE">Grande</option>
                  </select>
                </div>

                {/* Companies List */}
                <div className="space-y-2 max-h-[calc(100vh-300px)] overflow-y-auto">
                  {filteredCompanies.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">No hay empresas</p>
                  ) : (
                    filteredCompanies.map((company) => (
                      <div
                        key={company.id}
                        onClick={() => handleViewCompany(company)}
                        className={`p-3 rounded-lg cursor-pointer transition-colors ${
                          selectedCompany?.id === company.id
                            ? 'bg-primary/10 border border-primary'
                            : 'bg-gray-50 hover:bg-gray-100 border border-transparent'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-medium text-gray-900">{company.name}</h3>
                            <p className="text-xs text-gray-500">
                              {industryLabels[company.industry] || company.industry}
                            </p>
                          </div>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            company.size === 'LARGE' ? 'bg-purple-100 text-purple-700' :
                            company.size === 'MEDIUM' ? 'bg-blue-100 text-blue-700' :
                            company.size === 'SMALL' ? 'bg-green-100 text-green-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {sizeLabels[company.size] || company.size}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                          <Users size={14} />
                          <span>{company.user?.name || 'Sin usuario'}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                          <span>{company._count?.sales || 0} ventas</span>
                          <span>•</span>
                          <span>{company._count?.products || 0} productos</span>
                          <span>•</span>
                          <span>{company._count?.alerts || 0} alertas</span>
                        </div>
                        <div className="mt-2">
                          <span className={`px-2 py-1 text-xs rounded-full ${getPriorityStyles(getPriority(company))}`}>
                            Prioridad {getPriority(company) === 'CRITICAL' ? 'Crítica' : getPriority(company) === 'MEDIUM' ? 'Media' : 'Normal'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Company Details */}
              <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border p-6">
                {selectedCompany ? (
                  <div>
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="text-2xl font-bold text-gray-900">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editForm.name}
                              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                              className="border-b-2 border-primary focus:outline-none"
                            />
                          ) : (
                            selectedCompany.name
                          )}
                        </h2>
                        <p className="text-gray-500">{industryLabels[selectedCompany.industry] || selectedCompany.industry}</p>
                      </div>
                      <div className="flex gap-2">
                        {!isEditing ? (
                          <>
                            <button
                              onClick={handleEnterAsOwner}
                              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                            >
                              <Eye size={18} />
                              Entrar como propietario
                            </button>
                            <button
                              onClick={handleEditCompany}
                              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                            >
                              <Edit size={18} />
                              Editar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={handleSaveEdit}
                              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-600/90"
                            >
                              Guardar
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-500/90"
                            >
                              Cancelar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                        {/* Company Info */}
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Propietario</p>
                        <p className="font-medium">{selectedCompany.user?.name || 'N/A'}</p>
                        <p className="text-xs text-gray-400">{selectedCompany.user?.email || ''}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Tamano</p>
                        <p className="font-medium">{sizeLabels[selectedCompany.size] || selectedCompany.size}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Pais</p>
                        <p className="font-medium">{selectedCompany.country || 'N/A'}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Moneda</p>
                        <p className="font-medium">{selectedCompany.currency || 'USD'}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Creada</p>
                        <p className="font-medium">{new Date(selectedCompany.createdAt).toLocaleDateString('es-ES')}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-sm text-gray-500">Salud del negocio</p>
                        <p className={`font-medium ${
                          selectedCompany.businessHealthScore >= 70 ? 'text-green-600' :
                          selectedCompany.businessHealthScore >= 40 ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                          {selectedCompany.businessHealthScore ? `${selectedCompany.businessHealthScore}%` : 'N/A'}
                        </p>
                      </div>
                    </div>

                    {/* Stats */}
                    {companyStats && (
                      <>
                        <h3 className="text-lg font-semibold mb-4">Estadisticas</h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                            <p className="text-sm text-green-600">Total Ventas</p>
                            <p className="text-xl font-bold text-green-700">
                              {formatCurrency(companyStats.stats.totalSales, selectedCompany.currency)}
                            </p>
                            <p className="text-xs text-green-500">{companyStats.stats.salesCount} transacciones</p>
                          </div>
                          <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                            <p className="text-sm text-red-600">Total Gastos</p>
                            <p className="text-xl font-bold text-red-700">
                              {formatCurrency(companyStats.stats.totalExpenses, selectedCompany.currency)}
                            </p>
                            <p className="text-xs text-red-500">{companyStats.stats.expensesCount} transacciones</p>
                          </div>
                          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                            <p className="text-sm text-blue-600">Productos</p>
                            <p className="text-xl font-bold text-blue-700">{companyStats.stats.productsCount}</p>
                          </div>
                          <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                            <p className="text-sm text-orange-600">Alertas Activas</p>
                            <p className="text-xl font-bold text-orange-700">{companyStats.stats.activeAlerts}</p>
                          </div>
                        </div>

                        {/* Recent Sales */}
                        {companyStats.recentSales && companyStats.recentSales.length > 0 && (
                          <>
                            <h3 className="text-lg font-semibold mb-4">Ventas Recientes</h3>
                            <div className="space-y-2">
                              {companyStats.recentSales.map((sale: any) => (
                                <div key={sale.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                  <div>
                                    <p className="font-medium">{sale.customerName || 'Venta sin cliente'}</p>
                                    <p className="text-xs text-gray-500">{new Date(sale.date).toLocaleDateString('es-ES')}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="font-medium text-green-600">
                                      {formatCurrency(Number(sale.totalPrice), selectedCompany.currency)}
                                    </p>
                                    <p className="text-xs text-gray-500">{sale.channel}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                    <Building2 size={48} className="mb-4 opacity-50" />
                    <p>Selecciona una empresa para ver sus detalles</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

