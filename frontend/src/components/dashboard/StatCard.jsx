import React from 'react';

function StatCard({ title, value, icon, color = 'blue', trend = null, change = null }) {
  const colorClasses = {
    blue: 'bg-indigo-50 text-indigo-700',
    green: 'bg-slate-100 text-slate-700',
    red: 'bg-red-50 text-red-700',
    purple: 'bg-slate-100 text-slate-700',
    amber: 'bg-amber-50 text-amber-700'
  };

  return (
    <div className="card card-elevate">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 text-sm font-medium text-slate-500">{title}</p>
          <p className="text-3xl font-semibold text-slate-950">{value}</p>
          {trend && (
            <p className={`mt-3 text-sm ${trend === 'up' ? 'text-emerald-600' : 'text-red-600'}`}>
              {trend === 'up' ? 'Up' : 'Down'} {change}% from last month
            </p>
          )}
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${colorClasses[color] || colorClasses.blue}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

export default StatCard;
