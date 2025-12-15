// Force dynamic rendering pour toutes les pages professeur (utilisent cookies pour auth)
export const dynamic = 'force-dynamic';

export default function ProfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
