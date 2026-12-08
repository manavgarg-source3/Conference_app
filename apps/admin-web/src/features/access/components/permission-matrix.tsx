'use client';

import { useMemo, useState } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';
import type {
  PermissionCategory,
  PermissionOverrideInput,
  UserAccessDetail,
} from '../api/access-types';

interface PermissionMatrixProps {
  categories: PermissionCategory[];
  detail: UserAccessDetail;
  canManage?: boolean;
  onSaveOverrides: (overrides: PermissionOverrideInput[]) => Promise<void>;
  saving?: boolean;
}

export function PermissionMatrix({
  categories,
  detail,
  canManage = true,
  onSaveOverrides,
  saving,
}: PermissionMatrixProps) {
  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => !['volunteer', 'volunteers', 'transport'].includes(c.module.toLowerCase()))
        .map((c) => ({
          ...c,
          permissions: c.permissions.filter(
            (p) => !p.code.startsWith('volunteer.') && !p.code.startsWith('transport.')
          ),
        }))
        .filter((c) => c.permissions.length > 0),
    [categories]
  );

  // Map of permissionCode -> 'GRANT' | 'DENY' | 'RESET'
  const [stagedOverrides, setStagedOverrides] = useState<Map<string, 'GRANT' | 'DENY' | 'RESET'>>(new Map());
  const [overrideReasons, setOverrideReasons] = useState<Map<string, string>>(new Map());
  const [activeModule, setActiveModule] = useState<string>(visibleCategories[0]?.module || '');

  // Inherited permissions set
  const inheritedSet = useMemo(() => new Set(detail.inheritedPermissions), [detail.inheritedPermissions]);

  // Initial overrides map from user details
  const initialOverrides = useMemo(() => {
    const map = new Map<string, 'GRANT' | 'DENY'>();
    for (const g of detail.grantedPermissions) {
      map.set(g.code, 'GRANT');
    }
    for (const d of detail.deniedPermissions) {
      map.set(d.code, 'DENY');
    }
    return map;
  }, [detail.grantedPermissions, detail.deniedPermissions]);

  function getEffectiveState(code: string): {
    isEffective: boolean;
    stateLabel: string;
    stateClass: string;
    override: 'GRANT' | 'DENY' | 'RESET' | null;
  } {
    const staged = stagedOverrides.get(code);
    const initial = initialOverrides.get(code);

    let currentOverride: 'GRANT' | 'DENY' | null = null;
    if (staged === 'RESET') {
      currentOverride = null;
    } else if (staged === 'GRANT' || staged === 'DENY') {
      currentOverride = staged;
    } else if (initial) {
      currentOverride = initial;
    }

    const isInherited = inheritedSet.has(code);

    if (currentOverride === 'GRANT') {
      return {
        isEffective: true,
        stateLabel: 'Direct Grant',
        stateClass: 'status-badge status-active',
        override: currentOverride,
      };
    }

    if (currentOverride === 'DENY') {
      return {
        isEffective: false,
        stateLabel: 'Direct Deny',
        stateClass: 'status-badge status-cancelled',
        override: currentOverride,
      };
    }

    if (isInherited) {
      return {
        isEffective: true,
        stateLabel: 'Inherited (Role)',
        stateClass: 'badge badge--secondary',
        override: staged === 'RESET' ? 'RESET' : null,
      };
    }

    return {
      isEffective: false,
      stateLabel: 'Role Default (Unassigned)',
      stateClass: 'badge',
      override: staged === 'RESET' ? 'RESET' : null,
    };
  }

  function handleSetEffect(code: string, effect: 'GRANT' | 'DENY' | 'RESET') {
    setStagedOverrides((prev) => {
      const next = new Map(prev);
      const initial = initialOverrides.get(code);

      if (effect === 'RESET') {
        if (initial) {
          next.set(code, 'RESET');
        } else {
          next.delete(code);
        }
      } else if (effect === initial) {
        next.delete(code);
      } else {
        next.set(code, effect);
      }
      return next;
    });
  }

  const hasChanges = stagedOverrides.size > 0;

  async function handleSave() {
    if (!hasChanges) return;
    const items: PermissionOverrideInput[] = [];
    for (const [code, effect] of stagedOverrides.entries()) {
      items.push({
        permissionCode: code,
        effect,
        reason: overrideReasons.get(code) || undefined,
      });
    }
    await onSaveOverrides(items);
    setStagedOverrides(new Map());
    setOverrideReasons(new Map());
  }

  const currentCategory = visibleCategories.find((c) => c.module === activeModule) || visibleCategories[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Category Tabs */}
      <section className="surface-card transport-tabs-card">
        <nav className="transport-tabs" aria-label="Permission categories" style={{ flexWrap: 'wrap' }}>
          {visibleCategories.map((cat) => (
            <button
              key={cat.module}
              type="button"
              className={`transport-tab ${currentCategory?.module === cat.module ? 'transport-tab--active' : ''}`}
              onClick={() => setActiveModule(cat.module)}
            >
              {cat.label} ({cat.permissions.length})
            </button>
          ))}
        </nav>
      </section>

      {/* Permissions for Selected Module */}
      {currentCategory && (
        <section className="surface-card transport-table-card">
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border, #e5e7eb)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0 }}>{currentCategory.label} Module Permissions</h3>
              <p className="muted" style={{ margin: '4px 0 0 0', fontSize: '13px' }}>
                Control individual permission overrides for this user. Overrides supersede inherited role defaults.
              </p>
            </div>
            {hasChanges && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => {
                    setStagedOverrides(new Map());
                    setOverrideReasons(new Map());
                  }}
                  disabled={saving}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? 'Saving Overrides...' : `Save ${stagedOverrides.size} Override Change${stagedOverrides.size > 1 ? 's' : ''}`}
                </button>
              </div>
            )}
          </div>

          <div className="transport-table-wrap">
            <table className="transport-table">
              <thead>
                <tr>
                  <th>Permission Code</th>
                  <th>Description</th>
                  <th>Current State</th>
                  <th style={{ width: '280px' }}>Override Action</th>
                </tr>
              </thead>
              <tbody>
                {currentCategory.permissions.map((perm) => {
                  const state = getEffectiveState(perm.code);
                  return (
                    <tr key={perm.id}>
                      <td>
                        <code style={{ fontSize: '12px', fontWeight: 600 }}>{perm.code}</code>
                      </td>
                      <td style={{ fontSize: '13px', color: 'var(--color-text-muted, #4b5563)' }}>
                        {perm.description}
                      </td>
                      <td>
                        <span className={state.stateClass} style={{ fontSize: '12px' }}>
                          {state.stateLabel}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', gap: '4px', background: 'var(--color-bg-muted, #f3f4f6)', padding: '2px', borderRadius: '6px' }}>
                          <button
                            type="button"
                            disabled={!canManage || saving}
                            title={!canManage ? "Requires role.manage permission" : "Reset to role default"}
                            style={{
                              padding: '4px 8px',
                              fontSize: '11px',
                              borderRadius: '4px',
                              border: 'none',
                              cursor: !canManage || saving ? 'not-allowed' : 'pointer',
                              opacity: !canManage ? 0.6 : 1,
                              background: !state.override || state.override === 'RESET' ? '#fff' : 'transparent',
                              fontWeight: !state.override || state.override === 'RESET' ? 600 : 400,
                              boxShadow: !state.override || state.override === 'RESET' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                            }}
                            onClick={() => handleSetEffect(perm.code, 'RESET')}
                          >
                            <RotateCcw size={11} style={{ display: 'inline', marginRight: '3px' }} /> Default
                          </button>

                          <button
                            type="button"
                            disabled={!canManage || saving}
                            title={!canManage ? "Requires role.manage permission" : "Force Grant this permission"}
                            style={{
                              padding: '4px 8px',
                              fontSize: '11px',
                              borderRadius: '4px',
                              border: 'none',
                              cursor: !canManage || saving ? 'not-allowed' : 'pointer',
                              opacity: !canManage ? 0.6 : 1,
                              background: state.override === 'GRANT' ? '#10b981' : 'transparent',
                              color: state.override === 'GRANT' ? '#fff' : '#059669',
                              fontWeight: state.override === 'GRANT' ? 600 : 400,
                            }}
                            onClick={() => handleSetEffect(perm.code, 'GRANT')}
                          >
                            <Check size={11} style={{ display: 'inline', marginRight: '3px' }} /> Grant
                          </button>

                          <button
                            type="button"
                            disabled={!canManage || saving}
                            title={!canManage ? "Requires role.manage permission" : "Force Deny this permission"}
                            style={{
                              padding: '4px 8px',
                              fontSize: '11px',
                              borderRadius: '4px',
                              border: 'none',
                              cursor: !canManage || saving ? 'not-allowed' : 'pointer',
                              opacity: !canManage ? 0.6 : 1,
                              background: state.override === 'DENY' ? '#ef4444' : 'transparent',
                              color: state.override === 'DENY' ? '#fff' : '#dc2626',
                              fontWeight: state.override === 'DENY' ? 600 : 400,
                            }}
                            onClick={() => handleSetEffect(perm.code, 'DENY')}
                          >
                            <X size={11} style={{ display: 'inline', marginRight: '3px' }} /> Deny
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
