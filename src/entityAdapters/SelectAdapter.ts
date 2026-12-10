import { CompanionActionDefinitions, CompanionFeedbackDefinitions, combineRgb } from '@companion-module/base'
import { SelectEntity } from 'esphome-client'
import { EsphomeWrapper } from '../esphomeWrapper.js'
import { AdapterPresets, EntityAdapter, makePresetSection, makeSimplePreset } from './base.js'
import { PrefixedActionIds, PrefixedFeedbackIds, entityVariableId } from '../util.js'

export const SelectAdapter: EntityAdapter<SelectEntity> = {
	entityType: 'select',

	is: (instance: unknown): instance is SelectEntity => {
		return typeof instance === 'object' && instance !== null && (instance as any).type === 'select'
	},

	createVariables: (entity) => ({
		[entityVariableId(entity.id)]: { name: entity.name || entity.id },
	}),

	getVariableValues: (entity, event) => {
		if (typeof event.state === 'string' || typeof event.state === 'number' || typeof event.state === 'boolean') {
			return { [entityVariableId(entity.id)]: String(event.state) }
		}
		return {}
	},

	getFeedbackIds: (entityId: string): string[] => [`${PrefixedFeedbackIds.SelectState}${entityId}`],

	createActions: (client: EsphomeWrapper): CompanionActionDefinitions => {
		const actions: CompanionActionDefinitions = {}
		const selects = client.getEntities('select')
		for (const entity of selects) {
			const selectEntity = entity as unknown as SelectEntity & { id: string }
			const options = selectEntity.options ?? []
			const optionChoices = options.map((o) => ({ id: o, label: o }))

			actions[PrefixedActionIds.SelectState + selectEntity.id] = {
				name: `${selectEntity.name || selectEntity.id}: Set select state`,
				options: [
					{
						type: 'dropdown',
						label: 'State',
						id: 'state',
						default: options[0] ?? '',
						choices: optionChoices,
					},
				],
				callback: (evt): void => {
					client.command(selectEntity.id, { state: evt.options.state })
				},
			}

			if (options.length > 0) {
				actions[PrefixedActionIds.SelectCycle + selectEntity.id] = {
					name: `${selectEntity.name || selectEntity.id}: Cycle select option`,
					options: [
						{
							type: 'dropdown',
							label: 'Direction',
							id: 'direction',
							default: 'next',
							choices: [
								{ id: 'next', label: 'Next' },
								{ id: 'prev', label: 'Previous' },
							],
						},
						{
							type: 'checkbox',
							label: 'Wrap around',
							id: 'wrap',
							default: true,
						},
					],
					callback: (evt): void => {
						const latest = client.latest(selectEntity.id)
						const currentIdx = typeof latest?.state === 'string' ? options.indexOf(latest.state) : -1
						const isPrev = evt.options.direction === 'prev'
						const wrap = Boolean(evt.options.wrap)
						let nextIdx: number
						if (currentIdx === -1) {
							nextIdx = isPrev ? options.length - 1 : 0
						} else if (isPrev) {
							nextIdx = wrap ? (currentIdx - 1 + options.length) % options.length : Math.max(0, currentIdx - 1)
						} else {
							nextIdx = wrap ? (currentIdx + 1) % options.length : Math.min(options.length - 1, currentIdx + 1)
						}
						client.command(selectEntity.id, { state: options[nextIdx] })
					},
				}
			}
		}
		return actions
	},

	createFeedbacks: (client: EsphomeWrapper): CompanionFeedbackDefinitions => {
		const feedbacks: CompanionFeedbackDefinitions = {}
		const selects = client.getEntities('select')
		for (const entity of selects) {
			const selectEntity = entity as unknown as SelectEntity & { id: string }
			const options = selectEntity.options ?? []
			const optionChoices = options.map((o) => ({ id: o, label: o }))

			feedbacks[PrefixedFeedbackIds.SelectState + selectEntity.id] = {
				type: 'boolean',
				name: `${selectEntity.name || selectEntity.id}: Change from select state`,
				description: 'True when the select state matches the rule',
				options: [
					{
						type: 'dropdown',
						label: 'State',
						id: 'state',
						default: options[0] ?? '',
						choices: optionChoices,
					},
				],
				defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
				callback: (feedback): boolean => {
					const event = client.latest(selectEntity.id)
					if (!event) return false
					return event.state === feedback.options.state
				},
			}
		}
		return feedbacks
	},

	createPresets: (client: EsphomeWrapper, connLabel: string): AdapterPresets => {
		const presets: AdapterPresets['presets'] = {}
		const ids: string[] = []
		for (const entity of client.getEntities('select')) {
			const options = (entity as unknown as SelectEntity).options ?? []
			const varId = entityVariableId(entity.id)
			const label = entity.name || entity.id
			if (options.length > 0) {
				const cycleId = `preset_${varId}_cycle`
				presets[cycleId] = makeSimplePreset(label, `${label}\n$(${connLabel}:${varId})`, [
					{
						down: [{ actionId: PrefixedActionIds.SelectCycle + entity.id, options: { direction: 'next', wrap: true } }],
						up: [],
						rotate_left: [
							{ actionId: PrefixedActionIds.SelectCycle + entity.id, options: { direction: 'prev', wrap: true } },
						],
						rotate_right: [
							{ actionId: PrefixedActionIds.SelectCycle + entity.id, options: { direction: 'next', wrap: true } },
						],
					},
				])
				ids.push(cycleId)
			}
			for (const option of options) {
				const safeOpt = option.replace(/[^a-zA-Z0-9_]/g, '_')
				const id = `preset_${varId}_${safeOpt}`
				presets[id] = makeSimplePreset(
					`${entity.name || entity.id}: ${option}`,
					`${entity.name || entity.id}\n${option}`,
					[{ down: [{ actionId: PrefixedActionIds.SelectState + entity.id, options: { state: option } }], up: [] }],
					[
						{
							feedbackId: PrefixedFeedbackIds.SelectState + entity.id,
							options: { state: option },
							style: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
						},
					],
				)
				ids.push(id)
			}
		}
		return { sections: makePresetSection('selects', 'Selects', ids), presets }
	},
}
