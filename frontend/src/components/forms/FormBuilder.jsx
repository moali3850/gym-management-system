import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { assetUrl } from '../../services/api.js';

function ImageField({ value, onChange, label }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (value instanceof File) { const url = URL.createObjectURL(value); setPreview(url); return () => URL.revokeObjectURL(url); }
    setPreview(assetUrl(value));
    return undefined;
  }, [value]);
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-surface">
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-muted" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary !py-1.5 text-xs" onClick={() => input.current?.click()}>{label}</button>
        {value instanceof File && <button type="button" className="btn btn-ghost !py-1.5 text-xs" onClick={() => onChange(null)} aria-label="Remove"><X className="h-4 w-4" /></button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files[0] && onChange(e.target.files[0])} />
      </div>
    </div>
  );
}

/** fields: [{ name, label, type, options, required, placeholder, hint, span: 1|2, show?(values), disabled?, min, max, step }] */
export default function FormBuilder({ fields, values, onChange, errors = {} }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.filter((f) => !f.show || f.show(values)).map((f) => {
        const id = `f-${f.name}`;
        const v = values[f.name] ?? '';
        const common = { id, name: f.name, required: f.required, disabled: f.disabled, placeholder: f.placeholder, 'aria-invalid': !!errors[f.name] };
        let control;
        if (f.type === 'textarea') control = <textarea {...common} rows={f.rows || 3} value={v} onChange={(e) => onChange(f.name, e.target.value)} className="field resize-y" />;
        else if (f.type === 'select') control = (
          <select {...common} value={v} onChange={(e) => onChange(f.name, e.target.value)} className="field">
            {!f.required && <option value="">{f.emptyLabel || '—'}</option>}
            {f.required && v === '' && <option value="" disabled>{f.emptyLabel || '—'}</option>}
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        );
        else if (f.type === 'checkbox') control = (
          <label className="flex cursor-pointer items-center gap-2 text-sm"><input id={id} type="checkbox" checked={!!values[f.name]} onChange={(e) => onChange(f.name, e.target.checked)} className="h-4 w-4 accent-[#FF1744]" />{f.checkLabel || f.label}</label>
        );
        else if (f.type === 'image') control = <ImageField value={values[f.name]} onChange={(file) => onChange(f.name, file)} label={f.label} />;
        else control = <input {...common} type={f.type || 'text'} value={v} min={f.min} max={f.max} step={f.step} autoComplete={f.type === 'password' ? 'new-password' : 'off'} onChange={(e) => onChange(f.name, e.target.value)} className="field" />;
        return (
          <div key={f.name} className={f.span === 2 || f.type === 'textarea' || f.type === 'image' ? 'sm:col-span-2' : ''}>
            {f.type !== 'checkbox' && f.type !== 'image' && <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{f.label}{f.required && <span className="text-brand"> *</span>}</label>}
            {control}
            {f.hint && !errors[f.name] && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
            {errors[f.name] && <p role="alert" className="mt-1 text-xs text-[#ff6b86]">{errors[f.name]}</p>}
          </div>
        );
      })}
    </div>
  );
}
