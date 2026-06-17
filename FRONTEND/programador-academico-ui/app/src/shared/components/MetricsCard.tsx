import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricsCardProps {
  icon: LucideIcon;
  value: string | number;
  title: string;
  subtitle?: string;
  iconBg: string;
  iconColor: string;
}

const MetricsCard: React.FC<MetricsCardProps> = ({ icon: Icon, value, title, subtitle, iconBg, iconColor }) => (
  <div className="group flex h-[123px] flex-1 flex-col justify-center rounded-2xl border border-gris10 bg-white p-4 shadow-sm
                  transition-all duration-200 ease-out
                  hover:-translate-y-0.5 hover:shadow-md hover:border-gris30/50 cursor-default">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-semibold text-gris50 transition-colors duration-200 group-hover:text-gris50">{title}</h3>
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${iconBg}`}>
        <Icon className={`h-5 w-5 ${iconColor}`} />
      </div>
    </div>
    <div className="mt-3 flex flex-col">
      <span className="text-2xl font-extrabold text-[#0C0C0C] leading-none">{value}</span>
      {subtitle && <span className="mt-1 text-xs font-medium text-gris50">{subtitle}</span>}
    </div>
  </div>
);

export default MetricsCard;
