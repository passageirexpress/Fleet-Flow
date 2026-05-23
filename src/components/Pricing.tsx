import React, { useState } from 'react';
import { Check, ArrowLeft } from 'lucide-react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import CheckoutForm from './CheckoutForm';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '../firebase';

interface PricingProps {
  onPlanSelect: (plan: 'Starter' | 'Pro' | 'Enterprise', billingCycle?: 'monthly' | 'annual') => void;
  userInfo?: { name: string; email: string; password?: string };
}


export default function Pricing({ onPlanSelect, userInfo }: PricingProps) {
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [selectedPlanDetails, setSelectedPlanDetails] = useState<{ plan: string; price: number; billingCycle?: 'monthly' | 'annual' } | null>(null);
  const [isSimulated, setIsSimulated] = useState(false);
  const [stripePromise, setStripePromise] = useState<any>(null);
  const [isAnnual, setIsAnnual] = useState(false);

  React.useEffect(() => {
    fetch('/api/stripe/config')
      .then((res) => res.json())
      .then((data) => {
        if (data.hasSecretKey && data.publicKey === 'pk_test_placeholder') {
          console.error("Missing STRIPE_PUBLIC_KEY in environment variables.");
          alert("Erro de configuração: A Chave Secreta do Stripe está definida, mas falta a Chave Pública (VITE_STRIPE_PUBLIC_KEY). Adicione-a nas definições.");
        }
        setStripePromise(loadStripe(data.publicKey));
      })
      .catch((err) => {
        console.error("Failed to fetch stripe config", err);
        setStripePromise(loadStripe('pk_test_placeholder'));
      });
  }, []);

  const handleSubscribe = async (plan: 'Starter' | 'Pro' | 'Enterprise', basePrice: number) => {
    setLoading(true);
    let finalPrice = basePrice;
    
    // Apply discount if annual
    if (isAnnual) {
      if (plan === 'Starter') finalPrice = basePrice * 0.9; // 10%
      if (plan === 'Pro') finalPrice = basePrice * 0.85; // 15%
      if (plan === 'Enterprise') finalPrice = basePrice * 0.8; // 20%
    }
    finalPrice = Math.round(finalPrice);
    
    try {
      if (userInfo && userInfo.password) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, userInfo.email, userInfo.password);
          await updateProfile(userCredential.user, { displayName: userInfo.name });
        } catch (authError: any) {
           if (authError.code !== 'auth/email-already-in-use') {
             console.error('Registration failed before checkout', authError);
             alert('Houve um erro ao criar a conta: ' + authError.message);
             setLoading(false);
             return;
           }
        }
      }

      onPlanSelect(plan, isAnnual ? 'annual' : 'monthly');

      // Changed to the new correct endpoint
      const response = await fetch('/api/stripe/create-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, price: finalPrice, isAnnual, email: userInfo?.email, name: userInfo?.name })
      });
      const data = await response.json();
      if (data.clientSecret) {
         setSelectedPlanDetails({ plan, price: finalPrice, billingCycle: isAnnual ? 'annual' : 'monthly' });
         setClientSecret(data.clientSecret);
      } else if (data.url && !data.simulated) {
        window.location.href = data.url;
      } else if (data.simulated) {
         setSelectedPlanDetails({ plan, price: finalPrice, billingCycle: isAnnual ? 'annual' : 'monthly' });
         setIsSimulated(true);
      } else {
        alert("Erro na subscrição.");
      }
    } catch (e) {
      console.error(e);
      alert("Erro ao conectar com servidor de pagamentos.");
    } finally {
      setLoading(false);
    }
  };

  if ((clientSecret || isSimulated) && selectedPlanDetails) {
    return (
      <div className="py-12 bg-slate-50 sm:py-16 lg:py-20 min-h-screen" id="checkout">
        <div className="px-4 mx-auto max-w-4xl sm:px-6 lg:px-8">
          <button 
            onClick={() => {
              setClientSecret(null);
              setIsSimulated(false);
            }}
            className="mb-8 flex flex-row items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar aos planos
          </button>
          
          <div className="bg-white rounded-3xl shadow-2xl shadow-slate-200/50 overflow-hidden min-h-[500px]">
             {clientSecret ? (
               <EmbeddedCheckoutProvider stripe={stripePromise} options={{ clientSecret }}>
                 <EmbeddedCheckout />
               </EmbeddedCheckoutProvider>
             ) : (
               <div className="max-w-2xl mx-auto">
                 <Elements stripe={stripePromise} options={{ appearance: { theme: 'stripe', variables: { colorPrimary: '#0f172a', borderRadius: '12px' } } }}>
                   <CheckoutForm planName={selectedPlanDetails.plan} price={selectedPlanDetails.price} billingCycle={selectedPlanDetails.billingCycle} />
                 </Elements>
               </div>
             )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 bg-white sm:py-16 lg:py-20">
      <div className="px-4 mx-auto max-w-7xl sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
            Escolha o plano certo para a sua frota
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            Ferramentas feitas especificamente para gestores de frotas TVDE (Uber, Bolt) que querem crescer.
          </p>
          
          <div className="mt-8 flex justify-center items-center gap-3">
            <span className={`text-sm font-semibold ${!isAnnual ? 'text-slate-900' : 'text-slate-500'}`}>Mensal</span>
            <button 
              onClick={() => setIsAnnual(!isAnnual)}
              className="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-slate-200 transition-colors duration-200 ease-in-out focus:outline-none data-[state=checked]:bg-blue-600"
              style={{ backgroundColor: isAnnual ? '#2563eb' : '#cbd5e1' }}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isAnnual ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
            <span className={`text-sm font-semibold ${isAnnual ? 'text-slate-900' : 'text-slate-500'} flex items-center gap-1.5`}>
              Anual <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">Até 20% desconto</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 sm:gap-6 lg:gap-8">
          {/* Starter */}
          <div className="flex flex-col p-8 bg-white border border-slate-200 rounded-3xl shadow-sm hover:shadow-lg transition-shadow">
            <h3 className="text-xl font-semibold text-slate-900">Starter Frota</h3>
            <p className="mt-2 text-sm text-slate-500 line-clamp-2">Pequenos frotistas (até 3 carros)</p>
            <div className="mt-6 flex items-baseline text-5xl font-extrabold text-slate-900">
              €{isAnnual ? Math.round(19 * 0.9) : 19}
              <span className="ml-1 text-xl font-medium text-slate-500">/mês{isAnnual && " (faturado anualmente)"}</span>
            </div>
            
            <ul className="mt-8 space-y-4 flex-1">
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Upload ilimitado de CSV Uber/Bolt</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Até 3 motoristas ativos</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Relatórios de repasses básicos</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Alertas documentais simples</span>
              </li>
            </ul>

            <button
              onClick={() => handleSubscribe('Starter', 19)}
              disabled={loading}
              className="mt-8 block w-full py-3 px-6 text-center rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold transition"
            >
              Assinar Plano
            </button>
          </div>

          {/* Pro */}
          <div className="flex flex-col p-8 bg-slate-900 border border-slate-900 rounded-3xl shadow-xl relative transform lg:-translate-y-4">
            <div className="absolute top-0 right-6 transform -translate-y-1/2">
              <span className="bg-gradient-to-r from-emerald-400 to-emerald-500 text-white px-3 py-1 text-xs font-bold uppercase tracking-wide rounded-full">
                Melhor Opção
              </span>
            </div>
            <h3 className="text-xl font-semibold text-white">Pro Operator TVDE/VTC</h3>
            <p className="mt-2 text-sm text-slate-300 line-clamp-2">Frotas em crescimento (até 20 carros)</p>
            <div className="mt-6 flex items-baseline text-5xl font-extrabold text-white">
              €{isAnnual ? Math.round(79 * 0.85) : 79}
              <span className="ml-1 text-xl font-medium text-slate-400">/mês{isAnnual && " (faturado anualmente)"}</span>
            </div>
            
            <ul className="mt-8 space-y-4 flex-1">
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-400" />
                <span className="ml-3 text-sm text-slate-300">Tudo do Starter</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-400" />
                <span className="ml-3 text-sm text-slate-300">Até 20 motoristas ativos</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-400" />
                <span className="ml-3 text-sm text-slate-300">Contratos digitais ilimitados</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-400" />
                <span className="ml-3 text-sm text-slate-300">Alertas instantâneos integrados</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-400" />
                <span className="ml-3 text-sm text-slate-300">Extratos consolidados em PDF</span>
              </li>
            </ul>

            <button
               onClick={() => handleSubscribe('Pro', 79)}
               disabled={loading}
              className="mt-8 block w-full py-3 px-6 text-center rounded-xl text-slate-900 bg-white hover:bg-slate-50 font-semibold transition shadow-sm"
            >
              Assinar Plano
            </button>
          </div>

          {/* Enterprise */}
          <div className="flex flex-col p-8 bg-white border border-slate-200 rounded-3xl shadow-sm hover:shadow-lg transition-shadow">
            <h3 className="text-xl font-semibold text-slate-900">SaaS Enterprise / Holdings</h3>
            <p className="mt-2 text-sm text-slate-500 line-clamp-2">Grandes frotas multiempresa</p>
            <div className="mt-6 flex items-baseline text-5xl font-extrabold text-slate-900">
              €{isAnnual ? Math.round(199 * 0.8) : 199}
              <span className="ml-1 text-xl font-medium text-slate-500">/mês{isAnnual && " (faturado anualmente)"}</span>
            </div>
            
            <ul className="mt-8 space-y-4 flex-1">
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Tudo do Pro mais:</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Carros e motoristas ilimitados</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Isolamento multiempresa e cambial</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Integração com cartões de combustível</span>
              </li>
              <li className="flex items-start">
                <Check className="flex-shrink-0 w-5 h-5 text-emerald-500" />
                <span className="ml-3 text-sm text-slate-700">Gerente dedicado</span>
              </li>
            </ul>

            <button
               onClick={() => handleSubscribe('Enterprise', 199)}
               disabled={loading}
              className="mt-8 block w-full py-3 px-6 text-center rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold transition"
            >
              Assinar Plano
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
