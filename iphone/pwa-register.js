// KONOZ iPhone PWA: service worker + update banner (no reload loop).
(function () {
  if (!("serviceWorker" in navigator)) return;
  var reloading = false;
  function notifyUpdate() {
    if (window.onKonozPwaUpdateAvailable) window.onKonozPwaUpdateAvailable("");
  }
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (reloading) return;
    try {
      if (sessionStorage.getItem("konoz_pwa_reloaded")) return;
      sessionStorage.setItem("konoz_pwa_reloaded", "1");
    } catch (e) { /* تجاهل */ }
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register("sw.js").then(function (reg) {
    window.__konozSwReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) notifyUpdate();
    reg.addEventListener("updatefound", function () {
      var worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", function () {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          notifyUpdate();
        }
      });
    });
    window.KonozPwaCheckForUpdate = function () { reg.update(); };
    window.KonozPwaApplyUpdate = function () {
      if (reg.waiting) {
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
        setTimeout(function () { if (!reloading) location.reload(); }, 1500);
      } else {
        location.reload();
      }
    };
  }).catch(function () { /* التطبيق يشتغل عادي من غير تثبيت */ });
})();
