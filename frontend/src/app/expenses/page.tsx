'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  DollarSign, Plus, Search, Download, Upload,
  Trash2, Edit, X, Calendar, Filter,
  FileText, FileSpreadsheet, TrendingUp, TrendingDown,
  AlertTriangle, RefreshCw, Menu, Brain,
  BarChart3, ShoppingCart, Package, Settings, LogOut, Building2
} from 'lucide-react';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';

interface Expense {
  id: string;
  category: string;
  description: string | null;
  amount: number;
  isRecurring: boolean;
  recurringPeriod: string | null;
  date: string;
  createdAt: string;
}

interface ExpenseSummary {
  totalExpenses: number;
  currentMonthExpenses: number;
  lastMonthExpenses: number;
  growth: number;
}

const EXPENSE_CATEGORIES = [
  { value: 'RENT', label: 'Alquiler' },
  { value: 'UTILITIES', label: 'Servicios' },
  { value: 'SALARIES', label: 'Salarios' },
  { value: 'MARKETING', label: 'Marketing' },
  { value: 'SUPPLIES', label: 'Suministros' },
  { value: 'EQUIPMENT', label: 'Equipos' },
  { value: 'INSURANCE', label: 'Seguros' },
  { value: 'TAXES', label: 'Impuestos' },
  { value: 'SOFTWARE', label: 'Software' },
  { value: 'TRAVEL', label: 'Viajes' },
  { value: 'MAINTENANCE', label: 'Mantenimiento' },
  { value: 'OTHER', label: 'Otros' },
];

const RECURRING_PERIODS = [
  { value: 'DAILY', label: 'Diario' },
  { value: 'WEEKLY', label: 'Semanal' },
  { value: 'MONTHLY', label: 'Mensual' },
  { value: 'YEARLY', label: 'Anual' },
];

const CHANNEL_LABELS: Record<string, string> = {
  RENT: 'Alquiler',
  UTILITIES: 'Servicios',
  SALARIES: 'Salarios',
  MARKETING: 'Marketing',
  SUPPLIES: 'Suministros',
  EQUIPMENT: 'Equipos',
  INSURANCE: 'Seguros',
  TAXES: 'Impuestos',
  SOFTWARE: 'Software',
  TRAVEL: 'Viajes',
  MAINTENANCE: 'Mantenimiento',
  OTHER: 'Otros',
};

const CHANNEL_COLORS: Record<string, string> = {
  RENT: 'bg-blue-100 text-blue-700',
  UTILITIES: 'bg-yellow-100 text-yellow-700',
  SALARIES: 'bg-purple-100 text-purple-700',
  MARKETING: 'bg-pink-100 text-pink-700',
  SUPPLIES: 'bg-orange-100 text-orange-700',
  EQUIPMENT: 'bg-indigo-100 text-indigo-700',
  INSURANCE: 'bg-red-100 text-red-700',
  TAXES: 'bg-green-100 text-green-700',
  SOFTWARE: 'bg-cyan-100 text-cyan-700',
  TRAVEL: 'bg-teal-100 text-teal-700',
  MAINTENANCE: 'bg-gray-100 text-gray-700',
  OTHER: 'bg-gray-100 text-gray-700',
};

const headerStyle = {
  font: { bold: true, color: { rgb: "FFFFFF" }, sz: 12 },
  fill: { fgColor: { rgb: "1F4E78" } },
  alignment: { horizontal: "center", vertical: "center" },
  border: {
    top: { style: "thin", color: { rgb: "CCCCCC" } },
    bottom: { style: "thin", color: { rgb: "CCCCCC" } },
    left: { style: "thin", color: { rgb: "CCCCCC" } },
    right: { style: "thin", color: { rgb: "CCCCCC" } }
  }
};

const cellStyle = {
  border: {
    top: { style: "thin", color: { rgb: "DDDDDD" } },
    bottom: { style: "thin", color: { rgb: "DDDDDD" } },
    left: { style: "thin", color: { rgb: "DDDDDD" } },
    right: { style: "thin", color: { rgb: "DDDDDD" } }
  }
};

const moneyStyle = {
  ...cellStyle,
  numFmt: '"$"#,##0.00'
};

