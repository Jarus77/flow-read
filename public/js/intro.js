// Top of each tab. The tab bar already names the situation, so only tab controls (e.g. text size) show here.
export function introHtml({ id, aside = "" }) {
  return aside ? `<div class="intro intro-bar" data-testid="intro-${id}">${aside}</div>` : "";
}
