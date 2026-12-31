
import type { Edge, Node } from '@xyflow/react'

export type BowtieElementType =
  | 'hazard'
  | 'threat'
  | 'preventive_barrier'
  | 'top_event'
  | 'mitigative_barrier'
  | 'consequence'

export type EscalationFactorControl = {
  id: string
  label: string
  description?: string
}

export type EscalationFactor = {
  id: string
  label: string
  description?: string
  controls: EscalationFactorControl[]
}

export type RiskLevel =
  | 'Low'
  | 'Medium'
  | 'High'
  | 'Extreme'

export type RiskAssessment = {
  likelihood: number
  consequence: number
}

export type BowtieNodeData = {
  label: string
  description?: string
  elementType: BowtieElementType
  escalationFactors?: EscalationFactor[]
  initialRisk?: RiskAssessment
  residualRisk?: RiskAssessment

  // Visual identity for escalation elements
  visualRole?: 'escalation_factor' | 'escalation_control'
  barrierId?: string
  factorId?: string
  controlId?: string
}

export type BowtieNode = Node<BowtieNodeData>
export type BowtieEdge = Edge

export const elementLabels: Record<BowtieElementType, string> = {
  hazard: 'Hazard',
  threat: 'Threat',
  preventive_barrier: 'Preventive barrier',
  top_event: 'Top event',
  mitigative_barrier: 'Mitigative barrier',
  consequence: 'Consequence',
}
