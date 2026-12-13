// Shared by the server layout (inline <head> script) and the client theme control (ADR-039).
// Not a client module: the root layout needs THEME_SCRIPT as a plain string.

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "graphene:theme";
/** Used when nothing is saved yet. The site was designed light first. */
export const DEFAULT_THEME: ThemeChoice = "light";

export const THEME_EVENT = "graphene:theme-change";

/**
 * Inline script for <head>. Plain ES5, no imports: it runs before React. Exposes
 * window.__grapheneApplyTheme so the settings control can re-apply without duplicating logic.
 */
export const THEME_SCRIPT = `(function(){
var K=${JSON.stringify(THEME_STORAGE_KEY)},D=${JSON.stringify(DEFAULT_THEME)},E=${JSON.stringify(THEME_EVENT)};
var mq=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;
function choice(){try{var v=localStorage.getItem(K);return v==="light"||v==="dark"||v==="system"?v:D}catch(e){return D}}
function apply(){var c=choice(),dark=c==="dark"||(c==="system"&&!!mq&&mq.matches),r=document.documentElement;
r.classList.toggle("dark",dark);r.style.colorScheme=dark?"dark":"light";r.setAttribute("data-theme",c);
try{window.dispatchEvent(new Event(E))}catch(e){}}
window.__grapheneApplyTheme=apply;apply();
if(mq){mq.addEventListener?mq.addEventListener("change",apply):mq.addListener(apply)}
window.addEventListener("storage",function(e){if(e.key===K)apply()});
})();`;
