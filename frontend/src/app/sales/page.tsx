'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency, formatDate, toInputDateFormat } from '@/lib/utils';
import {
  ShoppingCart, Plus, Search, Filter, Download, Upload,
  ArrowUpRight, ArrowDownRight, Trash2, Edit, X, Calendar,
  DollarSign, TrendingUp, Package, FileSpreadsheet, FileText,
  ChevronDown, ChevronRight, Brain, Settings, LogOut, Menu,
  BarChart3, AlertTriangle, Building2
} from 'lucide-react';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';

interface SaleItem {
  id: string;
  productId: string;
  product: { name: string; sku: string | null } | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface Sale {
  id: string;
  items: SaleItem[];
  totalPrice: number;
  channel: 'ONLINE' | 'OFFLINE' | 'BOTH';
  customerName: string | null;
  notes: string | null;
  date: string;
  createdAt: string;
}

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

const headers = [
  { v: "Fecha", s: headerStyle },
  { v: "Producto", s: headerStyle },
  { v: "Cliente", s: headerStyle },
  { v: "Cantidad", s: headerStyle },
  { v: "Precio Unitario", s: headerStyle },
  { v: "Total", s: headerStyle },
  { v: "Canal", s: headerStyle },
  { v: "Notas", s: headerStyle },
];



const moneyStyle = {
  ...cellStyle,
  numFmt: '"$"#,##0.00'
};

const parseExcelDate = (value: any) => {
  if (!value) return new Date().toISOString().split('T')[0];

  if (typeof value === "number") {
    const date = new Date((value - 25569) * 86400 * 1000);
    return date.toISOString().split("T")[0];
  }

  return value;
};

interface SalesSummary {
  totalRevenue: number;
  totalTransactions: number;
  currentMonthRevenue: number;
  lastMonthRevenue: number;
  currentMonthTransactions: number;
  growth: number;
}

interface Product {
  id: string;
  name: string;
  sku: string | null;
  sellingPrice: number;
  currentStock: number;
}

// Interface for items in the sale form
interface SaleItemForm {
  productId: string;
  quantity: number;
  unitPrice: number;
}

// Helper para obtener el primer item de la venta
const getFirstItem = (items: SaleItem[] | undefined) => items && items.length > 0 ? items[0] : null;

export default function SalesPage() {
  const router = useRouter();
  const { isHydrated: authHydrated, user, token, logout } = useAuthStore();
  const isAuthenticated = !!user && !!token;
  const { currentCompany, isHydrated: companyHydrated, setCurrentCompany, companies, setCompanies } = useCompanyStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isHydrated = authHydrated && companyHydrated;

  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [importPreview, setImportPreview] = useState<any[]>([]);

  // Sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // Estado para filas expandidas (múltiples productos)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // Funciones para expandir/colapsar filas
  const toggleRow = (saleId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(saleId)) {
        newSet.delete(saleId);
      } else {
        newSet.add(saleId);
      }
      return newSet;
    });
  };

  const isRowExpanded = (saleId: string) => expandedRows.has(saleId);

  // Form state - ahora soporta múltiples productos
  const [items, setItems] = useState<SaleItemForm[]>([
    { productId: '', quantity: 1, unitPrice: 0 }
  ]);
  const [formData, setFormData] = useState({
    channel: 'ONLINE' as 'ONLINE' | 'OFFLINE' | 'BOTH',
    customerName: '',
    notes: '',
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
      const [salesData, summaryData, productsData] = await Promise.all([
        api.getSales(currentCompany.id, {}),
        api.getSalesSummary(currentCompany.id),
        api.getProducts(currentCompany.id),
      ]);
      setSales(Array.isArray(salesData) ? salesData : (salesData.sales || []));
      setSummary(summaryData);
      // Handle both array and object with products property
      const productsList = Array.isArray(productsData)
        ? productsData
        : (productsData.products || []);
      setProducts(productsList);
    } catch (error) {
      console.error('Error loading sales:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSalesWithFilters = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const filters: any = {};
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (channelFilter) filters.channel = channelFilter;

      const data = await api.getSales(currentCompany.id, filters);
      setSales(Array.isArray(data) ? data : (data.sales || []));
    } catch (error) {
      console.error('Error loading sales:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (currentCompany) {
      loadSalesWithFilters();
    }
  }, [channelFilter, startDate, endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCompany) return;

    try {
      // Filtrar items vacíos
      const validItems = items.filter(item => item.productId && item.quantity > 0);
      
      if (validItems.length === 0) {
        alert('Por favor agrega al menos un producto');
        return;
      }

      // Preparar datos para el backend (formato de múltiples items)
      const saleData = {
        items: validItems.map(item => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
        channel: formData.channel,
        customerName: formData.customerName || undefined,
        notes: formData.notes || undefined,
        date: formData.date,
      };

      if (editingSale) {
        // Para edición, usamos el formato legacy (single item)
        await api.updateSale(currentCompany.id, editingSale.id, {
          channel: formData.channel,
          customerName: formData.customerName || undefined,
          notes: formData.notes || undefined,
          date: formData.date,
        });
      } else {
        await api.createSale(currentCompany.id, saleData);
      }

      setShowModal(false);
      setEditingSale(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving sale:', error);
      alert('Error al guardar la venta');
    }
  };

  const handleDelete = async (saleId: string) => {
    if (!currentCompany || !confirm('¿Estás seguro de eliminar esta venta?')) return;

    try {
      await api.deleteSale(currentCompany.id, saleId);
      loadData();
    } catch (error) {
      console.error('Error deleting sale:', error);
    }
  };

  const resetForm = () => {
    setItems([{ productId: '', quantity: 1, unitPrice: 0 }]);
    setFormData({
      channel: 'ONLINE',
      customerName: '',
      notes: '',
      date: new Date().toISOString().split('T')[0],
    });
  };

  const openEditModal = (sale: Sale) => {
    const saleItems = sale.items || [];
    setEditingSale(sale);
    // Cargar los items de la venta para edición
    if (saleItems.length > 0) {
      setItems(saleItems.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })));
    } else {
      setItems([{ productId: '', quantity: 1, unitPrice: 0 }]);
    }
    
    // Extraer la fecha en formato YYYY-MM-DD correctamente
    // El backend devuelve fechas en formato ISO que pueden tener desfase de timezone
    // Por ejemplo: "2024-03-09T00:00:00.000Z" -> necesitamos "2024-03-09"
    let saleDate = '';
    if (sale.date) {
      if (sale.date.includes('T')) {
        // Es formato ISO del backend - extraer la parte de fecha y agregar un día para contrarrestar el timezone
        const [year, month, day] = sale.date.split('T')[0].split('-').map(Number);
        // Crear fecha y agregar un día para contrarrestar el timezone negativo de México
        const dateObj = new Date(year, month - 1, day);
        dateObj.setDate(dateObj.getDate() + 1);
        const newYear = dateObj.getFullYear();
        const newMonth = String(dateObj.getMonth() + 1).padStart(2, '0');
        const newDay = String(dateObj.getDate()).padStart(2, '0');
        saleDate = `${newYear}-${newMonth}-${newDay}`;
      } else {
        saleDate = sale.date;
      }
    }
    
    setFormData({
      channel: sale.channel,
      customerName: sale.customerName || '',
      notes: sale.notes || '',
      date: saleDate,
    });
    setShowModal(true);
  };

  // Funciones para manejar múltiples productos
  const addItem = () => {
    setItems([...items, { productId: '', quantity: 1, unitPrice: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const updateItem = (index: number, field: keyof SaleItemForm, value: string | number) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Si se selecciona un producto, auto-llenar el precio
    if (field === 'productId' && value) {
      const product = products.find(p => p.id === value);
      if (product) {
        newItems[index].unitPrice = Number(product.sellingPrice);
      }
    }
    
    setItems(newItems);
  };

  // Calcular el total de la venta
  const calculateTotal = () => {
    return items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
  };

  const filteredSales = useMemo(() => {
  const searchLower = searchTerm.toLowerCase();

  return sales.filter(sale => {
    // Search in items (products)
    const productNames = sale.items?.map(item => item.product?.name?.toLowerCase() || '').join(' ');
    const matchesProduct = productNames.includes(searchLower);
    const matchesCustomer = sale.customerName?.toLowerCase().includes(searchLower) || false;
    const matchesNotes = sale.notes?.toLowerCase().includes(searchLower) || false;
    
    return matchesProduct || matchesCustomer || matchesNotes;
  });
}, [sales, searchTerm]);

  // Export to PDF
  const exportToPDF = () => {
    const doc = new jsPDF();

    // Title
    doc.setFontSize(18);
    doc.text('Reporte de Ventas', 14, 22);

    // Company name
    doc.setFontSize(12);
    doc.text(currentCompany?.name || '', 14, 32);

    // Date range
    const dateRange = startDate && endDate
      ? `Desde: ${formatDate(startDate)} Hasta: ${formatDate(endDate)}`
      : 'Todas las fechas';
    doc.text(dateRange, 14, 40);

    // Summary
    doc.setFontSize(14);
    doc.text('Resumen', 14, 52);
    doc.setFontSize(10);
    doc.text(`Total de transacciones: ${summary?.totalTransactions || 0}`, 14, 60);
    doc.text(`Ventas del mes: ${formatCurrency(summary?.currentMonthRevenue || 0, currentCompany?.currency || 'USD')}`, 14, 66);
    doc.text(`Crecimiento: ${summary?.growth || 0}%`, 14, 72);

    // Table header
    let yPos = 85;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Fecha', 14, yPos);
    doc.text('Producto', 40, yPos);
    doc.text('Cliente', 90, yPos);
    doc.text('Cant.', 130, yPos);
    doc.text('Total', 160, yPos);

    yPos += 6;
    doc.line(14, yPos - 2, 196, yPos - 2);

    // Table data
    doc.setFont('helvetica', 'normal');
    filteredSales.forEach((sale) => {
      const firstItem = getFirstItem(sale.items);
      yPos += 8;
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text(formatDate(sale.date), 14, yPos);
      doc.text(firstItem?.product?.name || 'Sin producto', 40, yPos);
      doc.text(sale.customerName || '-', 90, yPos);
      doc.text((firstItem?.quantity || 0).toString(), 130, yPos);
      doc.text(formatCurrency(Number(sale.totalPrice), currentCompany?.currency || 'USD'), 160, yPos);
    });

    // Total
    yPos += 10;
    const total = filteredSales.reduce((sum, sale) => sum + Number(sale.totalPrice), 0);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total: ${formatCurrency(total, currentCompany?.currency || 'USD')}`, 160, yPos);

    doc.save(`ventas_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Export to Excel - ahora soporta múltiples productos por venta
  const exportToExcel = () => {
    const currency = currentCompany?.currency || 'USD';

    // Calcular totales correctamente desde items
    const totalRevenue = filteredSales.reduce((sum, sale) => sum + Number(sale.totalPrice), 0);
    const totalQuantity = filteredSales.reduce((sum, sale) => {
      return sum + (sale.items?.reduce((itemSum, item) => itemSum + item.quantity, 0) || 0);
    }, 0);
    const avgTicket = filteredSales.length > 0 ? totalRevenue / filteredSales.length : 0;

    // Crear datos con todos los productos de cada venta (una fila por cada producto)
    const rows: any[] = [];
    filteredSales.forEach((sale) => {
      // Si hay items, crear una fila por cada item
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach((item) => {
          rows.push([
            { v: formatDate(sale.date), s: cellStyle },
            { v: item.product?.name || "Sin producto", s: cellStyle },
            { v: sale.customerName || "-", s: cellStyle },
            { v: item.quantity, s: cellStyle },
            { v: Number(item.unitPrice), s: moneyStyle },
            { v: Number(item.totalPrice), s: moneyStyle },
            { v: getChannelLabel(sale.channel), s: cellStyle },
            { v: sale.notes || "", s: cellStyle },
          ]);
        });
      } else {
        // Venta sin items - usar el formato legacy
        rows.push([
          { v: formatDate(sale.date), s: cellStyle },
          { v: "Sin producto", s: cellStyle },
          { v: sale.customerName || "-", s: cellStyle },
          { v: 0, s: cellStyle },
          { v: 0, s: moneyStyle },
          { v: Number(sale.totalPrice), s: moneyStyle },
          { v: getChannelLabel(sale.channel), s: cellStyle },
          { v: sale.notes || "", s: cellStyle },
        ]);
      }
    });

    // Crear workbook
    const wb = XLSX.utils.book_new();

    // Sheet 1: Datos de ventas
    const wsData = [
  [{ v: currentCompany?.name || 'Empresa', s: { font: { bold: true, sz: 16 } } }],
  [{ v: 'Reporte de Ventas', s: { font: { bold: true, sz: 14 } } }],
  [{ v: `Fecha de exportación: ${new Date().toLocaleDateString()}`, s: { font: { italic: true, sz: 10 } } }],
  [],
  [{ v: 'Filtros:', s: { font: { bold: true } } }],
  [{ v: startDate && endDate ? `Período: ${formatDate(startDate)} - ${formatDate(endDate)}` : 'Período: Todas las fechas' }],
  [{ v: channelFilter ? `Canal: ${getChannelLabel(channelFilter)}` : 'Canal: Todos' }],
  [],
  headers,
  ...rows,
  [],
  [{ v: 'RESUMEN', s: { font: { bold: true }, fill: { fgColor: { rgb: 'E0E0E0' } } } }],
  [{ v: 'Total Transacciones:', s: { font: { bold: true } } }, { v: filteredSales.length }],
  [{ v: 'Cantidad Total Vendida:', s: { font: { bold: true } } }, { v: totalQuantity }],
  [{ v: 'Ingresos Totales:', s: { font: { bold: true } } }, { v: totalRevenue, s: { numFmt: '$#,##0.00' } }],
  [{ v: 'Ticket Promedio:', s: { font: { bold: true } } }, { v: avgTicket, s: { numFmt: '$#,##0.00' } }],
];

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Establecer ancho de columnas
    ws['!cols'] = [
      { wch: 12 }, // Fecha
      { wch: 25 }, // Producto
      { wch: 20 }, // Cliente
      { wch: 10 }, // Cantidad
      { wch: 12 }, // P. Unitario
      { wch: 12 }, // Total
      { wch: 12 }, // Canal
      { wch: 25 }, // Notas
    ];
    ws['!freeze'] = { xSplit: 0, ySplit: 9 };

    XLSX.utils.book_append_sheet(wb, ws, 'Ventas');

    // Sheet 2: Resumen por producto
    const productSummary: Record<string, { quantity: number; revenue: number }> = {};
    filteredSales.forEach(sale => {
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach(item => {
          const productName = item.product?.name || 'Sin producto';
          if (!productSummary[productName]) {
            productSummary[productName] = { quantity: 0, revenue: 0 };
          }
          productSummary[productName].quantity += item.quantity;
          productSummary[productName].revenue += Number(item.totalPrice);
        });
      } else {
        // Venta sin items - usar el total directo
        const productName = 'Sin producto';
        if (!productSummary[productName]) {
          productSummary[productName] = { quantity: 0, revenue: 0 };
        }
        productSummary[productName].revenue += Number(sale.totalPrice);
      }
    });

    const productData = Object.entries(productSummary).map(([name, data]) => ({
      'Producto': name,
      'Cantidad Vendida': data.quantity,
      'Ingresos': data.revenue,
      '% del Total': ((data.revenue / totalRevenue) * 100).toFixed(1) + '%',
    }));

    if (productData.length > 0) {
      const wsProductData = [
  [{ v: 'Resumen por Producto', s: { font: { bold: true, size: 14 } } }],
  [],
  Object.keys(productData[0]),
  ...productData.map(row => Object.values(row)),
];
      const wsProduct = XLSX.utils.aoa_to_sheet(wsProductData);
      wsProduct['!cols'] = [
        { wch: 25 },
        { wch: 15 },
        { wch: 15 },
        { wch: 12 },
      ];
      XLSX.utils.book_append_sheet(wb, wsProduct, 'Por Producto');
    }

    // Generar archivo
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `ventas_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Download Excel template - solo formato
  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    
    // Create template data - solo formato
    const templateData = [
      [{ v: 'Plantilla de Importación de Ventas', s: { font: { bold: true, sz: 14 } } }],
      [{ v: 'Instrucciones:', s: { font: { bold: true } } }],
      [{ v: '1. Complete los datos de cada fila' }],
      [{ v: '2. La Fecha debe estar en formato YYYY-MM-DD (ej: 2026-03-07)' }],
      [{ v: '3. El Producto puede buscarse por nombre o SKU (debe existir en el sistema)' }],
      [{ v: '4. ID Pedido: Identificador único para agrupar múltiples productos en una misma venta' }],
      [{ v: '5. Cliente: Nombre del cliente (opcional)' }],
      [{ v: '6. Cantidad debe ser un número mayor a 0' }],
      [{ v: '7. Precio Unitario es el precio por unidad' }],
      [],
      [{ v: 'CAMPOS OBLIGATORIOS:', s: { font: { bold: true, fill: { fgColor: { rgb: 'FFCCCC' } } } } }],
      [{ v: 'Fecha, Producto (nombre o SKU), Cantidad, Precio Unitario' }],
      [],
      [{ v: 'EJEMPLO:', s: { font: { bold: true, fill: { fgColor: { rgb: 'E0E0E0' } } } } }],
      [
        { v: 'Fecha', s: headerStyle },
        { v: 'ID Pedido', s: headerStyle },
        { v: 'Producto', s: headerStyle },
        { v: 'Cliente', s: headerStyle },
        { v: 'Cantidad', s: headerStyle },
        { v: 'Precio Unitario', s: headerStyle },
        { v: 'Canal', s: headerStyle },
        { v: 'Notas', s: headerStyle },
      ],
      [
        { v: '2026-03-07', s: cellStyle },
        { v: 'PED-001', s: cellStyle },
        { v: 'Camisa', s: cellStyle },
        { v: 'Juan Pérez', s: cellStyle },
        { v: 10, s: cellStyle },
        { v: 20000, s: moneyStyle },
        { v: 'Online', s: cellStyle },
        { v: 'Venta de ejemplo', s: cellStyle },
      ],
      [
        { v: '2026-03-07', s: cellStyle },
        { v: 'PED-001', s: cellStyle },
        { v: 'Pantalon', s: cellStyle },
        { v: 'Juan Pérez', s: cellStyle },
        { v: 5, s: cellStyle },
        { v: 35000, s: moneyStyle },
        { v: 'Online', s: cellStyle },
        { v: 'Venta de ejemplo', s: cellStyle },
      ],
      [
        { v: '2026-03-08', s: cellStyle },
        { v: 'PED-002', s: cellStyle },
        { v: 'Zapatos', s: cellStyle },
        { v: 'Maria García', s: cellStyle },
        { v: 2, s: cellStyle },
        { v: 80000, s: moneyStyle },
        { v: 'Presencial', s: cellStyle },
        { v: '', s: cellStyle },
      ],
      [],
      [{ v: 'AGRUPACIÓN DE PRODUCTOS:', s: { font: { bold: true, fill: { fgColor: { rgb: 'E0E0E0' } } } } }],
      [{ v: '• Mismo ID Pedido + Fecha + Cliente = Misma venta con múltiples productos' }],
      [{ v: '• Sin ID Pedido: Misma Fecha + Mismo Cliente = Misma venta' }],
      [{ v: '• Cada fila sin ID Pedido ni coincidencia de fecha/cliente = Venta individual' }],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 12 },  // Fecha
      { wch: 12 },  // ID Pedido
      { wch: 20 },  // Producto
      { wch: 18 },  // Cliente
      { wch: 10 },  // Cantidad
      { wch: 15 },  // Precio Unitario
      { wch: 12 },  // Canal
      { wch: 25 },  // Notas
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
    
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'plantilla_ventas.xlsx');
  };

  // Handle Excel import with improved validation
  const handleImportClick = () => {
    setShowImportModal(true);
    setImportPreview([]);
  };

  // Función para buscar producto por nombre o SKU
  const findProduct = (searchTerm: string) => {
    if (!searchTerm) return null;
    const term = searchTerm.toLowerCase().trim();
    return products.find(p => 
      p.name.toLowerCase() === term || 
      (p.sku && p.sku.toLowerCase() === term)
    );
  };

  // Función para validar fecha
  const validateDate = (value: string): { valid: boolean; error?: string; date?: string } => {
    if (!value) {
      return { valid: false, error: 'Fecha requerida' };
    }
    
    // Si es número (fecha Excel)
    if (typeof value === 'number') {
      const date = new Date((value - 25569) * 86400 * 1000);
      if (isNaN(date.getTime())) {
        return { valid: false, error: 'Fecha inválida' };
      }
      return { valid: true, date: date.toISOString().split('T')[0] };
    }
    
    // Si es string
    const dateStr = String(value).trim();
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateStr)) {
      return { valid: false, error: 'Formato: YYYY-MM-DD' };
    }
    
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
      return { valid: false, error: 'Fecha inválida' };
    }
    
    return { valid: true, date: dateStr };
  };

  // Función para agrupar filas en ventas
  const groupRowsIntoSales = (rows: any[]) => {
    const salesMap = new Map<string, any>();
    
    rows.forEach((row, index) => {
      // Generar clave de grouping: ID Pedido o (Fecha + Cliente)
      let groupKey = '';
      if (row.orderId && row.orderId.trim()) {
        groupKey = `id:${row.orderId.trim()}`;
      } else if (row.date && row.customerName) {
        groupKey = `date:${row.date}:${row.customerName.trim().toLowerCase()}`;
      } else {
        groupKey = `row:${index}`;
      }
      
      if (!salesMap.has(groupKey)) {
        salesMap.set(groupKey, {
          items: [],
          channel: row.channel,
          customerName: row.customerName,
          date: row.date,
          notes: row.notes,
          errors: [],
          valid: true,
          rowNumbers: []
        });
      }
      
      const sale = salesMap.get(groupKey);
      sale.rowNumbers.push(row.row);
      
      // Agregar item a la venta
      if (row.productId) {
        sale.items.push({
          productId: row.productId,
          quantity: row.quantity,
          unitPrice: row.unitPrice,
        });
      }
      
      // Agregar errores
      if (row.errors && row.errors.length > 0) {
        sale.errors.push(...row.errors.map((e: string) => `Fila ${row.row}: ${e}`));
        sale.valid = false;
      }
    });
    
    return Array.from(salesMap.values());
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      // Validate and map data
      const mappedData = jsonData.map((row: any, index: number) => {
        // Validar fecha
        const dateValidation = validateDate(row.Fecha);
        
        // Buscar producto por nombre o SKU
        let productId: string | undefined;
        let productFound = false;
        let productName = row.Producto || '';
        
        if (productName) {
          const product = findProduct(productName);
          if (product) {
            productId = product.id;
            productFound = true;
          }
        }

        // Validar cantidad
        const quantity = parseInt(row.Cantidad);
        const quantityValid = !isNaN(quantity) && quantity > 0;
        
        // Validar precio
        const unitPrice = parseFloat(row['Precio Unitario']);
        const priceValid = !isNaN(unitPrice) && unitPrice >= 0;
        
        // Canal
        const channel = row.Canal === 'Online' ? 'ONLINE' : 
                       row.Canal === 'Presencial' ? 'OFFLINE' : 
                       row.Canal === 'Ambos' ? 'BOTH' : 'ONLINE';
        
        // Recopilar errores
        const errors: string[] = [];
        if (!dateValidation.valid) errors.push(dateValidation.error!);
        if (!quantityValid) errors.push('Cantidad inválida');
        if (!priceValid) errors.push('Precio inválido');
        
        // El producto es requerido - rechazar si no se encuentra
        if (!productFound && productName) {
          errors.push(`Producto "${productName}" no encontrado`);
        }

        const totalPrice = (quantityValid ? quantity : 0) * (priceValid ? unitPrice : 0);
        
        return {
          row: index + 2,
          productId,
          productName: productName || '',
          productFound,
          quantity: quantityValid ? quantity : 0,
          unitPrice: priceValid ? unitPrice : 0,
          totalPrice,
          channel,
          customerName: row.Cliente || '',
          orderId: row['ID Pedido'] || '',
          date: dateValidation.date || '',
          notes: row.Notas || '',
          valid: dateValidation.valid && quantityValid && priceValid && productFound,
          errors
        };
      });

      // Agrupar en ventas
      const groupedSales = groupRowsIntoSales(mappedData);
      
      // Guardar ambos para visualización
      setImportPreview(mappedData);
      
      // Guardar también los datos agrupados para la importación
      (window as any).__importGroupedSales = groupedSales;
      (window as any).__importRawData = mappedData;
    } catch (error) {
      console.error('Error parsing Excel file:', error);
      alert('Error al leer el archivo Excel');
    }
  };

  const handleImport = async () => {
    if (!currentCompany) return;

    const groupedSales = (window as any).__importGroupedSales as any[];
    if (!groupedSales || groupedSales.length === 0) {
      alert('No hay datos para importar');
      return;
    }

    let imported = 0;
    let errors = 0;
    const errorMessages: string[] = [];

    for (const sale of groupedSales) {
      if (!sale.valid || sale.items.length === 0) {
        errors++;
        if (sale.errors.length > 0) {
          errorMessages.push(...sale.errors.slice(0, 2));
        }
        continue;
      }

      try {
        // Enviar como venta con múltiples items
        await api.createSale(currentCompany.id, {
          items: sale.items,
          channel: sale.channel,
          customerName: sale.customerName || undefined,
          notes: sale.notes || undefined,
          date: sale.date,
        });
        imported++;
      } catch (error: any) {
        console.error('Error importing sale:', error);
        errors++;
        errorMessages.push(`Error en venta: ${error.message || 'Error desconocido'}`);
      }
    }

    // Mostrar resultado
    let message = `Se importaron ${imported} ventas correctamente`;
    if (errors > 0) {
      message += `\n${errors} ventas con errores`;
    }
    if (errorMessages.length > 0) {
      message += `\n\nPrimeros errores:\n${errorMessages.slice(0, 3).join('\n')}`;
    }
    alert(message);
    
    setShowImportModal(false);
    setImportPreview([]);
    loadData();
    
    // Limpiar datos temporales
    delete (window as any).__importGroupedSales;
    delete (window as any).__importRawData;

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getChannelLabel = (channel?: string) => {
  switch (channel) {
    case 'ONLINE':
      return 'Online';
    case 'OFFLINE':
      return 'Presencial';
    case 'BOTH':
      return 'Ambos';
    default:
      return 'Todos';
  }
};

  const getChannelColor = (channel: string) => {
    switch (channel) {
      case 'ONLINE': return 'bg-blue-100 text-blue-700';
      case 'OFFLINE': return 'bg-purple-100 text-purple-700';
      case 'BOTH': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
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
                item.id === 'sales' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
        <header className="bg-white border-b border-gray-200">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Gestión de Ventas</h1>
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
                onClick={handleImportClick}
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
                onClick={() => { resetForm(); setEditingSale(null); setShowModal(true); }}
                className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
              >
                <Plus size={20} />
                Nueva Venta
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
              <div className="p-3 bg-green-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
              <span className={`flex items-center text-sm ${(summary?.growth ?? 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {(summary?.growth ?? 0) >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                {Math.abs(summary?.growth ?? 0)}%
              </span>
            </div>
            <p className="text-sm text-gray-500">Ventas del mes</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(summary?.currentMonthRevenue || 0, currentCompany.currency)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Ventas del mes anterior</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(summary?.lastMonthRevenue || 0, currentCompany.currency)}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-purple-100 rounded-lg">
                <ShoppingCart className="w-6 h-6 text-purple-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Transacciones del mes</p>
            <p className="text-2xl font-bold text-gray-900">
              {summary?.currentMonthTransactions || 0}
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-orange-100 rounded-lg">
                <Package className="w-6 h-6 text-orange-600" />
              </div>
            </div>
            <p className="text-sm text-gray-500">Total transacciones</p>
            <p className="text-2xl font-bold text-gray-900">
              {summary?.totalTransactions || 0}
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
                  placeholder="Buscar ventas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">Todos los canales</option>
              <option value="ONLINE">Online</option>
              <option value="OFFLINE">Presencial</option>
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
              onClick={() => { setSearchTerm(''); setChannelFilter(''); setStartDate(''); setEndDate(''); }}
              className="px-4 py-2 text-gray-600 hover:text-gray-900"
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : filteredSales.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <ShoppingCart size={48} className="mb-4 text-gray-300" />
              <p className="text-lg font-medium">No hay ventas registradas</p>
              <p className="text-sm">Registra tu primera venta para comenzar</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10"></th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Producto</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cliente</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cantidad</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Precio Unit.</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Canal</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredSales.map((sale) => {
                    const firstItem = getFirstItem(sale.items);
                    const hasMultipleItems = sale.items && sale.items.length > 1;
                    const isExpanded = isRowExpanded(sale.id);
                    
                    return (
                    <React.Fragment key={sale.id}>
                      <tr className="hover:bg-gray-50">
                        {/* Columna de expandir */}
                        <td className="px-4 py-4 whitespace-nowrap text-center">
                          {hasMultipleItems && (
                            <button
                              onClick={() => toggleRow(sale.id)}
                              className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                              {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(sale.date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {firstItem?.product?.name || 'Sin producto'}
                          {hasMultipleItems && (
                            <span className="ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                              +{sale.items.length - 1} más
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {sale.customerName || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {hasMultipleItems 
                            ? sale.items.reduce((sum, item) => sum + item.quantity, 0)
                            : (firstItem?.quantity || 0)
                          }
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(firstItem?.unitPrice || 0, currentCompany.currency)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {formatCurrency(Number(sale.totalPrice), currentCompany.currency)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${getChannelColor(sale.channel)}`}>
                            {getChannelLabel(sale.channel)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                          <button
                            onClick={() => openEditModal(sale)}
                            className="text-blue-600 hover:text-blue-900 mr-3"
                          >
                            <Edit size={18} />
                          </button>
                          <button
                            onClick={() => handleDelete(sale.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                      {/* Fila expandida con todos los productos */}
                      {isExpanded && sale.items && sale.items.length > 0 && (
                        <tr className="bg-gray-50">
                          <td colSpan={9} className="px-6 py-4">
                            <div className="ml-8">
                              <h4 className="text-sm font-medium text-gray-700 mb-2">Detalles de la venta:</h4>
                              <div className="bg-white rounded-lg border overflow-hidden">
                                <table className="w-full">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Precio Unit.</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-200">
                                    {sale.items.map((item, idx) => (
                                      <tr key={idx} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 text-sm text-gray-900">
                                          {item.product?.name || 'Sin producto'}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-900">
                                          {item.quantity}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-900">
                                          {formatCurrency(Number(item.unitPrice), currentCompany.currency)}
                                        </td>
                                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                                          {formatCurrency(Number(item.totalPrice), currentCompany.currency)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )})}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Sale Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold">
                {editingSale ? 'Editar Venta' : 'Nueva Venta'}
              </h2>
              <button
                onClick={() => { setShowModal(false); setEditingSale(null); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Productos de la venta */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">
                    Productos
                  </label>
                  <button
                    type="button"
                    onClick={addItem}
                    className="text-sm text-primary hover:text-primary/80 flex items-center gap-1"
                  >
                    <Plus size={16} /> Agregar producto
                  </button>
                </div>
                
                {items.map((item, index) => (
                  <div key={index} className="flex gap-2 items-start p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <select
                        value={item.productId}
                        onChange={(e) => updateItem(index, 'productId', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm"
                      >
                        <option value="">Seleccionar producto</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} - Stock: {product.currentStock}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 1)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm"
                        placeholder="Cant"
                      />
                    </div>
                    <div className="w-28">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm"
                        placeholder="Precio"
                      />
                    </div>
                    <div className="w-24 text-right text-sm font-medium text-gray-700 pt-2">
                      {formatCurrency(item.quantity * item.unitPrice, currentCompany.currency)}
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="text-red-500 hover:text-red-700 p-2"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Canal de Venta
                </label>
                <select
                  value={formData.channel}
                  onChange={(e) => setFormData({ ...formData, channel: e.target.value as 'ONLINE' | 'OFFLINE' | 'BOTH' })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="ONLINE">Online</option>
                  <option value="OFFLINE">Presencial</option>
                  <option value="BOTH">Ambos</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre del Cliente
                </label>
                <input
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  placeholder="Ej: Juan Pérez"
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

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notas
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  rows={3}
                  placeholder="Notas adicionales..."
                />
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Total:</span>
                  <span className="text-2xl font-bold text-gray-900">
                    {formatCurrency(calculateTotal(), currentCompany.currency)}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setEditingSale(null); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                >
                  {editingSale ? 'Actualizar' : 'Registrar'} Venta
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
              <h2 className="text-xl font-semibold">Importar Ventas desde Excel</h2>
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
                  <li>• <strong>Fecha:</strong> Fecha de la venta (YYYY-MM-DD)</li>
                  <li>• <strong>Producto:</strong> Nombre del producto (opcional)</li>
                  <li>• <strong>Cliente:</strong> Nombre del cliente (opcional)</li>
                  <li>• <strong>Cantidad:</strong> Cantidad Vendida (requerido)</li>
                  <li>• <strong>Precio Unitario:</strong> Precio por unidad (requerido)</li>
                  <li>• <strong>Canal:</strong> Online, Presencial o Ambos (opcional)</li>
                  <li>• <strong>Notas:</strong> Notas adicionales (opcional)</li>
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
                    Vista previa ({importPreview.length} filas)
                  </h3>
                  <div className="max-h-64 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Fila</th>
                          <th className="px-3 py-2 text-left">Producto</th>
                          <th className="px-3 py-2 text-left">Cliente</th>
                          <th className="px-3 py-2 text-left">Cantidad</th>
                          <th className="px-3 py-2 text-left">Total</th>
                          <th className="px-3 py-2 text-left">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importPreview.slice(0, 20).map((row, idx) => (
                          <tr key={idx} className={row.valid ? '' : 'bg-red-50'}>
                            <td className="px-3 py-2">{row.row}</td>
                            <td className="px-3 py-2">{row.productName}</td>
                            <td className="px-3 py-2">{row.customerName}</td>
                            <td className="px-3 py-2">{row.quantity}</td>
                            <td className="px-3 py-2">{formatCurrency(row.totalPrice, currentCompany.currency)}</td>
                            <td className="px-3 py-2">
                              {row.valid ? (
                                <span className="text-green-600">✓ Válido</span>
                              ) : (
                                <span className="text-red-600">✗ Inválido</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importPreview.length > 20 && (
                    <p className="text-sm text-gray-500 mt-2">
                      ...y {importPreview.length - 20} filas más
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
                  onClick={handleImport}
                  disabled={importPreview.length === 0}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Importar {importPreview.filter(r => r.valid).length} Ventas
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

