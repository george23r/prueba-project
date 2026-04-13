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
  ArrowUpRight, ArrowDownRight, Activity, Shield, AlertCircle,
  CheckCircle, Info, Sparkles, MessageCircle, Send, Building2
} from 'lucide-react';

interface RiskAssessment {
  id: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  score: number;
  description: string;
  recommendation: string;
}

interface HealthScore {
  healthScore: number;
  status: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL';
  riskFactors: Array<{
    type: string;
    severity: string;
    score: number;
    description: string;
  }>;
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
}

export default function RisksPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);
  const { currentCompany, setCurrentCompany, companies, setCompanies } = useCompanyStore();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [riskAssessments, setRiskAssessments] = useState<RiskAssessment[]>([]);
  const [healthScore, setHealthScore] = useState<HealthScore | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'details' | 'aiassistant'>('overview');
  
  // AI Chat states
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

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
      loadRisks();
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

  const loadRisks = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const [risksData, healthData] = await Promise.all([
        api.getRiskAssessments(currentCompany.id),
        api.getHealthScore(currentCompany.id),
      ]);
      setRiskAssessments(risksData || []);
      setHealthScore(healthData);
    } catch (error) {
      console.error('Error loading risks:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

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

  const getHealthStatusColor = (status: string) => {
    switch (status) {
      case 'EXCELLENT':
        return 'text-green-600';
      case 'GOOD':
        return 'text-blue-600';
      case 'FAIR':
        return 'text-yellow-600';
      case 'POOR':
        return 'text-orange-600';
      case 'CRITICAL':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getRiskTypeLabel = (type: string) => {
    switch (type) {
      case 'SALES_DECLINE':
        return 'Caída de Ventas';
      case 'CONCENTRATION':
        return 'Concentración';
      case 'EXPENSE':
        return 'Gastos Excessivos';
      case 'CASH_FLOW':
        return 'Flujo de Caja';
      default:
        return type;
    }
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
                item.id === 'risks' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
            <h1 className="text-xl font-bold text-gray-900">Gestion de Riesgos</h1>
            <p className="text-sm text-gray-500">{currentCompany.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={loadRisks} disabled={isLoading} className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50">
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
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'overview' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Activity size={20} />
              Resumen
            </button>
            <button
              onClick={() => setActiveTab('details')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'details' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Shield size={20} />
              Detalles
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
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Health Score Card */}
                  {healthScore && (
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h3 className="text-lg font-semibold flex items-center gap-2">
                            <Activity className="w-5 h-5 text-primary" />
                            Puntuacion de Salud del Negocio
                          </h3>
                          <p className="text-gray-500 text-sm mt-1">
                            Evaluacion general basada en los factores de riesgo identificados
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`text-4xl font-bold ${getHealthStatusColor(healthScore.status)}`}>
                            {healthScore.healthScore}%
                          </p>
                          <p className={`text-sm font-medium ${getHealthStatusColor(healthScore.status)}`}>
                            {healthScore.status === 'EXCELLENT' && 'Excelente'}
                            {healthScore.status === 'GOOD' && 'Bueno'}
                            {healthScore.status === 'FAIR' && 'Regular'}
                            {healthScore.status === 'POOR' && 'Bajo'}
                            {healthScore.status === 'CRITICAL' && 'Critico'}
                          </p>
                        </div>
                      </div>

                      {/* Risk Summary */}
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-red-50 rounded-lg p-4 text-center">
                          <AlertCircle className="w-6 h-6 text-red-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-red-700">{healthScore.summary.critical}</p>
                          <p className="text-xs text-red-600">Criticos</p>
                        </div>
                        <div className="bg-orange-50 rounded-lg p-4 text-center">
                          <AlertTriangle className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-orange-700">{healthScore.summary.high}</p>
                          <p className="text-xs text-orange-600">Altos</p>
                        </div>
                        <div className="bg-yellow-50 rounded-lg p-4 text-center">
                          <Info className="w-6 h-6 text-yellow-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-yellow-700">{healthScore.summary.medium}</p>
                          <p className="text-xs text-yellow-600">Medios</p>
                        </div>
                        <div className="bg-green-50 rounded-lg p-4 text-center">
                          <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-2" />
                          <p className="text-2xl font-bold text-green-700">{healthScore.summary.low}</p>
                          <p className="text-xs text-green-600">Bajos</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Risk Factors List */}
                  {riskAssessments && riskAssessments.length > 0 ? (
                    <div className="bg-white rounded-xl p-6 shadow-sm border">
                      <h3 className="text-lg font-semibold mb-4">Factores de Riesgo Identificados</h3>
                      <div className="space-y-4">
                        {riskAssessments.map((risk) => (
                          <div
                            key={risk.id}
                            className={`p-4 rounded-lg border ${getSeverityColor(risk.severity)}`}
                          >
                          <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-semibold">{getRiskTypeLabel(risk.type)}</h4>
                                <p className="text-sm mt-1">{risk.description}</p>
                                {risk.recommendation && (
                                  <p className="text-sm mt-2 font-medium opacity-80">
                                    Recomendacion: {risk.recommendation}
                                  </p>
                                )}
                              </div>
                              <div className="text-right">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  risk.severity === 'CRITICAL' ? 'bg-red-600 text-white' :
                                  risk.severity === 'HIGH' ? 'bg-orange-600 text-white' :
                                  risk.severity === 'MEDIUM' ? 'bg-yellow-600 text-white' :
                                  'bg-green-600 text-white'
                                }`}>
                                  {risk.severity}
                                </span>
                                <p className="text-sm font-bold mt-2">{Number(risk.score).toFixed(0)}%</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl p-12 shadow-sm border text-center">
                      <Shield className="w-16 h-16 text-green-300 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Sin Riesgos Identificados</h3>
                      <p className="text-gray-500">
                        Tu negocio no tiene factores de riesgo criticos en este momento.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'details' && (
                <div className="space-y-6">
                  {/* Risk Details Table */}
                  <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold mb-4">Detalles de Todos los Riesgos</h3>
                    {riskAssessments && riskAssessments.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-gray-50 border-b">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Severidad</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Puntuacion</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Descripcion</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Recomendacion</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {riskAssessments.map((risk) => (
                              <tr key={risk.id} className="hover:bg-gray-50">
                                <td className="px-4 py-4">
                                  <span className="font-medium text-gray-900">{getRiskTypeLabel(risk.type)}</span>
                                </td>
                                <td className="px-4 py-4 text-center">
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    risk.severity === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                                    risk.severity === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                                    risk.severity === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' :
                                    'bg-green-100 text-green-700'
                                  }`}>
                                    {risk.severity === 'CRITICAL' ? 'Critico' :
                                     risk.severity === 'HIGH' ? 'Alto' :
                                     risk.severity === 'MEDIUM' ? 'Medio' : 'Bajo'}
                                  </span>
                                </td>
                                <td className="px-4 py-4 text-right font-semibold text-gray-900">
                                  {Number(risk.score).toFixed(0)}%
                                </td>
                                <td className="px-4 py-4 text-gray-600 max-w-xs">
                                  {risk.description}
                                </td>
                                <td className="px-4 py-4 text-gray-600 max-w-xs">
                                  {risk.recommendation}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <CheckCircle className="w-12 h-12 text-green-300 mx-auto mb-4" />
                        <p className="text-gray-500">No hay riesgos registrados</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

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
                          <h3 className="font-semibold text-gray-900">Asistente IA de Riesgos</h3>
                          <p className="text-xs text-gray-500">Pregunta sobre los riesgos de tu negocio</p>
                        </div>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                      {chatMessages.length === 0 ? (
                        <div className="text-center py-8">
                          <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500 mb-2">¡Hola! Soy tu asistente de riesgos</p>
                          <p className="text-sm text-gray-400">Puedo ayudarte a entender los riesgos de tu negocio y cómo mitigarlos.</p>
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
                            const response = await api.chatWithAI(currentCompany.id, userMessage + ' (En el contexto de gestion de riesgos)');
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
                      <Sparkles className="w-5 h-5 text-purple-500" />
                      Preguntas Sugeridas
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Riesgos</p>
                        <div className="space-y-2">
                          {['¿Cuáles son mis principales riesgos?', '¿Cómo puedo reducir mis riesgos?', '¿Cuál es mi puntuación de salud?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q + ' (En el contexto de gestion de riesgos)');
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-purple-10 hover:text-purple-700 transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase mb-2">Acciones</p>
                        <div className="space-y-2">
                          {['¿Qué debo hacer primero?', '¿Cómo mejorar mi puntuación?', '¿Qué riesgos son urgentes?'].map((q, i) => (
                            <button
                              key={i}
                              onClick={async () => {
                                if (!currentCompany || isChatLoading) return;
                                setChatMessages(prev => [...prev, { role: 'user', content: q }]);
                                setIsChatLoading(true);
                                try {
                                  const response = await api.chatWithAI(currentCompany.id, q + ' (En el contexto de gestion de riesgos)');
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: response.answer }]);
                                } catch (error) {
                                  setChatMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, hubo un error.' }]);
                                } finally {
                                  setIsChatLoading(false);
                                }
                              }}
                              className="w-full text-left text-sm px-3 py-2 rounded-lg bg-gray-50 hover:bg-purple-10 hover:text-purple-700 transition-colors"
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

