(function (App) {
  "use strict";

  function bootstrap() {
    const studio = new App.CalligraphyStudio();
    studio.init();
    window.__calligraphyStudio = studio;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window.CalligraphyApp);
