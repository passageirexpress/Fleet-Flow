import "dotenv/config";
import express from "express";
import path from "path";
import Stripe from "stripe";
import { Resend } from "resend";
import { createServer as createViteServer } from "vite";

// Safely initialize Stripe and Resend. Default fallbacks used since ENV might not be set in user's browser.
// This is critical to avoid crashes.
let stripeClient: Stripe | null = null;
let resendClient: Resend | null = null;

export function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder';
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

export function getResend(): Resend {
  if (!resendClient) {
    const key = process.env.RESEND_API_KEY || 're_placeholder';
    resendClient = new Resend(key);
  }
  return resendClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // App API endpoints map to /api/*
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/stripe/config", (req, res) => {
    res.json({ 
      publicKey: process.env.VITE_STRIPE_PUBLIC_KEY || process.env.STRIPE_PUBLIC_KEY || 'pk_test_placeholder',
      hasSecretKey: !!process.env.STRIPE_SECRET_KEY
    });
  });

  // Route for custom Elements checkout
  app.post("/api/stripe/create-subscription", async (req, res) => {
    try {
      const { plan, price, email, name, isAnnual } = req.body;
      const stripe = getStripe();
      const origin = req.headers.origin || "http://localhost:3000";
      
      const session = await stripe.checkout.sessions.create({
        ui_mode: 'embedded_page' as any,
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "eur",
              product_data: {
                name: `Fleet Flow - ${plan || 'Pro'} ${isAnnual ? '(Anual)' : '(Mensal)'}`,
                description: "Acesso à plataforma Fleet Flow"
              },
              unit_amount: isAnnual ? (price || 79) * 12 * 100 : (price || 79) * 100, // EUR to cents
              recurring: {
                interval: isAnnual ? "year" : "month"
              }
            },
            quantity: 1,
          },
        ],
        mode: "subscription",
        return_url: `${origin}/?success=true&session_id={CHECKOUT_SESSION_ID}&plan=${plan}`,
      });

      res.status(200).json({ clientSecret: session.client_secret, url: session.url });
    } catch (e: any) {
      console.error("Stripe subscription error:", e);
      // Fallback
      res.status(200).json({ simulated: true });
    }
  });

  app.post("/api/stripe/provision", async (req, res) => {
    try {
      const { session_id, simulated } = req.body;
      let email = "admin@example.com";
      let name = "Administrador";

      if (!simulated && session_id) {
        const stripe = getStripe();
        const session = await stripe.checkout.sessions.retrieve(session_id);
        email = session.customer_details?.email || email;
        name = session.customer_details?.name || name;
      }

      // Generate random password
      const tempPassword = Math.random().toString(36).slice(-8) + "Aa1!";

      // Only send if we have a real key setup
      const resend = getResend();
      if (process.env.RESEND_API_KEY) {
        await resend.emails.send({
          from: "onboarding@resend.dev",
          to: email,
          subject: "As suas credenciais Fleet Flow Manage",
          html: `<h1>Bem-vindo à Fleet Flow Manage</h1>
                 <p>O seu pagamento foi processado com sucesso. Aqui estão as suas credenciais de administrador:</p>
                 <p><strong>Email:</strong> ${email}</p>
                 <p><strong>Palavra-passe temporária:</strong> ${tempPassword}</p>
                 <p>Pode fazer login no painel e alterar a sua senha através do e-mail de recuperação na página inicial.</p>`
        });
      }

      res.json({ success: true, email, tempPassword });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: "Failed to provision account." });
    }
  });

  app.post("/api/resend/contact", async (req, res) => {
    try {
      const email = req.body.email;
      if (!email) {
        return res.status(400).json({ error: "No email provided." });
      }

      const resend = getResend();
      // Only send if we have a real key setup, otherwise simulate success
      if (process.env.RESEND_API_KEY) {
        await resend.emails.send({
          from: "onboarding@resend.dev",
          to: email,
          subject: "Bem-vindo à Fleet Flow Manage",
          html: `<p>Obrigado pelo seu interesse! A sua frota TVDE agradece. Fique atento às nossas atualizações de sistema.</p>`
        });
      }
      res.json({ success: true, warning: process.env.RESEND_API_KEY ? undefined : 'Simulated success, missing key.' });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: "Failed to send email." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Vite dev middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
