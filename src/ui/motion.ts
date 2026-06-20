import { gsap } from "gsap";

type RenderMotionOptions = {
  animatePanels: boolean;
  animateSiteCards: boolean;
  animateDiagnostics: boolean;
};

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function animateAppIntro(root: HTMLElement): void {
  if (prefersReducedMotion()) return;

  const header = root.querySelector("header");
  const rail = root.querySelector('[data-role="site-list"]');
  const editor = root.querySelector('[data-role="site-editor"]');
  const code = root.querySelector('[data-role="code-panel"]');

  gsap.timeline({ defaults: { ease: "power3.out", overwrite: "auto" } })
    .fromTo(header, { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.32 })
    .fromTo(rail, { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.32 }, "-=0.18")
    .fromTo(editor, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.34 }, "-=0.22")
    .fromTo(code, { autoAlpha: 0, x: 18 }, { autoAlpha: 1, x: 0, duration: 0.34 }, "-=0.28");
}

export function animateRenderedRegions(regions: {
  siteList: HTMLElement;
  siteEditor: HTMLElement;
  diagnostics: HTMLElement;
  diff: HTMLElement;
}, options: RenderMotionOptions): void {
  if (prefersReducedMotion()) return;

  if (options.animateSiteCards) {
    gsap.fromTo(
      regions.siteList.querySelectorAll<HTMLElement>("[data-motion='site-card']"),
      { autoAlpha: 0, x: -10, scale: 0.985 },
      { autoAlpha: 1, x: 0, scale: 1, duration: 0.22, stagger: 0.025, ease: "power2.out", overwrite: "auto" },
    );
  }

  if (options.animatePanels) {
    gsap.fromTo(
      regions.siteEditor.querySelectorAll<HTMLElement>("[data-motion='panel']"),
      { autoAlpha: 0, y: 14, scale: 0.992 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.26, stagger: 0.035, ease: "power2.out", overwrite: "auto" },
    );
  }

  if (options.animateDiagnostics) {
    gsap.fromTo(
      regions.diagnostics.querySelectorAll<HTMLElement>("[data-motion='diagnostic']"),
      { autoAlpha: 0, y: 8 },
      { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.025, ease: "power2.out", overwrite: "auto" },
    );
  }

  if (!regions.diff.classList.contains("hidden")) {
    animateDiffOpen(regions.diff);
  }
}

export function animateDiffOpen(diff: HTMLElement): void {
  if (prefersReducedMotion()) return;

  gsap.fromTo(
    diff,
    { autoAlpha: 0, height: 0, y: -8 },
    { autoAlpha: 1, height: "auto", y: 0, duration: 0.28, ease: "power2.out", overwrite: "auto" },
  );
}

export function animateDiffClose(diff: HTMLElement, onComplete: () => void): void {
  if (prefersReducedMotion()) {
    onComplete();
    return;
  }

  gsap.to(diff, {
    autoAlpha: 0,
    height: 0,
    y: -8,
    duration: 0.18,
    ease: "power2.inOut",
    overwrite: "auto",
    onComplete,
  });
}

export function animateStatusBadge(status: HTMLElement): void {
  if (prefersReducedMotion()) return;

  gsap.fromTo(
    status,
    { scale: 0.94, backgroundColor: "#dbeafe" },
    { scale: 1, backgroundColor: "", duration: 0.24, ease: "back.out(2)", clearProps: "backgroundColor,scale", overwrite: "auto" },
  );
}
