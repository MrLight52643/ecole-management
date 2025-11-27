'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import type { RepartitionFormules } from '@/lib/actions/dashboard';

interface RepartitionFormulesChartProps {
  data: RepartitionFormules[];
}

const COLORS: Record<string, string> = {
  'Coran Homme': 'hsl(217, 91%, 60%)',      // Bleu
  'Coran Femme': 'hsl(330, 81%, 60%)',      // Rose
  'Coran Enfant': 'hsl(142, 76%, 36%)',     // Vert
  'Arabe': 'hsl(38, 92%, 50%)',             // Orange
};

export function RepartitionFormulesChart({ data }: RepartitionFormulesChartProps) {
  const renderLabel = ({ percent, index }: any) => {
    const entry = data[index];
    return `${entry.formule} (${(percent * 100).toFixed(0)}%)`;
  };

  return (
    <div className="w-full h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={renderLabel}
            outerRadius={80}
            fill="#8884d8"
            dataKey="count"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[entry.formule] || '#888888'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'hsl(var(--background))',
              border: '1px solid hsl(var(--border))',
              borderRadius: '6px'
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: '14px' }}
            verticalAlign="bottom"
            height={36}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
