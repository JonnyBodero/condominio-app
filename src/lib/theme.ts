export const THEME_STORAGE_KEY = "condominio-theme";

export type Theme = "light" | "dark";

/**
 * Script executado antes da hidratação para aplicar o tema salvo (ou a
 * preferência do sistema) sem provocar flash de tema errado (FOUC).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var key=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var stored=window.localStorage.getItem(key);var dark=stored==="dark"||((stored===null||stored==="")&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var root=document.documentElement;root.classList.toggle("dark",dark);root.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;
