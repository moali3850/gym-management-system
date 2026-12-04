// Reusable SQL fragments for money so every report uses the same definition.
// Net revenue = payments that were actually received (even if later refunded) minus refund rows.
const NET_AMOUNT = `CASE WHEN p.type = 'payment' AND p.status IN ('paid','partially_refunded','refunded') THEN p.amount
                         WHEN p.type = 'refund' THEN -p.amount ELSE 0 END`;
const GROSS_AMOUNT = `CASE WHEN p.type = 'payment' AND p.status IN ('paid','partially_refunded','refunded') THEN p.amount ELSE 0 END`;
const REFUND_AMOUNT = `CASE WHEN p.type = 'refund' THEN p.amount ELSE 0 END`;
module.exports = { NET_AMOUNT, GROSS_AMOUNT, REFUND_AMOUNT };
