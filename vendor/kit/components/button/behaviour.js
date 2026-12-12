import "@ui-sdk/web/button";

// Pending comes from UI SDK's button: wrap the native button in <ui-button> and pass the action's Promise to
// event.detail.waitUntil(). The demos' buttons carry data-wait="ms" and stay pending that long.
document.addEventListener("action", (event) => {
  const button = event.target instanceof Element && event.target.closest("ui-button[data-wait]");
  if (button) event.detail.waitUntil(new Promise((done) => setTimeout(done, Number(button.dataset.wait))));
}, true);
