// Words of the login and tracking of our software links, in one place.

export const ACCESS_KIND_LABELS = {
  partner: 'Business partner',
  client: 'Client',
  other: 'Other',
};

/** "Pune, Maharashtra, India" from the place of a visit; '' when it is not known. */
export function placeWords(place) {
  if (!place) return '';
  const parts = [place.city, place.region, place.country].filter(Boolean);
  return parts.filter((part, index) => parts.indexOf(part) === index).join(', ');
}

/** The text to send to a partner or client. */
export const accessMessage = (link, access) =>
  `${link.name}\nLink: ${link.url}\nLogin ID: ${access.loginId}\nPassword: ${access.password}`;

/** A key suggested from a link's name: "CNC Factory" → "cnc-factory". */
export const keyFromName = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
