import { notFound } from 'next/navigation';
import { OperateurLoginForm } from './operateur-login-form';

export default async function OperateurLoginPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (token !== process.env.OPERATOR_ROUTE_SECRET) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-red-500">OPERATEUR</h1>
          <p className="text-sm text-gray-500 mt-2">Acces restreint</p>
        </div>
        <OperateurLoginForm token={token} />
      </div>
    </div>
  );
}
