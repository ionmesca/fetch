import "@ui-sdk/web/tabs";
import { indicate } from "../../lib/indicator.mjs";

// The marker: UI SDK's indicator element, moved by lib/indicator.mjs so it travels like the toggle group's thumb.
indicate(".k-tabs ui-tabs-list", { items: "button", selected: "button[data-selected]", mark: "ui-tabs-indicator" });
