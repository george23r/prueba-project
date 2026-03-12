const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  headers?: Record<string, string>;
}

class ApiClient {
  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const authData = localStorage.getItem('auth-storage');
      if (authData) {
        const parsed = JSON.parse(authData);
        if (parsed.state?.token) {
          return parsed.state.token;
        }
      }
    } catch (e) {
      // Fall back to old method
    }
    return localStorage.getItem('token');
  }

  private async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const token = this.getToken();
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'An error occurred' }));
      throw new Error(error.message || 'Request failed');
    }

    return response.json();
  }

  // Auth - Login con email o username
  async login(emailOrUsername: string, password: string) {
    const isEmail = emailOrUsername.includes('@');
    const body = isEmail 
      ? { email: emailOrUsername, password }
      : { username: emailOrUsername, password };
    
    const data = await this.request<{ accessToken: string; user: any }>('/auth/login', {
      method: 'POST',
      body,
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', data.accessToken);
    }
    return data;
  }

  async register(email: string, password: string, name: string) {
    const data = await this.request<{ accessToken: string; user: any }>('/auth/register', {
      method: 'POST',
      body: { email, password, name },
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', data.accessToken);
    }
    return data;
  }

  logout() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
    }
  }

  async getProfile() {
    return this.request<{ user: any }>('/auth/profile');
  }

  // Companies
  async getCompanies() {
    return this.request<{ companies: any[] }>('/companies');
  }

  // Admin - Get all companies
  async getAllCompaniesAdmin() {
    return this.request<{ companies: any[] }>('/companies/admin/all');
  }

  // Admin - Get company by ID
  async getCompanyAdmin(id: string) {
    return this.request<{ company: any }>(`/companies/admin/${id}`);
  }

  // Admin - Update company
  async updateCompanyAdmin(id: string, data: any) {
    return this.request<{ company: any }>(`/companies/admin/${id}`, {
      method: 'PUT',
      body: data,
    });
  }

  // Admin - Get company stats
  async getCompanyStatsAdmin(id: string) {
    return this.request<any>(`/companies/admin/${id}/stats`);
  }

  async createCompany(data: any) {
    return this.request<{ company: any }>('/companies', {
      method: 'POST',
      body: data,
    });
  }

  async getCompany(id: string) {
    return this.request<{ company: any }>(`/companies/${id}`);
  }

  async updateCompany(id: string, data: any) {
    return this.request<{ company: any }>(`/companies/${id}`, {
      method: 'PUT',
      body: data,
    });
  }

  // Dashboard
  async getDashboardSummary(companyId: string) {
    return this.request<any>(`/companies/${companyId}/dashboard/summary`);
  }

  async getDashboardCharts(companyId: string, period: string = 'month') {
    return this.request<any[]>(`/companies/${companyId}/dashboard/charts?period=${period}`);
  }

  async getDashboardAlerts(companyId: string) {
    return this.request<any[]>(`/companies/${companyId}/dashboard/alerts`);
  }

  // Sales
  async getSales(companyId: string, filters?: any) {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, String(value));
      });
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ sales: any[] }>(`/companies/${companyId}/sales${query}`);
  }

  async getSalesSummary(companyId: string) {
    return this.request<any>(`/companies/${companyId}/sales/summary`);
  }

  async createSale(companyId: string, data: any) {
    return this.request<{ sale: any }>(`/companies/${companyId}/sales`, {
      method: 'POST',
      body: data,
    });
  }

  async updateSale(companyId: string, saleId: string, data: any) {
    return this.request<{ sale: any }>(`/companies/${companyId}/sales/${saleId}`, {
      method: 'PUT',
      body: data,
    });
  }

  async deleteSale(companyId: string, saleId: string) {
    return this.request<{ success: boolean }>(`/companies/${companyId}/sales/${saleId}`, {
      method: 'DELETE',
    });
  }

  async importSales(companyId: string, data: any) {
    return this.request<{ imported: number }>(`/companies/${companyId}/sales/import`, {
      method: 'POST',
      body: data,
    });
  }

  // Expenses
  async getExpenses(companyId: string, filters?: any) {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, String(value));
      });
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ expenses: any[] }>(`/companies/${companyId}/expenses${query}`);
  }

  async createExpense(companyId: string, data: any) {
    return this.request<{ expense: any }>(`/companies/${companyId}/expenses`, {
      method: 'POST',
      body: data,
    });
  }

  async updateExpense(companyId: string, expenseId: string, data: any) {
    return this.request<{ expense: any }>(`/companies/${companyId}/expenses/${expenseId}`, {
      method: 'PUT',
      body: data,
    });
  }

  async deleteExpense(companyId: string, expenseId: string) {
    return this.request<{ success: boolean }>(`/companies/${companyId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  }

  async getExpensesSummary(companyId: string) {
    return this.request<any>(`/companies/${companyId}/expenses/summary`);
  }

  // Products
  async getProducts(companyId: string) {
    return this.request<{ products: any[] }>(`/companies/${companyId}/products`);
  }

  async createProduct(companyId: string, data: any) {
    return this.request<{ product: any }>(`/companies/${companyId}/products`, {
      method: 'POST',
      body: data,
    });
  }

  async updateProduct(companyId: string, productId: string, data: any) {
    return this.request<{ product: any }>(`/companies/${companyId}/products/${productId}`, {
      method: 'PUT',
      body: data,
    });
  }

  async deleteProduct(companyId: string, productId: string) {
    return this.request<{ success: boolean }>(`/companies/${companyId}/products/${productId}`, {
      method: 'DELETE',
    });
  }

  // Analytics
  async getSalesAnalytics(companyId: string) {
    return this.request<any>(`/companies/${companyId}/analytics/sales`);
  }

  async getExpenseAnalytics(companyId: string) {
    return this.request<any>(`/companies/${companyId}/analytics/expenses`);
  }

  async getInsights(companyId: string, unreadOnly?: boolean) {
    const query = unreadOnly ? '?unreadOnly=true' : '';
    return this.request<any[]>(`/companies/${companyId}/analytics/insights${query}`);
  }

  async generateInsights(companyId: string) {
    return this.request<any[]>(`/companies/${companyId}/analytics/insights/generate`, {
      method: 'POST',
    });
  }

  async markInsightAsRead(companyId: string, insightId: string) {
    return this.request<any>(`/companies/${companyId}/analytics/insights/${insightId}/read`, {
      method: 'POST',
    });
  }

  async deleteInsight(companyId: string, insightId: string) {
    return this.request<any>(`/companies/${companyId}/analytics/insights/${insightId}`, {
      method: 'DELETE',
    });
  }

  async deleteAllInsights(companyId: string) {
    return this.request<any>(`/companies/${companyId}/analytics/insights`, {
      method: 'DELETE',
    });
  }

  // Predictions
  async getSalesPredictions(companyId: string, period?: string) {
    const query = period ? `?period=${period}` : '';
    return this.request<any>(`/companies/${companyId}/predictions/sales${query}`);
  }

  async getDemandPredictions(companyId: string, productId?: string) {
    const query = productId ? `?productId=${productId}` : '';
    return this.request<any[]>(`/companies/${companyId}/predictions/demand${query}`);
  }

  // Recommendations
  async getInventoryRecommendations(companyId: string) {
    return this.request<any>(`/companies/${companyId}/recommendations/inventory`);
  }

  async getExpenseRecommendations(companyId: string) {
    return this.request<any>(`/companies/${companyId}/recommendations/expenses`);
  }

  // Risks
  async getRiskAssessments(companyId: string) {
    return this.request<any[]>(`/companies/${companyId}/risks`);
  }

  async getHealthScore(companyId: string) {
    return this.request<any>(`/companies/${companyId}/risks/health-score`);
  }

  // AI Agent
  async analyzeData(companyId: string) {
    return this.request<any>('/ai/analyze', {
      method: 'POST',
      body: { companyId },
    });
  }

  async generateSmartInsights(companyId: string) {
    return this.request<any>('/ai/insights', {
      method: 'POST',
      body: { companyId },
    });
  }

  async chatWithAI(companyId: string, question: string) {
    return this.request<{ answer: string; relevantData?: any }>('/ai/chat', {
      method: 'POST',
      body: { companyId, question },
    });
  }

  async generateAIReport(companyId: string, reportType: 'executive' | 'sales' | 'financial' | 'risk') {
    return this.request<any>('/ai/report', {
      method: 'POST',
      body: { companyId, reportType },
    });
  }

  async getAISuggestions() {
    return this.request<{ suggestions: any[] }>('/ai/suggestions');
  }

  // Alerts
  async getAlerts(companyId: string, filters?: { status?: string; severity?: string; type?: string; limit?: number }) {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, String(value));
      });
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<any[]>(`/alerts/${companyId}${query}`);
  }

  async getUnreadAlerts(companyId: string) {
    return this.request<any[]>(`/alerts/${companyId}/unread`);
  }

  async getAlertSummary(companyId: string) {
    return this.request<any>(`/alerts/${companyId}/summary`);
  }

  async acknowledgeAlert(companyId: string, alertId: string) {
    return this.request<any>(`/alerts/${companyId}/${alertId}/acknowledge`, {
      method: 'PUT',
    });
  }

  async resolveAlert(companyId: string, alertId: string) {
    return this.request<any>(`/alerts/${companyId}/${alertId}/resolve`, {
      method: 'PUT',
    });
  }

  async dismissAlert(companyId: string, alertId: string) {
    return this.request<any>(`/alerts/${companyId}/${alertId}`, {
      method: 'DELETE',
    });
  }

  async analyzeAlerts(companyId: string) {
    return this.request<any>(`/alerts/${companyId}/analyze`, {
      method: 'POST',
    });
  }

  async generateAIAlerts(companyId: string) {
    return this.request<any>(`/alerts/${companyId}/analyze-ai`, {
      method: 'POST',
    });
  }

  async deleteAllAlerts(companyId: string) {
    return this.request<any>(`/alerts/${companyId}/all`, {
      method: 'DELETE',
    });
  }
}

export const api = new ApiClient();
