import { useTranslation } from '../lib/preferences';
import { orderStatusLabels } from '../lib/orderStatus';

const STYLES = {
  PENDING: 'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-violet-100 text-violet-800',
  RETURN_REQUESTED: 'bg-orange-100 text-orange-800',
  RETURNED: 'bg-slate-100 text-slate-700',
  SHIPPED: 'bg-sky-100 text-sky-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  DELIVERY_FAILED: 'bg-rose-100 text-rose-800',
  CANCELLED: 'bg-rose-100 text-rose-800',
};
export default function StatusPill({ status }) {
  const t = useTranslation();
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status] ?? 'bg-slate-100 text-slate-700'}`}>
      {t(orderStatusLabels[status] ?? status)}
    </span>
  );
}
