import type { ReactNode } from 'react';
import { ProtectedLayout } from '@/components/app-shell/protected-layout';

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <ProtectedLayout>{children}</ProtectedLayout>;
}
