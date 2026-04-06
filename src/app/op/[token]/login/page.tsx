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
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-emerald-700">OPERATEUR</h1>
          <p className="text-sm text-gray-500 mt-2">Acces restreint</p>
        </div>
        <OperateurLoginForm token={token} />
      </div>
    </div>
  );
}
