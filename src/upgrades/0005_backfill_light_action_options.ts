import type {
	CompanionStaticUpgradeProps,
	CompanionStaticUpgradeResult,
	CompanionUpgradeContext,
} from '@companion-module/base'
import type { ModuleConfig, ModuleSecrets } from '../config.js'
import { ActionId, PrefixedActionIds } from '../util.js'

function backfillOption(options: Record<string, unknown>, key: string, value: boolean | number | string): boolean {
	if (options[key] !== undefined) return false
	options[key] = { isExpression: false, value }
	return true
}

export function upgrade0005_backfillLightActionOptions(
	_context: CompanionUpgradeContext<ModuleConfig>,
	props: CompanionStaticUpgradeProps<ModuleConfig, ModuleSecrets>,
): CompanionStaticUpgradeResult<ModuleConfig, ModuleSecrets> {
	const updatedActions = []

	for (const action of props.actions) {
		let changed = false
		const opts = action.options as Record<string, unknown>

		if (action.actionId === String(ActionId.LightBrightness)) {
			changed = backfillOption(opts, 'turnOffAtZero', false) || changed
		} else if (action.actionId === String(ActionId.LightColorTemp)) {
			changed = backfillOption(opts, 'unit', 'mireds') || changed
			changed = backfillOption(opts, 'colorTempKelvin', 2700) || changed
		} else if (action.actionId === String(ActionId.LightColor) || action.actionId === String(ActionId.LightColorRGB)) {
			changed = backfillOption(opts, 'setBrightness', false) || changed
			changed = backfillOption(opts, 'brightness', 100) || changed
		} else if (action.actionId.startsWith(PrefixedActionIds.LightEffect)) {
			changed = backfillOption(opts, 'turnOn', true) || changed
		}

		if (changed) {
			updatedActions.push(action)
		}
	}

	return {
		updatedConfig: null,
		updatedActions,
		updatedFeedbacks: [],
	}
}
