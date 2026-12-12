// MOTION. The four motion profiles, for Node and the browser. A profile is every typed motion value at once:
//   duration, durationLarge   ms: small motion (fills, text, edges, press, popups) and large (dialogs, toasts, panels)
//   easing, easingLarge       cubic-bezier numbers for each
//   hoverIn, hoverOut         ms a hover takes to arrive and to leave
//   pressDistance             px the pressed control moves down, layout unchanged
//   popupScale                the scale a popup opens from and closes to, with a fade (1: fade only)
//   hoverLift                 a hover raises a part one step above its resting height (a button from s to m)
//   travel, travelEasing      ms and cubic-bezier for a selection mark moving to its new place (thumb, underline,
//                             switch); an easing past 1 overshoots
//   travelStretch             ms the trailing edge starts after the leading one, so the mark stretches on the way

export const PROFILE_NAMES = ['snappy', 'gentle', 'calm', 'none'];

/** Snappy is the default feel (Graphical's), and its travel is the spring measured on the reference segmented control
 * (docs/research/glass-and-travel.md: arrives at 210 ms, 2 % over, settled by 380 ms, about 15 px of stretch mid-way on a 160 px move); Gentle is slower and softer;
 * Calm is colour-only hover, fast in and slow out, in the spirit of the brand's motion guide, and a plain slide; None
 * switches motion off. */
export const PROFILES = {
  snappy: { duration: 150, durationLarge: 300, easing: [0.16, 1, 0.3, 1], easingLarge: [0.16, 1, 0.3, 1], hoverIn: 150, hoverOut: 150, pressDistance: 1, popupScale: 0.96, hoverLift: true, travel: 380, travelEasing: [0.4, 0.6, 0.12, 1.14], travelStretch: 10 },
  gentle: { duration: 200, durationLarge: 400, easing: [0.4, 0, 0.2, 1], easingLarge: [0.65, 0, 0.35, 1], hoverIn: 150, hoverOut: 300, pressDistance: 1, popupScale: 0.98, hoverLift: true, travel: 520, travelEasing: [0.4, 0.5, 0.2, 1.06], travelStretch: 15 },
  calm: { duration: 150, durationLarge: 300, easing: [0.2, 0, 0, 1], easingLarge: [0.65, 0, 0.35, 1], hoverIn: 50, hoverOut: 300, pressDistance: 0, popupScale: 1, hoverLift: false, travel: 200, travelEasing: [0.25, 0.1, 0.25, 1], travelStretch: 0 },
  none: { duration: 0, durationLarge: 0, easing: [0.2, 0, 0, 1], easingLarge: [0.2, 0, 0, 1], hoverIn: 0, hoverOut: 0, pressDistance: 0, popupScale: 1, hoverLift: false, travel: 0, travelEasing: [0.2, 0, 0, 1], travelStretch: 0 },
};
