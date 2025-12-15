// Force dynamic rendering pour toutes les pages parent (utilisent cookies pour auth)
export const dynamic = 'force-dynamic';

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
