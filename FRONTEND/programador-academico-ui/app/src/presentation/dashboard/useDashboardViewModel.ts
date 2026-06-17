import { useState, useEffect, useMemo } from 'react';
import { DashboardRepository } from '../../infrastructure/repositories/dashboard.repository';
import { GetDashboardMetricsUseCase } from '../../application/dashboard/get-dashboard-metrics.usecase';
import { DashboardMetricsEntity } from '../../core/entities/dashboard.entity';

export function useDashboardViewModel() {
  const [metrics, setMetrics] = useState<DashboardMetricsEntity | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);

  const getDashboardMetricsUseCase = useMemo(() => {
    return new GetDashboardMetricsUseCase(new DashboardRepository());
  }, []);

  const loadMetrics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDashboardMetricsUseCase.execute();
      setMetrics(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar métricas del dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, [getDashboardMetricsUseCase]);

  return {
    metrics,
    loading,
    error,
    isCsvModalOpen,
    setIsCsvModalOpen,
    loadMetrics,
  };
}
