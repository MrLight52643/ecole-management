'use client';

interface CircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
}

export function CircularProgress({ value, size = 120, strokeWidth = 10 }: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  // Couleur basée sur le pourcentage
  const getColor = (percent: number) => {
    if (percent >= 80) return { stroke: '#22c55e', text: 'text-green-600 dark:text-green-400' }; // green
    if (percent >= 60) return { stroke: '#f59e0b', text: 'text-amber-600 dark:text-amber-400' }; // amber
    return { stroke: '#ef4444', text: 'text-red-600 dark:text-red-400' }; // red
  };

  const colors = getColor(value);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Cercle de fond */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-gray-200 dark:text-gray-700"
        />
        {/* Cercle de progression */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      {/* Texte au centre */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={`text-2xl font-bold ${colors.text}`}>
          {value}%
        </span>
      </div>
    </div>
  );
}
