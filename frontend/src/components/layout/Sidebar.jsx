import { NavLink } from "react-router-dom";
import { Dumbbell, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useI18n } from "../../contexts/I18nContext.jsx";
import { NAV_GROUPS } from "./nav.js";

export default function Sidebar({ open, onClose }) {
  const { user, can } = useAuth();
  const { t, isRtl } = useI18n();
  const visible = (it) => {
    if (it.roles && !it.roles.includes(user.role)) return false;
    if (it.hideFor?.includes(user.role)) return false;
    if (it.perm && !can(...it.perm)) return false;
    if (it.label === "nav.my_profile" && !user.member_id) return false;
    return true;
  };
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-64 flex-col border-e border-line bg-surface transition-transform duration-200 lg:static lg:translate-x-0 ${
          open
            ? "translate-x-0"
            : isRtl
              ? "translate-x-full"
              : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-brand p-1.5 shadow-glow-sm">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">
              {t("app.name")}
            </span>
          </div>
          <button
            className="rounded p-1 text-muted hover:text-white lg:hidden"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav
          className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2"
          aria-label="Main"
        >
          {NAV_GROUPS.map((g) => {
            const items = g.items.filter(visible);
            if (!items.length) return null;
            return (
              <div key={g.key}>
                <p className="mb-1.5 px-3 text-xs font-semibold text-zinc-600">
                  {t(`nav.group_${g.key}`)}
                </p>
                <ul className="space-y-0.5">
                  {items.map((it) => (
                    <li key={it.label}>
                      <NavLink
                        to={typeof it.to === "function" ? it.to(user) : it.to}
                        end={it.end}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 rounded-lg border-s-2 px-3 py-2.5 text-sm font-semibold transition ${isActive ? "border-brand bg-brand/10 text-white" : "border-transparent text-muted hover:bg-white/5 hover:text-white"}`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <it.icon
                              className={`h-[18px] w-[18px] ${isActive ? "text-brand" : ""}`}
                              aria-hidden
                            />
                            {t(it.label)}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
