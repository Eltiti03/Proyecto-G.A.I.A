import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, BookOpen, ArrowUpRight, FileInput, Trash2, X, Download } from 'lucide-react';
import api from '../../infrastructure/api/api';
import MetricsCard from '../../shared/components/MetricsCard';
import { ProgressInfoCard } from './components/ProgressInfoCard';
import { ActionCard } from './components/ActionCard';
import { UploadPensumModal } from './components/UploadPensumModal';
import { ConfirmDialog } from '../../shared/components/AppDialog';
import { ProgramacionRepository } from '../../infrastructure/repositories/programacion.repository';
import { useDashboardViewModel } from './useDashboardViewModel';

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { metrics, loading, loadMetrics } = useDashboardViewModel();
  const [isPensumModalOpen, setIsPensumModalOpen] = useState(false);
  const [confirmLimpiar, setConfirmLimpiar] = useState(false);
  const [toast, setToast] = useState<{ visible: boolean; message: string }>({ visible: false, message: '' });

  const showToast = (message: string) => {
    setToast({ visible: true, message });
    setTimeout(() => setToast({ visible: false, message: '' }), 4000);
  };

  const descargarPlantilla = async () => {
    try {
      const { data } = await api.get('/pensum/plantilla', { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla-pensum.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast(`Error al descargar: ${err.response?.data?.detail || err.message}`);
    }
  };

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[65vh] w-full items-center justify-center">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-[#E5E7EB] border-t-[#000000]"></div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col bg-[#F9FAFB] p-6 lg:p-[40px] xl:max-w-[1391px] xl:mx-auto relative overflow-y-auto overflow-x-hidden min-h-screen">
      <div className="flex flex-col gap-6 w-full xl:w-[1085px] mx-auto">

        <div className="flex flex-col gap-3 mb-2 w-full">
          <div className="flex flex-col">
            <h1 className="font-inter font-extrabold text-[28px] leading-[34px] text-[#000000]">
              Dashboard
            </h1>
            <h2 className="font-inter font-medium text-[16px] leading-[19px] text-[#616161] mt-[8px]">
              Resumen general del sistema programador academico
            </h2>
          </div>
          <button
            onClick={descargarPlantilla}
            className="flex items-center gap-2 self-start rounded-lg border-2 border-gris10 bg-white px-4 py-2.5 text-secundario transition hover:bg-gris10 shadow-sm"
            title="Descargar el Excel de ejemplo con las columnas a llenar"
          >
            <Download className="h-5 w-5" />
            <span className="font-semibold text-sm">Descargar formato Excel</span>
          </button>
        </div>

        {/* Info Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 w-full gap-[10px]">
          <MetricsCard
            title="Profesores activos"
            value={metrics?.profesoresActivos || 0}
            icon={Users}
            iconBg="bg-[rgba(0,123,255,0.15)]"
            iconColor="text-[#007BFF]"
          />
          <MetricsCard
            title="Asignaturas creadas"
            value={metrics?.asignaturasCreadas || 0}
            icon={BookOpen}
            iconBg="bg-[rgba(40,167,69,0.15)]"
            iconColor="text-[#28A745]"
          />
        </div>

        {/* Progress Cards Row */}
        <div className="flex flex-col xl:flex-row w-full gap-[10px] justify-between">
          <ProgressInfoCard
            title="Ingeniería de Sistemas"
            subtitle={`${metrics?.asignaturasProgramadasSistemas || 0} de ${metrics?.asignaturasTotalSistemas || 0} programadas`}
            percentage={metrics?.asignaturasTotalSistemas
              ? Math.round((metrics.asignaturasProgramadasSistemas / metrics.asignaturasTotalSistemas) * 100)
              : 0}
          />
          <ProgressInfoCard
            title="Ingeniería Industrial"
            subtitle={`${metrics?.asignaturasProgramadasIndustrial || 0} de ${metrics?.asignaturasTotalIndustrial || 0} programadas`}
            percentage={metrics?.asignaturasTotalIndustrial
              ? Math.round((metrics.asignaturasProgramadasIndustrial / metrics.asignaturasTotalIndustrial) * 100)
              : 0}
          />
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-col xl:flex-row w-full gap-[23px] justify-between">
          <ActionCard
            title="Generar Calendario"
            subtitle="Planificar ciclo académico"
            Icon={ArrowUpRight}
            iconBgColor="bg-[rgba(183,0,0,0.15)]"
            iconColor="text-[#B70000]"
            onClick={() => navigate('/calendario')}
          />
          <ActionCard
            title="Subir datos de pensum"
            subtitle="Cargar Excel del pensum"
            Icon={FileInput}
            iconBgColor="bg-[rgba(40,167,69,0.15)]"
            iconColor="text-[#28A745]"
            onClick={() => setIsPensumModalOpen(true)}
          />
          <ActionCard
            title="Limpiar todos los horarios"
            subtitle="Eliminar todas las programaciones"
            Icon={Trash2}
            iconBgColor="bg-[rgba(183,0,0,0.15)]"
            iconColor="text-[#B70000]"
            onClick={() => setConfirmLimpiar(true)}
          />
        </div>
      </div>

      <UploadPensumModal
        isOpen={isPensumModalOpen}
        onClose={() => setIsPensumModalOpen(false)}
        onSuccess={() => {
          showToast('Pensum cargado correctamente');
          loadMetrics();
        }}
      />

      <ConfirmDialog
        isOpen={confirmLimpiar}
        title="¿Limpiar todos los horarios?"
        message="Se eliminarán TODAS las programaciones de todos los programas y semestres. Esta acción no se puede deshacer."
        confirmText="Limpiar todo"
        variant="danger"
        onConfirm={async () => {
          setConfirmLimpiar(false);
          try {
            const r = await ProgramacionRepository.clearAll();
            showToast(r.mensaje);
            loadMetrics();
          } catch (err: any) {
            showToast(`Error: ${err.response?.data?.detail || err.message}`);
          }
        }}
        onCancel={() => setConfirmLimpiar(false)}
      />

      {toast.visible && (
        <div className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 flex items-center gap-3 rounded-xl border border-aceptado/30 bg-white px-5 py-3 shadow-xl animate-slide-up">
          <div className="h-2 w-2 rounded-full bg-aceptado flex-shrink-0" />
          <span className="text-sm font-semibold text-secundario whitespace-nowrap">{toast.message}</span>
          <button
            onClick={() => setToast({ visible: false, message: '' })}
            className="ml-1 rounded-md p-0.5 text-gris30 hover:bg-gris10 hover:text-gris50 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
