import "@ui-sdk/web/toggle";
import { indicate } from "../../lib/indicator.mjs";

// The thumb: one mark under the pressed toggle, moved by lib/indicator.mjs and drawn by the kit's CSS.
indicate(".k-toggle-group", { items: "button", selected: "button[data-pressed]", mark: ".k-toggle-thumb", make: () => Object.assign(document.createElement("span"), { className: "k-toggle-thumb" }) });
