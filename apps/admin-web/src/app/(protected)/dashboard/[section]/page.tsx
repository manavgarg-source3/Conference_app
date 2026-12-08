import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { navigationItems } from '@/components/app-shell/navigation';
import { SectionPermissionGuard } from './section-permission-guard';

type SectionProps = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: SectionProps): Promise<Metadata> {
  const { section } = await params;
  const item = navigationItems.find((entry) => entry.href === `/dashboard/${section}`);
  return { title: item?.label ?? 'Module unavailable' };
}

export default async function DashboardSectionPage({ params }: SectionProps) {
  const { section } = await params;
  const item = navigationItems.find((entry) => entry.href === `/dashboard/${section}`);
  if (!item) notFound();

  return (
    <SectionPermissionGuard label={item.label} requiredPermission={item.requiredPermission}>
      <div className="page-stack">
        <div>
          <p className="eyebrow">WORKSPACE MODULE</p>
          <h1>{item.label}</h1>
        </div>
        <Card className="empty-module">
          <span className="empty-icon">
            <item.icon size={22} aria-hidden="true" />
          </span>
          <h2>This module is not available yet</h2>
          <p className="muted">
            The administration foundation is ready. This feature will be added in a later implementation step.
          </p>
        </Card>
      </div>
    </SectionPermissionGuard>
  );
}
