import { useMemo, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useAuthStore } from '../../../store/authStore';
import { useHasPermission } from '../../../hooks/usePermission';
import { masterSidebar } from './sidebars/sidebar';

const labelKey = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function Sidebar({ variant = 'desktop', onNavigate }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const roles = useAuthStore((s) => s.roles);
  const has = useHasPermission();

  const role = user?.user_type || 'customer';
  const navGroups = masterSidebar;

  // ★ Single check function for both Groups and Items
  const isAllowed = useMemo(
    () => (node) => {
      // If node has roles, user's role must be in the array
      if (node.roles && !node.roles.includes(role)) return false;
      // If node has a single role, it must match
      if (node.role && node.role !== role) return false;
      // If node has permission, user must have it
      if (node.permission && !has(node.permission) && !node.permissionRoles?.some((allowedRole) => roles.includes(allowedRole))) return false;
      return true;
    },
    [has, role, roles],
  );

  const isMobile = variant === 'mobile';

  return (
    <aside
      className={`bg-navy-900 text-ink-100 flex flex-col ${
        isMobile
          ? 'h-full w-full'
          : 'w-64 shrink-0 h-screen sticky top-0 hidden lg:flex'
      }`}
    >
      <div className="px-5 py-5 border-b border-navy-700 flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 rounded bg-brand-500 flex items-center justify-center">
          <span className="text-white font-bold">C</span>
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-white truncate leading-tight">
            Catchy Finote-hig
          </div>
          <div className="text-[10px] text-ink-300 uppercase tracking-wider">
            {t(`sidebar.role_${role}`, { defaultValue: role })}
          </div>
        </div>
      </div>

      <nav className="nav-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-6">
        {navGroups.map((group) => {
          // Skip group if not allowed
          if (!isAllowed(group)) return null;

          return (
            <SidebarGroup
              key={group.id}
              group={group}
              isAllowed={isAllowed}
              onNavigate={onNavigate}
              t={t}
            />
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-navy-700 text-xs text-ink-300 shrink-0">
        v3.0.0.3
      </div>
    </aside>
  );
}

function SidebarGroup({ group, isAllowed, onNavigate, t }) {
  const items = group.items
    .map((item) => {
      if (item.children) {
        const children = item.children.filter(isAllowed);
        if (!children.length) return null;
        return { ...item, children };
      }
      return isAllowed(item) ? item : null;
    })
    .filter(Boolean);

  if (!items.length) return null;

  return (
    <div>
      <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
        {t(`sidebar.${labelKey(group.id)}`, { defaultValue: group.id })}
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <SidebarItem
            key={item.to || `${group.id}-${i}`}
            item={item}
            onNavigate={onNavigate}
            t={t}
          />
        ))}
      </ul>
    </div>
  );
}

function SidebarItem({ item, onNavigate, t }) {
  const { pathname } = useLocation();
  const isParentOfCurrent = Boolean(
    item.children?.some((c) => pathname.startsWith(c.to.split('?')[0])),
  );
  const [prevParent, setPrevParent] = useState(isParentOfCurrent);
  const [open, setOpen] = useState(isParentOfCurrent);
  const label = t(`sidebar.${labelKey(item.label)}`, { defaultValue: item.label });

  if (isParentOfCurrent !== prevParent) {
    setPrevParent(isParentOfCurrent);
    if (isParentOfCurrent && !open) {
      setOpen(true);
    }
  }

  if (!item.children) {
    return (
      <li>
        <NavLink
          to={item.to}
          end={item.to === '/app/dashboard'}
          title={label}
          onClick={() => onNavigate?.()}
          className={({ isActive }) =>
            `flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors ${
              isActive
                ? 'bg-brand-500 text-white'
                : 'text-ink-200 hover:bg-navy-800 hover:text-white'
            }`
          }
        >
          <item.icon size={16} />
          <span className="truncate">{label}</span>
        </NavLink>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm transition-colors ${
          isParentOfCurrent
            ? 'text-white bg-navy-800'
            : 'text-ink-200 hover:bg-navy-800 hover:text-white'
        }`}
        aria-expanded={open}
        title={label}
      >
        <span className="flex items-center gap-2 min-w-0">
          <item.icon size={16} />
          <span className="truncate">{label}</span>
        </span>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {open && (
        <ul className="mt-1 ml-3 border-l border-navy-700 pl-2 space-y-0.5">
          {item.children.map((c) => (
            <li key={c.to}>
              <NavLink
                to={c.to}
                end
                title={t(`sidebar.${labelKey(c.label)}`, { defaultValue: c.label })}
                onClick={() => onNavigate?.()}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-1.5 rounded-md text-[13px] transition-colors ${
                    isActive
                      ? 'bg-brand-500/90 text-white'
                      : 'text-ink-300 hover:bg-navy-800 hover:text-white'
                  }`
                }
              >
                {c.icon && <c.icon size={13} className="opacity-80" />}
                <span className="truncate">{t(`sidebar.${labelKey(c.label)}`, { defaultValue: c.label })}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
