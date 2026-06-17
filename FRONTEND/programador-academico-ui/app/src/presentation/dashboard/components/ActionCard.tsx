import React from 'react';
import { LucideIcon, ChevronRight } from 'lucide-react';

interface ActionCardProps {
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  iconColor: string;
  iconBgColor: string;
  onClick?: () => void;
}

export function ActionCard({ title, subtitle, Icon, iconColor, iconBgColor, onClick }: ActionCardProps) {
  return (
    <button
      onClick={onClick}
      className="group flex h-[77px] flex-1 items-center gap-4 rounded-xl border border-gris10 bg-white p-4 text-left shadow-sm
                 transition-all duration-200 ease-out
                 hover:-translate-y-0.5 hover:shadow-md hover:border-gris30/40
                 active:scale-[0.98] active:shadow-none active:translate-y-0
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primario focus-visible:ring-offset-2"
    >
      <div className={`flex h-11 w-[45px] flex-shrink-0 items-center justify-center rounded-xl
                       transition-transform duration-200 group-hover:scale-105 ${iconBgColor}`}>
        <Icon className={`h-5 w-5 ${iconColor}`} />
      </div>
      <div className="flex flex-1 flex-col justify-between">
        <span className="text-sm font-extrabold text-secundario">{title}</span>
        <span className="text-xs font-medium text-gris50">{subtitle}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-gris30 transition-transform duration-150 group-hover:translate-x-0.5" />
    </button>
  );
}
