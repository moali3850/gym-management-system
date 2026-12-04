# API reference

Base URL: `/api`. All bodies are JSON unless marked *multipart* (those accept an optional image field: `photo` for members/trainers, `image` for equipment).

Authentication: `Authorization: Bearer <JWT>` from `POST /api/auth/login`. The *Permission* column is the RBAC permission required (see `backend/config/permissions.js` for which roles hold it). Row-level rules also apply: members see only their own records and trainers only their assigned members.

**Responses**
```json
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Validation failed", "details": [{ "field": "email", "message": "email must be a valid email" }] } }
```

**Status codes**: 200 OK, 201 created, 400 validation / invalid reference, 401 not signed in / token expired or revoked, 403 not allowed, 404 not found, 409 business-rule conflict (duplicate, overlap, full class, overpayment…), 413 body too large, 429 rate limited, 500 server error.

**List parameters**: `page` (default 1), `limit` (default 20, max 100), `search`, `sort` (module-specific whitelist, e.g. `name`, `joined`, `date`), `order` (`asc`|`desc`), plus the filters of each module (see the validator named in the *Validation* column, in `backend/validators/schemas.js`).

**Common business error codes**: `MEMBERSHIP_INACTIVE`, `ALREADY_CHECKED_IN`, `NOT_CHECKED_IN`, `CLASS_FULL`, `ALREADY_BOOKED`, `SESSION_CLOSED`, `SESSION_STARTED`, `SUBSCRIPTION_OVERLAP`, `NOT_FREEZABLE`, `FREEZE_LIMIT_REACHED`, `NOT_FROZEN`, `OVERPAYMENT`, `REFUND_EXCEEDS_PAYMENT`, `NOT_REFUNDABLE`, `DISCOUNT_INACTIVE`/`NOT_STARTED`/`EXPIRED`/`EXHAUSTED`/`NOT_ELIGIBLE`/`NOT_FOUND`, `PLAN_INACTIVE`, `MEMBER_NOT_ACTIVE`, `IN_USE`, `DUPLICATE`, `TOKEN_EXPIRED`, `INVALID_TOKEN`, `RATE_LIMITED`.

## Notes on selected endpoints

* `POST /subscriptions` body: `{ member_id, plan_id, start_date?, discount_code?, notes?, payment?: { amount, method, reference?, notes? } }`. Creates the subscription (+ optional initial payment) atomically.
* `POST /attendance/check-in` and `/check-out` body: `{ member_id }` **or** `{ member_code }`.
* `POST /sessions/:id/bookings` body: `{ member_id? }`. Members can only book themselves (the field is ignored for them).
* `POST /classes/:id/sessions` body: `{ start_at (ISO 8601), duration_minutes?, capacity?, repeat_weeks? }`.
* `DELETE /members/:id` deactivates; `?permanent=true` (Super Admin) deletes only members without financial history.
* `GET /reports/:type?from=YYYY-MM-DD&to=YYYY-MM-DD&format=json|csv`, types: members, attendance, revenue, subscriptions, trainers, classes, equipment.
* `GET /auth/me` returns the profile and the list of permissions of the signed-in user.
* Uploaded images are served from `/uploads/<folder>/<random-name>.<jpg|png|webp>`.


## General

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/health` | public | — |  |

## Auth (public)

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| POST | `/api/auth/login` | public | body: `S.auth.login` | rate-limited |
| POST | `/api/auth/register` | public | body: `S.auth.register` | rate-limited |
| POST | `/api/auth/forgot-password` | public | body: `S.auth.forgot` | rate-limited |
| POST | `/api/auth/reset-password` | public | body: `S.auth.reset` | rate-limited |
| GET | `/api/auth/me` | public | — |  |
| PUT | `/api/auth/me` | public | body: `S.auth.profile` |  |
| POST | `/api/auth/refresh` | public | — |  |
| POST | `/api/auth/logout` | public | — |  |
| POST | `/api/auth/change-password` | public | body: `S.auth.changePassword` | rate-limited |

## Dashboard

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/dashboard/stats` | dashboard:view | — |  |
| GET | `/api/dashboard/my` | dashboard:my | — |  |

