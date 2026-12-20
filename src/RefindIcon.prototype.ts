// PROTOTYPE (issue #32), throwaway: four candidate icons for the ribbon and the Moodboard tab,
// switchable live in Obsidian from a floating bar. Delete once a variant is picked.
import { addIcon, setIcon } from "obsidian";
import { REFIND_ICON_ID } from "./RefindIcon";

const STROKE = `fill="none" stroke="currentColor" stroke-width="8.33" stroke-linecap="round" stroke-linejoin="round"`;

const VARIANTS: { name: string; svg: string }[] = [
  {
    name: "R, lens at the foot: the leg is the handle",
    svg: `<g ${STROKE}>
      <path d="M22 88V12h22a17 17 0 0 1 0 34H22"/>
      <line x1="44" y1="46" x2="60.1" y2="62.1"/>
      <circle cx="70" cy="72" r="14"/>
    </g>`,
  },
  {
    name: "R, big lens: shorter letter, the lens weighs more",
    svg: `<g ${STROKE}>
      <path d="M18 82V12h20a15 15 0 0 1 0 30H18"/>
      <line x1="38" y1="42" x2="54.4" y2="56.2"/>
      <circle cx="68" cy="68" r="18"/>
    </g>`,
  },
  {
    name: "R, bowl as lens: the bowl is the lens, the leg the handle",
    svg: `<g ${STROKE}>
      <line x1="24" y1="12" x2="24" y2="88"/>
      <circle cx="46" cy="32" r="20"/>
      <line x1="57.5" y1="48.4" x2="84" y2="86"/>
    </g>`,
  },
];

let current = 0;

const variantId = (index: number) => `${REFIND_ICON_ID}-prototype-${index}`;

function apply(label: HTMLElement): void {
  const id = variantId(current);
  const ribbon = document.querySelector<HTMLElement>('.side-dock-ribbon-action[aria-label="Open Refind"]');
  const tabs = document.querySelectorAll<HTMLElement>(
    '.workspace-tab-header[data-type="better-finder-view"] .workspace-tab-header-inner-icon'
  );

  if (ribbon) setIcon(ribbon, id);
  tabs.forEach((tab) => setIcon(tab, id));
  label.setText(`${String.fromCharCode(65 + current)} (${VARIANTS[current].name}) · ribbon ${ribbon ? "ok" : "not found"} · tabs ${tabs.length}`);
}

/** Mounts the floating switcher; returns a function that removes it. */
export function mountIconPrototype(): () => void {
  VARIANTS.forEach((variant, index) => addIcon(variantId(index), variant.svg));
  const bar = document.body.createDiv();
  bar.setAttr(
    "style",
    "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;padding:10px 16px;border-radius:16px;background:#e5007e;color:#fff;font:600 13px sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35)"
  );
  // Every variant side by side, at ribbon size and enlarged, on the theme background.
  const strip = bar.createDiv();
  strip.setAttr("style", "display:flex;gap:18px;padding:10px 14px;border-radius:10px;background:var(--background-secondary);color:var(--icon-color)");
  VARIANTS.forEach((_, index) => {
    const cell = strip.createDiv();
    cell.setAttr("style", "display:flex;flex-direction:column;align-items:center;gap:6px");
    const big = cell.createDiv();
    setIcon(big, variantId(index));
    big.querySelector("svg")?.setAttr("style", "width:48px;height:48px");
    const small = cell.createDiv();
    setIcon(small, variantId(index));
    small.querySelector("svg")?.setAttr("style", "width:18px;height:18px");
    const neighbour = cell.createDiv();
    neighbour.setAttr("style", "display:flex;gap:6px");
    setIcon(neighbour.createDiv(), "search");
    setIcon(neighbour.createDiv(), "files");
    cell.createSpan({ text: String.fromCharCode(65 + index) });
  });
  const controls = bar.createDiv();
  controls.setAttr("style", "display:flex;gap:12px;align-items:center");
  const prev = controls.createEl("button", { text: "←" });
  const label = controls.createSpan();
  const next = controls.createEl("button", { text: "→" });
  const step = (delta: number) => {
    current = (current + delta + VARIANTS.length) % VARIANTS.length;
    apply(label);
  };
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  const onKey = (evt: KeyboardEvent) => {
    if (!evt.altKey) return;

    if (evt.key === "ArrowLeft") step(-1);

    if (evt.key === "ArrowRight") step(1);
  };
  document.addEventListener("keydown", onKey);
  // The ribbon icon is added after onload's first lines: draw once the workspace is up.
  window.setTimeout(() => apply(label), 500);

  return () => {
    document.removeEventListener("keydown", onKey);
    bar.remove();
  };
}
