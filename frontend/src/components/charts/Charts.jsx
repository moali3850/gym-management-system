import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useI18n } from '../../contexts/I18nContext.jsx';

const AXIS = { stroke: '#A1A1AA', fontSize: 12, tickLine: false, axisLine: false };
const tipStyle = { background: '#121212', border: '1px solid #292929', borderRadius: 8, color: '#fff', fontFamily: 'Cairo, sans-serif' };
const PIE = ['#FF1744', '#B00020', '#ff6b86', '#7a7a85', '#d4d4d8', '#52525b'];

export function RevenueChart({ data }) {
  const { money, lang } = useI18n();
  const label = (m) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'short' }).format(new Date(`${m}-01T00:00:00`));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF1744" stopOpacity={0.45} /><stop offset="100%" stopColor="#FF1744" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="#292929" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" tickFormatter={label} {...AXIS} />
        <YAxis {...AXIS} width={48} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
        <Tooltip contentStyle={tipStyle} formatter={(v) => money(v)} labelFormatter={label} cursor={{ stroke: '#FF1744', strokeOpacity: 0.3 }} />
        <Area type="monotone" dataKey="revenue" stroke="#FF1744" strokeWidth={2} fill="url(#rev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function AttendanceChart({ data }) {
  const { lang, t } = useI18n();
  const label = (d) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'short' }).format(new Date(`${d}T00:00:00`));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#292929" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tickFormatter={label} {...AXIS} interval="preserveStartEnd" />
        <YAxis {...AXIS} width={32} allowDecimals={false} />
        <Tooltip contentStyle={tipStyle} labelFormatter={label} formatter={(v) => [v, t('att.visits')]} cursor={{ fill: 'rgba(255,255,255,.04)' }} />
        <Bar dataKey="visits" fill="#FF1744" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PlanPie({ data }) {
  return (
    <div>
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie data={data} dataKey="members" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3} stroke="#1A1A1A">
            {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
          </Pie>
          <Tooltip contentStyle={tipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="mt-2 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[i % PIE.length] }} />{d.name}</span>
            <span className="font-semibold tabular-nums">{d.members}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