## Users

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/users` | users:read | query: `S.users.list` |  |
| POST | `/api/users` | users:write | body: `S.users.create` |  |
| GET | `/api/users/:id` | users:read | — |  |
| PUT | `/api/users/:id` | users:write | body: `S.users.update` |  |
| DELETE | `/api/users/:id` | users:write | — |  |

## Members

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/members` | members:read | query: `S.members.list` |  |
| POST | `/api/members` | members:write | body: `S.members.create` | multipart |
| GET | `/api/members/:id` | members:read | — |  |
| PUT | `/api/members/:id` | members:write | body: `S.members.update` | multipart |
| DELETE | `/api/members/:id` | members:delete | query: `S.members.remove` |  |
| GET | `/api/members/:id/attendance` | attendance:read | query: `S.members.history` |  |
| GET | `/api/members/:id/subscriptions` | subscriptions:read | query: `S.members.history` |  |
| GET | `/api/members/:id/payments` | payments:read | query: `S.members.history` |  |

## Trainers

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/trainers` | trainers:read | query: `S.trainers.list` |  |
| POST | `/api/trainers` | trainers:write | body: `S.trainers.create` | multipart |
| GET | `/api/trainers/:id` | trainers:read | — |  |
| PUT | `/api/trainers/:id` | trainers:write | body: `S.trainers.update` | multipart |
| DELETE | `/api/trainers/:id` | trainers:write | query: `S.members.remove` |  |
| GET | `/api/trainers/:id/members` | trainers:read | — |  |
| POST | `/api/trainers/:id/members` | trainers:write | body: `S.trainers.assign` |  |
| DELETE | `/api/trainers/:id/members/:memberId` | trainers:write | params: `Joi.object` |  |
| GET | `/api/trainers/:id/availability` | trainers:read | — |  |
| PUT | `/api/trainers/:id/availability` | trainers:write | body: `S.trainers.availability` |  |
| GET | `/api/trainers/:id/schedule` | trainers:read | — |  |

## Plans

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/plans` | plans:read | query: `S.plans.list` |  |
| POST | `/api/plans` | plans:write | body: `S.plans.create` |  |
| GET | `/api/plans/:id` | plans:read | — |  |
| PUT | `/api/plans/:id` | plans:write | body: `S.plans.update` |  |
| DELETE | `/api/plans/:id` | plans:write | — |  |

## Discounts

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/discounts` | discounts:read | query: `S.discounts.list` |  |
| POST | `/api/discounts/validate` | subscriptions:write | body: `S.discounts.validate` |  |
| POST | `/api/discounts` | discounts:write | body: `S.discounts.create` |  |
| GET | `/api/discounts/:id` | discounts:read | — |  |
| PUT | `/api/discounts/:id` | discounts:write | body: `S.discounts.update` |  |
| DELETE | `/api/discounts/:id` | discounts:write | — |  |

## Subscriptions

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/subscriptions` | subscriptions:read | query: `S.subscriptions.list` |  |
| GET | `/api/subscriptions/expiring` | subscriptions:write | query: `S.subscriptions.expiring` |  |
| POST | `/api/subscriptions` | subscriptions:write | body: `S.subscriptions.create` |  |
| GET | `/api/subscriptions/:id` | subscriptions:read | — |  |
| POST | `/api/subscriptions/:id/renew` | subscriptions:write | body: `S.subscriptions.renew` |  |
| POST | `/api/subscriptions/:id/freeze` | subscriptions:write | body: `S.subscriptions.freeze` |  |
| POST | `/api/subscriptions/:id/unfreeze` | subscriptions:write | — |  |
| POST | `/api/subscriptions/:id/cancel` | subscriptions:write | — |  |

