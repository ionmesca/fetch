// A pressable chip (a button with aria-pressed) flips its pressed state on press. A page listens for click to filter.
document.addEventListener("click", (e) => {
  const chip = e.target.closest?.("button.k-chip[aria-pressed]");
  if (chip && !chip.disabled) chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
});
