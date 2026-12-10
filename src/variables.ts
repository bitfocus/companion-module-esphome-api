import type { CompanionVariableDefinitions, CompanionVariableValue } from '@companion-module/base'
import type ESPHomeInstance from './main.js'
import type { EsphomeWrapper } from './esphomeWrapper.js'
import { entityVariableId } from './util.js'
import { getEntityAdapter } from './entityAdapters/index.js'

export type VariablesSchema = Record<string, CompanionVariableValue | undefined>

function getEntityVariableValues(entity: any, event: any): Partial<VariablesSchema> {
	if (!event) return {}
	const adapter = getEntityAdapter(entity.type)
	if (adapter?.getVariableValues) {
		return adapter.getVariableValues(entity, event)
	}
	return typeof event.state === 'string' || typeof event.state === 'number' || typeof event.state === 'boolean'
		? { [entityVariableId(entity.id)]: String(event.state) }
		: {}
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
