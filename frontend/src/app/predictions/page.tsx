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
  ArrowUpRight, ArrowDownRight, Calendar, Sparkles, Info, Building2
} from 'lucide-react';
import {
  AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend
} from 'recharts';

interface PredictionData {
  prediction: {
    id: string;
    predictedValue: number;
    confidence: number;
    period: string;
    startDate: string;
    endDate: string;
    probability: number;
  };
  dailyPredictions: Array<{
    date: string;
    predictedValue: number;
    confidence: number;
  }>;
  growthProbability: number;
  alert: string | null;
}

interface DemandPrediction {
  productId: string;
  productName?: string;
  avgDailyDemand: number;
  trend: string;
  predictedNext30Days: number;
}

export default function PredictionsPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);
  const { currentCompany, setCurrentCompany, companies, setCompanies } = useCompanyStore();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'WEEK' | 'MONTH' | 'QUARTER'>('MONTH');
  const [predictionData, setPredictionData] = useState<PredictionData | null>(null);
  const [demandPredictions, setDemandPredictions] = useState<DemandPrediction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [isLoadingAI, setIsLoadingAI] = useState(false);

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
      loadPredictions();
    }
  }, [currentCompany, selectedPeriod]);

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

  const loadPredictions = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const [salesPred, demandPred] = await Promise.all([
        api.getSalesPredictions(currentCompany.id, selectedPeriod),
        api.getDemandPredictions(currentCompany.id),
      ]);
      setPredictionData(salesPred);
      setDemandPredictions(demandPred || []);
    } catch (error) {
      console.error('Error loading predictions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGeneratePredictions = async () => {
    if (!currentCompany) return;
    setIsGenerating(true);
    try {
      await api.getSalesPredictions(currentCompany.id, selectedPeriod);
      await loadPredictions();
    } catch (error) {
      console.error('Error generating predictions:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGetAIAnalysis = async () => {
    if (!currentCompany) return;
    setIsLoadingAI(true);
    try {
      const response = await api.chatWithAI(
        currentCompany.id,
        'Analiza las predicciones de ventas y proporciona recomendaciones estratégicas para los próximos 30 días'
      );
      setAiAnalysis(response.answer);
    } catch (error) {
      console.error('Error getting AI analysis:', error);
      setAiAnalysis('Error al obtener análisis de IA. Por favor intenta de nuevo.');
    } finally {
      setIsLoadingAI(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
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

  // Determine period days
  const periodDays = selectedPeriod === 'WEEK' ? 7 : selectedPeriod === 'MONTH' ? 30 : 90;

  // Prepare chart data
  const chartData = predictionData?.dailyPredictions?.slice(0, periodDays).map((pred) => ({
    date: new Date(pred.date).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' }),
    predicted: pred.predictedValue,
    confidence: pred.confidence,
  })) || [];

  // Calculate average predicted value
  const avgPredicted = chartData.length > 0
    ? chartData.reduce((sum, d) => sum + d.predicted, 0) / chartData.length
    : 0;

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
                item.id === 'predictions' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
            <h1 className="text-xl font-bold text-gray-900">Predicciones de Ventas</h1>
            <p className="text-sm text-gray-500">{currentCompany.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={loadPredictions} disabled={isLoading} className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50">
              <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-primary font-semibold">{user?.name?.charAt(0).toUpperCase()}</span>
            </div>
          </div>
        </header>

        <div className="p-6">
          {/* Period Selector */}
          <div className="bg-white rounded-xl p-4 shadow-sm border mb-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-gray-500" />
                <span className="font-medium text-gray-700">Periodo de Prediccion:</span>
              </div>
              <div className="flex gap-2">
                {(['WEEK', 'MONTH', 'QUARTER'] as const).map((period) => (
                  <button
                    key={period}
                    onClick={() => setSelectedPeriod(period)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      selectedPeriod === period
                        ? 'bg-primary text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {period === 'WEEK' ? '7 Dias' : period === 'MONTH' ? '30 Dias' : '90 Dias'}
                  </button>
                ))}
              </div>
              <button
                onClick={handleGeneratePredictions}
                disabled={isGenerating}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
              >
                <RefreshCw size={18} className={isGenerating ? 'animate-spin' : ''} />
                {isGenerating ? 'Generando...' : 'Regenerar Predicciones'}
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              {/* Alert Banner - Only show when there's an alert */}
              {predictionData?.alert && (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl mb-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-red-800">Alerta de Prediccion</h3>
                      <p className="text-red-700 mt-1">{predictionData.alert}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-blue-100 rounded-lg">
                      <TrendingUp className="w-6 h-6 text-blue-600" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Ventas Predecidas ({periodDays} dias)</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {predictionData?.prediction?.predictedValue
                      ? formatCurrency(predictionData.prediction.predictedValue, currentCompany.currency)
                      : 'N/A'}
                  </p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-lg ${(predictionData?.growthProbability || 0) >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                      {(predictionData?.growthProbability || 0) >= 0 ? (
                        <ArrowUpRight className="w-6 h-6 text-green-600" />
                      ) : (
                        <ArrowDownRight className="w-6 h-6 text-red-600" />
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Probabilidad de Crecimiento</p>
                  <p className={`text-2xl font-bold ${(predictionData?.growthProbability || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {predictionData?.growthProbability ? `${predictionData.growthProbability > 0 ? '+' : ''}${predictionData.growthProbability}%` : 'N/A'}
                  </p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-purple-100 rounded-lg">
                      <Brain className="w-6 h-6 text-purple-600" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Confianza de Prediccion</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {predictionData?.prediction?.confidence ? `${predictionData.prediction.confidence}%` : 'N/A'}
                  </p>
                </div>

                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-orange-100 rounded-lg">
                      <DollarSign className="w-6 h-6 text-orange-600" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Promedio Diario</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(avgPredicted, currentCompany.currency)}
                  </p>
                </div>
              </div>

              {/* Prediction Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Grafico de Prediccion de Ventas</h3>
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={350}>
                      <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                          tickLine={{ stroke: '#e5e7eb' }}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                          tickLine={{ stroke: '#e5e7eb' }}
                          tickFormatter={(value) => formatCurrency(value, currentCompany.currency).replace(/\.00$/, '')}
                        />
                        <Tooltip
                          formatter={(value: number) => [formatCurrency(value, currentCompany.currency), 'Ventas']}
                          labelStyle={{ color: '#374151' }}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Area
                          type="monotone"
                          dataKey="predicted"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#colorPredicted)"
                          name="Ventas Predecidas"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-[350px] text-gray-500">
                      No hay datos suficientes para mostrar el grafico
                    </div>
                  )}
                </div>

                {/* Confidence Chart */}
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Nivel de Confianza</h3>
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={350}>
                      <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10, fill: '#6b7280' }}
                          interval={Math.floor(chartData.length / 5)}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                          tickFormatter={(value) => `${value}%`}
                        />
                        <Tooltip
                          formatter={(value: number) => [`${value.toFixed(1)}%`, 'Confianza']}
                          labelStyle={{ color: '#374151' }}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Line
                          type="monotone"
                          dataKey="confidence"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                          name="Confianza"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-[350px] text-gray-500">
                      No hay datos disponibles
                    </div>
                  )}
                </div>
              </div>

              {/* AI Analysis Section */}
              <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-primary to-purple-600 rounded-lg">
                      <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">Analisis de IA</h3>
                      <p className="text-sm text-gray-500">Inteligencia artificial analiza tus predicciones</p>
                    </div>
                  </div>
                  <button
                    onClick={handleGetAIAnalysis}
                    disabled={isLoadingAI}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-purple-600 text-white rounded-lg hover:opacity-90 disabled:opacity-50"
                  >
                    <Brain size={18} />
                    {isLoadingAI ? 'Analizando...' : 'Obtener Analisis'}
                  </button>
                </div>

                {aiAnalysis ? (
                  <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl p-4 border border-purple-100">
                    <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{aiAnalysis}</p>
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-xl p-8 text-center">
                    <Info className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">
                      Haz clic en "Obtener Analisis" para recibir recomendaciones personalizadas de la IA sobre tus predicciones de ventas.
                    </p>
                  </div>
                )}
              </div>

              {/* Demand Predictions by Product */}
              {demandPredictions.length > 0 && (
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Predicciones de Demanda por Producto</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Demanda Diaria Prom.</th>
                          <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Tendencia</th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Prediccion 30 Dias</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {demandPredictions.slice(0, 10).map((pred) => (
                          <tr key={pred.productId} className="hover:bg-gray-50">
                            <td className="px-4 py-4">
                              <span className="font-medium text-gray-900">{pred.productId}</span>
                            </td>
                            <td className="px-4 py-4 text-right text-gray-900">
                              {pred.avgDailyDemand.toFixed(1)} unidades
                            </td>
                            <td className="px-4 py-4 text-center">
                              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                                pred.trend === 'increasing' ? 'bg-green-100 text-green-700' :
                                pred.trend === 'decreasing' ? 'bg-red-100 text-red-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {pred.trend === 'increasing' && <ArrowUpRight size={14} />}
                                {pred.trend === 'decreasing' && <ArrowDownRight size={14} />}
                                {pred.trend === 'increasing' ? 'Alta' : pred.trend === 'decreasing' ? 'Baja' : 'Estable'}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-right font-semibold text-gray-900">
                              {pred.predictedNext30Days} unidades
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* No Data Message */}
              {!predictionData?.prediction && !isLoading && (
                <div className="bg-white rounded-xl p-12 shadow-sm border text-center">
                  <TrendingUp className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No hay predicciones disponibles</h3>
                  <p className="text-gray-500 mb-4">
                    Se necesitan al menos 7 dias de datos de ventas para generar predicciones.
                  </p>
                  <p className="text-sm text-gray-400">
                    Asegurate de tener ventas registradas en tu empresa.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

