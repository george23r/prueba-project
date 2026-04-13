'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { Brain, ArrowLeft, UserCircle, Mail, Shield, Building2 } from 'lucide-react';

export default function SettingsProfilePage() {
  const router = useRouter();
  const { user, token, isHydrated } = useAuthStore();
  const { currentCompany } = useCompanyStore();

  useEffect(() => {
    if (!isHydrated) return;
    if (!(user && token)) {
      router.push('/login');
    }
  }, [isHydrated, user, token, router]);

  if (!isHydrated || !(user && token)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">Perfil</h1>
              <p className="text-sm text-gray-500">Información de usuario y contexto de empresa</p>
            </div>
          </div>
          <Link href="/settings" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200">
            <ArrowLeft size={16} />
            Volver a Configuración
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <div className="flex items-center gap-3 mb-4">
            <UserCircle className="w-6 h-6 text-primary" />
            <h2 className="text-lg font-semibold">Cuenta</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-lg border bg-gray-50">
              <div className="flex items-center gap-2 mb-1 text-gray-600"><UserCircle size={16} /> Nombre</div>
              <p className="font-medium text-gray-900">{user.name}</p>
            </div>
            <div className="p-4 rounded-lg border bg-gray-50">
              <div className="flex items-center gap-2 mb-1 text-gray-600"><Mail size={16} /> Email</div>
              <p className="font-medium text-gray-900">{user.email}</p>
            </div>
            <div className="p-4 rounded-lg border bg-gray-50">
              <div className="flex items-center gap-2 mb-1 text-gray-600"><Shield size={16} /> Rol</div>
              <p className="font-medium text-gray-900">{user.role}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <div className="flex items-center gap-3 mb-4">
            <Building2 className="w-6 h-6 text-primary" />
            <h2 className="text-lg font-semibold">Empresa activa</h2>
          </div>
          {currentCompany ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-lg border bg-gray-50">
                <p className="text-gray-600 mb-1">Nombre</p>
                <p className="font-medium text-gray-900">{currentCompany.name}</p>
              </div>
              <div className="p-4 rounded-lg border bg-gray-50">
                <p className="text-gray-600 mb-1">Industria</p>
                <p className="font-medium text-gray-900">{currentCompany.industry}</p>
              </div>
              <div className="p-4 rounded-lg border bg-gray-50">
                <p className="text-gray-600 mb-1">Tamaño</p>
                <p className="font-medium text-gray-900">{currentCompany.size}</p>
              </div>
              <div className="p-4 rounded-lg border bg-gray-50">
                <p className="text-gray-600 mb-1">Moneda</p>
                <p className="font-medium text-gray-900">{currentCompany.currency}</p>
              </div>
              <div className="p-4 rounded-lg border bg-gray-50 md:col-span-2">
                <p className="text-gray-600 mb-1">País</p>
                <p className="font-medium text-gray-900">{currentCompany.country}</p>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">No hay empresa activa seleccionada.</p>
          )}
        </div>
      </main>
    </div>
  );
}
