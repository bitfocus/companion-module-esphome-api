# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.2.0] - 2026-12-10

### Added

- Adapter-driven variable support via `createVariables` / `getVariableValues` on `EntityAdapter` and `getEntityAdapter(entityType)`.
- **Light** variables: capability-gated `<id>_brightness`, `<id>_color` (hex), `<id>_red`/`_green`/`_blue`, `<id>_color_temp` (mireds), `<id>_color_temp_kelvin`, `<id>_white`, `<id>_cold_white`, `<id>_warm_white`, and `<id>_effect`.
- **Light** actions: `Flash light` (`light_flash`), `Adjust light brightness (step %)` (`light_brightness_step`), `Adjust light color temperature (step)` (`light_color_temp_step`), and per-entity `Cycle light effect` (`light_effect_cycle_id_<id>`).
- **Light** presets: added a **Color Temp** display preset with live Kelvin readout and `+/-200K` rotary encoder actions.
- **Number** action: per-entity `Adjust number (step)` (`number_step_id_<id>`) clamped to `[minValue, maxValue]` with step-precision rounding.
- **Cover** variables: `<id>_open` (boolean), `<id>_operation` (`Idle`/`Opening`/`Closing`), `<id>_position` (`0–100%` when `supportsPosition`), and `<id>_tilt` (`0–100%` when `supportsTilt`).
- **Cover** actions: `Set cover state (Open/Close/Toggle)` (`cover_state`, stopping if currently moving when `supportsStop`) and `Adjust cover position (step %)` (`cover_position_step`, when `supportsPosition`).
- **Climate** variables: capability-gated `<id>_action`, `<id>_current_temp`, `<id>_target_temp`, `<id>_target_temp_low`/`_high`, `<id>_current_humidity`, `<id>_target_humidity`, `<id>_fan_mode`, `<id>_preset`, and `<id>_swing_mode`.
- **Climate** action: per-entity `Adjust target temperature (step)` (`climate_target_temp_step_id_<id>`) and `Adjust target temperature range (step)` (`climate_target_temp_range_step_id_<id>`, supporting `low`, `high`, or `both`) clamped to `[visualMinTemperature, visualMaxTemperature]` with step-precision rounding.
- **Climate** presets: added two-step Low/High rotary toggle on the Thermostat Status preset and dedicated **Target Low** / **Target High** rotary presets for two-point thermostats (`supportsTwoPointTargetTemperature`).
- **Fan** variables: capability-gated `<id>_speed`, `<id>_oscillating`, `<id>_direction`, and `<id>_preset`.
- **Fan** action: per-entity `Adjust fan speed (step)` (`fan_speed_step_id_<id>`) clamped to `[0, supportedSpeedCount]` with `Turn off at 0` option.
- **Select** action & preset: per-entity `Cycle select option` (`select_cycle_id_<id>`) with Next/Previous direction and wrap-around, plus a **Select Cycle** display/rotary preset.
- **Lock** variable & preset: `<id>_locked` boolean variable and a **Toggle** layered icon preset.

### Changed

- **Light** actions & presets: added `Turn off at 0%` (default `true`) to `Set light brightness (percentage)`, Kelvin unit support to `Set light color temperature`, optional brightness setting to `Set light color` / `Set light color (RGB)`, `Turn light on` option to `Set light effect`, input clamping (`percentToFloat`), and `+/-5%` rotary encoder actions on Brightness and Color presets.
- **Number** adapter: migrated variables to `EntityAdapter`, clamped `Set number state` to `[minValue, maxValue]`, and added `unitOfMeasurement` + `+/-step` rotary encoder actions to the Number display preset.
- **Cover** adapter: migrated variables to `EntityAdapter`, gated `Set cover position`, position feedbacks, and the Position preset by `supportsPosition` (with Open/Close presets using `Set cover state` and an upgrade migration for `0`/`1` position actions), clamped `Set cover position`/`Set cover tilt` inputs, shared `floatToPercent`, and added Toggle press + `+/-5%` rotary encoder actions to the Cover Position preset.
- **Climate** adapter: migrated variables to `EntityAdapter`, clamped target temperature/range/humidity inputs, and added `+/-step` rotary encoder actions to the Thermostat Status preset.
- **Fan** adapter: migrated variables to `EntityAdapter`, clamped `Set fan speed` to `[1, supportedSpeedCount]`, and added `+/-1` rotary encoder actions to the Fan Speed preset.
- **Select** adapter: migrated variables to `EntityAdapter`.
- **Lock** adapter: migrated variables to `EntityAdapter`, added `Toggle` to `Set lock state`, and enabled `useVariables` on the PIN `Code` input.

## [3.1.0] - 2026-11-26

### Added

- **Light** feedbacks: brightness percentage comparison (`Change from light brightness (%)`), color temperature (`Light color temperature` value and `Change from light color temperature` boolean with Mireds/Kelvin unit selection), and white/cold-white/warm-white channel percentage value feedbacks.
- **Number** feedback: `Number value` numeric value feedback.
- **Sensor** feedback: `Sensor value` numeric value feedback (respecting `accuracyDecimals`).
- **Cover** feedbacks: position percentage comparison (`Change from cover position (%)`) and tilt percentage (`Cover tilt (%)`) value feedback.
- **Fan** feedbacks: speed level comparison (`Change from fan speed level`) and per-entity preset mode (`Change from fan preset`) boolean feedbacks.
- **Climate** feedbacks: two-point target temperature low/high and current/target humidity value feedbacks, current/target temperature threshold comparison booleans, and per-entity mode (filtered to `supportedModes`), fan mode, preset, and swing mode boolean feedbacks (with migration from legacy `climate_mode`).
- **Text Sensor** feedback: added `Match Type` (`Equals`, `Not Equals`, `Contains`, `Starts With`, `Regex`) to `Change from text sensor value`, with an upgrade script to backfill existing configs.

