/**
 * The single source of navigation truth for the whole site.
 *
 * The dock reads its destinations from this list. A new section is one entry
 * here plus a +page.svelte in its own folder under src/routes/.
 *
 * Per entry:
 *   href      route
 *   label     dock tooltip
 *   icon      key into src/lib/components/Icon.svelte
 *   inDock    show in the bottom dock
 *
 * `tile`, `blurb`, `iso` and `image` described the old home page tiles.
 * Nothing renders them now.
 */

/** The plane the home page name is centred on, px (see IsoStage.svelte). */
export const PLANE = { w: 2600, h: 1800 };

export const sections = [
  {
    href: "/",
    label: "Home",
    icon: "home",
    inDock: true,
    tile: false,
  },
  {
    href: "/about",
    label: "About",
    icon: "user",
    inDock: true,
    tile: true,
    blurb: "Who I am, and what I get obsessive about",
    iso: { x: 680, y: 415, w: 400, h: 290, rz: -4 },
    image: null,
  },
  {
    href: "/resume",
    label: "Resume",
    icon: "file",
    inDock: true,
    tile: true,
    blurb: "Where I've worked and what shipped",
    iso: { x: 1570, y: 400, w: 420, h: 280, rz: 3 },
    image: null,
  },
  {
    href: "/photography",
    label: "Photography",
    icon: "camera",
    inDock: true,
    tile: true,
    blurb: "Light, glass, and the occasional keeper",
    iso: { x: 1540, y: 980, w: 340, h: 340, rz: -2 },
    image: null,
  },
  {
    href: "/youtube",
    label: "YouTube",
    icon: "youtube",
    inDock: true,
    tile: true,
    blurb: "Famous scenes, recreated on a $3.01 budget",
    iso: { x: 795, y: 1030, w: 420, h: 300, rz: 5 },
    image: null,
  },
  {
    href: "/projects",
    label: "Projects",
    icon: "layers",
    inDock: true,
    tile: true,
    blurb: "Things I built because they didn't exist",
    iso: { x: 1110, y: 300, w: 440, h: 290, rz: -3 },
    image: null,
  },
  {
    href: "/contact",
    label: "Contact",
    icon: "mail",
    inDock: true,
    tile: false,
  },
];

export const dockSections = sections.filter((s) => s.inDock);
export const tileSections = sections.filter((s) => s.tile);

/** Active-state matching: "/" only matches exactly, everything else by prefix. */
export function isActive(pathname, href) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
