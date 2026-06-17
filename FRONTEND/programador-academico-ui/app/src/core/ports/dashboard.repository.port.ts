import { DashboardMetricsEntity } from '../entities/dashboard.entity';

export interface IDashboardRepository {
  getMetrics(): Promise<DashboardMetricsEntity>;
}
