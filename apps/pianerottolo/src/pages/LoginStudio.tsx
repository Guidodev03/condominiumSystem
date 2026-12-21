import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

export default function LoginStudio() {
  const [errore, setErrore] = useState<string | null>(null);
  const [invio, setInvio] = useState(false);

  async function entra(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setInvio(true);
    setErrore(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get('email')),
      password: String(f.get('password')),
    });
    setInvio(false);
    if (error) setErrore(error.status === 400 ? 'Email o password sbagliate.' : 'Problema di rete, riprova.');
  }

  return (
    <main>
      <h1>Accesso studio</h1>
      <form className="scheda" onSubmit={entra}>
        <div className="campo">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div className="campo">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {errore && <p className="avviso errore" role="alert">{errore}</p>}
        <button className="pulsante" disabled={invio}>{invio ? 'Accesso…' : 'Entra'}</button>
      </form>
    </main>
  );
}
