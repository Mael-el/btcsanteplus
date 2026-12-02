(function () {
  var stored;
  try {
    stored = localStorage.getItem("sante_theme");
  } catch {
    stored = null;
  }
  var choice = stored === "light" || stored === "dark" || stored === "system" ? stored : "light";
  var resolved = choice === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : choice;
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
})();
