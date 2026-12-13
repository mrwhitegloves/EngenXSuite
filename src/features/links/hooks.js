import { useState } from 'react';

/** Copies text and remembers for two seconds which item was copied, to show a tick there. */
export function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copy this:', text);
      return;
    }
    setCopied(id);
    setTimeout(() => setCopied((current) => (current === id ? '' : current)), 2000);
  };
  return { copied, copy };
}
