import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  History,
  LayoutDashboard,
  Percent,
  Receipt,
  ShieldCheck,
  UserCircle,
  Users,
  UserCog,
  Wrench,
} from "lucide-react";
// `perm`: user needs ANY of these permissions. `roles`: restrict to roles. `to` may be a function of the user.
export const NAV_GROUPS = [
  {
    key: "main",
    items: [
      { to: "/", icon: LayoutDashboard, label: "nav.dashboard", end: true },
      {
        to: "/members",
        icon: Users,
        label: "nav.members",
        perm: ["members:write", "trainers:read"],
        hideFor: ["member"],
      },
      {
        to: (u) => `/members/${u.member_id}`,
        icon: UserCircle,
        label: "nav.my_profile",
        roles: ["member"],
      },
      {
        to: "/trainers",
        icon: Dumbbell,
        label: "nav.trainers",
        perm: ["trainers:read"],
      },
      {
        to: "/classes",
        icon: CalendarDays,
        label: "nav.classes",
        perm: ["classes:read"],
      },
      {
        to: "/attendance",
        icon: ClipboardCheck,
        label: "nav.attendance",
        perm: ["attendance:read"],
      },
    ],
  },
  {
    key: "finance",
    items: [
      { to: "/plans", icon: Receipt, label: "nav.plans", perm: ["plans:read"] },
      {
        to: "/subscriptions",
        icon: Activity,
        label: "nav.subscriptions",
        perm: ["subscriptions:read"],
      },
      {
        to: "/discounts",
        icon: Percent,
        label: "nav.discounts",
        perm: ["discounts:read"],
      },
      {
        to: "/payments",
        icon: CreditCard,
        label: "nav.payments",
        perm: ["payments:read"],
      },
    ],
  },
  {
    key: "ops",
    items: [
      {
        to: "/equipment",
        icon: Wrench,
        label: "nav.equipment",
        perm: ["equipment:read"],
      },
      {
        to: "/reports",
        icon: BarChart3,
        label: "nav.reports",
        perm: ["reports:view"],
      },
    ],
  },
  {
    key: "admin",
    items: [
      { to: "/users", icon: UserCog, label: "nav.users", perm: ["users:read"] },
      {
        to: "/activity",
        icon: History,
        label: "nav.activity",
        perm: ["activity:read"],
      },
    ],
  },
  {
    key: "account",
    items: [
      { to: "/notifications", icon: Bell, label: "nav.notifications" },
      { to: "/ai-assistant", icon: Bot, label: "nav.ai_assistant" },
      { to: "/profile", icon: ShieldCheck, label: "nav.profile" },
    ],
  },
];
