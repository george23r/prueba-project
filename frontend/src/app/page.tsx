import Link from 'next/link';
import { 
  TrendingUp, 
  Brain, 
  BarChart3, 
  Shield, 
  Package, 
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Star
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">SmartBiz</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-gray-600 hover:text-primary transition-colors">Características</a>
            <a href="#how-it-works" className="text-gray-600 hover:text-primary transition-colors">Cómo funciona</a>
            <a href="#pricing" className="text-gray-600 hover:text-primary transition-colors">Precios</a>
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-gray-600 hover:text-primary font-medium">
              Iniciar sesión
            </Link>
            <Link 
              href="/register" 
              className="bg-primary hover:bg-primary/90 text-white px-5 py-2 rounded-lg font-medium transition-colors"
            >
              Comenzar gratis
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 bg-blue-100 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Star className="w-4 h-4" />
              <span>La plataforma #1 de inteligencia empresarial</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
              Tu cerebro financiero
              <span className="text-primary block">para empresas pequeñas</span>
            </h1>
            <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto">
              SmartBiz usa inteligencia artificial para analizar tus ventas, predecir demanda, 
              optimizar inventario y detectar gastos innecesarios. Toma decisiones basadas en datos.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link 
                href="/register" 
                className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-4 rounded-lg font-semibold text-lg transition-colors flex items-center justify-center gap-2"
              >
                Comenzar gratis
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link 
                href="/dashboard" 
                className="w-full sm:w-auto border-2 border-gray-200 hover:border-primary text-gray-700 hover:text-primary px-8 py-4 rounded-lg font-semibold text-lg transition-colors"
              >
                Ver demo
              </Link>
            </div>
            <p className="mt-4 text-gray-500 text-sm">
              No se requiere tarjeta de crédito • Configuración en 5 minutos
            </p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Todo lo que necesitas para hacer crecer tu negocio
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Funcionalidades poderosas diseñadas específicamente para pequeñas y medianas empresas
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-6">
                <BarChart3 className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Dashboard Inteligente</h3>
              <p className="text-gray-600">
                Visualiza tus ventas, gastos y ganancias en tiempo real. 
                Gráficos interactivos que te muestran el panorama completo.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center mb-6">
                <TrendingUp className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Predicción de Ventas</h3>
              <p className="text-gray-600">
                Nuestra IA predice tus ventas para los próximos 30, 60 y 90 días. 
                Anticipa la demanda y nunca te quedes sin inventario.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-purple-100 rounded-xl flex items-center justify-center mb-6">
                <Brain className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Insights Automáticos</h3>
              <p className="text-gray-600">
                Recibe alertas como "Las ventas bajaron 23% esta semana". 
                La IA te explica todo en lenguaje natural.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-orange-100 rounded-xl flex items-center justify-center mb-6">
                <Package className="w-7 h-7 text-orange-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Recomendaciones de Inventario</h3>
              <p className="text-gray-600">
                Sube cuándo comprar y cuánto. El sistema te dice exactamente 
                qué productos reordenar y cuándo para evitar faltantes.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-red-100 rounded-xl flex items-center justify-center mb-6">
                <AlertTriangle className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Detección de Gastos</h3>
              <p className="text-gray-600">
                Identifica gastos anómalos y oportunidades de reducción. 
                Optimiza tus costos sin sacrificar calidad.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 bg-teal-100 rounded-xl flex items-center justify-center mb-6">
                <Shield className="w-7 h-7 text-teal-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Análisis de Riesgos</h3>
              <p className="text-gray-600">
                Conoce la salud de tu negocio con nuestro índice de riesgo. 
                Identifica amenazas antes de que se conviertan en problemas.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Fácil de comenzar
            </h2>
            <p className="text-xl text-gray-600">
              En solo 3 pasos tendrás tu negocio analizado con IA
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                1
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Registra tu empresa</h3>
              <p className="text-gray-600">
                Crea tu cuenta y registra los datos básicos de tu negocio en minutos.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                2
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Ingresa tus datos</h3>
              <p className="text-gray-600">
                Registra ventas y gastos manualmente o importa desde CSV.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                3
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Recibe insights</h3>
              <p className="text-gray-600">
                La IA analiza todo y te da recomendaciones actionable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            ¿Listo para transformar tu negocio?
          </h2>
          <p className="text-xl text-white/80 mb-10 max-w-2xl mx-auto">
            Únete a miles de empresarios que ya están tomando decisiones inteligentes con SmartBiz
          </p>
          <Link 
            href="/register" 
            className="inline-block bg-white text-primary hover:bg-gray-100 px-8 py-4 rounded-lg font-semibold text-lg transition-colors"
          >
            Comenzar gratis ahora
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-gray-900 text-white">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold">SmartBiz</span>
            </div>
            <div className="flex items-center gap-8 text-gray-400">
              <a href="#" className="hover:text-white transition-colors">Términos</a>
              <a href="#" className="hover:text-white transition-colors">Privacidad</a>
              <a href="#" className="hover:text-white transition-colors">Contacto</a>
            </div>
            <p className="text-gray-400">
              © 2024 SmartBiz. Todos los derechos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