## Payments

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/payments` | payments:read | query: `S.payments.list` |  |
| GET | `/api/payments/summary` | reports:view, payments:write | query: `S.payments.summary` |  |
| POST | `/api/payments` | payments:write | body: `S.payments.create` |  |
| GET | `/api/payments/:id` | payments:read | — |  |
| POST | `/api/payments/:id/refund` | payments:refund | body: `S.payments.refund` |  |

## Attendance

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/attendance` | attendance:read | query: `S.attendance.list` |  |
| GET | `/api/attendance/stats` | attendance:write | query: `S.attendance.stats` |  |
| POST | `/api/attendance/check-in` | attendance:write | body: `S.attendance.action` |  |
| POST | `/api/attendance/check-out` | attendance:write | body: `S.attendance.action` |  |

## Classes, sessions, bookings

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/classes` | classes:read | query: `S.classes.list` |  |
| POST | `/api/classes` | classes:write | body: `S.classes.create` |  |
| GET | `/api/classes/:id` | classes:read | — |  |
| PUT | `/api/classes/:id` | classes:write | body: `S.classes.update` |  |
| DELETE | `/api/classes/:id` | classes:write | — |  |
| GET | `/api/classes/:id/sessions` | classes:read | query: `S.classes.sessionList` |  |
| POST | `/api/classes/:id/sessions` | classes:write | body: `S.classes.sessionCreate` |  |
| GET | `/api/sessions` | classes:read | query: `S.classes.sessionList` |  |
| PUT | `/api/sessions/:id` | classes:write | body: `S.classes.sessionUpdate` |  |
| POST | `/api/sessions/:id/cancel` | classes:write | — |  |
| GET | `/api/sessions/:id/bookings` | bookings:read | — |  |
| POST | `/api/sessions/:id/bookings` | bookings:write | body: `S.classes.book` |  |
| DELETE | `/api/bookings/:id` | bookings:write | — |  |
| PATCH | `/api/bookings/:id/attendance` | bookings:mark | body: `S.classes.mark` |  |

## Equipment

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/equipment` | equipment:read | query: `S.equipment.list` |  |
| POST | `/api/equipment` | equipment:write | body: `S.equipment.create` | multipart |
| GET | `/api/equipment/categories` | equipment:read | — |  |
| POST | `/api/equipment/categories` | equipment:write | body: `S.equipment.category` |  |
| GET | `/api/equipment/maintenance` | equipment:read | query: `S.equipment.maintList` |  |
| PUT | `/api/equipment/maintenance/:id/complete` | equipment:write | body: `S.equipment.maintComplete` |  |
| DELETE | `/api/equipment/maintenance/:id` | equipment:write | — |  |
| GET | `/api/equipment/:id` | equipment:read | — |  |
| PUT | `/api/equipment/:id` | equipment:write | body: `S.equipment.update` | multipart |
| DELETE | `/api/equipment/:id` | equipment:write | — |  |
| GET | `/api/equipment/:id/maintenance` | equipment:read | query: `S.equipment.maintList` |  |
| POST | `/api/equipment/:id/maintenance` | equipment:write | body: `S.equipment.maintCreate` |  |

## Notifications (always the caller's own)

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/notifications` | any signed-in user | query: `S.notifications.list` |  |
| GET | `/api/notifications/unread-count` | any signed-in user | — |  |
| POST | `/api/notifications/read-all` | any signed-in user | — |  |
| POST | `/api/notifications/broadcast` | notifications:broadcast | body: `S.notifications.broadcast` |  |
| PATCH | `/api/notifications/:id/read` | any signed-in user | — |  |
| DELETE | `/api/notifications/:id` | any signed-in user | — |  |

## Activity log

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/activity-logs` | activity:read | query: `S.logs.list` |  |

## Reports

| Method | Path | Permission | Validation | Notes |
|---|---|---|---|---|
| GET | `/api/reports/members` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/attendance` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/revenue` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/subscriptions` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/trainers` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/classes` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
| GET | `/api/reports/equipment` | reports:view | query: `S.reports.query` | `format=csv` downloads a CSV |
