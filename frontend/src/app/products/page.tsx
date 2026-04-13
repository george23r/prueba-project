'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore, useCompanyStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { 
  Package, Plus, Search, Download, Upload,
  Trash2, Edit, X, AlertTriangle, Box, Layers,
  FileText, FileSpreadsheet, Brain, Settings, LogOut, Menu,
  BarChart3, TrendingUp, ShoppingCart, DollarSign, Building2
} from 'lucide-react';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';

interface Product {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category: string | null;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  minStock: number;
  maxStock: number;
  createdAt: string;
  updatedAt: string;
}

interface ProductsSummary {
  totalProducts: number;
  totalValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

// Estilos para Excel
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

export default function ProductsPage() {
  const router = useRouter();
  const authState = useAuthStore();
  const { user, token, isHydrated: authHydrated, logout } = authState;
  const isAuthenticated = !!(user && token);
  const { currentCompany, isHydrated: companyHydrated, setCurrentCompany, companies, setCompanies } = useCompanyStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const isHydrated = authHydrated && companyHydrated;

  // Sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [summary, setSummary] = useState<ProductsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [importPreview, setImportPreview] = useState<any[]>([]);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [stockFilter, setStockFilter] = useState<string>('');
  
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    costPrice: 0,
    sellingPrice: 0,
    currentStock: 0,
    minStock: 10,
    maxStock: 100,
  });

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
    logout();
    router.push('/login');
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router, isHydrated]);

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

  const loadData = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const productsData = await api.getProducts(currentCompany.id);
      const productsList = Array.isArray(productsData) 
        ? productsData 
        : ((productsData as any).products || (productsData as any).data || []);
      setProducts(productsList);
      
      const totalValue = productsList.reduce((sum: number, p: Product) => 
        sum + (p.sellingPrice * p.currentStock), 0);
      const lowStock = productsList.filter((p: Product) => 
        p.currentStock > 0 && p.currentStock <= p.minStock).length;
      const outOfStock = productsList.filter((p: Product) => 
        p.currentStock === 0).length;
      
      setSummary({
        totalProducts: productsList.length,
        totalValue,
        lowStockCount: lowStock,
        outOfStockCount: outOfStock,
      });
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCompany) return;

    try {
      const productData = {
        ...formData,
        costPrice: Number(formData.costPrice),
        sellingPrice: Number(formData.sellingPrice),
        currentStock: Number(formData.currentStock),
        minStock: Number(formData.minStock),
        maxStock: Number(formData.maxStock),
      };

      if (editingProduct) {
        await api.updateProduct(currentCompany.id, editingProduct.id, productData);
      } else {
        await api.createProduct(currentCompany.id, productData);
      }
      
      setShowModal(false);
      setEditingProduct(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving product:', error);
    }
  };

  const handleDelete = async (productId: string) => {
    if (!currentCompany || !confirm('¿Estás seguro de eliminar este producto?')) return;

    try {
      await api.deleteProduct(currentCompany.id, productId);
      loadData();
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      sku: '',
      category: '',
      costPrice: 0,
      sellingPrice: 0,
      currentStock: 0,
      minStock: 10,
      maxStock: 100,
    });
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      sku: product.sku || '',
      category: product.category || '',
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      currentStock: product.currentStock,
      minStock: product.minStock,
      maxStock: product.maxStock,
    });
    setShowModal(true);
  };

  // Función para descargar plantilla de inventario
  const downloadInventoryTemplate = () => {
    const wb = XLSX.utils.book_new();
    
    const templateData = [
      [{ v: 'Plantilla de Importación de Inventario', s: { font: { bold: true, sz: 14 } }}],
      [{ v: 'Instrucciones:', s: { font: { bold: true } }}],
      [{ v: '1. Complete los datos de cada producto' }],
      [{ v: '2. El Producto se busca por nombre o SKU (si existe, se actualiza el stock)' }],
      [{ v: '3. Si el producto no existe, se creará uno nuevo' }],
      [{ v: '4. Todos los precios y stocks deben ser números' }],
      [],
      [{ v: 'CAMPOS OBLIGATORIOS:', s: { font: { bold: true, fill: { fgColor: { rgb: 'FFCCCC' } } } } }],
      [{ v: 'Nombre (o SKU), Stock' }],
      [],
      [{ v: 'EJEMPLO:', s: { font: { bold: true, fill: { fgColor: { rgb: 'E0E0E0' } } } } }],
      [
        { v: 'Nombre', s: headerStyle },
        { v: 'SKU', s: headerStyle },
        { v: 'Categoría', s: headerStyle },
        { v: 'Precio Costo', s: headerStyle },
        { v: 'Precio Venta', s: headerStyle },
        { v: 'Stock', s: headerStyle },
        { v: 'Stock Mín', s: headerStyle },
        { v: 'Stock Máx', s: headerStyle },
      ],
      [
        { v: 'Camisa Manga Larga', s: cellStyle },
        { v: 'CAM-ML-001', s: cellStyle },
        { v: 'Ropa', s: cellStyle },
        { v: 15000, s: cellStyle },
        { v: 25000, s: cellStyle },
        { v: 50, s: cellStyle },
        { v: 10, s: cellStyle },
        { v: 100, s: cellStyle },
      ],
      [
        { v: 'Pantalón Jeans', s: cellStyle },
        { v: 'PAN-JE-001', s: cellStyle },
        { v: 'Ropa', s: cellStyle },
        { v: 25000, s: cellStyle },
        { v: 45000, s: cellStyle },
        { v: 30, s: cellStyle },
        { v: 5, s: cellStyle },
        { v: 80, s: cellStyle },
      ],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 25 },  // Nombre
      { wch: 15 },  // SKU
      { wch: 15 },  // Categoría
      { wch: 12 },  // Precio Costo
      { wch: 12 },  // Precio Venta
      { wch: 10 },  // Stock
      { wch: 10 },  // Stock Mín
      { wch: 10 },  // Stock Máx
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
    
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'plantilla_inventario.xlsx');
  };

  // Función para importar inventario
  const handleInventoryImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentCompany) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const mappedData = jsonData.map((row: any, index: number) => {
        const name = row.Nombre || row.name || '';
        const sku = row.SKU || row.sku || '';
        
        // Buscar producto existente por nombre o SKU
        const existingProduct = products.find(p => 
          p.name.toLowerCase() === name.toLowerCase() || 
          (p.sku && p.sku.toLowerCase() === sku.toLowerCase())
        );

        const stock = parseInt(row.Stock) || 0;
        
        return {
          row: index + 2,
          name,
          sku,
          category: row.Categoría || row.category || '',
          costPrice: parseFloat(row['Precio Costo'] || row.costPrice) || 0,
          sellingPrice: parseFloat(row['Precio Venta'] || row.sellingPrice) || 0,
          stock,
          minStock: parseInt(row['Stock Mín'] || row.minStock) || 10,
          maxStock: parseInt(row['Stock Máx'] || row.maxStock) || 100,
          productId: existingProduct?.id,
          exists: !!existingProduct,
          valid: !!name || !!sku,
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
        if (row.productId) {
          // Actualizar stock existente
          await api.updateProduct(currentCompany.id, row.productId, {
            currentStock: row.stock,
          });
        } else {
          // Crear nuevo producto
          await api.createProduct(currentCompany.id, {
            name: row.name,
            sku: row.sku,
            category: row.category,
            costPrice: row.costPrice,
            sellingPrice: row.sellingPrice,
            currentStock: row.stock,
            minStock: row.minStock,
            maxStock: row.maxStock,
          });
        }
        imported++;
      } catch (error) {
        console.error('Error importing product:', error);
        errors++;
      }
    }

    alert(`Se importaron ${imported} productos correctamente${errors > 0 ? `. ${errors} errores` : ''}`);
    setShowImportModal(false);
    setImportPreview([]);
    loadData();
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Función para exportar a PDF
  const exportToPDF = () => {
    const doc = new jsPDF();

    // Título
    doc.setFontSize(18);
    doc.text('Reporte de Inventario', 14, 22);

    // Nombre de la empresa
    doc.setFontSize(12);
    doc.text(currentCompany?.name || '', 14, 32);

    // Fecha de exportación
    doc.setFontSize(10);
    doc.text(`Fecha de exportación: ${new Date().toLocaleDateString()}`, 14, 40);

    // Resumen
    doc.setFontSize(14);
    doc.text('Resumen', 14, 52);
    doc.setFontSize(10);
    doc.text(`Total de productos: ${summary?.totalProducts || 0}`, 14, 60);
    doc.text(`Valor en inventario: ${formatCurrency(summary?.totalValue || 0, currentCompany?.currency || 'USD')}`, 14, 66);
    doc.text(`Productos con stock bajo: ${summary?.lowStockCount || 0}`, 14, 72);
    doc.text(`Productos sin stock: ${summary?.outOfStockCount || 0}`, 14, 78);

    // Encabezado de tabla
    let yPos = 92;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Producto', 14, yPos);
    doc.text('SKU', 70, yPos);
    doc.text('Categoría', 100, yPos);
    doc.text('Stock', 140, yPos);
    doc.text('Precio', 165, yPos);

    yPos += 6;
    doc.line(14, yPos - 2, 196, yPos - 2);

    // Datos de la tabla
    doc.setFont('helvetica', 'normal');
    filteredProducts.forEach((product) => {
      yPos += 8;
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text(product.name.substring(0, 25), 14, yPos);
      doc.text(product.sku || '-', 70, yPos);
      doc.text(product.category || '-', 100, yPos);
      doc.text(product.currentStock.toString(), 140, yPos);
      doc.text(formatCurrency(Number(product.sellingPrice), currentCompany?.currency || 'USD'), 165, yPos);
    });

    // Total
    yPos += 10;
    doc.setFont('helvetica', 'bold');
    doc.text(`Total productos: ${filteredProducts.length}`, 14, yPos);

    doc.save(`inventario_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Función para exportar a Excel
  const exportToExcel = () => {
    const currency = currentCompany?.currency || 'USD';

    // Calcular estadísticas
    const totalValue = filteredProducts.reduce((sum, p) => sum + (p.sellingPrice * p.currentStock), 0);
    const totalCost = filteredProducts.reduce((sum, p) => sum + (p.costPrice * p.currentStock), 0);
    const totalStock = filteredProducts.reduce((sum, p) => sum + p.currentStock, 0);
    const lowStockProducts = filteredProducts.filter(p => p.currentStock > 0 && p.currentStock <= p.minStock).length;
    const outOfStockProducts = filteredProducts.filter(p => p.currentStock === 0).length;

    // Headers para Excel
    const headers = [
      { v: "Producto", s: headerStyle },
      { v: "SKU", s: headerStyle },
      { v: "Categoría", s: headerStyle },
      { v: "Precio Costo", s: headerStyle },
      { v: "Precio Venta", s: headerStyle },
      { v: "Stock", s: headerStyle },
      { v: "Stock Mín", s: headerStyle },
      { v: "Stock Máx", s: headerStyle },
      { v: "Valor Stock", s: headerStyle },
      { v: "Estado", s: headerStyle },
    ];

    const moneyStyle = {
      ...cellStyle,
      numFmt: '"$"#,##0.00'
    };

    // Crear datos de productos
    const rows: any[] = [];
    filteredProducts.forEach((product) => {
      const status = getStockStatus(product);
      rows.push([
        { v: product.name, s: cellStyle },
        { v: product.sku || "-", s: cellStyle },
        { v: product.category || "-", s: cellStyle },
        { v: Number(product.costPrice), s: moneyStyle },
        { v: Number(product.sellingPrice), s: moneyStyle },
        { v: product.currentStock, s: cellStyle },
        { v: product.minStock, s: cellStyle },
        { v: product.maxStock, s: cellStyle },
        { v: Number(product.sellingPrice * product.currentStock), s: moneyStyle },
        { v: status.label, s: cellStyle },
      ]);
    });

    // Crear workbook
    const wb = XLSX.utils.book_new();

    // Sheet 1: Datos de productos
    const wsData = [
      [{ v: currentCompany?.name || 'Empresa', s: { font: { bold: true, sz: 16 } } }],
      [{ v: 'Reporte de Inventario', s: { font: { bold: true, sz: 14 } } }],
      [{ v: `Fecha de exportación: ${new Date().toLocaleDateString()}`, s: { font: { italic: true, sz: 10 } } }],
      [],
      [{ v: 'Filtros:', s: { font: { bold: true } }}],
      [{ v: searchTerm ? `Búsqueda: ${searchTerm}` : 'Búsqueda: Todas' }],
      [{ v: categoryFilter ? `Categoría: ${categoryFilter}` : 'Categoría: Todas' }],
      [{ v: stockFilter ? `Estado: ${stockFilter === 'ok' ? 'Normal' : stockFilter === 'low' ? 'Stock Bajo' : 'Sin Stock'}` : 'Estado: Todos' }],
      [],
      headers,
      ...rows,
      [],
      [{ v: 'RESUMEN', s: { font: { bold: true }, fill: { fgColor: { rgb: 'E0E0E0' } } }}],
      [{ v: 'Total Productos:', s: { font: { bold: true } }}, { v: filteredProducts.length }],
      [{ v: 'Unidades en Stock:', s: { font: { bold: true } }}, { v: totalStock }],
      [{ v: 'Valor Total (Venta):', s: { font: { bold: true } }}, { v: totalValue, s: { numFmt: '$#,##0.00' } }],
      [{ v: 'Valor Total (Costo):', s: { font: { bold: true } }}, { v: totalCost, s: { numFmt: '$#,##0.00' } }],
      [{ v: 'Productos Stock Bajo:', s: { font: { bold: true } }}, { v: lowStockProducts }],
      [{ v: 'Productos Sin Stock:', s: { font: { bold: true } }}, { v: outOfStockProducts }],
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Establecer ancho de columnas
    ws['!cols'] = [
      { wch: 25 }, // Producto
      { wch: 15 }, // SKU
      { wch: 15 }, // Categoría
      { wch: 12 }, // Precio Costo
      { wch: 12 }, // Precio Venta
      { wch: 8 },  // Stock
      { wch: 8 },  // Stock Mín
      { wch: 8 },  // Stock Máx
      { wch: 12 }, // Valor Stock
      { wch: 12 }, // Estado
    ];
    ws['!freeze'] = { xSplit: 0, ySplit: 11 };

    XLSX.utils.book_append_sheet(wb, ws, 'Inventario');

    // Sheet 2: Resumen por categoría
    const categorySummary: Record<string, { count: number; stock: number; value: number }> = {};
    filteredProducts.forEach(product => {
      const cat = product.category || 'Sin categoría';
      if (!categorySummary[cat]) {
        categorySummary[cat] = { count: 0, stock: 0, value: 0 };
      }
      categorySummary[cat].count += 1;
      categorySummary[cat].stock += product.currentStock;
      categorySummary[cat].value += product.sellingPrice * product.currentStock;
    });

    const categoryData = Object.entries(categorySummary).map(([name, data]) => ({
      'Categoría': name,
      'Productos': data.count,
      'Unidades': data.stock,
      'Valor': data.value,
      '% del Total': ((data.value / totalValue) * 100).toFixed(1) + '%',
    }));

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
        { wch: 12 },
        { wch: 12 },
        { wch: 12 },
        { wch: 12 },
      ];
      XLSX.utils.book_append_sheet(wb, wsCategory, 'Por Categoría');
    }

    // Generar archivo
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `inventario_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const filteredProducts = products.filter(product => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = 
      product.name.toLowerCase().includes(searchLower) ||
      product.sku?.toLowerCase().includes(searchLower) ||
      product.category?.toLowerCase().includes(searchLower);
    
    const matchesCategory = !categoryFilter || product.category === categoryFilter;
    
    let matchesStock = true;
    if (stockFilter === 'low') {
      matchesStock = product.currentStock > 0 && product.currentStock <= product.minStock;
    } else if (stockFilter === 'out') {
      matchesStock = product.currentStock === 0;
    } else if (stockFilter === 'ok') {
      matchesStock = product.currentStock > product.minStock;
    }
    
    return matchesSearch && matchesCategory && matchesStock;
  });

  const categories = Array.from(new Set(products.map(p => p.category).filter((c): c is string => c !== null)));

  const getStockStatus = (product: Product) => {
    if (product.currentStock === 0) {
      return { label: 'Sin Stock', color: 'bg-red-100 text-red-700', icon: AlertTriangle };
    }
    if (product.currentStock <= product.minStock) {
      return { label: 'Stock Bajo', color: 'bg-orange-100 text-orange-700', icon: AlertTriangle };
    }
    return { label: 'Normal', color: 'bg-green-100 text-green-700', icon: Box };
  };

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
                item.id === 'products' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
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
                <h1 className="text-2xl font-bold text-gray-900">Gestión de Inventario</h1>
                <p className="text-gray-500 mt-1">{currentCompany.name}</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => downloadInventoryTemplate()}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Download size={20} />
                  Descargar Plantilla
                </button>
                <button
                  onClick={() => setShowImportModal(true)}
                  className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Upload size={20} />
                  Importar Inventario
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
                  onClick={() => { resetForm(); setEditingProduct(null); setShowModal(true); }}
                  className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Plus size={20} />
                  Nuevo Producto
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Package className="w-6 h-6 text-blue-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500">Total Productos</p>
              <p className="text-2xl font-bold text-gray-900">
                {summary?.totalProducts || 0}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Package className="w-6 h-6 text-green-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500">Valor en Inventario</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(summary?.totalValue || 0, currentCompany.currency)}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-orange-100 rounded-lg">
                  <AlertTriangle className="w-6 h-6 text-orange-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500">Stock Bajo</p>
              <p className="text-2xl font-bold text-gray-900">
                {summary?.lowStockCount || 0}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-red-100 rounded-lg">
                  <Layers className="w-6 h-6 text-red-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500">Sin Stock</p>
              <p className="text-2xl font-bold text-gray-900">
                {summary?.outOfStockCount || 0}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    placeholder="Buscar productos..."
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
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">Todos los estados</option>
                <option value="ok"> Normal</option>
                <option value="low">Stock Bajo</option>
                <option value="out">Sin Stock</option>
              </select>

              <button
                onClick={() => { setSearchTerm(''); setCategoryFilter(''); setStockFilter(''); }}
                className="px-4 py-2 text-gray-600 hover:text-gray-900"
              >
                Limpiar filtros
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                <Package size={48} className="mb-4 text-gray-300" />
                <p className="text-lg font-medium">No hay productos registrados</p>
                <p className="text-sm">Registra tu primer producto para comenzar</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Producto</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SKU</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Categoría</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Precio Costo</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Precio Venta</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredProducts.map((product) => {
                      const status = getStockStatus(product);
                      const StatusIcon = status.icon;
                      return (
                        <tr key={product.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {product.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {product.sku || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {product.category || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(product.costPrice, currentCompany.currency)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(product.sellingPrice, currentCompany.currency)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            <div className="flex items-center gap-2">
                              <span>{product.currentStock}</span>
                              <span className="text-gray-400 text-xs">
                                (min: {product.minStock}, max: {product.maxStock})
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${status.color} flex items-center gap-1 w-fit`}>
                              <StatusIcon size={12} />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                            <button
                              onClick={() => openEditModal(product)}
                              className="text-blue-600 hover:text-blue-900 mr-3"
                            >
                              <Edit size={18} />
                            </button>
                            <button
                              onClick={() => handleDelete(product.id)}
                              className="text-red-600 hover:text-red-900"
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modal para crear/editar producto */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h2>
              <button
                onClick={() => { setShowModal(false); setEditingProduct(null); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre del Producto *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  placeholder="Ej: Camisa Manga Larga"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    placeholder="Ej: CAM-ML-001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Categoría
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    placeholder="Ej: Ropa"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Precio de Costo *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.costPrice}
                    onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Precio de Venta *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stock Actual
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.currentStock}
                  onChange={(e) => setFormData({ ...formData, currentStock: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Stock Mínimo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.minStock}
                    onChange={(e) => setFormData({ ...formData, minStock: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Stock Máximo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.maxStock}
                    onChange={(e) => setFormData({ ...formData, maxStock: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Margen de Ganancia:</span>
                  <span className="text-lg font-bold text-gray-900">
                    {formData.sellingPrice > 0 
                      ? ((formData.sellingPrice - formData.costPrice) / formData.sellingPrice * 100).toFixed(1)
                      : 0}%
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setEditingProduct(null); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                >
                  {editingProduct ? 'Actualizar' : 'Registrar'} Producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para importar inventario */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold">Importar Inventario desde Excel</h2>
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
                  <li>• <strong>Nombre:</strong> Nombre del producto (requerido para nuevo)</li>
                  <li>• <strong>SKU:</strong> Código del producto (opcional)</li>
                  <li>• <strong>Categoría:</strong> Categoría del producto (opcional)</li>
                  <li>• <strong>Precio Costo:</strong> Costo del producto (opcional)</li>
                  <li>• <strong>Precio Venta:</strong> Precio de venta (opcional)</li>
                  <li>• <strong>Stock:</strong> Cantidad en inventario (requerido)</li>
                  <li>• <strong>Stock Mín/Máx:</strong> Límites de stock (opcional)</li>
                </ul>
                <p className="text-sm text-blue-700 mt-2">
                  Si el producto existe (por nombre o SKU), se actualiza el stock.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Seleccionar archivo Excel
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleInventoryImport}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {importPreview.length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-700 mb-2">
                    Vista previa ({importPreview.length} productos)
                  </h3>
                  <div className="max-h-64 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Nombre</th>
                          <th className="px-3 py-2 text-left">SKU</th>
                          <th className="px-3 py-2 text-left">Stock</th>
                          <th className="px-3 py-2 text-left">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importPreview.slice(0, 20).map((row, idx) => (
                          <tr key={idx} className={row.valid ? '' : 'bg-red-50'}>
                            <td className="px-3 py-2">{row.name}</td>
                            <td className="px-3 py-2">{row.sku || '-'}</td>
                            <td className="px-3 py-2">{row.stock}</td>
                            <td className="px-3 py-2">
                              {row.exists ? (
                                <span className="text-blue-600">Actualizar</span>
                              ) : row.valid ? (
                                <span className="text-green-600">Nuevo</span>
                              ) : (
                                <span className="text-red-600">Inválido</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importPreview.length > 20 && (
                    <p className="text-sm text-gray-500 mt-2">
                      ...y {importPreview.length - 20} productos más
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
                  Importar {importPreview.filter(r => r.valid).length} Productos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

