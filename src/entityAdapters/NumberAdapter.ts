import { CompanionActionDefinitions, CompanionFeedbackDefinitions, combineRgb } from '@companion-module/base'
import { NumberEntity } from 'esphome-client'
import { EsphomeWrapper } from '../esphomeWrapper.js'
import { AdapterPresets, EntityAdapter, makePresetSection, makeSimplePreset } from './base.js'
import { PrefixedActionIds, FeedbackId, entityVariableId } from '../util.js'
import { EntityPicker, NumberComparitorPicker, NumberValuePicker, compareNumber } from '../choices.js'

function roundToStep(value: number, step: number): number {
	if (!Number.isFinite(step) || step <= 0 || Number.isInteger(step)) {
		return value
	}
	const decimals = (step.toString().split('.')[1] ?? '').length
	return decimals > 0 ? Number(value.toFixed(decimals)) : value
}

export const NumberAdapter: EntityAdapter<NumberEntity> = {
	entityType: 'number',

	is: (instance: unknown): instance is NumberEntity => {
		return typeof instance === 'object' && instance !== null && (instance as any).type === 'number'
	},

	createVariables: (entity) => ({
		[entityVariableId(entity.id)]: { name: entity.name || entity.id },
	}),

	getVariableValues: (entity, event) => {
		if (event.state === undefined) return {}
		const num = Number(event.state)
		return Number.isFinite(num) ? { [entityVariableId(entity.id)]: num } : {}
	},

	getFeedbackIds: (): string[] => [FeedbackId.NumberState, FeedbackId.NumberValue],

	createActions: (client: EsphomeWrapper): CompanionActionDefinitions => {
		const actions: CompanionActionDefinitions = {}
		const numbers = client.getEntities('number')
		for (const entity of numbers) {
			const numberEntity = entity as unknown as NumberEntity & { id: string }
			const step = numberEntity.step ?? 1
			const minValue = numberEntity.minValue ?? 0
			const maxValue = numberEntity.maxValue ?? 100
			const label = numberEntity.name || numberEntity.id

			actions[PrefixedActionIds.NumberState + numberEntity.id] = {
				name: `${label}: Set number state`,
				options: [
					{
						type: 'number',
						label: 'Value',
						id: 'value',
						default: minValue,
						min: minValue,
						max: maxValue,
						step,
						range: true,
					},
				],
				callback: (evt): void => {
					const val = Number(evt.options.value)
					if (!Number.isFinite(val)) return
					client.command(numberEntity.id, { state: Math.min(maxValue, Math.max(minValue, val)) })
				},
			}

			actions[PrefixedActionIds.NumberStep + numberEntity.id] = {
				name: `${label}: Adjust number (step)`,
				options: [
					{
						type: 'number',
						label: 'Change (+/-)',
						id: 'delta',
						default: step,
						min: -(maxValue - minValue),
						max: maxValue - minValue,
						step,
					},
				],
				callback: (evt): void => {
					const latest = client.latest(numberEntity.id)
					const rawCurrent = Number(latest?.state)
					const current = latest?.state !== undefined && Number.isFinite(rawCurrent) ? rawCurrent : minValue
					const delta = Number(evt.options.delta ?? 0)
					if (!Number.isFinite(delta)) return
					const next = roundToStep(Math.min(maxValue, Math.max(minValue, current + delta)), step)
					client.command(numberEntity.id, { state: next })
				},
			}
		}
		return actions
	},

	createFeedbacks: (client: EsphomeWrapper): CompanionFeedbackDefinitions => {
		const feedbacks: CompanionFeedbackDefinitions = {}
		const numbers = client.getEntities('number')
		if (numbers.length) {
			feedbacks[FeedbackId.NumberState] = {
				type: 'boolean',
				name: 'Change from number state',
				description: 'True when the number state matches the rule',
				options: [EntityPicker(numbers), NumberComparitorPicker(), NumberValuePicker()],
				defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.state === undefined) return false
					return compareNumber(feedback.options.value, feedback.options.comparitor, Number(event.state))
				},
			}

			feedbacks[FeedbackId.NumberValue] = {
				type: 'value',
				name: 'Number value',
				description: 'Outputs the current numeric value of the number entity',
				options: [EntityPicker(numbers)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.state === undefined) return 0
					const num = Number(event.state)
					return Number.isNaN(num) ? 0 : num
				},
			}
		}
		return feedbacks
	},

	createPresets: (client: EsphomeWrapper, connLabel: string): AdapterPresets => {
		const presets: AdapterPresets['presets'] = {}
		const ids: string[] = []
		for (const entity of client.getEntities('number')) {
			const numberEntity = entity as unknown as NumberEntity & { id: string }
			const varId = entityVariableId(numberEntity.id)
			const label = numberEntity.name || numberEntity.id
			const unit = numberEntity.unitOfMeasurement ? ` ${numberEntity.unitOfMeasurement}` : ''
			const step = numberEntity.step ?? 1
			const id = `preset_${varId}_display`
			presets[id] = makeSimplePreset(label, `${label}\n$(${connLabel}:${varId})${unit}`, [
				{
					down: [],
					up: [],
					rotate_left: [{ actionId: PrefixedActionIds.NumberStep + numberEntity.id, options: { delta: -step } }],
					rotate_right: [{ actionId: PrefixedActionIds.NumberStep + numberEntity.id, options: { delta: step } }],
				},
			])
			ids.push(id)
		}
		return { sections: makePresetSection('numbers', 'Numbers', ids), presets }
	},
}
