import { CompanionActionDefinitions, CompanionFeedbackDefinitions, combineRgb } from '@companion-module/base'
import { CoverEntity, CoverOperation } from 'esphome-client'
import { EsphomeWrapper } from '../esphomeWrapper.js'
import { AdapterPresets, EntityAdapter, makeLayeredFeedback, makeLayeredIconPreset, makePresetSection } from './base.js'
import { ActionId, PrefixedActionIds, FeedbackId, entityVariableId, floatToPercent, percentToFloat } from '../util.js'
import { EntityPicker, NumberComparitorPicker, NumberValuePicker, compareNumber } from '../choices.js'

const COVER_OPERATION_LABELS: Record<number, string> = {
	[CoverOperation.IDLE]: 'Idle',
	[CoverOperation.IS_OPENING]: 'Opening',
	[CoverOperation.IS_CLOSING]: 'Closing',
}

function isCoverOpen(event: Record<string, unknown>): boolean {
	return event.position !== undefined ? Number(event.position) > 0 : Boolean(event.isOpen)
}

function clamp01(v: unknown): number {
	return Math.min(1, Math.max(0, Number(v ?? 0)))
}

const COVER_DEVICE_CLASS_ICONS: Record<string, { open: string; close: string }> = {
	awning: { open: 'awning', close: 'awning-outline' },
	curtain: { open: 'curtains', close: 'curtains-closed' },
	door: { open: 'door-open', close: 'door-closed' },
	garage: { open: 'garage-open', close: 'garage' },
	gate: { open: 'gate-open', close: 'gate' },
	shade: { open: 'roller-shade', close: 'roller-shade-closed' },
	shutter: { open: 'window-shutter-open', close: 'window-shutter' },
	window: { open: 'window-open', close: 'window-closed' },
}

