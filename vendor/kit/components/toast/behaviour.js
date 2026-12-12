import { toast as show } from "@ui-sdk/web/toast";

/** The kit's toast: UI SDK's, with a tone. `tone` is "success" (something done: a to-do ticked, a change saved) or
 * "error" (something failed; offer Retry as its action); left out, it is the plain toast. The tone sets UI SDK's `type`,
 * which the toast shows as its mark. Default and success are announced politely and leave after five seconds; an error
 * is announced at once and stays until it is dismissed or its action runs. Any other option is UI SDK's (duration,
 * cancel, id…). A page bundled from the kit imports it from here:
 *   import { toast } from "./components/toast/behaviour.js";
 *   toast("Marked done", { tone: "success", action: { label: "Undo", onAction: undo } });
 *   toast("Couldn't save the plan", { tone: "error", action: { label: "Retry", onAction: save } }); */
export function toast(message, { tone, ...options } = {}) {
  const type = tone === "success" || tone === "error" ? tone : undefined;
  // The plain toast names its type too ("default"), so a toast updated in place by its id drops the tone it had.
  return show(message, { duration: type === "error" ? Infinity : 5000, type: type ?? "default", ...options });
}

// A button with data-toast="…" shows that line, in the tone data-toast-tone names; data-toast-action="Undo" adds that
// action, and data-toast-done="…" is what pressing it says next (the kit's demos use it).
document.addEventListener("click", (event) => {
  const button = event.target instanceof Element && event.target.closest("[data-toast]");
  if (!button) return;
  const label = button.getAttribute("data-toast-action");
  const done = button.getAttribute("data-toast-done");
  toast(button.getAttribute("data-toast"), { tone: button.getAttribute("data-toast-tone") ?? undefined, ...(label && { action: { label, onAction: () => { if (done) toast(done, { duration: 2400 }); } } }) });
});
