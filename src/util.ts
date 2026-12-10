// ============================================================================
// Action IDs
// ============================================================================

export enum ActionId {
	ButtonPush = 'button_push',
	CoverState = 'cover_state',
	CoverPositionStep = 'cover_position_step',
	CoverStop = 'cover_stop',
	CoverTilt = 'cover_tilt',
	FanState = 'fan_state',
	FanOscillating = 'fan_oscillating',
	FanDirection = 'fan_direction',
	LightState = 'light_state',
	LightBrightness = 'light_brightness',
	LightBrightnessStep = 'light_brightness_step',
	SwitchState = 'switch_state',
	LightColorRGB = 'light_color_rgb',
	LightColor = 'light_color',
	LightColorTemp = 'light_color_temp',
	LightColorTempStep = 'light_color_temp_step',
	LightWhite = 'light_white',
	LightColdWarmWhite = 'light_cold_warm_white',
	LightFlash = 'light_flash',
}

export enum PrefixedActionIds {
	ClimateMode = 'climate_mode_id_',
	ClimateTargetTemp = 'climate_target_temp_id_',
	ClimateTargetTempStep = 'climate_target_temp_step_id_',
	ClimateTargetTempRange = 'climate_target_temp_range_id_',
	ClimateTargetTempRangeStep = 'climate_target_temp_range_step_id_',
	ClimateFanMode = 'climate_fan_mode_id_',
	ClimatePreset = 'climate_preset_id_',
	ClimateSwingMode = 'climate_swing_mode_id_',
	ClimateTargetHumidity = 'climate_target_humidity_id_',
	CoverPosition = 'cover_position_id_',
	FanSpeed = 'fan_speed_id_',
	FanSpeedStep = 'fan_speed_step_id_',
	FanPreset = 'fan_preset_id_',
	LightEffect = 'light_effect_id_',
	LightEffectCycle = 'light_effect_cycle_id_',
	LockCommand = 'lock_command_id_',
	NumberState = 'number_state_id_',
	NumberStep = 'number_step_id_',
	SelectState = 'select_state_id_',
	SelectCycle = 'select_cycle_id_',
}

// ============================================================================
// Feedback IDs
// ============================================================================

export enum FeedbackId {
	BinarySensorState = 'binary_sensor_state',
	ClimateMode = 'climate_mode',
	ClimateAction = 'climate_action',
	ClimateCurrentTemp = 'climate_current_temp',
	ClimateCurrentTempCompare = 'climate_current_temp_compare',
	ClimateTargetTemp = 'climate_target_temp',
	ClimateTargetTempCompare = 'climate_target_temp_compare',
	ClimateTargetTempLow = 'climate_target_temp_low',
	ClimateTargetTempHigh = 'climate_target_temp_high',
	ClimateTargetHumidity = 'climate_target_humidity',
	ClimateCurrentHumidity = 'climate_current_humidity',
	CoverOpen = 'cover_open',
	CoverPosition = 'cover_position',
	CoverPositionCompare = 'cover_position_compare',
	CoverTilt = 'cover_tilt',
	CoverOperation = 'cover_operation',
	FanState = 'fan_state',
	FanSpeed = 'fan_speed',
	FanSpeedCompare = 'fan_speed_compare',
	FanOscillating = 'fan_oscillating',
	FanDirection = 'fan_direction',
	LightState = 'light_on_state',
	LightBrightness = 'light_brightness',
	LightBrightnessCompare = 'light_brightness_compare',
	LightColor = 'light_color',
	LightColorSync = 'light_color_sync',
	LightContrastColor = 'light_contrast_color',
	LightColorTemp = 'light_color_temp',
	LightColorTempCompare = 'light_color_temp_compare',
	LightWhite = 'light_white',
	LightColdWhite = 'light_cold_white',
	LightWarmWhite = 'light_warm_white',
	LockState = 'lock_state',
	NumberState = 'number_state',
	NumberValue = 'number_value',
	SensorState = 'sensor_state',
	SensorValue = 'sensor_value',
	SwitchState = 'switch_state',
	TextSensorValue = 'text_sensor_value',
}

export enum PrefixedFeedbackIds {
	ClimateMode = 'climate_mode_id_',
	ClimateFanMode = 'climate_fan_mode_id_',
	ClimatePreset = 'climate_preset_id_',
	ClimateSwingMode = 'climate_swing_mode_id_',
	FanPreset = 'fan_preset_id_',
	LightEffect = 'light_effect_id_',
	SelectState = 'select_state_id_',
}

// ============================================================================
// Shared Enums
// ============================================================================

export enum OnOffToggle {
	On = 'on',
	Off = 'off',
	Toggle = 'toggle',
}

// ============================================================================
// Color Helpers
// ============================================================================

export function isBrightRgb(r: number, g: number, b: number): boolean {
	return 0.299 * r + 0.587 * g + 0.114 * b > 128
}

export function isBrightRgbNumber(rgb: number): boolean {
	return isBrightRgb((rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff)
}

export function entityVariableId(entityId: string): string {
	return entityId.replace(/[^a-zA-Z0-9_]/g, '_')
}

export function floatToPercent(v: unknown): number {
	return Math.round(Math.min(1, Math.max(0, Number(v ?? 0))) * 100)
}

export function percentToFloat(v: unknown): number {
	return Math.min(1, Math.max(0, Number(v ?? 0) / 100))
}

export function roundToStep(value: number, step: number): number {
	if (!Number.isFinite(step) || step <= 0 || Number.isInteger(step)) {
		return value
	}
	const decimals = (step.toString().split('.')[1] ?? '').length
	return decimals > 0 ? Number(value.toFixed(decimals)) : value
}
