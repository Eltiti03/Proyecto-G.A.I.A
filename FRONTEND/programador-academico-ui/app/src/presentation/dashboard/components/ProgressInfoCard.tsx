import React from 'react';
import { CalendarDays } from 'lucide-react';

interface ProgressInfoCardProps {
  title: string;
  subtitle: string;
  percentage: number;
}

export function ProgressInfoCard({ title, subtitle, percentage }: ProgressInfoCardProps) {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div className="flex w-full flex-col justify-center rounded-2xl border border-gris10 bg-white p-5 shadow-sm xl:min-h-[103px] flex-1
                    transition-all duration-200 hover:shadow-md hover:border-gris30/40 hover:-translate-y-0.5">
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primario/10">
            <CalendarDays className="h-5 w-5 text-primario" strokeWidth={2} />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-extrabold text-secundario leading-tight">{title}</span>
            <span className="mt-0.5 text-xs font-medium text-gris50">{subtitle}</span>
          </div>
        </div>
        <span
          className="text-xl font-extrabold leading-none"
          style={{ color: clamped >= 80 ? '#28A745' : clamped >= 40 ? '#B70000' : '#DC3545' }}
        >
          {clamped}%
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-gris10">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${clamped}%`,
            background: clamped >= 80
              ? 'linear-gradient(90deg, #28A745, #34d399)'
              : clamped >= 40
              ? 'linear-gradient(90deg, #B70000, #dc4444)'
              : '#DC3545',
          }}
        />
      </div>
    </div>
  );
}