### Changed

- **Sensor** preset: upgraded to a layered icon preset (`entity.icon`, `deviceClass`, or unit-based MDI icon), appended `unitOfMeasurement` to display preset labels when defined, and added a dynamic percentage gauge for `%` / `battery` / `humidity` / `moisture` sensors.
- **Binary Sensor** preset: upgraded to a layered icon preset with `deviceClass`-aware MDI icons (including active/inactive state pairs) and feedback colors (alert/safety red, opening amber, activity/detection cyan, cold blue, status/power green, connectivity green/red).
- **Lock** presets: upgraded Lock and Unlock to layered icon presets with `LOCKING`/`UNLOCKING` (amber) and `JAMMED` (red alert) feedbacks, and added an **Open** preset for `supportsOpen` locks.
- **Cover** presets: upgraded Open/Close to layered icon presets with `CoverOperation` (`IS_OPENING`/`IS_CLOSING` amber) feedbacks, and added **Stop** (`supportsStop`) and **Position %** (with horizontal gauge) presets.
- **Fan** presets: upgraded Toggle to a layered icon preset (`fan-off`/`fan`), and added **Speed** (with horizontal gauge, speed-level icons, and step-cycling `1..N → Off` when `supportedSpeedCount <= 5`, plus discrete Low/Medium/High or Speed 1..N presets), **Oscillate** (`arrow-oscillating-off`/`arrow-oscillating`), **Direction** (Forward/Reverse), and **Preset Mode** presets.
- **Light** presets: upgraded Toggle (`lightbulb-outline`/`lightbulb-on`) and Color (`palette` with dynamic contrast and color-temperature-to-RGB sync) to layered icon presets, and added **Brightness %** (with horizontal gauge), **Color Temp** (Warm/Neutral/Cool with matching active colors, including `rgbww` cold/warm white lights), and **Effect** presets.
- **Climate** presets: upgraded mode presets to layered icon presets, and added **Status** (live current/target temperature and humidity with `ClimateAction` heating/cooling/drying/fan colors), **Fan Mode**, **Preset**, and **Swing Mode** presets.

### Fixed

- Resolved canonical entity IDs in `EsphomeWrapper` telemetry events so live state updates populate instance variables and refresh per-entity prefixed feedbacks (`ClimateMode`, `ClimateFanMode`, `ClimatePreset`, `ClimateSwingMode`, `FanPreset`, `LightEffect`, `SelectState`).

## [3.0.0] - 2026-11-25

### Added

- Noise PSK encryption support (`ESPHome 2026.1+`) via `esphome-client` (`^2`), with the encryption key stored in Companion `secret-text` secrets.
- Dynamic per-entity state variables and auto-generated button presets across entity adapters.
- Capability-gated actions and boolean/value feedbacks:
  - **Climate**: target temperature, target temperature range (low/high), fan mode, preset, swing mode, target humidity, action feedback, and current/target temperature value feedbacks.
  - **Cover**: stop, tilt, position (%) value feedback, and operation boolean feedback.
  - **Fan**: speed levels, oscillation, direction, presets, and corresponding feedbacks.
  - **Light**: colorpicker (`Set light color`), RGB, color temperature (mireds), white level, cold/warm white, effects, transition length, brightness value, color, contrast text color, and color-sync presets.
  - **Lock**: PIN code support when `requiresCode` is enabled, plus human-readable lock state labels.
- Upgrade scripts in `src/upgrades.ts` to backfill light `transition` options and migrate v2 bare `objectId` references to `{type}-{objectId}`.
- Capped exponential backoff retry (`5s` to `60s`) on initial connection failures, skipping retries on `PermanentError`.

### Changed

- Migrated to `@companion-module/base` (`~2.1.3`), ESM (`dist/index.js`), Node `26` (`^26.5`), and Yarn `4.18.1`.
- Updated host config validation from `Regex.IP` to `Regex.HOSTNAME` (`Target Host / IP`) and clamped `psk` field width to `12`.
- Scoped `'state'` telemetry updates to refresh only the changed entity's variable and check only that entity's feedback IDs.
- Updated `companion/HELP.md` for v3 configuration, actions, feedbacks, variables, and presets.

### Removed

- Plaintext password authentication (deprecated in ESPHome `2026.1`).
- Custom protobuf/socket implementation, unused `@protobuf-ts/*` and `corepack` dependencies, and legacy `.eslintrc.js`.

## [2.0.1] - 2026-11-24

### Changed

- Updated runtime to Node 26, `@companion-module/base` to `~1.15.1`, and `@companion-module/tools` to `^2.9.1`.

## [2.0.0] - 2022-12-05

### Added

- Initial Companion v3 (`@companion-module/base`) release supporting ESPHome native API entity discovery, actions, and feedbacks over TCP with optional password authentication.

[Unreleased]: https://github.com/bitfocus/companion-module-esphome-api/compare/v3.2.0...HEAD
[3.2.0]: https://github.com/bitfocus/companion-module-esphome-api/compare/v3.1.0...v3.2.0
[3.1.0]: https://github.com/bitfocus/companion-module-esphome-api/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/bitfocus/companion-module-esphome-api/compare/v2.0.1...v3.0.0
[2.0.1]: https://github.com/bitfocus/companion-module-esphome-api/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/bitfocus/companion-module-esphome-api/releases/tag/v2.0.0
