import { useI18n } from '../../contexts/I18nContext.jsx';

const TONES = {
  green: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  red: 'border-brand/40 bg-brand/10 text-[#ff6b86]',
  gray: 'border-line bg-white/5 text-muted',
  blue: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
};
const MAP = {
  active: 'green', paid: 'green', operational: 'green', attended: 'green', booked: 'green', excellent: 'green', completed: 'green', good: 'green',
  pending: 'amber', frozen: 'blue', partially_refunded: 'amber', maintenance: 'amber', fair: 'amber', scheduled: 'blue', on_leave: 'amber', none: 'gray',
  expired: 'red', failed: 'red', cancelled: 'gray', out_of_order: 'red', poor: 'red', suspended: 'red', no_show: 'red', refunded: 'gray', inactive: 'gray', retired: 'gray', refund: 'amber', payment: 'gray',
  super_admin: 'red', admin: 'amber', receptionist: 'blue', trainer: 'green', member: 'gray',
};

export default function Badge({ value, tone, children }) {
  const { e } = useI18n();
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone || MAP[value] || 'gray']}`}>{children ?? e(value)}</span>;
}
