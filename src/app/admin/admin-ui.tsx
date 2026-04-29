import type { LucideIcon } from 'lucide-react';

interface AdminStatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconColor: string;
  iconBg: string;
  sub?: string;
  subColor?: string;
}

export function AdminStatCard({ label, value, icon: Icon, iconColor, iconBg, sub, subColor }: AdminStatCardProps) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 flex items-start gap-3.5">
      <div className={`w-[42px] h-[42px] rounded-[10px] flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        <Icon className={`w-[19px] h-[19px] ${iconColor}`} strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <div className="text-[22px] font-bold text-gray-900 dark:text-white leading-none">{value}</div>
        <div className="text-[12.5px] text-gray-500 dark:text-gray-400 mt-0.5">{label}</div>
        {sub && (
          <div className={`text-[12px] mt-0.5 font-medium ${subColor ?? iconColor}`}>{sub}</div>
        )}
      </div>
    </div>
  );
}
