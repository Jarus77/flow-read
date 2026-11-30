// Plain-words header at the top of each tab: who is talking, what situation it is for, what to do.
export function introHtml({ id, who, title, hint, aside = "" }) {
  return `
    <div class="intro" data-testid="intro-${id}">
      <div class="intro-top">
        <span class="intro-who">${who}</span>
        ${aside}
      </div>
      <h1 class="intro-title">${title}</h1>
      <p class="intro-hint">${hint}</p>
    </div>`;
}
