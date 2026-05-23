import React, { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import { Loader2, Lock } from 'lucide-react';

interface CheckoutFormProps {
  planName: string;
  price: number;
  billingCycle?: 'monthly' | 'annual';
}

export default function CheckoutForm({ planName, price, billingCycle = 'monthly' }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    setIsProcessing(true);
    setErrorMessage(null);

    // If Stripe is not fully configured (missing secret/clientSecret mode), we simulate success
    // This allows the preview application to continue functioning structurally.
    const isSimulatedMode = !stripe || !elements || (stripe as any)._apiKey === 'pk_test_placeholder';

    if (isSimulatedMode) {
      setTimeout(() => {
        window.location.href = `${window.location.origin}/?success=true&simulated=true&plan=${planName}`;
      }, 1500);
      return;
    }

    try {
      const { error } = await stripe!.confirmPayment({
        elements: elements!,
        confirmParams: {
          return_url: `${window.location.origin}/?success=true&plan=${planName}`,
        },
      });

      if (error) {
        setErrorMessage(error.message || "Ocorreu um erro no processamento do pagamento.");
      }
    } catch (e: any) {
      setErrorMessage(e.message || "Ocorreu um erro no processamento.");
    }
    
    setIsProcessing(false);
  };

  const isSimulatedUI = !stripe || (stripe as any)._apiKey === 'pk_test_placeholder';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full bg-white">
      <div className="flex bg-slate-50 p-6 border-b border-slate-100/60 justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Resumo do Pedido</h3>
          <p className="text-sm text-slate-500">Subscrição {billingCycle === 'annual' ? 'Anual' : 'Mensal'}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold text-slate-900">€{price}<span className="text-sm font-medium text-slate-500">/mês</span></p>
          <p className="text-xs text-slate-500 font-medium">Plano {planName}</p>
        </div>
      </div>
      
      <div className="p-8 flex-1">
        {isSimulatedUI ? (
          <div className="bg-blue-50 border border-blue-100 p-6 rounded-xl text-center space-y-4">
             <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-2">
               <Lock className="w-6 h-6" />
             </div>
             <h3 className="text-lg font-bold text-blue-900">Modo de Simulação</h3>
             <p className="text-sm text-blue-700">O pagamento será simulado localmente. As credenciais reais do Stripe ainda não foram configuradas.</p>
          </div>
        ) : (
          <PaymentElement />
        )}
        {errorMessage && (
          <div className="mt-4 text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-100">
             {errorMessage}
          </div>
        )}
      </div>

      <div className="p-6 bg-slate-50 border-t border-slate-100">
        <button
          type="submit"
          disabled={isProcessing}
          className="w-full bg-slate-900 text-white font-bold py-4 px-6 rounded-xl shadow-lg hover:bg-slate-800 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              A processar...
            </>
          ) : (
             <>
               <Lock className="w-5 h-5" />
               Subscrever e Pagar €{billingCycle === 'annual' ? price * 12 : price}
             </>
          )}
        </button>
        <p className="text-center text-xs text-slate-400 mt-4 px-4">
          Pagamento seguro via Stripe. Ao assinar, você concorda com os termos de serviço. Poderá cancelar a subscrição a qualquer momento no seu painel.
        </p>
      </div>
    </form>
  );
}
