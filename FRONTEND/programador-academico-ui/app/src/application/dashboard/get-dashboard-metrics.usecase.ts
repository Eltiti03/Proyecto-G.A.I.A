import { IDashboardRepository } from '../../core/ports/dashboard.repository.port';
import { DashboardMetricsEntity } from '../../core/entities/dashboard.entity';

export class GetDashboardMetricsUseCase {
  constructor(private readonly repository: IDashboardRepository) {}

  async execute(): Promise<DashboardMetricsEntity> {
    return await this.repository.getMetrics();
  }
}
