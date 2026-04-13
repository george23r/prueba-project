'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency, getInsightTypeColor } from '@/lib/utils';
import {
  Brain, BarChart3, TrendingUp, DollarSign, ShoppingCart,
  AlertTriangle, Package, Settings, LogOut, Menu, X, RefreshCw, Building2,
  ArrowUpRight, ArrowDownRight, PieChart, Receipt, Lightbulb,
  ChevronRight, Building, Trash2, Send, MessageCircle, FileText, Sparkles,
  Bell, AlertCircle, CheckCircle, XCircle, Clock, Eye, Check, ArrowRight
} from 'lucide-react';
import {
  AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart as RePieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';

interface SalesAnalytics {
  growth: number;
  last30Days: {
    revenue: number;
    transactions: number;
  };
  previous30Days: {
    revenue: number;
    transactions: number;
  };
  topProducts: Array<{
    productId: string;
    productName: string;
    totalRevenue: number;
    totalQuantity: number;
  }>;
  byChannel: Array<{
    channel: string;
    revenue: number;
    transactions: number;
  }>;
}

interface ExpenseAnalytics {
  totalExpenses: number;
  transactionCount: number;
  byCategory: Array<{
    category: string;
    amount: number;
    count: number;
  }>;
  recurring: {
    total: number;
    oneTime: number;
  };
}

interface Insight {
  id: string;
  type: 'ALERT' | 'WARNING' | 'OPPORTUNITY' | 'INFO';
  category: string;
  title: string;
  message: string;
  metric?: number;
  previousMetric?: number;
  isRead: boolean;
  createdAt: string;
}

interface Alert {
  id: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  message: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' | 'DISMISSED';
  metric?: number;
  threshold?: number;
  relatedId?: string;
  relatedType?: string;
  triggeredAt: string;
  resolvedAt?: string;
}

interface AlertSummary {
  total: number;
  active: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export default function AnalyticsPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);
  const { currentCompany, setCurrentCompany, companies, setCompanies } = useCompanyStore();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'sales' | 'expenses' | 'alerts' | 'aiassistant'>('sales');
  
  // Check for tab query parameter on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'alerts') {
        setActiveTab('alerts');
      }
    }
  }, []);
  const [salesAnalytics, setSalesAnalytics] = useState<SalesAnalytics | null>(null);
  const [expenseAnalytics, setExpenseAnalytics] = useState<ExpenseAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Alert states
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [alertSummary, setAlertSummary] = useState<AlertSummary | null>(null);
  const [isAnalyzingAlerts, setIsAnalyzingAlerts] = useState(false);
  
  // AI Chat states
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    loadData();
  }, [isAuthenticated, router, isHydrated]);

  useEffect(() => {
    if (currentCompany) {
      loadAnalytics();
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

  const loadAnalytics = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const [salesData, expensesData] = await Promise.all([
        api.getSalesAnalytics(currentCompany.id),
        api.getExpenseAnalytics(currentCompany.id),
      ]);
      setSalesAnalytics(salesData);
      setExpenseAnalytics(expensesData);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  // Alert functions
  const loadAlerts = async () => {
    if (!currentCompany) return;
    try {
      // Solo cargamos las alertas existentes - NO generamos automáticamente
      // Las alertas se generan manualmente desde "Ejecutar Análisis"
      const [alertsData, summaryData] = await Promise.all([
        api.getAlerts(currentCompany.id, { status: 'ACTIVE' }),
        api.getAlertSummary(currentCompany.id),
      ]);
      setAlerts(alertsData || []);
      setAlertSummary(summaryData);
    } catch (error) {
      console.error('Error loading alerts:', error);
    }
  };

  // Generate alerts with AI in real-time using Ollama
  const handleAnalyzeAlerts = async () => {
    if (!currentCompany) return;
    setIsAnalyzingAlerts(true);
    try {
      // Use AI-generated alerts in real-time (Ollama/Mistral)
      const result = await api.generateAIAlerts(currentCompany.id);
      console.log('AI Alerts result:', result);
      
      // Transform AI alerts to display format
      const aiAlerts = result.alerts.map((alert: any, index: number) => ({
        id: `ai-${index}`,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        status: 'ACTIVE',
        metric: alert.metric,
        threshold: alert.threshold,
        triggeredAt: result.generatedAt,
      }));
      
      setAlerts(aiAlerts);
      
      // Also update summary
      const summary = {
        total: aiAlerts.length,
        active: aiAlerts.length,
        critical: aiAlerts.filter((a: any) => a.severity === 'CRITICAL').length,
        high: aiAlerts.filter((a: any) => a.severity === 'HIGH').length,
        medium: aiAlerts.filter((a: any) => a.severity === 'MEDIUM').length,
        low: aiAlerts.filter((a: any) => a.severity === 'LOW').length,
      };
      setAlertSummary(summary);
    } catch (error) {
      console.error('Error generating AI alerts:', error);
    } finally {
      setIsAnalyzingAlerts(false);
    }
  };

  // Load alerts when switching to alerts tab
  useEffect(() => {
    if (activeTab === 'alerts' && currentCompany) {
      loadAlerts();
    }
  }, [activeTab, currentCompany]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'HIGH':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'LOW':
        return 'bg-green-100 text-green-700 border-green-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'HIGH':
        return <AlertCircle className="w-5 h-5 text-orange-600" />;
      case 'MEDIUM':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
      case 'LOW':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      default:
        return <Bell className="w-5 h-5 text-gray-600" />;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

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

  const filteredNavItems = navItems.filter(item => {
    if (!(item as any).roles) return true;
    return (item as any).roles.includes(user?.role || '');
  });

  if (!currentCompany) {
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
      {/* Sidebar */}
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
                item.id === 'analytics' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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

      {/* Main Content */}
      <main className={`flex-1 ${sidebarOpen ? 'ml-64' : 'ml-20'} transition-all duration-300`}>
        <header className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Analisis</h1>
            <p className="text-sm text-gray-500">{currentCompany.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={loadAnalytics} disabled={isLoading} className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50">
              <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-primary font-semibold">{user?.name?.charAt(0).toUpperCase()}</span>
            </div>
          </div>
        </header>

        <div className="p-6">
          {/* Tabs */}
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('sales')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'sales' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <ShoppingCart size={20} />
              Analisis de Ventas
            </button>
            <button
              onClick={() => setActiveTab('expenses')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'expenses' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Receipt size={20} />
              Analisis de Gastos
            </button>
            <button
              onClick={() => setActiveTab('alerts')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'alerts' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Bell size={20} />
              Alertas con IA
              {alertSummary && alertSummary.active > 0 && (
                <span className="ml-1 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
                  {alertSummary.active}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('aiassistant')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'aiassistant' ? 'bg-gradient-to-r from-primary to-purple-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Sparkles size={20} />
              Asistente IA
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              {/* Sales Analytics Tab */}
              {activeTab === 'sales' && salesAnalytics && (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-green-100 rounded-lg">
                          <TrendingUp className="w-6 h-6 text-green-600" />
                        </div>
                        <span className={`flex items-center text-sm ${salesAnalytics.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {salesAnalytics.growth >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                          {Math.abs(salesAnalytics.growth)}%
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">Crecimiento vs mes anterior</p>
                      <p className="text-2xl font-bold text-gray-900">{salesAnalytics.growth}%</p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-blue-100 rounded-lg">
                          <DollarSign className="w-6 h-6 text-blue-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Ingresos ultimos 30 dias</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(salesAnalytics.last30Days.revenue, currentCompany.currency)}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-purple-100 rounded-lg">
                          <ShoppingCart className="w-6 h-6 text-purple-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Transacciones ultimos 30 dias</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {salesAnalytics.last30Days.transactions}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-orange-100 rounded-lg">
                          <BarChart3 className="w-6 h-6 text-orange-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Mes anterior</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(salesAnalytics.previous30Days.revenue, currentCompany.currency)}
                      </p>
                    </div>
                  </div>

                  {/* Charts Row */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Products */}
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <h3 className="text-lg font-semibold mb-4">Top 10 Productos</h3>
                      {salesAnalytics.topProducts && salesAnalytics.topProducts.length > 0 ? (
                        <div className="space-y-3">
                          {salesAnalytics.topProducts.slice(0, 10).map((product, index) => (
                            <div key={product.productId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex items-center gap-3">
                                <span className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center text-xs font-bold text-primary">
                                  {index + 1}
                                </span>
                                <span className="font-medium text-gray-900 truncate max-w-[150px]">
                                  {product.productName}
                                </span>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold text-gray-900">
                                  {formatCurrency(product.totalRevenue, currentCompany.currency)}
                                </p>
                                <p className="text-xs text-gray-500">{product.totalQuantity} unidades</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-center py-8">No hay datos de productos</p>
                      )}
                    </div>

                    {/* Sales by Channel */}
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <h3 className="text-lg font-semibold mb-4">Ventas por Canal</h3>
                      {salesAnalytics.byChannel && salesAnalytics.byChannel.length > 0 ? (
                        <div className="flex items-center justify-center">
                          <ResponsiveContainer width="100%" height={300}>
                            <RePieChart>
                              <Pie
                                data={salesAnalytics.byChannel}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={({ channel, percent }) => `${channel}: ${(percent * 100).toFixed(0)}%`}
                                outerRadius={100}
                                fill="#8884d8"
                                dataKey="revenue"
                                nameKey="channel"
                              >
                                {salesAnalytics.byChannel.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(value: number) => formatCurrency(value, currentCompany.currency)} />
                            </RePieChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <p className="text-gray-500 text-center py-8">No hay datos de canales</p>
                      )}
                    </div>
                  </div>

                  {/* Channel Details Table */}
                  <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold mb-4">Detalle por Canal</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Canal</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Ingresos</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Transacciones</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Ticket Promedio</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {salesAnalytics.byChannel?.map((channel, index) => (
                            <tr key={channel.channel} className="hover:bg-gray-50">
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                                  />
                                  <span className="font-medium text-gray-900">
                                    {channel.channel === 'ONLINE' ? 'Online' : channel.channel === 'OFFLINE' ? 'Presencial' : 'Ambos'}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-4 text-right font-semibold text-gray-900">
                                {formatCurrency(channel.revenue, currentCompany.currency)}
                              </td>
                              <td className="px-4 py-4 text-right text-gray-600">
                                {channel.transactions}
                              </td>
                              <td className="px-4 py-4 text-right text-gray-600">
                                {channel.transactions > 0
                                  ? formatCurrency(channel.revenue / channel.transactions, currentCompany.currency)
                                  : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Expenses Analytics Tab */}
              {activeTab === 'expenses' && expenseAnalytics && (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-red-100 rounded-lg">
                          <Receipt className="w-6 h-6 text-red-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Gastos del mes</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(expenseAnalytics.totalExpenses, currentCompany.currency)}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-orange-100 rounded-lg">
                          <RefreshCw className="w-6 h-6 text-orange-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Gastos Recurrentes</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(expenseAnalytics.recurring.total, currentCompany.currency)}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-blue-100 rounded-lg">
                          <AlertTriangle className="w-6 h-6 text-blue-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Gastos Unicos</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(expenseAnalytics.recurring.oneTime, currentCompany.currency)}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-purple-100 rounded-lg">
                          <PieChart className="w-6 h-6 text-purple-600" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Transacciones</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {expenseAnalytics.transactionCount}
                      </p>
                    </div>
                  </div>

                  {/* Charts Row */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Expenses by Category */}
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <h3 className="text-lg font-semibold mb-4">Gastos por Categoria</h3>
                      {expenseAnalytics.byCategory && expenseAnalytics.byCategory.length > 0 ? (
                        <div className="flex items-center justify-center">
                          <ResponsiveContainer width="100%" height={300}>
                            <RePieChart>
                              <Pie
                                data={expenseAnalytics.byCategory}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={({ category, percent }) => `${category}: ${(percent * 100).toFixed(0)}%`}
                                outerRadius={100}
                                fill="#8884d8"
                                dataKey="amount"
                                nameKey="category"
                              >
                                {expenseAnalytics.byCategory.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(value: number) => formatCurrency(value, currentCompany.currency)} />
                            </RePieChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <p className="text-gray-500 text-center py-8">No hay datos de categorias</p>
                      )}
                    </div>

                    {/* Recurring vs One-time */}
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <h3 className="text-lg font-semibold mb-4">Recurrentes vs Unicos</h3>
                      <div className="flex items-center justify-center h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: 'Recurrentes', amount: expenseAnalytics.recurring.total },
                              { name: 'Unicos', amount: expenseAnalytics.recurring.oneTime },
                            ]}
                            layout="vertical"
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis type="number" tickFormatter={(value) => formatCurrency(value, currentCompany.currency)} />
                            <YAxis type="category" dataKey="name" width={80} />
                            <Tooltip formatter={(value: number) => formatCurrency(value, currentCompany.currency)} />
                            <Bar dataKey="amount" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* Category Details Table */}
                  <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold mb-4">Detalle por Categoria</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Categoria</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Monto</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Transacciones</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">% del Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {expenseAnalytics.byCategory?.map((category, index) => (
                            <tr key={category.category} className="hover:bg-gray-50">
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                                  />
                                  <span className="font-medium text-gray-900">{category.category}</span>
                                </div>
                              </td>
                              <td className="px-4 py-4 text-right font-semibold text-gray-900">
                                {formatCurrency(category.amount, currentCompany.currency)}
                              </td>
                              <td className="px-4 py-4 text-right text-gray-600">
                                {category.count}
                              </td>
                              <td className="px-4 py-4 text-right text-gray-600">
                                {expenseAnalytics.totalExpenses > 0
                                  ? ((category.amount / expenseAnalytics.totalExpenses) * 100).toFixed(1)
                                  : 0}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Smart Alerts Tab */}
              {activeTab === 'alerts' && (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  {alertSummary && (
                    <div className="grid grid-cols-6 gap-4 mb-6">
                      <div className="bg-white rounded-xl p-4 shadow-sm border">
                        <div className="flex items-center gap-2 mb-2">
                          <Bell className="w-5 h-5 text-gray-500" />
                          <span className="text-sm text-gray-500">Total</span>
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{alertSummary.total}</p>
                      </div>
                      <div className="bg-red-50 rounded-xl p-4 shadow-sm border border-red-200">
                        <div className="flex items-center gap-2 mb-2">
                          <XCircle className="w-5 h-5 text-red-600" />
                          <span className="text-sm text-red-600">Activas</span>
                        </div>
                        <p className="text-2xl font-bold text-red-700">{alertSummary.active}</p>
                      </div>
                      <div className="bg-red-100 rounded-xl p-4 shadow-sm border border-red-300">
                        <div className="flex items-center gap-2 mb-2">
                          <XCircle className="w-5 h-5 text-red-700" />
                          <span className="text-sm text-red-700">Críticas</span>
                        </div>
                        <p className="text-2xl font-bold text-red-800">{alertSummary.critical}</p>
                      </div>
                      <div className="bg-orange-50 rounded-xl p-4 shadow-sm border border-orange-200">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="w-5 h-5 text-orange-600" />
                          <span className="text-sm text-orange-600">Altas</span>
                        </div>
                        <p className="text-2xl font-bold text-orange-700">{alertSummary.high}</p>
                      </div>
                      <div className="bg-yellow-50 rounded-xl p-4 shadow-sm border border-yellow-200">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertTriangle className="w-5 h-5 text-yellow-600" />
                          <span className="text-sm text-yellow-600">Medias</span>
                        </div>
                        <p className="text-2xl font-bold text-yellow-700">{alertSummary.medium}</p>
                      </div>
                      <div className="bg-green-50 rounded-xl p-4 shadow-sm border border-green-200">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="w-5 h-5 text-green-600" />
                          <span className="text-sm text-green-600">Bajas</span>
                        </div>
                        <p className="text-2xl font-bold text-green-700">{alertSummary.low}</p>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold">Sistema de Alertas Inteligentes</h3>
                        <p className="text-gray-500 text-sm mt-1">
                          Detecta automaticamente problemas en tu negocio
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleAnalyzeAlerts}
                          disabled={isAnalyzingAlerts}
                          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
                        >
                          <RefreshCw size={20} className={isAnalyzingAlerts ? 'animate-spin' : ''} />
                          {isAnalyzingAlerts ? 'Analizando...' : 'Ejecutar Análisis'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Alerts List */}
                  {alerts && alerts.length > 0 ? (
                    <div className="space-y-4">
                      {alerts.slice(0, 5).map((alert) => (
                        <div
                          key={alert.id}
                          className={`bg-white rounded-xl p-6 shadow-sm border ${getSeverityColor(alert.severity)}`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-4">
                              <div className="mt-1">
                                {getSeverityIcon(alert.severity)}
                              </div>
                              <div>
                                <h3 className="font-semibold text-gray-900">{alert.title}</h3>
                                <p className="text-gray-600 mb-2">{alert.message}</p>
                                <div className="flex items-center gap-4 text-sm text-gray-500">
                                  <span className="flex items-center gap-1">
                                    <Clock size={14} />
                                    {formatDate(alert.triggeredAt)}
                                  </span>
                                  {alert.metric && (
                                    <span>
                                      Valor: {alert.metric.toFixed(2)}
                                      {alert.threshold && ` / Umbral: ${alert.threshold.toFixed(2)}`}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl p-12 shadow-sm border text-center">
                      <CheckCircle className="w-16 h-16 text-green-300 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Sin Alertas</h3>
                      <p className="text-gray-500 mb-4">
                        No hay alertas activas. Ejecuta el análisis para buscar nuevas alertas.
                      </p>
                      <button
                        onClick={handleAnalyzeAlerts}
                        disabled={isAnalyzingAlerts}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
                      >
                        <RefreshCw size={18} className={isAnalyzingAlerts ? 'animate-spin' : ''} />
                        {isAnalyzingAlerts ? 'Analizando...' : 'Ejecutar Análisis'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* AI Assistant Tab - Chat with IA */}
              {activeTab === 'aiassistant' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Chat Area */}
                  <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border flex flex-col" style={{ height: '600px' }}>
                    {/* Chat Header */}
                    <div className="p-4 border-b bg-gradient-to-r from-primary/10 to-purple-10 rounded-t-xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-primary to-purple-600 rounded-full flex items-center justify-center">
                          <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">Asistente IA SmartBiz</h3>
                          <p className="text-xs text-gray-500">Pregunta sobre tu negocio en lenguaje natural</p>
                        </div>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                      {chatMessages.length === 0 ? (
                        <div className="text-center py-8">
                          <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500 mb-2">¡Hola! Soy tu asistente de negocios</p>
                          <p className="text-sm text-gray-400">Puedo ayudarte con análisis de ventas, gastos, inventario y más.</p>
                          <p className="text-sm text-gray-400 mt-2">¡Escríbeme tu pregunta!</p>
                        </div>
                      ) : (
                        chatMessages.map((msg, index) => (
                          <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                              msg.role === 'user' 
                                ? 'bg-primary text-white rounded-br-md' 
                                : 'bg-gray-100 text-gray-900 rounded-bl-md'
                            }`}>
                              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          </div>
                        ))
                      )}
                      {isChatLoading && (
                        <div className="flex justify-start">
                          <div className="bg-gray-100 rounded-2xl px-4 py-3 rounded-bl-md">
                            <div className="flex gap-1">
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Input */}
                    <div className="p-4 border-t">
                      <form 
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!chatInput.trim() || !currentCompany || isChatLoading) return;
                          
                          const userMessage = chatInput.trim();
                          setChatInput('');
                          setChatMessages(prev => [...prev, { role: 'user', content: userMessage }]);
                          setIsChatLoading(true);
                          
                          try {
                            const response = await api.chatWithAI(currentCompany.id, userMessage);
                            setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                          } catch (error) {
                            setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error al procesar tu pregunta. Por favor intenta de nuevo.' }]);
                          } finally {
                            setIsChatLoading(false);
                          }
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Escribe tu pregunta aquí..."
                          className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50"
                          disabled={isChatLoading}
                        />
                        <button
                          type="submit"
                          disabled={!chatInput.trim() || isChatLoading}
                          className="px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Send size={20} />
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Suggestions Panel */}
                  <div className="bg-white rounded-xl shadow-sm border p-4">
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-yellow-500" />
                      Preguntas Sugeridas
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Ventas</p>
                        <div className="space-y-2">
                          {['¿Cuánto he vendido este mes?', '¿Cuál es mi crecimiento?', '¿Cuáles son mis productos top?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q);
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Gastos</p>
                        <div className="space-y-2">
                          {['¿Cuánto he gastado?', '¿Cuáles son mis gastos mayores?', '¿Cuál es mi ratio de gastos?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q);
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Predicciones</p>
                        <div className="space-y-2">
                          {['¿Cómo będą mis ventas futuras?', '¿Se espera crecimiento?', '¿Qué predices para 30 días?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q);
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Recomendaciones</p>
                        <div className="space-y-2">
                          {['¿Qué me recomiendas?', '¿Cómo mejorar mi negocio?', '¿Qué acciones tomar?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q);
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

