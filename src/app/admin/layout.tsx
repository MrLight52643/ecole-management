// Force dynamic rendering pour toutes les pages admin (utilisent cookies pour auth)
export const dynamic = 'force-dynamic';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
