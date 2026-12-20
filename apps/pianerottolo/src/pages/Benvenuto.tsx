import { Link } from 'react-router';

// Chi apre l'app senza essere entrato: niente moduli, solo cosa fare.
export default function Benvenuto() {
  return (
    <main>
      <h1>Il Pianerottolo</h1>
      <p>Per entrare inquadrate con la fotocamera del telefono il <strong>codice quadrato</strong> che trovate nella lettera dello studio.</p>
      <p>Non avete la lettera? Telefonate allo studio.</p>
      <div className="pila">
        <a className="pulsante" href="tel:+390301234567">Chiama lo studio</a>
        <a className="pulsante secondario" href="/studio/login">Accesso per lo studio</a>
      </div>
      <p className="nota-privacy"><Link to="/privacy">Come usiamo i vostri dati</Link></p>
    </main>
  );
}
