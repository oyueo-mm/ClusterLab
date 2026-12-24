/**
 * Grows a card's preview into the lab stage, so it is clear that the same thing
 * opened. Browsers without view transitions, and people who prefer less motion,
 * simply get the next page.
 */
export function morphToStage(preview: Element | null, navigate: () => void) {
  if (
    !(preview instanceof HTMLElement) ||
    !("startViewTransition" in document) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    navigate();
    return;
  }
  preview.style.viewTransitionName = "stage";
  document.startViewTransition(async () => {
    navigate();
    // The route changes on the next task and some labs load on demand.
    for (let i = 0; i < 25; i++) {
      await new Promise((done) => setTimeout(done, 16));
      const stage = document.querySelector(".workspace-app .stage");
      if (stage?.getClientRects().length) break;
    }
    preview.style.viewTransitionName = "";
  });
}
