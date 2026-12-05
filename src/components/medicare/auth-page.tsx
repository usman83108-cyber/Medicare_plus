import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, HeartPulse, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { isRegistrationPasswordValid, safeMedicareRedirect } from "@/lib/medicare-domain";

type AuthMode = "login" | "register";

export function AuthPage({ mode, redirectTo }: { mode: AuthMode; redirectTo?: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active && data.user) {
        void navigate({ to: safeMedicareRedirect(redirectTo), replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setConfirmationMessage("");

    if (mode === "register" && !isRegistrationPasswordValid(password)) {
      setErrorMessage("Choose a password with at least 8 characters.");
      return;
    }
    if (mode === "register" && !name.trim()) {
      setErrorMessage("Enter your name to create an account.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) {
          setErrorMessage("That email and password didn’t match. Please try again.");
          return;
        }
        await navigate({ to: safeMedicareRedirect(redirectTo), replace: true });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { name: name.trim(), language: "en" },
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) {
        setErrorMessage("We couldn’t create that account. Check the email and try again.");
        return;
      }
      if (data.session) {
        await navigate({ to: "/dashboard", replace: true });
      } else {
        setConfirmationMessage("Check your email for a confirmation link. After confirming, sign in to continue.");
      }
    } catch {
      setErrorMessage("We couldn’t connect just now. Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const isRegister = mode === "register";

  return (
    <main className="auth-page">
      <section className="auth-context" aria-label="Medicare+">
        <Link to="/" className="brand-lockup">
          <span className="brand-symbol"><HeartPulse aria-hidden="true" /></span>
          <span className="brand-name">Medicare<span>+</span></span>
        </Link>
        <div className="auth-context-copy">
          <p className="eyebrow">A PERSONAL MEDICINE COMPANION</p>
          <h1>Keep your routine in view.</h1>
          <p>Save your medicine schedule, note each dose, and keep prescription documents together.</p>
          <div className="auth-promise"><ShieldCheck aria-hidden="true" /><span>Your personal records are kept in your own account.</span></div>
        </div>
        <p className="auth-context-foot">For personal organization only. Follow instructions from your healthcare professional.</p>
      </section>

      <section className="auth-form-region">
        <div className="auth-form-wrap">
          <p className="eyebrow">WELCOME TO MEDICARE+</p>
          <h2>{isRegister ? "Create your account" : "Sign in"}</h2>
          <p className="muted-copy">{isRegister ? "Start organizing your medicine routine." : "Your medicine overview is ready when you are."}</p>

          <form className="form-stack" onSubmit={handleSubmit}>
            {isRegister ? (
              <label className="field-label">
                Your name
                <Input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Full name"
                  required
                />
              </label>
            ) : null}
            <label className="field-label">
              Email address
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="field-label">
              Password
              <Input
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={isRegister ? 8 : undefined}
                placeholder={isRegister ? "At least 8 characters" : "Your password"}
                required
              />
            </label>
            {errorMessage ? <p className="form-message form-error" role="alert">{errorMessage}</p> : null}
            {confirmationMessage ? <p className="form-message form-success" role="status">{confirmationMessage}</p> : null}
            <Button className="submit-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
              <ArrowRight aria-hidden="true" />
            </Button>
          </form>

          <p className="auth-switch">
            {isRegister ? "Already have an account?" : "New to Medicare+?"}{" "}
            <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link>
          </p>
          <p className="auth-disclaimer">Medicare+ does not diagnose, prescribe, or recommend doses. Do not rely on it for medical decisions.</p>
        </div>
      </section>
    </main>
  );
}