export const CoverAdapter: EntityAdapter<CoverEntity> = {
	entityType: 'cover',

	is: (instance: unknown): instance is CoverEntity => {
		return typeof instance === 'object' && instance !== null && (instance as any).type === 'cover'
	},

	createVariables: (entity) => {
		const varId = entityVariableId(entity.id)
		const label = entity.name || entity.id
		const defs: Record<string, { name: string }> = {
			[varId]: { name: label },
			[`${varId}_open`]: { name: `${label} Open` },
			[`${varId}_operation`]: { name: `${label} Operation` },
		}
		if (entity.supportsPosition) {
			defs[`${varId}_position`] = { name: `${label} Position (%)` }
		}
		if (entity.supportsTilt) {
			defs[`${varId}_tilt`] = { name: `${label} Tilt (%)` }
		}
		return defs
	},

	getVariableValues: (entity, event) => {
		const varId = entityVariableId(entity.id)
		const op = Number(event.currentOperation ?? CoverOperation.IDLE)
		const values: Record<string, boolean | number | string> = {
			[`${varId}_open`]: isCoverOpen(event),
			[`${varId}_operation`]: COVER_OPERATION_LABELS[op] ?? String(op),
		}
		if (event.position !== undefined && Number.isFinite(Number(event.position))) {
			values[varId] = Number(event.position)
			if (entity.supportsPosition) {
				values[`${varId}_position`] = floatToPercent(event.position)
			}
		}
		if (entity.supportsTilt && event.tilt !== undefined && Number.isFinite(Number(event.tilt))) {
			values[`${varId}_tilt`] = floatToPercent(event.tilt)
		}
		return values
	},

	getFeedbackIds: (): string[] => [
		FeedbackId.CoverOpen,
		FeedbackId.CoverPosition,
		FeedbackId.CoverPositionCompare,
		FeedbackId.CoverTilt,
		FeedbackId.CoverOperation,
	],

	createActions: (client: EsphomeWrapper): CompanionActionDefinitions => {
		const actions: CompanionActionDefinitions = {}
		const covers = client.getEntities('cover')
		const positionCovers = covers.filter((c) => Boolean((c as unknown as CoverEntity).supportsPosition))
		const stopCovers = covers.filter((c) => Boolean((c as unknown as CoverEntity).supportsStop))
		const tiltCovers = covers.filter((c) => Boolean((c as unknown as CoverEntity).supportsTilt))

		for (const coverEntity of positionCovers) {
			actions[PrefixedActionIds.CoverPosition + coverEntity.id] = {
				name: `${coverEntity.name || coverEntity.id}: Set cover position`,
				options: [
					{
						type: 'number',
						label: 'Position (0=Closed, 1=Open)',
						id: 'value',
						default: 0,
						min: 0,
						max: 1,
						step: 0.01,
						range: true,
					},
				],
				callback: (evt): void => {
					client.command(coverEntity.id, { position: clamp01(evt.options.value) })
				},
			}
		}

		if (covers.length) {
			actions[ActionId.CoverState] = {
				name: 'Set cover state (Open/Close/Toggle)',
				options: [
					EntityPicker(covers),
					{
						type: 'dropdown',
						label: 'Action',
						id: 'state',
						default: 'toggle',
						choices: [
							{ id: 'open', label: 'Open' },
							{ id: 'close', label: 'Close' },
							{ id: 'toggle', label: 'Toggle (Stop if moving)' },
						],
					},
				],
				callback: (evt): void => {
					const entityId = evt.options.entity_id as string
					const state = evt.options.state
					if (state === 'open') {
						client.command(entityId, { position: 1 })
						return
					}
					if (state === 'close') {
						client.command(entityId, { position: 0 })
						return
					}
					const entity = covers.find((c) => c.id === entityId) as unknown as CoverEntity | undefined
					const latest = client.latest(entityId)
					const op = Number(latest?.currentOperation ?? CoverOperation.IDLE)
					if (entity?.supportsStop && (op === CoverOperation.IS_OPENING || op === CoverOperation.IS_CLOSING)) {
						client.command(entityId, { stop: true })
						return
					}
					const open = latest ? isCoverOpen(latest) : false
					client.command(entityId, { position: open ? 0 : 1 })
				},
			}
		}

		if (positionCovers.length) {
			actions[ActionId.CoverPositionStep] = {
				name: 'Adjust cover position (step %)',
				options: [
					EntityPicker(positionCovers),
					{
						type: 'number',
						label: 'Position Change (%)',
						id: 'delta',
						default: 10,
						min: -100,
						max: 100,
						step: 1,
					},
				],
				callback: (evt): void => {
					const entityId = evt.options.entity_id as string
					const latest = client.latest(entityId)
					const currentPct = latest?.position !== undefined ? floatToPercent(latest.position) : 0
					const nextPct = Math.min(100, Math.max(0, currentPct + Number(evt.options.delta ?? 0)))
					client.command(entityId, { position: percentToFloat(nextPct) })
				},
			}
		}

		if (stopCovers.length) {
			actions[ActionId.CoverStop] = {
				name: 'Stop cover',
				options: [EntityPicker(stopCovers)],
				callback: (evt): void => {
					client.command(evt.options.entity_id as string, { stop: true })
				},
			}
		}

		if (tiltCovers.length) {
			actions[ActionId.CoverTilt] = {
				name: 'Set cover tilt',
				options: [
					EntityPicker(tiltCovers),
					{
						type: 'number',
						label: 'Tilt (0=Closed, 1=Open)',
						id: 'tilt',
						default: 0,
						min: 0,
						max: 1,
						step: 0.01,
						range: true,
					},
				],
				callback: (evt): void => {
					client.command(evt.options.entity_id as string, { tilt: clamp01(evt.options.tilt) })
				},
			}
		}

		return actions
	},

	createFeedbacks: (client: EsphomeWrapper): CompanionFeedbackDefinitions => {
		const feedbacks: CompanionFeedbackDefinitions = {}
		const covers = client.getEntities('cover')
		const positionCovers = covers.filter((c) => Boolean((c as unknown as CoverEntity).supportsPosition))
		if (covers.length) {
			feedbacks[FeedbackId.CoverOpen] = {
				type: 'boolean',
				name: 'Change from cover open',
				description: 'True when the cover open state matches the rule',
				options: [
					EntityPicker(covers),
					{
						type: 'checkbox',
						label: 'Open',
						id: 'open',
						default: true,
					},
				],
				defaultStyle: {
					color: combineRgb(0, 0, 0),
					bgcolor: combineRgb(0, 255, 0),
				},
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event) return false
					return isCoverOpen(event) === Boolean(feedback.options.open)
				},
			}

			feedbacks[FeedbackId.CoverOperation] = {
				type: 'boolean',
				name: 'Change from cover operation',
				description: 'True when the cover current operation matches the selected state',
				options: [
					EntityPicker(covers),
					{
						type: 'dropdown',
						label: 'Operation',
						id: 'operation',
						default: CoverOperation.IDLE,
						choices: [
							{ id: CoverOperation.IDLE, label: 'Idle' },
							{ id: CoverOperation.IS_OPENING, label: 'Opening' },
							{ id: CoverOperation.IS_CLOSING, label: 'Closing' },
						],
					},
				],
				defaultStyle: {
					color: combineRgb(0, 0, 0),
					bgcolor: combineRgb(0, 255, 0),
				},
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event) return false
					return (event.currentOperation ?? CoverOperation.IDLE) === feedback.options.operation
				},
			}
		}
		if (positionCovers.length) {
			feedbacks[FeedbackId.CoverPosition] = {
				type: 'value',
				name: 'Cover position (%)',
				description: 'Outputs the current cover position percentage (0-100)',
				options: [EntityPicker(positionCovers)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event) return 0
					return floatToPercent(event.position)
				},
			}

			feedbacks[FeedbackId.CoverPositionCompare] = {
				type: 'boolean',
				name: 'Change from cover position (%)',
				description: 'True when the cover position percentage (0-100) matches the rule',
				options: [EntityPicker(positionCovers), NumberComparitorPicker(), NumberValuePicker()],
				defaultStyle: { color: combineRgb(0, 0, 0), bgcolor: combineRgb(0, 255, 0) },
				callback: (feedback): boolean => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.position === undefined) return false
					const pct = floatToPercent(event.position)
					return compareNumber(feedback.options.value, feedback.options.comparitor, pct)
				},
			}
		}
		const tiltCovers = covers.filter((c) => Boolean((c as unknown as CoverEntity).supportsTilt))
		if (tiltCovers.length) {
			feedbacks[FeedbackId.CoverTilt] = {
				type: 'value',
				name: 'Cover tilt (%)',
				description: 'Outputs the current cover tilt percentage (0-100)',
				options: [EntityPicker(tiltCovers)],
				callback: (feedback): number => {
					const event = client.latest(feedback.options.entity_id as string)
					if (!event || event.tilt === undefined) return 0
					return floatToPercent(event.tilt)
				},
			}
		}
		return feedbacks
	},

	createPresets: (client: EsphomeWrapper): AdapterPresets => {
		const presets: AdapterPresets['presets'] = {}
		const ids: string[] = []
		for (const entity of client.getEntities('cover')) {
			const coverEntity = entity as unknown as CoverEntity & { id: string }
			const label = coverEntity.name || coverEntity.id
			const varId = entityVariableId(coverEntity.id)

			const { open: openIcon, close: closeIcon } = (coverEntity.deviceClass &&
				COVER_DEVICE_CLASS_ICONS[coverEntity.deviceClass]) || {
				open: 'blinds-open',
				close: 'blinds',
			}

			const openId = `preset_${varId}_open`
			presets[openId] = makeLayeredIconPreset({
				name: `${label} Open`,
				text: `${label}\nOpen`,
				icon: openIcon,
				steps: [
					{ down: [{ actionId: ActionId.CoverState, options: { entity_id: coverEntity.id, state: 'open' } }], up: [] },
				],
				feedbacks: [
					makeLayeredFeedback({
						feedbackId: FeedbackId.CoverOpen,
						options: { entity_id: coverEntity.id, open: true },
						bgcolor: combineRgb(0, 255, 0),
						icon: openIcon,
					}),
					makeLayeredFeedback({
						feedbackId: FeedbackId.CoverOperation,
						options: { entity_id: coverEntity.id, operation: CoverOperation.IS_OPENING },
						bgcolor: combineRgb(255, 191, 0),
						icon: 'arrow-up',
					}),
				],
			})

			const closeId = `preset_${varId}_close`
			presets[closeId] = makeLayeredIconPreset({
				name: `${label} Close`,
				text: `${label}\nClose`,
				icon: closeIcon,
				steps: [
					{ down: [{ actionId: ActionId.CoverState, options: { entity_id: coverEntity.id, state: 'close' } }], up: [] },
				],
				feedbacks: [
					makeLayeredFeedback({
						feedbackId: FeedbackId.CoverOpen,
						options: { entity_id: coverEntity.id, open: false },
						bgcolor: combineRgb(0, 255, 0),
						icon: closeIcon,
					}),
					makeLayeredFeedback({
						feedbackId: FeedbackId.CoverOperation,
						options: { entity_id: coverEntity.id, operation: CoverOperation.IS_CLOSING },
						bgcolor: combineRgb(255, 191, 0),
						icon: 'arrow-down',
					}),
				],
			})
			ids.push(openId, closeId)

			if (coverEntity.supportsStop) {
				const stopId = `preset_${varId}_stop`
				presets[stopId] = makeLayeredIconPreset({
					name: `${label} Stop`,
					text: `${label}\nStop`,
					icon: 'stop',
					steps: [{ down: [{ actionId: ActionId.CoverStop, options: { entity_id: coverEntity.id } }], up: [] }],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: FeedbackId.CoverOperation,
							options: { entity_id: coverEntity.id, operation: CoverOperation.IS_OPENING },
							bgcolor: combineRgb(255, 191, 0),
							icon: 'stop',
						}),
						makeLayeredFeedback({
							feedbackId: FeedbackId.CoverOperation,
							options: { entity_id: coverEntity.id, operation: CoverOperation.IS_CLOSING },
							bgcolor: combineRgb(255, 191, 0),
							icon: 'stop',
						}),
					],
				})
				ids.push(stopId)
			}

			if (coverEntity.supportsPosition) {
				const posId = `preset_${varId}_position`
				presets[posId] = makeLayeredIconPreset({
					name: `${label} Position`,
					text: `${label}\n$(local:cover_position)%`,
					icon: closeIcon,
					gauge: {
						value: { isExpression: true, value: '$(local:cover_position)' },
						min: 0,
						max: 100,
					},
					steps: [
						{
							down: [{ actionId: ActionId.CoverState, options: { entity_id: coverEntity.id, state: 'toggle' } }],
							up: [],
							rotate_left: [
								{ actionId: ActionId.CoverPositionStep, options: { entity_id: coverEntity.id, delta: -5 } },
							],
							rotate_right: [
								{ actionId: ActionId.CoverPositionStep, options: { entity_id: coverEntity.id, delta: 5 } },
							],
						},
					],
					feedbacks: [
						makeLayeredFeedback({
							feedbackId: FeedbackId.CoverOpen,
							options: { entity_id: coverEntity.id, open: true },
							icon: openIcon,
						}),
						makeLayeredFeedback({
							feedbackId: FeedbackId.CoverOperation,
							options: { entity_id: coverEntity.id, operation: CoverOperation.IS_OPENING },
							bgcolor: combineRgb(255, 191, 0),
							icon: 'arrow-up',
						}),
						makeLayeredFeedback({
							feedbackId: FeedbackId.CoverOperation,
							options: { entity_id: coverEntity.id, operation: CoverOperation.IS_CLOSING },
							bgcolor: combineRgb(255, 191, 0),
							icon: 'arrow-down',
						}),
					],
					localVariables: [
						{
							variableType: 'feedback',
							variableName: 'cover_position',
							feedbackId: FeedbackId.CoverPosition,
							options: { entity_id: coverEntity.id },
						},
					],
				})
				ids.push(posId)
			}
		}
		return { sections: makePresetSection('covers', 'Covers', ids), presets }
	},
}
