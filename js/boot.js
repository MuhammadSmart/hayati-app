/* Start-up. Loaded last, after every module has defined its functions. */
BOOTED = true;
applyLang();
route();
boot();

/* Web fonts load after the first screen is interactive (keeps first paint and blocking time low); the system font shows until they arrive */
window.addEventListener("load", () => setTimeout(() => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/fonts.css"; document.head.appendChild(l); }, 1500));

