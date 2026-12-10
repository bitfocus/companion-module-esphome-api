# ESPHome

Control and monitor ESPHome devices over the Native API with Noise encryption.

## Minimum ESPHome Version

`2026.1` is the minimum required ESPHome version, as that version fully deprecated plaintext password auth in favor of Noise Encryption. Due to this, password auth is no longer enabled in any way, and an encryption key is required for all communications.

## Configuration

- **Host**: Hostname or IP address of the ESPHome device.
- **Port**: Native API port (default `6053`).
- **Encryption Key**: Base64 Noise pre-shared key (PSK) configured under `api: encryption: key:` in your ESPHome YAML.

## Available Actions

Actions for entities with device-specific ranges, options, or capabilities are generated per entity based on what the device advertises.

- **Button**: Push button
- **Climate**: Set climate mode, Set target temperature, Adjust target temperature (step), Set target temperature range (low/high), Adjust target temperature range (step — low, high, or both), Set fan mode, Set preset, Set swing mode, Set target humidity
- **Cover**: Set cover state (Open/Close/Toggle, stopping if moving when supported), Set cover position (`supportsPosition`), Adjust cover position (step %, `supportsPosition`), Stop cover, Set cover tilt
- **Fan**: Set fan state, Set fan speed, Adjust fan speed (step, with optional turn off at `0`), Set fan preset, Set fan oscillation, Set fan direction
- **Light**: Set light state, Flash light, Set light brightness (% with optional turn off at `0%`), Adjust light brightness (step %), Set light color (with optional brightness), Set light color (RGB, with optional brightness), Set light color temperature (Mireds or Kelvin), Adjust light color temperature (step), Set light white level (%), Set light cold/warm white (%), Set light effect (with optional turn-on), Cycle light effect
- **Lock**: Set lock state (Lock, Unlock, Toggle, Open when supported, and PIN code with variable support when required)
- **Number**: Set number state, Adjust number (step)
- **Select**: Set select state, Cycle select option (Next/Previous with wrap-around)
- **Switch**: Set switch state

## Available Feedbacks

- **Binary Sensor**: Change from binary sensor state
- **Climate**: Change from climate mode, Change from climate action, Climate current temperature (value), Change from climate current temperature, Climate target temperature (value), Change from climate target temperature, Climate target low/high temperature (value), Climate target/current humidity (%) (value), Change from fan mode, Change from preset, Change from swing mode
- **Cover**: Change from cover open, Change from cover operation, Cover position (%) (value, `supportsPosition`), Change from cover position (%, `supportsPosition`), Cover tilt (%) (value)
- **Fan**: Change from fan state, Fan speed level (value), Change from fan speed level, Change from fan preset, Change from fan oscillation, Change from fan direction
- **Light**: Change from light state, Light brightness value (%) (value), Change from light brightness (%), Change from light color, Light color value (value), Light contrast text color (value), Light color temperature (value, Mireds/Kelvin), Change from light color temperature, Light white / cold white / warm white level (%) (value), Change from light effect
- **Lock**: Change from lock state
- **Number**: Change from number state, Number value (value)
- **Select**: Change from select state
- **Sensor**: Change from sensor state, Sensor value (value)
- **Switch**: Change from switch state
- **Text Sensor**: Change from text sensor value (Equals, Not Equals, Contains, Starts With, Regex)

## Variables & Presets

- **Variables**: Each non-button entity exposes its primary state/value variable (`<id>`) plus capability-gated attribute variables where supported:
  - **Climate**: `<id>` (mode), `<id>_action`, `<id>_current_temp`, `<id>_target_temp`, `<id>_target_temp_low`/`_high`, `<id>_current_humidity`, `<id>_target_humidity`, `<id>_fan_mode`, `<id>_preset`, `<id>_swing_mode`
  - **Cover**: `<id>` (raw position), `<id>_open`, `<id>_operation`, `<id>_position` (`%`), `<id>_tilt` (`%`)
  - **Fan**: `<id>` (on/off), `<id>_speed`, `<id>_oscillating`, `<id>_direction`, `<id>_preset`
  - **Light**: `<id>` (on/off), `<id>_brightness` (`%`), `<id>_color` (`#RRGGBB`), `<id>_red`/`_green`/`_blue`, `<id>_color_temp` (Mireds), `<id>_color_temp_kelvin`, `<id>_white` (`%`), `<id>_cold_white`/`_warm_white` (`%`), `<id>_effect`
  - **Lock**: `<id>` (state label), `<id>_locked` (boolean)
- **Presets**: Layered icon presets with live state/value feedbacks, horizontal gauges, and rotary encoder actions (`rotate_left` / `rotate_right` on Light Brightness/Color/Color Temp, Number, Cover Position, Climate Status/Target Low/Target High, Fan Speed, and Select Cycle) are automatically generated for discovered entities.
