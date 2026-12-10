import { CompanionActionDefinitions, CompanionFeedbackDefinitions, combineRgb } from '@companion-module/base'
import { ClimateAction, ClimateEntity } from 'esphome-client'
import { EsphomeWrapper } from '../esphomeWrapper.js'
import {
	AdapterPresets,
	EntityAdapter,
	LayeredFeedback,
	LayeredPreset,
	makeLayeredFeedback,
	makeLayeredIconPreset,
	makePresetSection,
} from './base.js'
import { FeedbackId, PrefixedActionIds, PrefixedFeedbackIds, entityVariableId, roundToStep } from '../util.js'
import {
	AllClimateModes,
	ClimateActionLabels,
	ClimateFanModeLabels,
	ClimateMode,
	ClimateModeLabels,
	ClimateModePicker,
	ClimatePresetLabels,
	ClimateSwingModeLabels,
	EntityPicker,
	NumberComparitorPicker,
	NumberValuePicker,
	compareNumber,
} from '../choices.js'

export const ClimateAdapter: EntityAdapter<ClimateEntity> = {
	entityType: 'climate',

	is: (instance: unknown): instance is ClimateEntity => {
		return typeof instance === 'object' && instance !== null && (instance as any).type === 'climate'
	},

	createVariables: (entity) => {
		const varId = entityVariableId(entity.id)
		const label = entity.name || entity.id
		const defs: Record<string, { name: string }> = {
			[varId]: { name: label },
		}
		if (entity.supportsAction) {
			defs[`${varId}_action`] = { name: `${label} Action` }
		}
		if (entity.supportsCurrentTemperature) {
			defs[`${varId}_current_temp`] = { name: `${label} Current Temperature` }
		}
		if (!entity.requiresTwoPointTargetTemperature) {
			defs[`${varId}_target_temp`] = { name: `${label} Target Temperature` }
		}
		if (entity.supportsTwoPointTargetTemperature) {
			defs[`${varId}_target_temp_low`] = { name: `${label} Target Low Temperature` }
			defs[`${varId}_target_temp_high`] = { name: `${label} Target High Temperature` }
		}
		if (entity.supportsCurrentHumidity) {
			defs[`${varId}_current_humidity`] = { name: `${label} Current Humidity (%)` }
		}
		if (entity.supportsTargetHumidity) {
			defs[`${varId}_target_humidity`] = { name: `${label} Target Humidity (%)` }
		}
		if ((entity.supportedFanModes?.length ?? 0) > 0 || (entity.supportedCustomFanModes?.length ?? 0) > 0) {
			defs[`${varId}_fan_mode`] = { name: `${label} Fan Mode` }
		}
		if ((entity.supportedPresets?.length ?? 0) > 0 || (entity.supportedCustomPresets?.length ?? 0) > 0) {
			defs[`${varId}_preset`] = { name: `${label} Preset` }
		}
		if ((entity.supportedSwingModes?.length ?? 0) > 0) {
			defs[`${varId}_swing_mode`] = { name: `${label} Swing Mode` }
		}
		return defs
	},

	getVariableValues: (entity, event) => {
		const varId = entityVariableId(entity.id)
		const mode = event.mode !== undefined ? Number(event.mode) : ClimateMode.OFF
		const values: Record<string, boolean | number | string> = {
			[varId]: ClimateModeLabels[mode] ?? String(mode),
		}

		if (entity.supportsAction) {
			const action = Number(event.action ?? ClimateAction.OFF)
			values[`${varId}_action`] = ClimateActionLabels[action] ?? String(action)
		}
		if (entity.supportsCurrentTemperature && event.currentTemperature !== undefined) {
			const num = Number(event.currentTemperature)
			if (Number.isFinite(num)) values[`${varId}_current_temp`] = Number(num.toFixed(1))
		}
		if (!entity.requiresTwoPointTargetTemperature && event.targetTemperature !== undefined) {
			const num = Number(event.targetTemperature)
			if (Number.isFinite(num)) values[`${varId}_target_temp`] = Number(num.toFixed(1))
		}
		if (entity.supportsTwoPointTargetTemperature) {
			if (event.targetTemperatureLow !== undefined) {
				const num = Number(event.targetTemperatureLow)
				if (Number.isFinite(num)) values[`${varId}_target_temp_low`] = Number(num.toFixed(1))
			}
			if (event.targetTemperatureHigh !== undefined) {
				const num = Number(event.targetTemperatureHigh)
				if (Number.isFinite(num)) values[`${varId}_target_temp_high`] = Number(num.toFixed(1))
			}
		}
		if (entity.supportsCurrentHumidity && event.currentHumidity !== undefined) {
			const num = Number(event.currentHumidity)
			if (Number.isFinite(num)) values[`${varId}_current_humidity`] = Math.round(num)
		}
		if (entity.supportsTargetHumidity && event.targetHumidity !== undefined) {
			const num = Number(event.targetHumidity)
			if (Number.isFinite(num)) values[`${varId}_target_humidity`] = Math.round(num)
		}
		if ((entity.supportedFanModes?.length ?? 0) > 0 || (entity.supportedCustomFanModes?.length ?? 0) > 0) {
			if (typeof event.customFanMode === 'string' && event.customFanMode) {
				values[`${varId}_fan_mode`] = event.customFanMode
			} else {
				const fm = Number(event.fanMode ?? 0)
				values[`${varId}_fan_mode`] = ClimateFanModeLabels[fm] ?? String(fm)
			}
		}
		if ((entity.supportedPresets?.length ?? 0) > 0 || (entity.supportedCustomPresets?.length ?? 0) > 0) {
			if (typeof event.customPreset === 'string' && event.customPreset) {
				values[`${varId}_preset`] = event.customPreset
			} else {
				const p = Number(event.preset ?? 0)
				values[`${varId}_preset`] = ClimatePresetLabels[p] ?? String(p)
			}
		}
		if ((entity.supportedSwingModes?.length ?? 0) > 0) {
			const sw = Number(event.swingMode ?? 0)
			values[`${varId}_swing_mode`] = ClimateSwingModeLabels[sw] ?? String(sw)
		}

		return values
	},

	getFeedbackIds: (entityId: string): string[] => [
		`${PrefixedFeedbackIds.ClimateMode}${entityId}`,
		FeedbackId.ClimateAction,
		FeedbackId.ClimateCurrentTemp,
		FeedbackId.ClimateCurrentTempCompare,
		FeedbackId.ClimateTargetTemp,
		FeedbackId.ClimateTargetTempCompare,
		FeedbackId.ClimateTargetTempLow,
		FeedbackId.ClimateTargetTempHigh,
		FeedbackId.ClimateTargetHumidity,
		FeedbackId.ClimateCurrentHumidity,
		`${PrefixedFeedbackIds.ClimateFanMode}${entityId}`,
		`${PrefixedFeedbackIds.ClimatePreset}${entityId}`,
		`${PrefixedFeedbackIds.ClimateSwingMode}${entityId}`,
	],

	createActions: (client: EsphomeWrapper): CompanionActionDefinitions => {
		const actions: CompanionActionDefinitions = {}
		const climates = client.getEntities('climate')
		for (const entity of climates) {
			const climateEntity = entity as unknown as ClimateEntity & { id: string }
			const labelPrefix = climateEntity.name || climateEntity.id
			const supportedModes =
				climateEntity.supportedModes && climateEntity.supportedModes.length
					? [...climateEntity.supportedModes]
					: AllClimateModes

			actions[PrefixedActionIds.ClimateMode + climateEntity.id] = {
				name: `${labelPrefix}: Set climate mode`,
				options: [ClimateModePicker(supportedModes)],
				callback: (evt): void => {
					client.command(climateEntity.id, { mode: Number(evt.options.mode) })
				},
			}

			const minTemp = climateEntity.visualMinTemperature ?? 10
			const maxTemp = climateEntity.visualMaxTemperature ?? 30
			const stepTemp = Number((climateEntity.visualTargetTemperatureStep ?? 0.5).toFixed(2)) || 0.5
			const defaultTemp = Math.min(maxTemp, Math.max(minTemp, 21))

			if (!climateEntity.requiresTwoPointTargetTemperature) {
				actions[PrefixedActionIds.ClimateTargetTemp + climateEntity.id] = {
					name: `${labelPrefix}: Set target temperature`,
					options: [
						{
							type: 'number',
							label: 'Target Temperature',
							id: 'targetTemperature',
							default: defaultTemp,
							min: minTemp,
							max: maxTemp,
							step: stepTemp,
							range: true,
						},
					],
					callback: (evt): void => {
						const val = Number(evt.options.targetTemperature)
						if (!Number.isFinite(val)) return
						client.command(climateEntity.id, { targetTemperature: Math.min(maxTemp, Math.max(minTemp, val)) })
					},
				}

				actions[PrefixedActionIds.ClimateTargetTempStep + climateEntity.id] = {
					name: `${labelPrefix}: Adjust target temperature (step)`,
					options: [
						{
							type: 'number',
							label: 'Temperature Change (+/-)',
							id: 'delta',
							default: stepTemp,
							min: -(maxTemp - minTemp),
							max: maxTemp - minTemp,
							step: stepTemp,
						},
					],
					callback: (evt): void => {
						const latest = client.latest(climateEntity.id)
						const rawCurrent = Number(latest?.targetTemperature)
						const current =
							latest?.targetTemperature !== undefined && Number.isFinite(rawCurrent) ? rawCurrent : defaultTemp
						const delta = Number(evt.options.delta ?? 0)
						if (!Number.isFinite(delta)) return
						const next = roundToStep(Math.min(maxTemp, Math.max(minTemp, current + delta)), stepTemp)
						client.command(climateEntity.id, { targetTemperature: next })
					},
				}
			}

			if (climateEntity.supportsTwoPointTargetTemperature) {
				actions[PrefixedActionIds.ClimateTargetTempRange + climateEntity.id] = {
					name: `${labelPrefix}: Set target temperature range`,
					options: [
						{
							type: 'number',
							label: 'Low Temperature',
							id: 'targetTemperatureLow',
							default: minTemp,
							min: minTemp,
							max: maxTemp,
							step: stepTemp,
							range: true,
						},
						{
							type: 'number',
							label: 'High Temperature',
							id: 'targetTemperatureHigh',
							default: maxTemp,
							min: minTemp,
							max: maxTemp,
							step: stepTemp,
							range: true,
						},
					],
					callback: (evt): void => {
						const low = Number(evt.options.targetTemperatureLow)
						const high = Number(evt.options.targetTemperatureHigh)
						if (!Number.isFinite(low) || !Number.isFinite(high)) return
						client.command(climateEntity.id, {
							targetTemperatureLow: Math.min(maxTemp, Math.max(minTemp, low)),
							targetTemperatureHigh: Math.min(maxTemp, Math.max(minTemp, high)),
						})
					},
				}

				actions[PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id] = {
					name: `${labelPrefix}: Adjust target temperature range (step)`,
					options: [
						{
							type: 'dropdown',
							label: 'Target',
							id: 'target',
							default: 'both',
							choices: [
								{ id: 'low', label: 'Low Temperature' },
								{ id: 'high', label: 'High Temperature' },
								{ id: 'both', label: 'Both (Shift Range)' },
							],
						},
						{
							type: 'number',
							label: 'Temperature Change (+/-)',
							id: 'delta',
							default: stepTemp,
							min: -(maxTemp - minTemp),
							max: maxTemp - minTemp,
							step: stepTemp,
						},
					],
					callback: (evt): void => {
						const latest = client.latest(climateEntity.id)
						const rawLow = Number(latest?.targetTemperatureLow)
						const rawHigh = Number(latest?.targetTemperatureHigh)
						const currentLow = latest?.targetTemperatureLow !== undefined && Number.isFinite(rawLow) ? rawLow : minTemp
						const currentHigh =
							latest?.targetTemperatureHigh !== undefined && Number.isFinite(rawHigh) ? rawHigh : maxTemp
						const delta = Number(evt.options.delta ?? 0)
						if (!Number.isFinite(delta)) return

						let nextLow = currentLow
						let nextHigh = currentHigh
						if (evt.options.target === 'low') {
							nextLow = roundToStep(Math.min(currentHigh, Math.max(minTemp, currentLow + delta)), stepTemp)
						} else if (evt.options.target === 'high') {
							nextHigh = roundToStep(Math.min(maxTemp, Math.max(currentLow, currentHigh + delta)), stepTemp)
						} else {
							nextLow = roundToStep(Math.min(maxTemp, Math.max(minTemp, currentLow + delta)), stepTemp)
							nextHigh = roundToStep(Math.min(maxTemp, Math.max(nextLow, currentHigh + delta)), stepTemp)
						}

						client.command(climateEntity.id, {
							targetTemperatureLow: nextLow,
							targetTemperatureHigh: nextHigh,
						})
					},
				}
			}

			const fanModes = climateEntity.supportedFanModes ?? []
			const customFanModes = climateEntity.supportedCustomFanModes ?? []
			if (fanModes.length > 0 || customFanModes.length > 0) {
				const choices = [
					...fanModes.map((m) => ({ id: `std:${m}`, label: ClimateFanModeLabels[m] ?? String(m) })),
					...customFanModes.map((m) => ({ id: `custom:${m}`, label: m })),
				]
				actions[PrefixedActionIds.ClimateFanMode + climateEntity.id] = {
					name: `${labelPrefix}: Set fan mode`,
					options: [
						{
							type: 'dropdown',
							label: 'Fan Mode',
							id: 'fanMode',
							default: choices[0].id,
							choices,
						},
					],
					callback: (evt): void => {
						const val = evt.options.fanMode as string
						if (val.startsWith('custom:')) {
							client.command(climateEntity.id, { customFanMode: val.slice(7) })
						} else if (val.startsWith('std:')) {
							client.command(climateEntity.id, { fanMode: Number(val.slice(4)) })
						}
					},
				}
			}

			const presets = climateEntity.supportedPresets ?? []
			const customPresets = climateEntity.supportedCustomPresets ?? []
			if (presets.length > 0 || customPresets.length > 0) {
				const choices = [
					...presets.map((p) => ({ id: `std:${p}`, label: ClimatePresetLabels[p] ?? String(p) })),
					...customPresets.map((p) => ({ id: `custom:${p}`, label: p })),
				]
				actions[PrefixedActionIds.ClimatePreset + climateEntity.id] = {
					name: `${labelPrefix}: Set preset`,
					options: [
						{
							type: 'dropdown',
							label: 'Preset',
							id: 'preset',
							default: choices[0].id,
							choices,
						},
					],
					callback: (evt): void => {
						const val = evt.options.preset as string
						if (val.startsWith('custom:')) {
							client.command(climateEntity.id, { customPreset: val.slice(7) })
						} else if (val.startsWith('std:')) {
							client.command(climateEntity.id, { preset: Number(val.slice(4)) })
						}
					},
				}
			}

			const swingModes = climateEntity.supportedSwingModes ?? []
			if (swingModes.length > 0) {
				actions[PrefixedActionIds.ClimateSwingMode + climateEntity.id] = {
					name: `${labelPrefix}: Set swing mode`,
					options: [
						{
							type: 'dropdown',
							label: 'Swing Mode',
							id: 'swingMode',
							default: swingModes[0],
							choices: swingModes.map((s) => ({ id: s, label: ClimateSwingModeLabels[s] ?? String(s) })),
						},
					],
					callback: (evt): void => {
						client.command(climateEntity.id, { swingMode: Number(evt.options.swingMode) })
					},
				}
			}

			if (climateEntity.supportsTargetHumidity) {
				const minHum = climateEntity.visualMinHumidity ?? 30
				const maxHum = climateEntity.visualMaxHumidity ?? 99
				actions[PrefixedActionIds.ClimateTargetHumidity + climateEntity.id] = {
					name: `${labelPrefix}: Set target humidity`,
					options: [
						{
							type: 'number',
							label: 'Target Humidity (%)',
							id: 'targetHumidity',
							default: Math.min(maxHum, Math.max(minHum, 50)),
							min: minHum,
							max: maxHum,
							step: 1,
							range: true,
						},
					],
					callback: (evt): void => {
						const hum = Number(evt.options.targetHumidity)
						if (!Number.isFinite(hum)) return
						client.command(climateEntity.id, { targetHumidity: Math.min(maxHum, Math.max(minHum, hum)) })
					},
				}
			}
		}
		return actions
	},

	createFeedbacks: (client: EsphomeWrapper): CompanionFeedbackDefinitions => {
		const feedbacks: CompanionFeedbackDefinitions = {}
		const climates = client.getEntities('climate')
		const actionClimates = climates.filter((c) => Boolean((c as unknown as ClimateEntity).supportsAction))
		const currentTempClimates = climates.filter((c) =>
			Boolean((c as unknown as ClimateEntity).supportsCurrentTemperature),
		)
		const twoPointClimates = climates.filter((c) =>
			Boolean((c as unknown as ClimateEntity).supportsTwoPointTargetTemperature),
		)
		const targetHumidityClimates = climates.filter((c) =>
			Boolean((c as unknown as ClimateEntity).supportsTargetHumidity),
		)
		const currentHumidityClimates = climates.filter((c) =>
			Boolean((c as unknown as ClimateEntity).supportsCurrentHumidity),
		)

		if (climates.length) {
			feedbacks[FeedbackId.ClimateTargetTemp] = {
				type: 'value',
				name: 'Climate target temperature',
				description: 'Outputs the current target temperature',
				options: [EntityPicker(climates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.targetTemperature === undefined) return 0
					return Number(Number(event.targetTemperature).toFixed(1))
				},
			}

			feedbacks[FeedbackId.ClimateTargetTempCompare] = {
				type: 'boolean',
				name: 'Change from climate target temperature',
				description: 'True when the climate target temperature matches the rule',
				options: [EntityPicker(climates), NumberComparitorPicker(), NumberValuePicker()],
				defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.targetTemperature === undefined) return false
					return compareNumber(feedback.options.value, feedback.options.comparitor, Number(event.targetTemperature))
				},
			}
		}

		if (actionClimates.length) {
			feedbacks[FeedbackId.ClimateAction] = {
				type: 'boolean',
				name: 'Change from climate action',
				description: 'True when the climate current action matches the selected action',
				options: [
					EntityPicker(actionClimates),
					{
						type: 'dropdown',
						label: 'Action',
						id: 'action',
						default: ClimateAction.OFF,
						choices: Object.entries(ClimateActionLabels).map(([id, label]) => ({ id: Number(id), label })),
					},
				],
				defaultStyle: {
					color: combineRgb(0, 0, 0),
					bgcolor: combineRgb(0, 255, 0),
				},
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event) return false
					return (event.action ?? ClimateAction.OFF) === feedback.options.action
				},
			}
		}

		if (currentTempClimates.length) {
			feedbacks[FeedbackId.ClimateCurrentTemp] = {
				type: 'value',
				name: 'Climate current temperature',
				description: 'Outputs the current measured temperature',
				options: [EntityPicker(currentTempClimates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.currentTemperature === undefined) return 0
					return Number(Number(event.currentTemperature).toFixed(1))
				},
			}

			feedbacks[FeedbackId.ClimateCurrentTempCompare] = {
				type: 'boolean',
				name: 'Change from climate current temperature',
				description: 'True when the climate current temperature matches the rule',
				options: [EntityPicker(currentTempClimates), NumberComparitorPicker(), NumberValuePicker()],
				defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.currentTemperature === undefined) return false
					return compareNumber(feedback.options.value, feedback.options.comparitor, Number(event.currentTemperature))
				},
			}
		}

		if (twoPointClimates.length) {
			feedbacks[FeedbackId.ClimateTargetTempLow] = {
				type: 'value',
				name: 'Climate target low temperature',
				description: 'Outputs the target low temperature for two-point thermostats',
				options: [EntityPicker(twoPointClimates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.targetTemperatureLow === undefined) return 0
					return Number(Number(event.targetTemperatureLow).toFixed(1))
				},
			}

			feedbacks[FeedbackId.ClimateTargetTempHigh] = {
				type: 'value',
				name: 'Climate target high temperature',
				description: 'Outputs the target high temperature for two-point thermostats',
				options: [EntityPicker(twoPointClimates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.targetTemperatureHigh === undefined) return 0
					return Number(Number(event.targetTemperatureHigh).toFixed(1))
				},
			}
		}

		if (targetHumidityClimates.length) {
			feedbacks[FeedbackId.ClimateTargetHumidity] = {
				type: 'value',
				name: 'Climate target humidity (%)',
				description: 'Outputs the target humidity percentage',
				options: [EntityPicker(targetHumidityClimates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.targetHumidity === undefined) return 0
					return Math.round(Number(event.targetHumidity))
				},
			}
		}

		if (currentHumidityClimates.length) {
			feedbacks[FeedbackId.ClimateCurrentHumidity] = {
				type: 'value',
				name: 'Climate current humidity (%)',
				description: 'Outputs the current measured humidity percentage',
				options: [EntityPicker(currentHumidityClimates)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.currentHumidity === undefined) return 0
					return Math.round(Number(event.currentHumidity))
				},
			}
		}

		for (const entity of climates) {
			const climateEntity = entity as unknown as ClimateEntity & { id: string }
			const labelPrefix = climateEntity.name || climateEntity.id
			const supportedModes =
				climateEntity.supportedModes && climateEntity.supportedModes.length
					? [...climateEntity.supportedModes]
					: AllClimateModes

			feedbacks[PrefixedFeedbackIds.ClimateMode + climateEntity.id] = {
				type: 'boolean',
				name: `${labelPrefix}: Change from climate mode`,
				description: 'True when the climate mode matches the rule',
				options: [ClimateModePicker(supportedModes)],
				defaultStyle: {
					color: combineRgb(0, 0, 0),
					bgcolor: combineRgb(0, 255, 0),
				},
				callback: (feedback): boolean => {
					const event = client.latest(climateEntity.id)
					if (!event) return false
					const currentMode = event.mode ?? ClimateMode.OFF
					return Number(currentMode) === Number(feedback.options.mode)
				},
			}

			const fanModes = climateEntity.supportedFanModes ?? []
			const customFanModes = climateEntity.supportedCustomFanModes ?? []
			if (fanModes.length > 0 || customFanModes.length > 0) {
				const choices = [
					...fanModes.map((m) => ({ id: `std:${m}`, label: ClimateFanModeLabels[m] ?? String(m) })),
					...customFanModes.map((m) => ({ id: `custom:${m}`, label: m })),
				]
				feedbacks[PrefixedFeedbackIds.ClimateFanMode + climateEntity.id] = {
					type: 'boolean',
					name: `${labelPrefix}: Change from fan mode`,
					description: 'True when the climate fan mode matches the selected mode',
					options: [
						{
							type: 'dropdown',
							label: 'Fan Mode',
							id: 'fanMode',
							default: choices[0].id,
							choices,
						},
					],
					defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
					callback: (feedback): boolean => {
						const event = client.latest(climateEntity.id)
						if (!event) return false
						const val = feedback.options.fanMode as string
						if (val.startsWith('custom:')) {
							return event.customFanMode === val.slice(7)
						}
						if (val.startsWith('std:')) {
							// Proto3 omits enum 0 (ON) on the wire; guard against customFanMode so custom modes don't falsely match std:0.
							return !event.customFanMode && Number(event.fanMode ?? 0) === Number(val.slice(4))
						}
						return false
					},
				}
			}

			const presets = climateEntity.supportedPresets ?? []
			const customPresets = climateEntity.supportedCustomPresets ?? []
			if (presets.length > 0 || customPresets.length > 0) {
				const choices = [
					...presets.map((p) => ({ id: `std:${p}`, label: ClimatePresetLabels[p] ?? String(p) })),
					...customPresets.map((p) => ({ id: `custom:${p}`, label: p })),
				]
				feedbacks[PrefixedFeedbackIds.ClimatePreset + climateEntity.id] = {
					type: 'boolean',
					name: `${labelPrefix}: Change from preset`,
					description: 'True when the climate preset matches the selected preset',
					options: [
						{
							type: 'dropdown',
							label: 'Preset',
							id: 'preset',
							default: choices[0].id,
							choices,
						},
					],
					defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
					callback: (feedback): boolean => {
						const event = client.latest(climateEntity.id)
						if (!event) return false
						const val = feedback.options.preset as string
						if (val.startsWith('custom:')) {
							return event.customPreset === val.slice(7)
						}
						if (val.startsWith('std:')) {
							// Proto3 omits enum 0 (NONE) on the wire; guard against customPreset so custom presets don't falsely match std:0.
							return !event.customPreset && Number(event.preset ?? 0) === Number(val.slice(4))
						}
						return false
					},
				}
			}

			const swingModes = climateEntity.supportedSwingModes ?? []
			if (swingModes.length > 0) {
				feedbacks[PrefixedFeedbackIds.ClimateSwingMode + climateEntity.id] = {
					type: 'boolean',
					name: `${labelPrefix}: Change from swing mode`,
					description: 'True when the climate swing mode matches the selected mode',
					options: [
						{
							type: 'dropdown',
							label: 'Swing Mode',
							id: 'swingMode',
							default: swingModes[0],
							choices: swingModes.map((s) => ({ id: s, label: ClimateSwingModeLabels[s] ?? String(s) })),
						},
					],
					defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
					callback: (feedback): boolean => {
						const event = client.latest(climateEntity.id)
						if (!event) return false
						// Proto3 omits enum 0 (OFF) on the wire.
						return Number(event.swingMode ?? 0) === Number(feedback.options.swingMode)
					},
				}
			}
		}

		return feedbacks
	},

	createPresets: (client: EsphomeWrapper): AdapterPresets => {
		const presets: AdapterPresets['presets'] = {}
		const ids: string[] = []
		const modeIcons: Record<number, string> = {
			[ClimateMode.OFF]: 'power',
			[ClimateMode.HEAT_COOL]: 'thermostat',
			[ClimateMode.COOL]: 'snowflake',
			[ClimateMode.HEAT]: 'fire',
			[ClimateMode.FAN_ONLY]: 'fan',
			[ClimateMode.DRY]: 'water-percent',
			[ClimateMode.AUTO]: 'thermostat',
		}
		const modeColors: Record<number, number> = {
			[ClimateMode.COOL]: combineRgb(0, 120, 255),
			[ClimateMode.HEAT]: combineRgb(230, 90, 0),
			[ClimateMode.FAN_ONLY]: combineRgb(0, 255, 0),
			[ClimateMode.DRY]: combineRgb(255, 191, 0),
		}

		for (const entity of client.getEntities('climate')) {
			const climateEntity = entity as unknown as ClimateEntity & { id: string }
			const entityLabel = climateEntity.name || climateEntity.id
			const varId = entityVariableId(climateEntity.id)

			// ================================================================
			// Thermostat Status Display Preset
			// ================================================================
			const localVariables: NonNullable<LayeredPreset['localVariables']> = []
			let targetText: string
			if (climateEntity.supportsTwoPointTargetTemperature) {
				localVariables.push(
					{
						variableType: 'feedback',
						variableName: 'climate_target_low',
						feedbackId: FeedbackId.ClimateTargetTempLow,
						options: { entity_id: climateEntity.id },
					},
					{
						variableType: 'feedback',
						variableName: 'climate_target_high',
						feedbackId: FeedbackId.ClimateTargetTempHigh,
						options: { entity_id: climateEntity.id },
					},
				)
				targetText = '$(local:climate_target_low)° ↔ $(local:climate_target_high)°'
			} else {
				localVariables.push({
					variableType: 'feedback',
					variableName: 'climate_target_temp',
					feedbackId: FeedbackId.ClimateTargetTemp,
					options: { entity_id: climateEntity.id },
				})
				targetText = 'Set: $(local:climate_target_temp)°'
			}

			let humText = ''
			if (climateEntity.supportsCurrentHumidity) {
				localVariables.push({
					variableType: 'feedback',
					variableName: 'climate_current_humidity',
					feedbackId: FeedbackId.ClimateCurrentHumidity,
					options: { entity_id: climateEntity.id },
				})
				humText = '$(local:climate_current_humidity)%'
			}

			const currentParts: string[] = []
			if (climateEntity.supportsCurrentTemperature) {
				localVariables.push({
					variableType: 'feedback',
					variableName: 'climate_current_temp',
					feedbackId: FeedbackId.ClimateCurrentTemp,
					options: { entity_id: climateEntity.id },
				})
				currentParts.push('$(local:climate_current_temp)°')
			}
			if (humText) {
				currentParts.push(humText)
			}

			const statusLines = [entityLabel]
			if (currentParts.length > 0) {
				statusLines.push(currentParts.join(' · '))
			}
			statusLines.push(targetText)
			const statusText = statusLines.join('\n')

			const statusFeedbacks: LayeredFeedback[] = []
			if (climateEntity.supportsAction) {
				statusFeedbacks.push(
					makeLayeredFeedback({
						feedbackId: FeedbackId.ClimateAction,
						options: { entity_id: climateEntity.id, action: ClimateAction.HEATING },
						bgcolor: combineRgb(230, 90, 0),
						icon: 'fire',
					}),
					makeLayeredFeedback({
						feedbackId: FeedbackId.ClimateAction,
						options: { entity_id: climateEntity.id, action: ClimateAction.COOLING },
						bgcolor: combineRgb(0, 120, 255),
						icon: 'snowflake',
					}),
					makeLayeredFeedback({
						feedbackId: FeedbackId.ClimateAction,
						options: { entity_id: climateEntity.id, action: ClimateAction.DRYING },
						bgcolor: combineRgb(255, 191, 0),
						icon: 'water-percent',
					}),
					makeLayeredFeedback({
						feedbackId: FeedbackId.ClimateAction,
						options: { entity_id: climateEntity.id, action: ClimateAction.FAN },
						bgcolor: combineRgb(0, 255, 0),
						icon: 'fan',
					}),
				)
			}

			const stepTemp = Number((climateEntity.visualTargetTemperatureStep ?? 0.5).toFixed(2)) || 0.5
			const statusId = `preset_${varId}_status`
			const statusSteps: LayeredPreset['steps'] = climateEntity.supportsTwoPointTargetTemperature
				? [
						{
							name: 'Adjust Low',
							down: [],
							up: [],
							rotate_left: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'low', delta: -stepTemp },
								},
							],
							rotate_right: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'low', delta: stepTemp },
								},
							],
						},
						{
							name: 'Adjust High',
							down: [],
							up: [],
							rotate_left: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'high', delta: -stepTemp },
								},
							],
							rotate_right: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'high', delta: stepTemp },
								},
							],
						},
					]
				: !climateEntity.requiresTwoPointTargetTemperature
					? [
							{
								down: [],
								up: [],
								rotate_left: [
									{
										actionId: PrefixedActionIds.ClimateTargetTempStep + climateEntity.id,
										options: { delta: -stepTemp },
									},
								],
								rotate_right: [
									{
										actionId: PrefixedActionIds.ClimateTargetTempStep + climateEntity.id,
										options: { delta: stepTemp },
									},
								],
							},
						]
					: []

			const twoPointStatusFeedbacks: LayeredFeedback[] = climateEntity.supportsTwoPointTargetTemperature
				? [
						{
							feedbackId: 'internal:buttonCurrentStep',
							options: { step: 1 },
							styleOverrides: [
								{
									elementId: 'label',
									elementProperty: 'text',
									override: [
										...statusLines.slice(0, -1),
										'▸$(local:climate_target_low)° ↔ $(local:climate_target_high)°',
									].join('\n'),
								},
							],
						},
						{
							feedbackId: 'internal:buttonCurrentStep',
							options: { step: 2 },
							styleOverrides: [
								{
									elementId: 'label',
									elementProperty: 'text',
									override: [
										...statusLines.slice(0, -1),
										'$(local:climate_target_low)° ↔ ▸$(local:climate_target_high)°',
									].join('\n'),
								},
							],
						},
					]
				: []

			presets[statusId] = makeLayeredIconPreset({
				name: `${entityLabel} Status`,
				text: statusText,
				icon: 'thermostat',
				...(statusSteps.length > 0 ? { steps: statusSteps } : {}),
				feedbacks: [...statusFeedbacks, ...twoPointStatusFeedbacks],
				localVariables,
			})
			ids.push(statusId)

			if (climateEntity.supportsTwoPointTargetTemperature) {
				const lowId = `preset_${varId}_target_low`
				presets[lowId] = makeLayeredIconPreset({
					name: `${entityLabel} Target Low`,
					text: `${entityLabel}\nLow: $(local:climate_target_low)°`,
					icon: 'thermostat',
					steps: [
						{
							down: [],
							up: [],
							rotate_left: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'low', delta: -stepTemp },
								},
							],
							rotate_right: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'low', delta: stepTemp },
								},
							],
						},
					],
					feedbacks: statusFeedbacks,
					localVariables: [
						{
							variableType: 'feedback',
							variableName: 'climate_target_low',
							feedbackId: FeedbackId.ClimateTargetTempLow,
							options: { entity_id: climateEntity.id },
						},
					],
				})

				const highId = `preset_${varId}_target_high`
				presets[highId] = makeLayeredIconPreset({
					name: `${entityLabel} Target High`,
					text: `${entityLabel}\nHigh: $(local:climate_target_high)°`,
					icon: 'thermostat',
					steps: [
						{
							down: [],
							up: [],
							rotate_left: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'high', delta: -stepTemp },
								},
							],
							rotate_right: [
								{
									actionId: PrefixedActionIds.ClimateTargetTempRangeStep + climateEntity.id,
									options: { target: 'high', delta: stepTemp },
								},
							],
						},
					],
					feedbacks: statusFeedbacks,
					localVariables: [
						{
							variableType: 'feedback',
							variableName: 'climate_target_high',
							feedbackId: FeedbackId.ClimateTargetTempHigh,
							options: { entity_id: climateEntity.id },
						},
					],
				})

				ids.push(lowId, highId)
			}

			// ================================================================
			// Mode Presets
			// ================================================================
			const modes =
				climateEntity.supportedModes && climateEntity.supportedModes.length
					? [...climateEntity.supportedModes]
					: [ClimateMode.OFF]
			for (const mode of modes) {
				const label = ClimateModeLabels[mode] ?? String(mode)
				const icon = modeIcons[mode] ?? 'thermostat'
				const id = `preset_${varId}_mode_${mode}`
				presets[id] = makeLayeredIconPreset({
					name: `${entityLabel}: ${label}`,
					text: `${entityLabel}\n${label}`,
					icon,
					steps: [
						{ down: [{ actionId: PrefixedActionIds.ClimateMode + climateEntity.id, options: { mode } }], up: [] },
					],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: PrefixedFeedbackIds.ClimateMode + climateEntity.id,
							options: { mode },
							bgcolor: modeColors[mode] ?? combineRgb(0, 255, 0),
							icon,
						}),
					],
				})
				ids.push(id)
			}

			// ================================================================
			// Fan Mode Presets
			// ================================================================
			const fanModes = [
				...(climateEntity.supportedFanModes ?? []).map((m) => ({
					id: `std:${m}`,
					label: ClimateFanModeLabels[m] ?? String(m),
				})),
				...(climateEntity.supportedCustomFanModes ?? []).map((m) => ({ id: `custom:${m}`, label: m })),
			]
			for (const fm of fanModes) {
				const safeId = fm.id.replace(/[^a-zA-Z0-9_]/g, '_')
				const id = `preset_${varId}_fan_${safeId}`
				presets[id] = makeLayeredIconPreset({
					name: `${entityLabel} Fan: ${fm.label}`,
					text: `${entityLabel}\n${fm.label}`,
					icon: 'fan',
					steps: [
						{
							down: [{ actionId: PrefixedActionIds.ClimateFanMode + climateEntity.id, options: { fanMode: fm.id } }],
							up: [],
						},
					],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: PrefixedFeedbackIds.ClimateFanMode + climateEntity.id,
							options: { fanMode: fm.id },
							bgcolor: combineRgb(0, 255, 0),
							icon: 'fan',
						}),
					],
				})
				ids.push(id)
			}

			// ================================================================
			// Preset Mode Presets
			// ================================================================
			const climatePresets = [
				...(climateEntity.supportedPresets ?? []).map((p) => ({
					id: `std:${p}`,
					label: ClimatePresetLabels[p] ?? String(p),
				})),
				...(climateEntity.supportedCustomPresets ?? []).map((p) => ({ id: `custom:${p}`, label: p })),
			]
			for (const cp of climatePresets) {
				const safeId = cp.id.replace(/[^a-zA-Z0-9_]/g, '_')
				const id = `preset_${varId}_preset_${safeId}`
				presets[id] = makeLayeredIconPreset({
					name: `${entityLabel} Preset: ${cp.label}`,
					text: `${entityLabel}\n${cp.label}`,
					icon: 'thermostat',
					steps: [
						{
							down: [{ actionId: PrefixedActionIds.ClimatePreset + climateEntity.id, options: { preset: cp.id } }],
							up: [],
						},
					],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: PrefixedFeedbackIds.ClimatePreset + climateEntity.id,
							options: { preset: cp.id },
							bgcolor: combineRgb(0, 255, 0),
							icon: 'thermostat',
						}),
					],
				})
				ids.push(id)
			}

			// ================================================================
			// Swing Mode Presets
			// ================================================================
			for (const swingMode of climateEntity.supportedSwingModes ?? []) {
				const swingLabel = ClimateSwingModeLabels[swingMode] ?? String(swingMode)
				const id = `preset_${varId}_swing_${swingMode}`
				presets[id] = makeLayeredIconPreset({
					name: `${entityLabel} Swing: ${swingLabel}`,
					text: `${entityLabel}\n${swingLabel}`,
					icon: 'arrow-oscillating',
					steps: [
						{
							down: [{ actionId: PrefixedActionIds.ClimateSwingMode + climateEntity.id, options: { swingMode } }],
							up: [],
						},
					],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: PrefixedFeedbackIds.ClimateSwingMode + climateEntity.id,
							options: { swingMode },
							bgcolor: combineRgb(0, 255, 0),
							icon: 'arrow-oscillating',
						}),
					],
				})
				ids.push(id)
			}
		}
		return { sections: makePresetSection('climate', 'Climate', ids), presets }
	},
}
