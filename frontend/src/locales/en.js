export default {
  'app.name': 'IronPulse Gym',

  // navigation
  'nav.dashboard': 'Dashboard', 'nav.members': 'Members', 'nav.my_profile': 'My profile', 'nav.trainers': 'Trainers', 'nav.classes': 'Classes',
  'nav.attendance': 'Attendance', 'nav.plans': 'Plans', 'nav.subscriptions': 'Subscriptions', 'nav.discounts': 'Discounts', 'nav.payments': 'Payments',
  'nav.equipment': 'Equipment', 'nav.reports': 'Reports', 'nav.users': 'Staff accounts', 'nav.activity': 'Activity log', 'nav.notifications': 'Notifications', 'nav.profile': 'My account',
  'nav.group_main': 'Gym', 'nav.group_finance': 'Memberships & money', 'nav.group_ops': 'Operations', 'nav.group_admin': 'Administration', 'nav.group_account': 'Account',

  // common
  'common.save': 'Save', 'common.saved': 'Saved', 'common.cancel': 'Cancel', 'common.close': 'Close', 'common.confirm': 'Confirm', 'common.delete': 'Delete', 'common.deleted': 'Deleted',
  'common.edit': 'Edit', 'common.view': 'View', 'common.view_all': 'View all', 'common.search': 'Search…', 'common.select': 'Select…', 'common.retry': 'Try again',
  'common.required': 'This field is required', 'common.are_you_sure': 'Are you sure?', 'common.days': 'days', 'common.min': 'min', 'common.from': 'From', 'common.to': 'To',
  'common.next': 'Next page', 'common.previous': 'Previous page', 'common.total': '{n} total', 'common.page_of': 'Page {page} of {pages} · {n} total',
  'common.nothing_here': 'Nothing here yet', 'common.error_title': 'Something went wrong', 'common.not_found': 'This page does not exist',
  'common.forbidden_title': 'You do not have access to this page', 'common.forbidden_hint': 'Ask an administrator if you think you should.', 'common.language': 'Language',

  // fields
  'field.name': 'Name', 'field.full_name': 'Full name', 'field.email': 'Email', 'field.phone': 'Phone', 'field.password': 'Password', 'field.gender': 'Gender', 'field.dob': 'Date of birth',
  'field.address': 'Address', 'field.notes': 'Notes', 'field.status': 'Status', 'field.type': 'Type', 'field.date': 'Date', 'field.amount': 'Amount', 'field.method': 'Method', 'field.reference': 'Reference',
  'field.reason': 'Reason', 'field.description': 'Description', 'field.price': 'Price', 'field.total': 'Total', 'field.plan': 'Plan', 'field.member': 'Member', 'field.subscription': 'Subscription',
  'field.start_date': 'Start date', 'field.end_date': 'End date', 'field.join_date': 'Join date', 'field.code': 'Member code', 'field.class': 'Class', 'field.discount_code': 'Discount code',
  'field.emergency_name': 'Emergency contact', 'field.emergency_phone': 'Emergency phone', 'field.upload_photo': 'Upload photo',

  // auth
  'auth.sign_in': 'Sign in', 'auth.sign_in_hint': 'Welcome back. Enter your details to continue.', 'auth.logout': 'Sign out', 'auth.forgot': 'Forgot password?', 'auth.no_account': 'New member?',
  'auth.register': 'Create account', 'auth.register_hint': 'Join the gym online. Your membership is activated at the front desk.', 'auth.registered': 'Account created. You can sign in now.',
  'auth.back_to_login': 'Back to sign in', 'auth.show': 'Show password', 'auth.hide': 'Hide password', 'auth.forgot_title': 'Reset your password', 'auth.forgot_hint': 'Enter your email and we will send you a reset link.',
  'auth.send_link': 'Send reset link', 'auth.reset_sent': 'If an account exists for that email, a reset link is on its way. It is valid for 30 minutes.', 'auth.reset_title': 'Choose a new password',
  'auth.new_password': 'New password', 'auth.confirm_password': 'Confirm password', 'auth.passwords_differ': 'The two passwords do not match', 'auth.password_updated': 'Password updated. Please sign in.',
  'auth.reset_missing_token': 'This reset link is incomplete. Request a new one.', 'auth.password_rules': 'At least 10 characters, with letters and numbers.',
  'auth.session_expired': 'Your session has expired. Please sign in again.', 'auth.session_invalid': 'Your session is no longer valid. Please sign in again.',

  // dashboard
  'dash.subtitle': 'How the gym is doing right now', 'dash.monthly_revenue': 'Revenue this month', 'dash.inside_now': 'Inside now', 'dash.visits_today': '{n} check-ins today',
  'dash.total_members': 'Total members', 'dash.active_members': 'Active members', 'dash.expired': 'Expired memberships', 'dash.new_members': 'New members', 'dash.last_30': 'Last 30 days',
  'dash.total_revenue': 'Total revenue', 'dash.expiring_soon': 'Expiring soon', 'dash.revenue_chart': 'Revenue, last 12 months', 'dash.membership_stats': 'Active memberships by plan',
  'dash.attendance_chart': 'Check-ins, last 14 days', 'dash.expirations': 'Upcoming expirations', 'dash.recent_payments': 'Recent payments', 'dash.recent_members': 'New registrations',
  'dash.no_active': 'No active memberships', 'dash.no_expirations': 'Nothing expires in the next 7 days', 'dash.no_payments': 'No payments yet', 'dash.days_left': '{n} days left',
  'dash.welcome': 'Hello, {name}', 'dash.trainer_subtitle': 'Your members and classes', 'dash.member_subtitle': 'Your membership at a glance', 'dash.assigned_members': 'My members',
  'dash.my_classes': 'My classes', 'dash.upcoming_sessions': 'Upcoming sessions', 'dash.no_sessions': 'No upcoming sessions', 'dash.no_assigned': 'No members assigned yet',
  'dash.my_membership': 'My membership', 'dash.valid_until': 'Valid until {date}', 'dash.no_membership': 'You have no active membership. Visit the front desk to subscribe.',
  'dash.visits_30': 'Visits in the last 30 days', 'dash.upcoming_bookings': 'My upcoming classes', 'dash.book_class': 'Book a class', 'dash.no_bookings': 'No classes booked',
  'dash.recent_visits': 'Recent visits', 'dash.no_visits': 'No visits yet',

  // members
  'member.subtitle': 'Everyone who trains here', 'member.add': 'Add member', 'member.edit': 'Edit member', 'member.search': 'Search by name, phone or code', 'member.membership': 'Membership',
  'member.valid_until': 'Valid until', 'member.empty': 'No members found', 'member.empty_hint': 'Try a different search or add your first member.', 'member.deactivate': 'Deactivate',
  'member.deactivate_confirm': 'Deactivate {name}? They will no longer be able to check in or sign in. Their history is kept.', 'member.deactivated': 'Member deactivated',
  'member.login_password': 'Password for member login (optional)', 'member.login_hint': 'Needs an email. Lets the member see their own profile, payments and bookings.',
  'member.reset_password': 'New password (leave empty to keep)', 'member.reset_hint': 'Changing the password signs the person out everywhere.', 'member.overview': 'Overview',
  'member.personal': 'Personal details', 'member.activity': 'Activity', 'member.total_visits': 'Total visits', 'member.total_paid': 'Net paid',

  // trainers
  'trainer.subtitle': 'Coaches, schedules and assigned members', 'trainer.add': 'Add trainer', 'trainer.edit': 'Edit trainer', 'trainer.empty': 'No trainers found', 'trainer.specialization': 'Specialization',
  'trainer.salary': 'Salary', 'trainer.salary_hint': 'Visible to administrators only.', 'trainer.hire_date': 'Hire date', 'trainer.bio': 'About', 'trainer.login_password': 'Login password',
  'trainer.members': 'members', 'trainer.deactivate': 'Deactivate', 'trainer.deactivate_confirm': 'Deactivate {name}? Their sign-in is disabled; classes and history are kept.', 'trainer.deactivated': 'Trainer deactivated',
  'trainer.assigned': 'Assigned members', 'trainer.assign': 'Assign member', 'trainer.unassign': 'Remove', 'trainer.assigned_on': 'Assigned on', 'trainer.availability': 'Availability', 'trainer.schedule': 'Schedule',
  'trainer.no_availability': 'No availability set', 'trainer.add_slot': 'Add time slot', 'trainer.day': 'Day', 'trainer.from': 'From', 'trainer.to': 'To',

  // plans, discounts, subscriptions
  'plan.subtitle': 'What members can buy', 'plan.add': 'New plan', 'plan.edit': 'Edit plan', 'plan.empty': 'No plans yet', 'plan.duration_days': 'Duration (days)', 'plan.duration_hint': 'A 30 day plan starting on the 1st ends on the 30th.',
  'plan.available': 'Available for new subscriptions', 'plan.features': 'Features', 'plan.features_hint': 'One feature per line.', 'plan.active_subs': '{n} active', 'plan.deactivated': 'Plan is in use, so it was deactivated instead of deleted',
  'plan.delete_confirm': 'Delete {name}? Plans that already have subscriptions are deactivated instead.',
  'disc.subtitle': 'Offers applied when a subscription is created', 'disc.add': 'New discount', 'disc.edit': 'Edit discount', 'disc.empty': 'No discounts yet', 'disc.code': 'Code', 'disc.code_hint': 'Letters, numbers, - and _. Stored in capitals.',
  'disc.percentage': 'Percentage (%)', 'disc.fixed': 'Fixed amount', 'disc.value': 'Value', 'disc.plan': 'Applies to', 'disc.all_plans': 'All plans', 'disc.max_uses': 'Maximum uses', 'disc.unlimited_hint': 'Leave empty for unlimited.',
  'disc.active': 'Active', 'disc.activate': 'Activate', 'disc.deactivate': 'Deactivate', 'disc.deactivated': 'Discount was already used, so it was deactivated', 'disc.validity': 'Valid', 'disc.always': 'Always', 'disc.uses': 'Uses',
  'disc.delete_confirm': 'Delete {code}? Codes that were already used are deactivated instead.',
  'sub.subtitle': 'Who is subscribed to what', 'sub.new': 'New subscription', 'sub.renew': 'Renew', 'sub.freeze': 'Freeze', 'sub.unfreeze': 'Unfreeze', 'sub.cancel': 'Cancel', 'sub.empty': 'No subscriptions found',
  'sub.search': 'Search by member name or code', 'sub.expiring_title': '{n} subscriptions end within 7 days', 'sub.discount_hint': 'Optional. Checked again by the server.', 'sub.check_code': 'Check code',
  'sub.discount_ok': 'Saves {off}. Total {total}.', 'sub.pay_now': 'Collect payment now', 'sub.pay_now_hint': 'Optional. Cannot be more than the total.', 'sub.freeze_reason': 'Reason', 'sub.freeze_hint': 'The end date moves out by the days actually frozen.',
  'sub.frozen': 'Subscription frozen', 'sub.unfrozen': 'Subscription resumed', 'sub.cancel_confirm': 'Cancel this subscription? The member loses access immediately. Payments are not refunded automatically.', 'sub.cancelled': 'Subscription cancelled',

  // payments
  'pay.subtitle': 'Manual payment records and refunds', 'pay.record': 'Record payment', 'pay.recorded': 'Payment recorded', 'pay.empty': 'No payments found', 'pay.search': 'Search by member or reference',
  'pay.collect': 'Collect', 'pay.balance': 'Balance', 'pay.balance_hint': 'Balance due: {amount}', 'pay.no_subscription': 'Not linked to a subscription', 'pay.refund': 'Refund', 'pay.refund_hint': 'Up to the original amount ({amount}).',
  'pay.refunded': 'Refund recorded', 'pay.net_revenue': 'Net revenue', 'pay.gross': 'Payments received', 'pay.refunds': 'Refunded', 'pay.pending': 'Pending',

  // attendance
  'att.subtitle': 'Check members in and out', 'att.desk': 'Front desk', 'att.code_placeholder': 'Member code, e.g. GYM000012', 'att.desk_hint': 'Press Enter to check in. Digits only also work (12 = GYM000012).',
  'att.check_in': 'Check in', 'att.check_out': 'Check out', 'att.checked_in': 'Checked in', 'att.checked_out': 'Checked out', 'att.today': 'Check-ins today', 'att.visits': 'Check-ins', 'att.inside': 'Inside', 'att.auto_closed': 'Auto-closed',
  'att.duration': 'Duration', 'att.empty': 'No attendance records',
  'att.err.MEMBERSHIP_INACTIVE': 'No active membership: expired, frozen or not started', 'att.err.ALREADY_CHECKED_IN': 'Already checked in', 'att.err.NOT_CHECKED_IN': 'Not checked in', 'att.err.MEMBER_NOT_ACTIVE': 'This account is not active', 'att.err.NOT_FOUND': 'No member with this code',

  // classes
  'class.subtitle': 'Group sessions and bookings', 'class.schedule': 'Schedule', 'class.catalog': 'Classes', 'class.scope_upcoming': 'Upcoming', 'class.scope_all': 'All sessions', 'class.no_sessions': 'No sessions to show',
  'class.seats_col': 'Seats', 'class.seats': '{booked} of {capacity} seats taken', 'class.left': '{n} left', 'class.full': 'Full', 'class.book': 'Book', 'class.booked': 'Booked', 'class.booked_ok': 'Booked', 'class.cancel_booking': 'Cancel booking',
  'class.booking_cancelled': 'Booking cancelled', 'class.roster': 'Roster', 'class.cancel_session': 'Cancel session', 'class.cancel_session_confirm': 'Cancel this session? Every booking is cancelled and members are notified.', 'class.session_cancelled': 'Session cancelled',
  'class.no_bookings': 'No bookings yet', 'class.pick_member': 'Add a member…', 'class.attended': 'Attended', 'class.no_show': 'No-show', 'class.add': 'New class', 'class.edit': 'Edit class', 'class.empty': 'No classes yet',
  'class.trainer': 'Trainer', 'class.no_trainer': 'No trainer', 'class.capacity': 'Capacity', 'class.duration': 'Duration (min)', 'class.location': 'Location', 'class.active': 'Active', 'class.deactivated': 'Class has sessions, so it was deactivated',
  'class.delete_confirm': 'Delete {name}? Classes with sessions are deactivated instead.', 'class.schedule_sessions': 'Schedule', 'class.first_session': 'First session', 'class.repeat_weeks': 'Repeat for extra weeks', 'class.repeat_hint': '0 = one session. 4 = this one plus the same time for 4 more weeks.',
  'class.sessions_created': 'Sessions scheduled',

  // equipment
  'equip.subtitle': 'Inventory, condition and maintenance', 'equip.add': 'Add equipment', 'equip.edit': 'Edit equipment', 'equip.empty': 'No equipment found', 'equip.add_category': 'New category', 'equip.category': 'Category',
  'equip.serial': 'Serial number', 'equip.purchase_date': 'Purchase date', 'equip.purchase_price': 'Purchase price', 'equip.condition': 'Condition', 'equip.next_maintenance': 'Next maintenance', 'equip.upload_image': 'Upload image',
  'equip.delete_confirm': 'Delete {name} and its maintenance history?', 'equip.maintenance': 'Maintenance', 'equip.log_maintenance': 'Log maintenance', 'equip.no_maintenance': 'No maintenance records', 'equip.cost': 'Cost',
  'equip.complete': 'Mark done', 'equip.plan_future': 'Schedule for later', 'equip.already_done': 'Already done', 'equip.scheduled_for': 'Scheduled for', 'equip.performed_at': 'Performed on', 'equip.performed_by': 'Performed by',
  'equip.next_due': 'Next due', 'equip.next_due_hint': 'Updates the equipment\'s next maintenance date.',

  // reports
  'report.subtitle': 'Filter by date, print or export', 'report.print': 'Print', 'report.csv': 'Export CSV', 'report.empty': 'No data in this period', 'report.net_by_month': 'Net revenue by month', 'report.truncated': 'Showing the first 500 of {n} rows. Export CSV for everything.',
  'report.members': 'Members', 'report.attendance': 'Attendance', 'report.revenue': 'Revenue', 'report.subscriptions': 'Subscriptions', 'report.trainers': 'Trainers', 'report.classes': 'Classes', 'report.equipment': 'Maintenance',
  'report.s.total': 'Total', 'report.s.visits': 'Visits', 'report.s.unique_members': 'Unique members', 'report.s.gross': 'Received', 'report.s.refunds': 'Refunded', 'report.s.net': 'Net', 'report.s.value': 'Total value', 'report.s.cancelled': 'Cancelled',
  'report.s.trainers': 'Trainers', 'report.s.sessions': 'Sessions', 'report.s.booked': 'Booked', 'report.s.attended': 'Attended', 'report.s.cost': 'Cost', 'report.s.scheduled': 'Still scheduled',
  'col.member_code': 'Code', 'col.full_name': 'Name', 'col.email': 'Email', 'col.phone': 'Phone', 'col.gender': 'Gender', 'col.status': 'Status', 'col.join_date': 'Joined', 'col.membership_status': 'Membership', 'col.membership_end': 'Valid until',
  'col.check_in_date': 'Date', 'col.check_in_at': 'Check in', 'col.check_out_at': 'Check out', 'col.duration_minutes': 'Minutes', 'col.paid_at': 'Date', 'col.type': 'Type', 'col.plan_name': 'Plan', 'col.method': 'Method', 'col.amount': 'Amount',
  'col.reference': 'Reference', 'col.start_date': 'Start', 'col.end_date': 'End', 'col.price': 'Price', 'col.discount_amount': 'Discount', 'col.total_amount': 'Total', 'col.paid': 'Paid', 'col.specialization': 'Specialization',
  'col.assigned_members': 'Members', 'col.active_classes': 'Classes', 'col.sessions': 'Sessions', 'col.attended': 'Attended', 'col.start_at': 'Starts', 'col.class_name': 'Class', 'col.trainer_name': 'Trainer', 'col.capacity': 'Capacity',
  'col.booked': 'Booked', 'col.equipment_name': 'Equipment', 'col.scheduled_for': 'Scheduled', 'col.performed_at': 'Performed', 'col.cost': 'Cost', 'col.performed_by': 'By', 'col.description': 'Description',

  // notifications
  'notif.subtitle': 'Reminders and updates', 'notif.empty': 'You are all caught up', 'notif.mark_all': 'Mark all read', 'notif.mark_read': 'Mark read', 'notif.unread': 'Unread', 'notif.unread_only': 'Unread only',
  'notif.broadcast': 'Send announcement', 'notif.title': 'Title', 'notif.message': 'Message', 'notif.audience': 'Send to', 'notif.sent_to': 'Sent to {n} people',
  'notif.welcome.title': 'Welcome', 'notif.welcome.message': 'Your gym account is ready.',
  'notif.subscription_created.title': 'Subscription activated', 'notif.subscription_created.message': 'Your {plan} subscription is valid until {end_date}.',
  'notif.subscription_expiring.title': 'Subscription ending soon', 'notif.subscription_expiring.message': 'Your {plan} subscription ends on {end_date}.',
  'notif.subscription_expired.title': 'Subscription expired', 'notif.subscription_expired.message': 'Your {plan} subscription has expired. Renew to keep training.',
  'notif.subscription_frozen.title': 'Subscription frozen', 'notif.subscription_frozen.message': 'Your subscription has been frozen.',
  'notif.subscription_unfrozen.title': 'Subscription resumed', 'notif.subscription_unfrozen.message': 'Your subscription is active again and now ends on {end_date}.',
  'notif.payment_received.title': 'Payment received', 'notif.payment_received.message': 'We received your payment of {amount}.',
  'notif.payment_refunded.title': 'Refund issued', 'notif.payment_refunded.message': 'A refund of {amount} was issued.',
  'notif.booking_confirmed.title': 'Booking confirmed', 'notif.booking_confirmed.message': 'You are booked into {class} on {start_at}.',
  'notif.booking_cancelled.title': 'Booking cancelled', 'notif.booking_cancelled.message': 'Your booking for {class} was cancelled.',
  'notif.class_cancelled.title': 'Class cancelled', 'notif.class_cancelled.message': '{class} on {start_at} was cancelled.',
  'notif.class_reminder.title': 'Class coming up', 'notif.class_reminder.message': '{class} starts on {start_at}.',
  'notif.member_registered.title': 'New member registered', 'notif.member_registered.message': '{name} registered online.',
  'notif.expiry_summary.title': 'Subscriptions expiring soon', 'notif.expiry_summary.message': '{count} subscription(s) expire within {days} days.',
  'notif.maintenance_due.title': 'Equipment maintenance due', 'notif.maintenance_due.message': '{name} is due for maintenance on {date}.',

  // profile / users / log
  'profile.subtitle': 'Your details and security', 'profile.details': 'Your details', 'profile.change_password': 'Change password', 'profile.current_password': 'Current password', 'profile.password_changed': 'Password changed',
  'profile.last_login': 'Last sign-in', 'profile.signs_out_others': 'Other devices will be signed out.',
  'user.subtitle': 'People who run the gym', 'user.note': 'Trainers and members are created on their own pages. Admins can manage receptionists; only a Super Admin can manage admins.', 'user.add': 'Add staff account', 'user.edit': 'Edit account',
  'user.role': 'Role', 'user.account_active': 'Account is active', 'user.empty': 'No accounts found', 'user.deactivate': 'Deactivate', 'user.deactivate_confirm': 'Deactivate {name}? They are signed out immediately.', 'user.deactivated': 'Account deactivated',
  'log.subtitle': 'Who did what, and when', 'log.user': 'User', 'log.action': 'Action', 'log.entity': 'Record', 'log.details': 'Details', 'log.search': 'Search by user or action', 'log.empty': 'No activity yet',

  // enums
  'enum.active': 'Active', 'enum.inactive': 'Inactive', 'enum.suspended': 'Suspended', 'enum.pending': 'Pending', 'enum.frozen': 'Frozen', 'enum.expired': 'Expired', 'enum.cancelled': 'Cancelled', 'enum.none': 'No membership',
  'enum.paid': 'Paid', 'enum.failed': 'Failed', 'enum.partially_refunded': 'Partially refunded', 'enum.refunded': 'Refunded', 'enum.payment': 'Payment', 'enum.refund': 'Refund',
  'enum.cash': 'Cash', 'enum.card': 'Card', 'enum.bank_transfer': 'Bank transfer', 'enum.online': 'Online', 'enum.other': 'Other', 'enum.male': 'Male', 'enum.female': 'Female',
  'enum.super_admin': 'Super Admin', 'enum.admin': 'Admin', 'enum.receptionist': 'Receptionist', 'enum.trainer': 'Trainer', 'enum.member': 'Member',
  'enum.booked': 'Booked', 'enum.attended': 'Attended', 'enum.no_show': 'No-show', 'enum.scheduled': 'Scheduled', 'enum.completed': 'Completed',
  'enum.operational': 'Operational', 'enum.maintenance': 'In maintenance', 'enum.out_of_order': 'Out of order', 'enum.retired': 'Retired',
  'enum.excellent': 'Excellent', 'enum.good': 'Good', 'enum.fair': 'Fair', 'enum.poor': 'Poor', 'enum.repair': 'Repair', 'enum.inspection': 'Inspection',

    // AI Assistant
  'nav.ai_assistant': 'AI Assistant',
  'ai.title': 'AI Assistant',
  'ai.subtitle': 'Your intelligent gym management assistant',
  'ai.placeholder': 'Type your message here...',
  'ai.send': 'Send',
  'ai.thinking': 'Thinking...',
  'ai.welcome': 'Welcome! How can I help you today?',
  'ai.error': 'An error occurred while connecting to the AI assistant',
  'ai.clear': 'Clear conversation',
  'ai.new_chat': 'New chat',
};
