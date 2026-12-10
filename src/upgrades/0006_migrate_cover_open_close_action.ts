import type {
	CompanionStaticUpgradeProps,
	CompanionStaticUpgradeResult,
	CompanionUpgradeContext,
} from '@companion-module/base'
import type { ModuleConfig, ModuleSecrets } from '../config.js'
import { ActionId, PrefixedActionIds } from '../util.js'

function readStaticNumber(raw: unknown): number | undefined {
	if (typeof raw === 'number' && Number.isFinite(raw)) return raw
	if (typeof raw === 'object' && raw !== null) {
		const expr = raw as { isExpression?: boolean; value?: unknown }
		if (!expr.isExpression && typeof expr.value === 'number' && Number.isFinite(expr.value)) {
			return expr.value
		}
	}
	return undefined
}

export function upgrade0006_migrateCoverOpenCloseAction(
	_context: CompanionUpgradeContext<ModuleConfig>,
	props: CompanionStaticUpgradeProps<ModuleConfig, ModuleSecrets>,
): CompanionStaticUpgradeResult<ModuleConfig, ModuleSecrets> {
	const updatedActions = []

	for (const action of props.actions) {
		if (!action.actionId.startsWith(PrefixedActionIds.CoverPosition)) continue
		const val = readStaticNumber(action.options.value)
		if (val !== 0 && val !== 1) continue

		const entityId = action.actionId.slice(PrefixedActionIds.CoverPosition.length)
		if (!entityId) continue

		action.actionId = String(ActionId.CoverState)
		action.options = {
			entity_id: { isExpression: false, value: entityId },
			state: { isExpression: false, value: val === 1 ? 'open' : 'close' },
		}
		updatedActions.push(action)
	}

	return {
		updatedConfig: null,
		updatedActions,
		updatedFeedbacks: [],
	}
}
