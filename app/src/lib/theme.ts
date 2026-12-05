/** Theme storage key and the pre-paint script. Shared by the root layout (server) and ThemeToggle (client). */
export const THEME_KEY = "agora-theme";

/** Runs before first paint (in <head>) so the page never flashes the wrong theme. Dark is the default. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark')t='dark';document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}})();`;
