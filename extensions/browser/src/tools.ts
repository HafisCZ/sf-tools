import { TOOLS as INDEX_TOOLS } from '../../../src/pages/index/tools'

const SUPPORTED_TOOLS = ['dungeons', 'hellevator', 'pets'] as const

export type ToolKey = (typeof SUPPORTED_TOOLS)[number]

export const TOOLS = INDEX_TOOLS.filter((tool): tool is (typeof INDEX_TOOLS)[number] & { key: ToolKey } => SUPPORTED_TOOLS.some((key) => key === tool.key))
