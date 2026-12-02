/* adds the .js flag before first paint (entrance states are keyed to it); if fx.js never runs, content still appears after 3.5s */
document.documentElement.classList.add('js');
setTimeout(function () { document.documentElement.classList.add('ready'); }, 3500);
