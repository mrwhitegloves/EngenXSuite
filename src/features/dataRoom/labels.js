// Words and formats of the data room screens (one place, so every screen says the same).

export const CUSTOMER_NAME_LABELS = {
  none: 'No customer names inside',
  named: 'Shows customer names (only while names are ON)',
  anonymous: 'Version without names (only while names are OFF)',
};

export const CUSTOMER_NAME_SHORT = {
  none: '',
  named: 'Named version',
  anonymous: 'Anonymous version',
};

export const LINK_STATE_LABELS = {
  ok: 'Link works',
  revoked: 'Link switched off',
  expired: 'Link expired',
  closed: 'Room closed',
};

/** 0 → "0 min", 75 → "1 min 15 s", 4000 → "1 h 6 min". */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds ?? 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours) return `${hours} h ${minutes} min`;
  if (minutes) return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
  return rest ? `${rest} s` : '0 min';
}

/** Rupees from paise, Indian grouping: 1250000000 → "₹1,25,00,000". */
export function formatRupees(paise) {
  if (paise == null) return '';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

/** "1.2 MB" */
export function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A browser's user-agent text in a few words: "Chrome on Windows". */
export function deviceWords(userAgent = '') {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Chrome\//.test(userAgent)
      ? 'Chrome'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'Browser';
  const system = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad/.test(userAgent)
      ? 'iPhone / iPad'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS/.test(userAgent)
          ? 'Mac'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : '';
  return system ? `${browser} on ${system}` : browser;
}

/** A YouTube or Vimeo address as an address that can be shown inside the page; null otherwise. */
export function embedUrlOf(url) {
  try {
    const address = new URL(url);
    const host = address.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return `https://www.youtube-nocookie.com/embed${address.pathname}`;
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const id = address.searchParams.get('v') ?? address.pathname.split('/').pop();
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === 'vimeo.com') {
      const id = address.pathname.split('/').filter(Boolean)[0];
      return /^\d+$/.test(id ?? '') ? `https://player.vimeo.com/video/${id}` : null;
    }
    if (host === 'player.vimeo.com') return url;
  } catch {
    return null;
  }
  return null;
}
