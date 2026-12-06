import type { CompanionVariableDefinitions, CompanionVariableValue } from '@companion-module/base'
import { ClimateMode, LockState } from 'esphome-client'
import type ESPHomeInstance from './main.js'
import type { EsphomeWrapper } from './esphomeWrapper.js'
import { ClimateModeLabels, LockStateLabels } from './choices.js'
import { entityVariableId } from './util.js'
import { getEntityAdapter } from './entityAdapters/index.js'

// Re-exported only as a fallback for adapters that still import it from here instead of util.js
export { entityVariableId }

export type VariablesSchema = Record<string, CompanionVariableValue | undefined>

function formatEntityVariableValue(entity: any, event: any): CompanionVariableValue | undefined {
	if (!event) return undefined

	switch (entity.type) {
		case 'sensor': {
			if (event.state === undefined) return undefined
			const num = Number(event.state)
			if (Number.isNaN(num)) return String(event.state)
			const decimals = typeof entity.accuracyDecimals === 'number' ? entity.accuracyDecimals : 0
			return decimals >= 0 ? Number(num.toFixed(decimals)) : num
		}
		case 'binary_sensor':
		case 'switch':
		case 'light':
		case 'fan':
			return Boolean(event.state)
		case 'number':
			return event.state !== undefined ? Number(event.state) : undefined
		case 'select':
		case 'text_sensor':
			return event.state !== undefined ? String(event.state) : undefined
		case 'cover':
			return event.position !== undefined ? Number(event.position) : undefined
		case 'lock': {
			const state = event.state !== undefined ? Number(event.state) : LockState.NONE
			return LockStateLabels[state] ?? String(state)
		}
		case 'climate': {
			const mode = event.mode !== undefined ? Number(event.mode) : ClimateMode.OFF
			return ClimateModeLabels[mode] ?? String(mode)
		}
		default:
			return event.state !== undefined ? String(event.state) : undefined
	}
}

function getEntityVariableValues(entity: any, event: any): Partial<VariablesSchema> {
	if (!event) return {}
	const adapter = getEntityAdapter(entity.type)
	if (adapter?.getVariableValues) {
		return adapter.getVariableValues(entity, event)
	}
	const val = formatEntityVariableValue(entity, event)
	return val !== undefined ? { [entityVariableId(entity.id)]: val } : {}
}

export function UpdateVariableDefinitions(self: ESPHomeInstance, wrapper?: EsphomeWrapper): void {
	if (!wrapper) {
		self.setVariableDefinitions({})
		return
	}

	const definitions: CompanionVariableDefinitions<VariablesSchema> = {}
	for (const entity of wrapper.getEntities()) {
		if (entity.type === 'button') continue
		const adapter = getEntityAdapter(entity.type)
		if (adapter?.createVariables) {
			Object.assign(definitions, adapter.createVariables(entity))
			continue
		}
		definitions[entityVariableId(entity.id)] = {
			name: entity.name || entity.id,
		}
	}

	self.setVariableDefinitions(definitions)
}

export function UpdateVariableValues(self: ESPHomeInstance, wrapper: EsphomeWrapper): void {
	const values: Partial<VariablesSchema> = {}
	for (const entity of wrapper.getEntities()) {
		if (entity.type === 'button') continue
		Object.assign(values, getEntityVariableValues(entity, wrapper.latest(entity.id)))
	}

	if (Object.keys(values).length > 0) {
		self.setVariableValues(values)
	}
}

export function UpdateEntityVariableValue(self: ESPHomeInstance, wrapper: EsphomeWrapper, entityId: string): void {
	const entity = wrapper.getEntity(entityId)
	if (!entity || entity.type === 'button') return
	const values = getEntityVariableValues(entity, wrapper.latest(entity.id))
	if (Object.keys(values).length > 0) {
		self.setVariableValues(values)
	}
}
