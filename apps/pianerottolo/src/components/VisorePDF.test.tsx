import { afterEach, describe, expect, test, vi } from 'vitest';
import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// pdf.js disegna su <canvas>, che jsdom non ha: qui si prova il pannello, non il disegno.
const disegnaPDF = vi.fn();
vi.mock('../lib/pdf', () => ({ disegnaPDF: (...args: unknown[]) => disegnaPDF(...args) }));

import VisorePDF from './VisorePDF';

afterEach(() => {
  cleanup();
  disegnaPDF.mockReset();
});

const apri = (extra: Partial<Parameters<typeof VisorePDF>[0]> = {}) => {
  const onChiudi = vi.fn();
  const onApriNelTelefono = vi.fn();
  render(
    <VisorePDF
      titolo="Verbale assemblea 2026"
      url="https://esempio/firmato.pdf"
      onChiudi={onChiudi}
      onApriNelTelefono={onApriNelTelefono}
      {...extra}
    />,
  );
  return { onChiudi, onApriNelTelefono };
};

describe('VisorePDF: il pannello che mostra il documento dentro l’app', () => {
  test('è un dialogo con il titolo del documento e disegna il PDF dell’url', async () => {
    disegnaPDF.mockResolvedValue(undefined);
    apri();
    expect(screen.getByRole('dialog', { name: 'Verbale assemblea 2026' })).toBeTruthy();
    expect(disegnaPDF).toHaveBeenCalledWith('https://esempio/firmato.pdf', expect.any(HTMLElement));
  });

  test('il focus va su «Chiudi» appena si apre (chi usa la tastiera o il lettore di schermo)', () => {
    disegnaPDF.mockResolvedValue(undefined);
    apri();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chiudi' }));
  });

  test('«Chiudi» chiude il pannello', () => {
    disegnaPDF.mockResolvedValue(undefined);
    const { onChiudi } = apri();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(onChiudi).toHaveBeenCalledOnce();
  });

  test('il tasto Esc chiude il pannello', () => {
    disegnaPDF.mockResolvedValue(undefined);
    const { onChiudi } = apri();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onChiudi).toHaveBeenCalledOnce();
  });

  test('se il PDF non si riesce a disegnare, offre «Apri nel telefono»', async () => {
    disegnaPDF.mockRejectedValue(new Error('browser troppo vecchio'));
    const { onApriNelTelefono } = apri();
    fireEvent.click(await screen.findByRole('button', { name: 'Apri nel telefono' }));
    expect(onApriNelTelefono).toHaveBeenCalledOnce();
  });

  test('se il disegno riparte (StrictMode, link nuovo) le pagine non escono doppie', async () => {
    disegnaPDF.mockImplementation(async (_url: string, dove: HTMLElement) => {
      await Promise.resolve();
      dove.append(document.createElement('canvas'));
    });
    const { container } = render(
      <StrictMode>
        <VisorePDF titolo="Verbale" url="https://esempio/a.pdf" onChiudi={() => {}} onApriNelTelefono={() => {}} />
      </StrictMode>,
    );
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
  });
});
