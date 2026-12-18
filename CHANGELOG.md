# Changelog

## 0.5.0 — Stage 5 Gunsmith
- Replaced the WEAPONS placeholder with a working configuration workbench.
- Added per-weapon saved configurations and equipped weapon selection.
- Added fictional targeting display, energy cell and system module options with visible stat previews.
- Applied saved configurations to weapon capacity, firing interval, reload timing and aim-view field of view.
- Added save schema v1-to-v2 migration preserving existing profile data.
- Added responsive Gunsmith layout. Runtime verification is deferred to Stage 22.

## 0.4.0 — Stage 4 weapon architecture
- Added standalone fictional weapon catalog/state architecture, magazine/reserve state, cooldown, reload timing, aim, switching and event callbacks.
- Integrated controller/mouse fire and aim, keyboard/controller reload and switching, and weapon HUD.
- Runtime and hardware verification are deferred to Stage 22.

## 0.3.0 — Stage 3 controller implementation
- Added Gamepad API detection, controller navigation, Xbox-compatible mappings, remapping, dead zone, sensitivity, vibration preference and saved settings.
- Runtime and hardware verification are deferred to Stage 22.
