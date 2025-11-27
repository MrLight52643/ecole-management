'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { AbsencesParClasse } from '@/lib/actions/dashboard';

interface AbsencesParClasseChartProps {
  data: AbsencesParClasse[];
}

export function AbsencesParClasseChart({ data }: AbsencesParClasseChartProps) {
  return (
    <div className="w-full h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
          <XAxis
            dataKey="classe"
            className="text-xs"
            tick={{ fontSize: 11 }}
            angle={-15}
            textAnchor="end"
            height={80}
          />
          <YAxis
            className="text-xs"
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'hsl(var(--background))',
              border: '1px solid hsl(var(--border))',
              borderRadius: '6px'
            }}
            cursor={{ fill: 'hsl(var(--muted))' }}
          />
          <Bar
            dataKey="absences"
            fill="hsl(0, 84%, 60%)"
            name="Absences"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
