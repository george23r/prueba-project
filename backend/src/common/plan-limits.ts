export interface PlanLimits {
  companies: number;
  salesPerMonth: number;
  products: number;
  aiFeatures: boolean;
  teamMembers: number;
  exportData: boolean;
  advancedAnalytics: boolean;
}

export const PLAN_LIMITS: Record<string, PlanLimits> = {
  FREE: {
    companies: 1,
    salesPerMonth: 100,
    products: 50,
    aiFeatures: false,
    teamMembers: 1,
    exportData: false,
    advancedAnalytics: false
  },
  PRO: {
    companies: 5,
    salesPerMonth: 1000,
    products: 500,
    aiFeatures: true,
    teamMembers: 3,
    exportData: true,
    advancedAnalytics: true
  },
  BUSINESS: {
    companies: 25,
    salesPerMonth: 10000,
    products: 5000,
    aiFeatures: true,
    teamMembers: 10,
    exportData: true,
    advancedAnalytics: true
  }
};

