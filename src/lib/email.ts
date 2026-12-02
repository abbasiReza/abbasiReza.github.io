/**
 * Keeps the contact address out of the HTML and the RSC payload.
 *
 * This is obfuscation, not encryption: it only stops naive scrapers that search
 * pages for "name@domain". The token is base64 of the reversed address, decoded in
 * the browser when someone clicks the Email link. btoa/atob exist in Node and browsers.
 */
export function obfuscateEmail(email: string): string {
  return btoa([...email].reverse().join(''));
}

export function revealEmail(token: string): string {
  return [...atob(token)].reverse().join('');
}
