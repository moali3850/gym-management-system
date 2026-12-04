import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';
import FormBuilder from './FormBuilder.jsx';
import { errorMessage } from '../../services/api.js';
import { useI18n } from '../../contexts/I18nContext.jsx';

/** Modal + form + submit handling. onSubmit(values) must return a promise; the modal closes when it resolves. */
export default function EntityModal({ open, onClose, title, fields, initial = {}, onSubmit, submitLabel, size = 'md', successMessage, children, onValuesChange }) {
  const { t } = useI18n();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => { if (open) { setValues(initial); setErrors({}); setFormError(''); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { if (open) onValuesChange?.(values); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, open]);

  const change = (name, v) => { setValues((s) => ({ ...s, [name]: v })); setErrors((e) => ({ ...e, [name]: undefined })); };

  const submit = async (ev) => {
    ev.preventDefault();
    const missing = {};
    fields.filter((f) => (!f.show || f.show(values)) && f.required && f.type !== 'checkbox' && (values[f.name] === '' || values[f.name] == null)).forEach((f) => { missing[f.name] = t('common.required'); });
    if (Object.keys(missing).length) { setErrors(missing); return; }
    setBusy(true); setFormError('');
    try {
      await onSubmit(values);
      if (successMessage !== false) toast.success(successMessage || t('common.saved'));
      onClose();
    } catch (err) {
      const msg = errorMessage(err);
      setFormError(msg);
      const details = err?.response?.data?.error?.details;
      if (details) setErrors(Object.fromEntries(details.map((d) => [d.field, d.message])));
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size={size}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} type="submit" form="entity-form">{submitLabel || t('common.save')}</Button></>}>
      <form id="entity-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <div role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-[#ff9aae]">{formError}</div>}
        {children?.(values, change)}
        <FormBuilder fields={fields} values={values} onChange={change} errors={errors} />
      </form>
    </Modal>
  );
}
