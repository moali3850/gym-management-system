import { Loader2 } from 'lucide-react';

const variants = { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger' };

export default function Button({ variant = 'primary', loading = false, icon: Icon, children, className = '', size, ...props }) {
  return (
    <button type="button" {...props} disabled={props.disabled || loading} className={`btn ${variants[variant]} ${size === 'sm' ? '!px-3 !py-1.5 text-xs' : ''} ${className}`}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </button>
  );
}
