/** Whether the visitor has asked for less movement. */
export const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How to scroll to something: gliding there, or at once for people who asked for less movement. */
export const glide = (): ScrollBehavior => (calm() ? "auto" : "smooth");
