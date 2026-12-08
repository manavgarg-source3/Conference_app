'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, ChevronDown, ChevronLeft, Menu, PanelLeftClose, UserRound, X, LogOut } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  getAuthorizedNavigationGroups,
  navigationItems,
} from './navigation';
import { useSession } from '@/components/providers/session-provider';
import { RealtimeStatusIndicator } from './realtime-status-indicator';

export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeConference, memberships, setActiveConference, permissions, logout } = useSession();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [editionDropdownOpen, setEditionDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const authorizedGroups = getAuthorizedNavigationGroups(navigationItems, permissions);
  const current = navigationItems.find((item) => item.href === pathname)
    ?? navigationItems.filter((item) => item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  const crumb = current?.label ?? 'Workspace';

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } catch {
      router.replace('/login');
    } finally {
      setLoggingOut(false);
      setAccountOpen(false);
    }
  }

  return (
    <div className={`app-shell${collapsed ? ' app-shell--collapsed' : ''}`}>
      {mobileOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Dismiss navigation overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar${mobileOpen ? ' sidebar--open' : ''}`} aria-label="Application sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark brand-mark--small" aria-hidden="true">C</span>
          <div className="brand-copy">
            <strong>Conference</strong>
            <span>ADMINISTRATION</span>
          </div>
          <button
            className="icon-button sidebar-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Main navigation" className="sidebar-nav">
          {authorizedGroups.map(({ group, items }) => (
            <div key={group} className="sidebar-nav-group">
              {group !== 'Workspace' && !collapsed && (
                <div
                  className="sidebar-section-label"
                  style={{ marginTop: '10px', marginBottom: '4px', fontSize: '0.68rem' }}
                >
                  {group.toUpperCase()}
                </div>
              )}
              {items.map(({ label, href, icon: Icon, children: childItems }) => {
                const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`));
                return (
                  <div key={href}>
                    <Link
                      href={href}
                      aria-label={label}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? label : undefined}
                      className={`nav-link${active ? ' nav-link--active' : ''}`}
                      onClick={() => setMobileOpen(false)}
                    >
                      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                      <span className="nav-label">{label}</span>
                    </Link>
                    {active && !collapsed && childItems && childItems.length > 0 && (
                      <div className="sidebar-subnav" style={{ paddingLeft: '28px', marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {childItems.map((child) => {
                          const childActive = pathname === child.href;
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              aria-current={childActive ? 'page' : undefined}
                              className={`nav-link${childActive ? ' nav-link--active' : ''}`}
                              style={{ fontSize: '0.78rem', minHeight: '30px', padding: '4px 10px' }}
                              onClick={() => setMobileOpen(false)}
                            >
                              <span className="nav-label">{child.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div
            className="edition-card"
            role="button"
            tabIndex={0}
            aria-label="Conference edition details"
            onClick={() => memberships.length > 1 && setEditionDropdownOpen((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                if (memberships.length > 1) setEditionDropdownOpen((v) => !v);
              }
            }}
          >
            <span className={`status-dot${activeConference ? ' status-dot--active' : ''}`} />
            <div className="edition-copy">
              <strong>{activeConference ? activeConference.editionCode : 'Conference edition'}</strong>
              <span>{activeConference ? activeConference.name : 'Not selected'}</span>
            </div>
            {memberships.length > 1 && <ChevronDown size={15} aria-hidden="true" />}
          </div>

          {editionDropdownOpen && memberships.length > 1 && (
            <div className="edition-picker-menu" role="menu" aria-label="Select conference edition">
              {memberships.map((membership) => (
                <button
                  key={membership.conference.id}
                  type="button"
                  role="menuitem"
                  className={`edition-picker-item${membership.conference.id === activeConference?.id ? ' edition-picker-item--selected' : ''}`}
                  onClick={() => {
                    setActiveConference(membership.conference.id);
                    setEditionDropdownOpen(false);
                  }}
                >
                  <strong>{membership.conference.editionCode}</strong>
                  <span>{membership.conference.name}</span>
                </button>
              ))}
            </div>
          )}

          <button
            className="collapse-button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronLeft size={17} /> : <PanelLeftClose size={17} />}
            <span className="nav-label">Collapse menu</span>
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <ChevronLeft className="breadcrumb-separator" size={14} />
            <strong>{crumb}</strong>
          </div>
          <div className="topbar-actions">
            <RealtimeStatusIndicator />
            <button
              className="edition-selector"
              aria-label="Select conference edition"
              disabled={memberships.length <= 1}
              onClick={() => memberships.length > 1 && setEditionDropdownOpen((v) => !v)}
            >
              <span className={`status-dot${activeConference ? ' status-dot--active' : ''}`} />
              {activeConference ? `${activeConference.editionCode}` : 'Select edition'}
              {memberships.length > 1 && <ChevronDown size={15} />}
            </button>
            <button
              className="icon-button notification-button"
              aria-label="Notifications unavailable"
              disabled
              title="Notifications are not connected"
            >
              <Bell size={19} />
            </button>
            <div className="account-menu-wrap">
              <button
                className="profile-button"
                aria-label="Account menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((value) => !value)}
              >
                <span className="avatar-placeholder">
                  <UserRound size={15} aria-hidden="true" />
                </span>
                <span className="profile-label">{user?.name ? user.name : 'Account'}</span>
                <ChevronDown size={15} />
              </button>
              {accountOpen && (
                <div className="account-menu" role="menu">
                  {user ? (
                    <div className="account-details" style={{ padding: '8px 12px', borderBottom: '1px solid #e5e7eb' }}>
                      <p style={{ fontWeight: 600, margin: 0, fontSize: '0.9rem' }}>{user.name}</p>
                      <p style={{ color: '#6b7280', margin: '2px 0 0', fontSize: '0.8rem' }}>{user.email}</p>
                    </div>
                  ) : (
                    <p className="muted" style={{ padding: '8px 12px' }}>Account details are not connected yet.</p>
                  )}
                  <button
                    role="menuitem"
                    type="button"
                    disabled={loggingOut || !user}
                    onClick={() => void handleLogout()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '8px 12px',
                      background: 'none',
                      border: 'none',
                      textAlign: 'left',
                      cursor: user && !loggingOut ? 'pointer' : 'default',
                      color: user ? '#dc2626' : undefined,
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>{loggingOut ? 'Signing out…' : 'Log out'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
