import { Sparkles, ArrowRight, CheckCircle2, Building2, Car, Shield, Mail, LogIn, UserPlus } from 'lucide-react';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import React, { useState, useEffect } from 'react';
import Pricing from './Pricing';

export default function LandingPage() {
  const [email, setEmail] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [provisionMessage, setProvisionMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get('success');
    const sessionId = params.get('session_id') || '';
    const simulated = params.get('simulated');
    
    if (success) {
      // Clear URL
      window.history.replaceState({}, document.title, window.location.pathname);
      
      const provisionAccount = async () => {
        try {
          setLoading(true);
          setProvisionMessage('A processar o seu pagamento e a criar a sua conta...');
          
          const res = await fetch('/api/stripe/provision', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId, simulated: simulated === 'true' })
          });
          const data = await res.json();
          
          if (data.success && data.email && data.tempPassword) {
            // Register user in Firebase Auth
            await createUserWithEmailAndPassword(auth, data.email, data.tempPassword);
            alert(`Pagamento aprovado! A sua conta foi ativada.\nAs suas credenciais foram enviadas para ${data.email} ou verifique o seu painel se for simulação.`);
          } else {
            alert('Não foi possível gerar as credenciais automaticamente. Entre em contacto com o suporte.');
          }
        } catch (e: any) {
          if (e.code === 'auth/email-already-in-use') {
             alert('A sua conta já existe. Pode fazer login com as suas credenciais ou utilizar a recuperação de password.');
             setShowLogin(true);
          } else {
             console.error("Erro no provisionamento:", e);
             alert('Ocorreu um erro ao ativar a sua conta.');
          }
        } finally {
          setLoading(false);
          setProvisionMessage('');
        }
      };
      
      provisionAccount();
    }
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      console.error(e);
    }
  };

  const handlePasswordReset = async () => {
    if (!authEmail) {
      alert("Por favor, preencha o seu e-mail no formulário e clique em 'Esqueceu-se da password?'.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, authEmail);
      alert("E-mail de recuperação de password enviado. Verifique a sua caixa de entrada.");
    } catch (err: any) {
      console.error(err);
      alert(`Erro ao recuperar password: ${err.message}`);
    }
  };

  const [showPricingModal, setShowPricingModal] = useState(false);

  useEffect(() => {
    // Check if we are returning from a successful payment checkout
    const params = new URLSearchParams(window.location.search);
    const success = params.get('success');
    const sessionId = params.get('session_id');
    const simulated = params.get('simulated');
    
    if (success && (sessionId || simulated)) {
       const pendingStr = localStorage.getItem('pendingFleetFlowUser');
       if (pendingStr) {
          try {
             const pending = JSON.parse(pendingStr);
             setLoading(true);
             createUserWithEmailAndPassword(auth, pending.email, pending.password)
               .then((userCred) => {
                  updateProfile(userCred.user, { displayName: pending.name });
                  localStorage.removeItem('pendingFleetFlowUser');
                  alert(`Pagamento confirmado! A conta de ${pending.email} foi criada e ativada.`);
               })
               .catch((err) => {
                  if (err.code === 'auth/email-already-in-use') {
                     alert("Bem-vindo de volta! Pagamento registado na sua conta existente.");
                  } else {
                     console.error(err);
                  }
               })
               .finally(() => setLoading(false));
          } catch(e) {}
       } else {
          // If already created or returning safely
          alert("Pagamento concluído! Verifique a sua conta no dashboard.");
       }
       // Clean url
       window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail || !authPassword) return;
    try {
      if (isRegistering) {
        if (!authName) {
           alert("Por favor, insira o seu nome.");
           return;
        }
        if (authPassword !== authConfirmPassword) {
           alert("As passwords não coincidem.");
           return;
        }
        localStorage.setItem('pendingFleetFlowUser', JSON.stringify({ name: authName, email: authEmail, password: authPassword }));
        setShowLogin(false);
        setShowPricingModal(true);
      } else {
        setLoading(true);
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/invalid-credential') {
        alert('Credenciais inválidas. Se criou a conta com o Google, utilize o botão "Continuar com o Google" ou recupere a password.');
      } else {
        alert('Erro ao autenticar: ' + err.message);
      }
    } finally {
      if (!isRegistering) setLoading(false);
    }
  };

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    try {
      setLoading(true);
      await fetch('/api/resend/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      });
      alert('Email registado com sucesso!');
      setEmail('');
    } catch (err) {
      console.error(err);
      alert('Erro ao enviar email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans tracking-tight text-slate-900 selection:bg-blue-200 relative mb-20">
      <nav className="border-b border-slate-200 bg-white/70 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-lg font-black tracking-tighter shadow-blue-600/20">
              FF
            </div>
            <span className="font-extrabold text-lg tracking-tight">Fleet Flow Manage</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowLogin(true)}
              className="text-sm font-bold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Entrar
            </button>
            <button
              onClick={() => { setShowLogin(true); setIsRegistering(true); }}
              className="text-xs font-bold bg-slate-900 text-white px-4 py-2 rounded-full hover:bg-slate-800 transition-colors shadow-sm flex items-center gap-1.5"
            >
              Criar Conta <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </nav>

      {showPricingModal && (
        <div className="fixed inset-0 bg-white z-[110] overflow-y-auto w-full h-full">
           <button onClick={() => setShowPricingModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 bg-slate-100 p-2 rounded-full cursor-pointer z-10 
             flex items-center gap-1 font-semibold text-xs tracking-wider transition-colors
           ">
            <span className="opacity-70">X</span> Fechar
           </button>
           <Pricing 
             userInfo={{ name: authName, email: authEmail, password: authPassword }}
             onPlanSelect={() => {}} 
           />
        </div>
      )}

      {/* Login Modal */}
      {showLogin && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl relative">
            <button onClick={() => setShowLogin(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600">×</button>
            <h2 className="text-2xl font-bold mb-6 text-center">{isRegistering ? 'Criar Conta' : 'Entrar na Conta'}</h2>
            
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {isRegistering && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Nome Completo</label>
                  <input 
                    type="text" 
                    value={authName} 
                    onChange={e => setAuthName(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-blue-500 outline-none" 
                    placeholder="Seu nome" 
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">E-mail</label>
                <input 
                  type="email" 
                  value={authEmail} 
                  onChange={e => setAuthEmail(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-blue-500 outline-none" 
                  placeholder="Seu e-mail profissional" 
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Password</label>
                <input 
                  type="password" 
                  value={authPassword} 
                  onChange={e => setAuthPassword(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-blue-500 outline-none" 
                  placeholder="••••••••" 
                />
                {!isRegistering && (
                  <div className="flex justify-end mt-1">
                    <button type="button" onClick={handlePasswordReset} className="text-xs text-blue-600 hover:underline font-medium">Esqueceu-se da password?</button>
                  </div>
                )}
              </div>
              {isRegistering && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Confirmar Password</label>
                  <input 
                    type="password" 
                    value={authConfirmPassword} 
                    onChange={e => setAuthConfirmPassword(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-blue-500 outline-none" 
                    placeholder="••••••••" 
                  />
                </div>
              )}
              <button 
                type="submit" 
                disabled={loading}
                className="w-full bg-blue-600 text-white rounded-lg py-2.5 font-bold hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isRegistering ? <UserPlus className="w-4 h-4"/> : <LogIn className="w-4 h-4" />}
                {loading ? 'Ag... ' : isRegistering ? 'Aderir agora' : 'Entrar'}
              </button>
            </form>
            
            <div className="my-6 flex items-center gap-2 text-slate-400 text-sm font-medium">
              <div className="h-px bg-slate-200 flex-1"></div>
              ou continue com
              <div className="h-px bg-slate-200 flex-1"></div>
            </div>

            <button 
              onClick={handleGoogleLogin} 
              className="w-full border border-slate-200 rounded-lg py-2.5 font-bold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Google
            </button>
            
            <p className="mt-6 text-center text-sm font-medium text-slate-500">
              {isRegistering ? 'Já tem uma conta?' : 'Ainda não é membro?'}
              <button 
                onClick={() => setIsRegistering(!isRegistering)} 
                className="ml-1 text-blue-600 hover:text-blue-700 hover:underline"
              >
                {isRegistering ? 'Entrar' : 'Criar Conta'}
              </button>
            </p>
          </div>
        </div>
      )}

      <main>
        {/* Header Hero */}
        <section className="pt-24 pb-16 px-6 relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-blue-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 text-blue-700 px-3 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>O Novo Standard para Frotas TVDE</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tighter text-slate-900 leading-[1.1]">
              Gestão inteligente e <br className="hidden md:block"/> rentável para a sua frota TVDE.
            </h1>
            <p className="text-lg text-slate-500 md:px-16 leading-relaxed font-medium">
              Importação 1-clique dos CSVs da Uber e Bolt, extração automática das métricas de rentabilidade, gestão documental de viaturas e motoristas em tempo-real. Tudo num único workspace multi-inquilino.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button
                onClick={() => { setShowLogin(true); setIsRegistering(true); }}
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold tracking-wide shadow-xl shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                Começar Teste 14 Dias <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="py-20 bg-white border-y border-slate-100">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid md:grid-cols-3 gap-8">
              <div className="p-6 rounded-2xl border border-slate-100 bg-slate-50">
                <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center mb-4">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-2">Conciliação Financeira</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium">Extraímos ganhos, percentagens, portagens e IVA automaticamente da Uber e Bolt.</p>
              </div>
              <div className="p-6 rounded-2xl border border-slate-100 bg-slate-50">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
                  <Car className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-2">Portal dos Motoristas</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium">Cada motorista tem o seu painel de recebimentos, submissão de recibos verdes e envio de documentos.</p>
              </div>
              <div className="p-6 rounded-2xl border border-slate-100 bg-slate-50">
                <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center mb-4">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-2">Garantia Documental</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium">As viaturas ativas que circulam ficam blindadas: avisos de IPO a vencer e retenção TVDE garantida.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Block */}
        <Pricing onPlanSelect={(plan) => {
          // If they click subscribe but aren't logged in, log them in. 
          // The actual Stripe checkout logic is already in Pricing.tsx
          // but we might want them to be registered first.
          // For simplicity we let Pricing component handle the API call.
        }} />

        {/* Newsletter Section */}
        <section className="py-24 max-w-5xl mx-auto px-6">
          <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200 text-center flex flex-col items-center">
            <h3 className="font-bold text-lg mb-2 flex items-center justify-center gap-2">
              <Mail className="w-4 h-4 text-slate-500" /> Fique a par das novidades
            </h3>
            <p className="text-xs text-slate-500 mb-6 font-medium max-w-md">
              Subscreva a nossa newsletter para receber dicas semanais de rentabilidade.
            </p>
            <form onSubmit={handleContact} className="flex gap-2 max-w-sm w-full">
               <input
                 type="email"
                 required
                 value={email}
                 onChange={e => setEmail(e.target.value)}
                 placeholder="O seu melhor e-mail"
                 className="flex-1 rounded-lg border border-slate-200 px-4 py-2 font-medium text-sm outline-none focus:border-blue-500" 
               />
               <button type="submit" disabled={loading} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold text-sm shadow hover:bg-blue-700">
                 {loading ? 'A Enviar...' : 'Assinar'}
               </button>
            </form>
          </div>
        </section>

      </main>

      <footer className="border-t border-slate-200 bg-white py-12">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs font-semibold text-slate-400">
          © 2026 Fleet Flow Manage. Pagamentos seguros via Stripe.
        </div>
      </footer>
    </div>
  );
}