export default function ExpensesPage() {
  const router = useRouter();
  const { isHydrated: authHydrated, user, token } = useAuthStore();
  const isAuthenticated = !!user && !!token;
  const { currentCompany, isHydrated: companyHydrated, setCurrentCompany, companies, setCompanies } = useCompanyStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isHydrated = authHydrated && companyHydrated;

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [importPreview, setImportPreview] = useState<any[]>([]);

  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Navigation items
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

  const handleLogout = () => {
    useAuthStore.getState().logout();
    router.push('/login');
  };

  // Form state
  const [formData, setFormData] = useState({
    category: 'OTHER',
    description: '',
    amount: 0,
    isRecurring: false,
    recurringPeriod: 'MONTHLY',
    date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
  }, [isAuthenticated, router, isHydrated]);

  // Load companies on mount if we have auth but no company
  useEffect(() => {
    if (!isHydrated || !isAuthenticated || currentCompany) return;

    const loadCompanies = async () => {
      try {
        const { companies } = await api.getCompanies();
        setCompanies(companies);
        if (companies.length > 0) {
          setCurrentCompany(companies[0]);
        }
      } catch (error) {
        console.error('Error loading companies:', error);
      }
    };

    loadCompanies();
  }, [isHydrated, isAuthenticated, currentCompany]);

  useEffect(() => {
    if (currentCompany) {
      loadData();
    }
  }, [currentCompany]);

  const loadData = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const expensesData = await api.getExpenses(currentCompany.id, {});
      const expensesList = Array.isArray(expensesData)
        ? expensesData
        : (expensesData.expenses || []);
      setExpenses(expensesList);

      // Get summary from dashboard or calculate manually
      const summaryData = await api.getExpenses(currentCompany.id, {});
      // Calculate summary from data
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      const currentMonthExp = expensesList.filter((e: Expense) => 
        new Date(e.date) >= currentMonthStart
      ).reduce((sum: number, e: Expense) => sum + Number(e.amount), 0);

      const lastMonthExp = expensesList.filter((e: Expense) => {
        const date = new Date(e.date);
        return date >= lastMonthStart && date <= lastMonthEnd;
      }).reduce((sum: number, e: Expense) => sum + Number(e.amount), 0);

      const growth = lastMonthExp > 0 
        ? ((currentMonthExp - lastMonthExp) / lastMonthExp) * 100 
        : 0;

      setSummary({
        totalExpenses: expensesList.reduce((sum: number, e: Expense) => sum + Number(e.amount), 0),
        currentMonthExpenses: currentMonthExp,
        lastMonthExpenses: lastMonthExp,
        growth,
      });
    } catch (error) {
      console.error('Error loading expenses:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadExpensesWithFilters = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const filters: any = {};
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (categoryFilter) filters.category = categoryFilter;

      const data = await api.getExpenses(currentCompany.id, filters);
      setExpenses(Array.isArray(data) ? data : (data.expenses || []));
    } catch (error) {
      console.error('Error loading expenses:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (currentCompany) {
      loadExpensesWithFilters();
    }
  }, [categoryFilter, startDate, endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCompany) return;

    try {
      const expenseData = {
        ...formData,
        amount: Number(formData.amount),
        date: formData.date,
      };

      if (editingExpense) {
        await api.updateExpense(currentCompany.id, editingExpense.id, expenseData);
      } else {
        await api.createExpense(currentCompany.id, expenseData);
      }

      setShowModal(false);
      setEditingExpense(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving expense:', error);
      alert('Error al guardar el gasto');
    }
  };

  const handleDelete = async (expenseId: string) => {
    if (!currentCompany || !confirm('¿Estás seguro de eliminar este gasto?')) return;

    try {
      // Use the expenses endpoint directly
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api'}/companies/${currentCompany.id}/expenses/${expenseId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      loadData();
    } catch (error) {
      console.error('Error deleting expense:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      category: 'OTHER',
      description: '',
      amount: 0,
      isRecurring: false,
      recurringPeriod: 'MONTHLY',
      date: new Date().toISOString().split('T')[0],
    });
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      category: expense.category,
      description: expense.description || '',
      amount: Number(expense.amount),
      isRecurring: expense.isRecurring,
      recurringPeriod: expense.recurringPeriod || 'MONTHLY',
      date: new Date(expense.date).toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  // Export to PDF
  const exportToPDF = () => {
    const doc = new jsPDF();

    // Title
    doc.setFontSize(18);
    doc.text('Reporte de Gastos', 14, 22);

    // Company name
    doc.setFontSize(12);
    doc.text(currentCompany?.name || '', 14, 32);

    // Date range
    const dateRange = startDate && endDate
      ? `Desde: ${formatDate(startDate)} Hasta: ${formatDate(endDate)}`
      : 'Todos los gastos';
    doc.text(dateRange, 14, 40);

    // Summary
    doc.setFontSize(14);
    doc.text('Resumen', 14, 52);
    doc.setFontSize(10);
    doc.text(`Total de gastos: ${formatCurrency(summary?.totalExpenses || 0, currentCompany?.currency || 'USD')}`, 14, 60);
    doc.text(`Gastos del mes: ${formatCurrency(summary?.currentMonthExpenses || 0, currentCompany?.currency || 'USD')}`, 14, 66);
    doc.text(`Crecimiento: ${summary?.growth || 0}%`, 14, 72);

    // Table header
    let yPos = 85;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Fecha', 14, yPos);
    doc.text('Categoría', 50, yPos);
    doc.text('Descripción', 90, yPos);
    doc.text('Monto', 160, yPos);

    yPos += 6;
    doc.line(14, yPos - 2, 196, yPos - 2);

    // Table data
    doc.setFont('helvetica', 'normal');
    filteredExpenses.forEach((expense) => {
      yPos += 8;
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text(formatDate(expense.date), 14, yPos);
      doc.text(CHANNEL_LABELS[expense.category] || expense.category, 50, yPos);
      doc.text((expense.description || '-').substring(0, 30), 90, yPos);
      doc.text(formatCurrency(Number(expense.amount), currentCompany?.currency || 'USD'), 160, yPos);
    });

    // Total
    yPos += 10;
    const total = filteredExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total: ${formatCurrency(total, currentCompany?.currency || 'USD')}`, 160, yPos);

    doc.save(`gastos_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Export to Excel
  const exportToExcel = () => {
    const currency = currentCompany?.currency || 'USD';

    const moneyStyle = {
      ...cellStyle,
      numFmt: '"$"#,##0.00'
    };

    const headers = [
      { v: "Fecha", s: headerStyle },
      { v: "Categoría", s: headerStyle },
      { v: "Descripción", s: headerStyle },
      { v: "Monto", s: headerStyle },
      { v: "Recurrente", s: headerStyle },
      { v: "Período", s: headerStyle },
    ];

    const rows: any[] = filteredExpenses.map(expense => [
      { v: formatDate(expense.date), s: cellStyle },
      { v: CHANNEL_LABELS[expense.category] || expense.category, s: cellStyle },
      { v: expense.description || "-", s: cellStyle },
      { v: Number(expense.amount), s: moneyStyle },
      { v: expense.isRecurring ? 'Sí' : 'No', s: cellStyle },
      { v: expense.recurringPeriod ? RECURRING_PERIODS.find(p => p.value === expense.recurringPeriod)?.label || expense.recurringPeriod : '-', s: cellStyle },
    ]);

    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    const wb = XLSX.utils.book_new();
    const wsData = [
      [{ v: currentCompany?.name || 'Empresa', s: { font: { bold: true, sz: 16 } } }],
      [{ v: 'Reporte de Gastos', s: { font: { bold: true, sz: 14 } } }],
      [{ v: `Fecha de exportación: ${new Date().toLocaleDateString()}`, s: { font: { italic: true, sz: 10 } } }],
      [],
      [{ v: 'Filtros:', s: { font: { bold: true } } }],
      [{ v: categoryFilter ? `Categoría: ${CHANNEL_LABELS[categoryFilter] || categoryFilter}` : 'Categoría: Todas' }],
      [{ v: startDate && endDate ? `Período: ${formatDate(startDate)} - ${formatDate(endDate)}` : 'Período: Todos' }],
      [],
      headers,
      ...rows,
      [],
      [{ v: 'RESUMEN', s: { font: { bold: true }, fill: { fgColor: { rgb: 'E0E0E0' } } } }],
      [{ v: 'Total Gastos:', s: { font: { bold: true } }}, { v: totalExpenses, s: { numFmt: '$#,##0.00' } }],
      [{ v: 'Gastos del Mes:', s: { font: { bold: true } }}, { v: summary?.currentMonthExpenses || 0, s: { numFmt: '$#,##0.00' } }],
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!cols'] = [
      { wch: 12 }, // Fecha
      { wch: 15 }, // Categoría
      { wch: 30 }, // Descripción
      { wch: 15 }, // Monto
      { wch: 10 }, // Recurrente
      { wch: 12 }, // Período
    ];
    ws['!freeze'] = { xSplit: 0, ySplit: 9 };

    XLSX.utils.book_append_sheet(wb, ws, 'Gastos');

    // Sheet 2: Resumen por categoría
    const categorySummary: Record<string, number> = {};
    filteredExpenses.forEach(expense => {
      const cat = CHANNEL_LABELS[expense.category] || expense.category;
      categorySummary[cat] = (categorySummary[cat] || 0) + Number(expense.amount);
    });

    const categoryData = Object.entries(categorySummary)
      .map(([name, amount]) => ({
        'Categoría': name,
        'Monto': amount,
        '% del Total': ((amount / totalExpenses) * 100).toFixed(1) + '%',
      }))
      .sort((a, b) => Number(b['% del Total'].replace('%', '')) - Number(a['% del Total'].replace('%', '')));

    if (categoryData.length > 0) {
      const wsCategoryData = [
        [{ v: 'Resumen por Categoría', s: { font: { bold: true, size: 14 } } }],
        [],
        Object.keys(categoryData[0]),
        ...categoryData.map(row => Object.values(row)),
      ];
      const wsCategory = XLSX.utils.aoa_to_sheet(wsCategoryData);
      wsCategory['!cols'] = [
        { wch: 20 },
        { wch: 15 },
        { wch: 12 },
      ];
      XLSX.utils.book_append_sheet(wb, wsCategory, 'Por Categoría');
    }

    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `gastos_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Download Excel template
  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();

    const templateData = [
      [{ v: 'Plantilla de Importación de Gastos', s: { font: { bold: true, sz: 14 } } }],
      [{ v: 'Instrucciones:', s: { font: { bold: true } }}],
      [{ v: '1. Complete los datos de cada fila' }],
      [{ v: '2. La Fecha debe estar en formato YYYY-MM-DD (ej: 2026-03-07)' }],
      [{ v: '3. Categoría debe ser una de las opciones válidas' }],
      [{ v: '4. El Monto debe ser un número' }],
      [],
      [{ v: 'CATEGORÍAS VÁLIDAS:', s: { font: { bold: true, fill: { fgColor: { rgb: 'FFCCCC' } } } }}],
      EXPENSE_CATEGORIES.map(c => [c.value, c.label]).flat(),
      [],
      [{ v: 'EJEMPLO:', s: { font: { bold: true, fill: { fgColor: { rgb: 'E0E0E0' } } } }}],
      [
        { v: 'Fecha', s: headerStyle },
        { v: 'Categoría', s: headerStyle },
        { v: 'Descripción', s: headerStyle },
        { v: 'Monto', s: headerStyle },
        { v: 'Recurrente', s: headerStyle },
        { v: 'Período', s: headerStyle },
      ],
      [
        { v: '2026-03-07', s: cellStyle },
        { v: 'RENT', s: cellStyle },
        { v: 'Alquiler oficina', s: cellStyle },
        { v: 1500000, s: moneyStyle },
        { v: 'Sí', s: cellStyle },
        { v: 'MONTHLY', s: cellStyle },
      ],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 12 },
      { wch: 15 },
      { wch: 25 },
      { wch: 12 },
      { wch: 10 },
      { wch: 12 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');

    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'plantilla_gastos.xlsx');
  };

  // Handle Excel import
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const mappedData = jsonData.map((row: any, index: number) => {
        const dateValue = row.Fecha || row.date;
        let dateStr = '';
        
        if (typeof dateValue === 'number') {
          const date = new Date((dateValue - 25569) * 86400 * 1000);
          dateStr = date.toISOString().split('T')[0];
        } else if (dateValue) {
          dateStr = String(dateValue).trim();
        }

        const categoryValue = row.Categoría || row.category || row.Category;
        const validCategory = EXPENSE_CATEGORIES.find(c => 
          c.value === categoryValue || c.label === categoryValue
        );

        const amount = parseFloat(row.Monto || row.amount || row.Amount) || 0;
        const isRecurring = row.Recurrente === 'Sí' || row.Recurrente === 'Yes' || row.isRecurring === true;
        const recurringPeriod = row.Período || row.period || row.Period || 'MONTHLY';

        return {
          row: index + 2,
          date: dateStr,
          category: validCategory?.value || 'OTHER',
          description: row.Descripción || row.description || '',
          amount,
          isRecurring,
          recurringPeriod,
          valid: !!dateStr && !!validCategory && amount > 0,
          errors: !dateStr ? ['Fecha requerida'] : !validCategory ? ['Categoría inválida'] : amount <= 0 ? ['Monto inválido'] : [],
        };
      });

      setImportPreview(mappedData);
    } catch (error) {
      console.error('Error parsing Excel file:', error);
      alert('Error al leer el archivo Excel');
    }
  };

  const executeImport = async () => {
    if (!currentCompany) return;

    const validRows = importPreview.filter(row => row.valid);
    let imported = 0;
    let errors = 0;

    for (const row of validRows) {
      try {
        await api.createExpense(currentCompany.id, {
          category: row.category,
          description: row.description,
          amount: row.amount,
          isRecurring: row.isRecurring,
          recurringPeriod: row.recurringPeriod,
          date: row.date,
        });
        imported++;
      } catch (error) {
        console.error('Error importing expense:', error);
        errors++;
      }
    }

    alert(`Se importaron ${imported} gastos correctamente${errors > 0 ? `. ${errors} errores` : ''}`);
    setShowImportModal(false);
    setImportPreview([]);
    loadData();

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const filteredExpenses = expenses.filter(expense => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      expense.description?.toLowerCase().includes(searchLower) ||
      CHANNEL_LABELS[expense.category]?.toLowerCase().includes(searchLower);

    const matchesCategory = !categoryFilter || expense.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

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
                item.id === 'expenses' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Gestión de Gastos</h1>
              <p className="text-gray-500 mt-1">{currentCompany.name}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => downloadTemplate()}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Download size={20} />
                Descargar Plantilla
              </button>
              <button
                onClick={() => { setShowImportModal(true); setImportPreview([]); }}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
              >
                <Upload size={20} />
                Importar Excel
              </button>
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  <Download size={20} />
                  Exportar
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border z-10">
                    <button
                      onClick={() => { exportToPDF(); setShowExportMenu(false); }}
                      className="flex items-center gap-2 w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-100"
                    >
                      <FileText size={16} />
                      Exportar PDF
                    </button>
                    <button
                      onClick={() => { exportToExcel(); setShowExportMenu(false); }}
                      className="flex items-center gap-2 w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-100"
                    >
                      <FileSpreadsheet size={16} />
                      Exportar Excel
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={() => { resetForm(); setEditingExpense(null); setShowModal(true); }}
                className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
              >
                <Plus size={20} />
                Nuevo Gasto
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="p-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-red-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-red-600" />
              </div>
              <span className={`flex items-center text-sm ${(summary?.growth ?? 0) >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                {(summary?.growth ?? 0) >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                {Math.abs(summary?.growth ?? 0)}%
              </span>
            </div>
            <p className="text-sm text-gray-500">Gastos del mes</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(summary?.currentMonthExpenses || 0, currentCompany.currency)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gray-100 rounded-lg">
                <Calendar className="w-6 h-6 text-gray-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Gastos del mes anterior</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(summary?.lastMonthExpenses || 0, currentCompany.currency)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-orange-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-orange-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Total gastos</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(summary?.totalExpenses || 0, currentCompany.currency)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Filter className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Total transacciones</p>
            <p className="text-2xl font-bold text-gray-900">
              {expenses.length}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Buscar gastos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">Todas las categorías</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <Calendar size={20} className="text-gray-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <span className="text-gray-400">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <button
              onClick={() => { setSearchTerm(''); setCategoryFilter(''); setStartDate(''); setEndDate(''); }}
              className="px-4 py-2 text-gray-600 hover:text-gray-900"
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {/* Expenses Table */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <DollarSign size={48} className="mb-4 text-gray-300" />
              <p className="text-lg font-medium">No hay gastos registrados</p>
              <p className="text-sm">Registra tu primer gasto para comenzar</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Categoría</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Descripción</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Monto</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Recurrente</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredExpenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatDate(expense.date)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${CHANNEL_COLORS[expense.category] || 'bg-gray-100 text-gray-700'}`}>
                          {CHANNEL_LABELS[expense.category] || expense.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {expense.description || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(Number(expense.amount), currentCompany.currency)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {expense.isRecurring ? (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-600">
                            <RefreshCw size={12} />
                            {RECURRING_PERIODS.find(p => p.value === expense.recurringPeriod)?.label || expense.recurringPeriod}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                        <button
                          onClick={() => openEditModal(expense)}
                          className="text-blue-600 hover:text-blue-900 mr-3"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(expense.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Expense Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold">
                {editingExpense ? 'Editar Gasto' : 'Nuevo Gasto'}
              </h2>
              <button
                onClick={() => { setShowModal(false); setEditingExpense(null); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categoría *
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descripción
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  placeholder="Ej: Alquiler mensual de oficina"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Monto *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha *
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isRecurring"
                  checked={formData.isRecurring}
                  onChange={(e) => setFormData({ ...formData, isRecurring: e.target.checked })}
                  className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                />
                <label htmlFor="isRecurring" className="text-sm text-gray-700">
                  Gasto recurrente
                </label>
              </div>

              {formData.isRecurring && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Período de recurrencia
                  </label>
                  <select
                    value={formData.recurringPeriod}
                    onChange={(e) => setFormData({ ...formData, recurringPeriod: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  >
                    {RECURRING_PERIODS.map((period) => (
                      <option key={period.value} value={period.value}>{period.label}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setEditingExpense(null); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                >
                  {editingExpense ? 'Actualizar' : 'Registrar'} Gasto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold">Importar Gastos desde Excel</h2>
              <button
                onClick={() => { setShowImportModal(false); setImportPreview([]); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-medium text-blue-800 mb-2">Formato esperado del Excel:</h3>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• <strong>Fecha:</strong> Fecha del gasto (YYYY-MM-DD)</li>
                  <li>• <strong>Categoría:</strong> Una de las categorías válidas (RENT, UTILITIES, etc.)</li>
                  <li>• <strong>Descripción:</strong> Descripción del gasto (opcional)</li>
                  <li>• <strong>Monto:</strong> Cantidad del gasto (requerido)</li>
                  <li>• <strong>Recurrente:</strong> "Sí" o "No" (opcional)</li>
                  <li>• <strong>Período:</strong> DAILY, WEEKLY, MONTHLY, YEARLY (opcional)</li>
                </ul>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Seleccionar archivo Excel
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {importPreview.length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-700 mb-2">
                    Vista previa ({importPreview.length} gastos)
                  </h3>
                  <div className="max-h-64 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Fecha</th>
                          <th className="px-3 py-2 text-left">Categoría</th>
                          <th className="px-3 py-2 text-left">Monto</th>
                          <th className="px-3 py-2 text-left">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importPreview.slice(0, 20).map((row, idx) => (
                          <tr key={idx} className={row.valid ? '' : 'bg-red-50'}>
                            <td className="px-3 py-2">{row.date}</td>
                            <td className="px-3 py-2">{CHANNEL_LABELS[row.category] || row.category}</td>
                            <td className="px-3 py-2">{formatCurrency(row.amount, currentCompany.currency)}</td>
                            <td className="px-3 py-2">
                              {row.valid ? (
                                <span className="text-green-600">✓ Válido</span>
                              ) : (
                                <span className="text-red-600">✗ {row.errors.join(', ')}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importPreview.length > 20 && (
                    <p className="text-sm text-gray-500 mt-2">
                      ...y {importPreview.length - 20} gastos más
                    </p>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => { setShowImportModal(false); setImportPreview([]); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeImport}
                  disabled={importPreview.length === 0}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Importar {importPreview.filter(r => r.valid).length} Gastos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </main>
    </div>
  );
}

